const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const { Worker } = require("node:worker_threads");
const { fixture, pack, removeProofreading } = require("./batchFixture.cjs");
const { directories, ledgers, incoming } = require("../server/inventory");
const { transaction, original, importFile, hash } = require("../server/batchStore");
const { analyse } = require("../server/batchValidation");
const { recordReview, saveDraft } = require("../server/batchWrites");
const { bulkOperation } = require("../server/batchBulk");
const { generateCandidate, loadGeneration, canonicalJson } = require("../server/candidateGeneration");

const general = { topicId: "space", subtopicId: "moon", questionType: "identification",
  underlyingClaimSummary: "The Moon rotates once per orbit.", repetitionReview: { outcome: "flagged", note: "Related lunar claim." } };
const anime = { franchiseId: "moon" };
const json = object => Buffer.from(canonicalJson(object));
test("canonical bytes sort nested and integer-like keys and retain array order and exact text", () => {
  const a = { z: [null, true, 2, " e\u0301 "], a: { "2": 4, "10": false } };
  const b = { a: { "10": false, "2": 4 }, z: [...a.z] };
  assert.equal(canonicalJson(a), '{"a":{"10":false,"2":4},"z":[null,true,2," e\u0301 "]}\n');
  assert.deepEqual(json(a), json(b));
  assert.equal(hash(json(a)), hash(json(b)));
  assert.deepEqual(JSON.parse(canonicalJson(a)), a);
  assert.notDeepEqual(json(a), json({ ...b, z: b.z.reverse() }));
});
function workspace(t) {
  const f = fixture();
  t.after(f.close);
  f.write(ledgers.anime, { franchises: [{ franchiseId: "moon", displayName: "Moon", aliases: [] }] });
  const tx = op => transaction(f.root, true, op);
  const read = op => transaction(f.root, false, op);
  const snapshot = db => analyse(db, f.root);
  function add(data, game = "general", metadata = game === "general" ? general : anime) {
    const bytes = Buffer.from("\ufeff" + JSON.stringify(data, null, 4) + "\r\n");
    const filename = data.contentPackId + ".json";
    const id = tx(db => {
      const batch = importFile(db, bytes, filename, "upload", game);
      const { rows } = snapshot(db);
      const proposals = new Map(rows.filter(r => r.batchId === batch.id).map(r => [r.id, { draft: r.draft, metadata }]));
      const checked = analyse(db, f.root, undefined, proposals);
      for (const r of checked.rows.filter(r => proposals.has(r.id))) saveDraft(db, rows.find(before => before.id === r.id), r);
      return batch.id;
    });
    return { id, bytes, filename };
  }
  const decision = { decision: "approved", reviewer: "Editor", reason: "Checked this revision.",
    duplicateAcknowledgement: { acknowledged: true, reason: "Reviewed the cross-batch prompt match." } };
  function approve(count = Infinity) {
    tx(db => {
      const { batches, rows } = snapshot(db);
      for (const row of rows.slice(0, count)) recordReview(db, row, batches.find(b => b.id === row.batchId), decision);
    });
  }
  function selection(db, rows, action) {
    const response = bulkOperation(db, f.root, { action, confirmed: true, targets: rows.map(row => ({ id: row.id, token: row.actionToken })) });
    assert.ok(response.results.every(r => r.ok));
  }
  const targets = filter => read(db => snapshot(db).rows.filter(filter).map(r => ({ id: r.id, token: r.actionToken })));
  function select(filter = () => true) {
    tx(db => selection(db, snapshot(db).rows.filter(filter), "select"));
    return targets(filter);
  }
  function generate(request) { return generateCandidate(f.root, request); }
  function request(targets, game = "general", packId = "new-pack") { return { requestId: randomUUID(), targets, game, packId }; }
  const count = () => read(db => db.prepare("SELECT count(*) AS n FROM generations").get().n);
  return { ...f, tx, read, snapshot, add, approve, selection, targets, select, generate, request, count };
}

test("General generation seals exactly 12 of 47 approvals from 50 originals with native bytes and ordered provenance", t => {
  const f = workspace(t), data = pack("source", 50);
  Object.assign(data.questions[0], { contentPackId: "source", category: "science", tags: ["space"], difficulty: "hard" });
  const batch = f.add(data);
  f.approve(47);
  const targets = f.select(r => r.sourceIndex < 12);
  // Another approved, selected sibling outside this explicit request is never consumed.
  f.select(r => r.sourceIndex === 20);
  const request = f.request([...targets].reverse());
  const result = f.generate(request);
  const questions = structuredClone(data.questions.slice(0, 12)); questions[0].contentPackId = request.packId;
  assert.deepEqual(result.candidate, json({ contentPackId: request.packId, questions }));
  assert.deepEqual(result.sidecar, json({ manifestVersion: 1, classifications: questions.map(q => ({
    contentPackId: request.packId, questionId: q.id, ...general })) }));
  const m = result.manifest;
  assert.equal(m.manifestVersion, 1); assert.equal(m.serializationVersion, 2);
  assert.equal(m.game, "general"); assert.equal(m.packId, request.packId);
  assert.equal(m.candidateSha256, hash(result.candidate)); assert.equal(m.sidecarSha256, hash(result.sidecar));
  for (const [bytes, digest] of [[result.candidate, m.candidateSha256], [result.sidecar, m.sidecarSha256]]) {
    function reverseKeys(value) {
      if (Array.isArray(value)) return value.map(reverseKeys);
      if (value === null || typeof value !== "object") return value;
      return Object.fromEntries(Object.entries(value).reverse().map(([key, child]) => [key, reverseKeys(child)]));
    }
    const reordered = json(reverseKeys(JSON.parse(bytes)));
    assert.deepEqual(reordered, bytes);
    assert.equal(hash(reordered), digest);
  }
  assert.equal(result.id, hash(json(Object.fromEntries(Object.entries(m).reverse())))); assert.ok(Number.isFinite(Date.parse(result.createdAt)));
  for (const [i, member] of m.members.entries()) {
    assert.equal(member.rowId, targets[i].id); assert.equal(member.actionToken, targets[i].token);
    assert.equal(member.batchId, batch.id); assert.equal(member.originalSha256, hash(batch.bytes));
    assert.equal(member.filename, batch.filename); assert.equal(member.sourceIndex, i);
    assert.equal(member.pointer, "/questions/" + i); assert.equal(member.questionId, questions[i].id);
    assert.equal(member.revision, 2); assert.ok(member.approvalSequence); assert.match(member.approvalBinding, /^[a-f0-9]{64}$/);
    assert.equal(member.selectionVersion, 1); assert.equal(member.sourcePackId, "source");
    assert.equal(member.destinationPackId, request.packId); assert.equal(member.questionPackIdReassigned, i === 0);
    assert.deepEqual(member.reviewedEvidence.metadata, general);
  }
  assert.equal(m.members.length, 12);
  assert.deepEqual(f.generate({ ...request, targets }), result);
  f.read(db => {
    assert.deepEqual(original(db, batch.id), batch.bytes);
    assert.equal(f.snapshot(db).rows.filter(r => r.status === "approved").length, 47);
    assert.equal(f.snapshot(db).rows.filter(r => r.selection === "selected").length, 13);
  });
});

test("version-one records load and retry using their original persisted bytes and ID", t => {
  const f = workspace(t);
  f.add(pack("legacy", 1)); f.approve();
  const request = f.request(f.select());
  const packId = request.packId;
  const candidate = Buffer.from(JSON.stringify({ questions: pack("legacy", 1).questions, contentPackId: packId }, null, 2) + "\n");
  const sidecar = Buffer.from(JSON.stringify({ manifestVersion: 1, classifications: [{ contentPackId: packId, questionId: "legacy-0", ...general }] }, null, 2) + "\n");
  const manifest = JSON.stringify({ manifestVersion: 1, serializationVersion: 1, game: request.game, packId,
    members: [], candidateSha256: hash(candidate), sidecarSha256: hash(sidecar) });
  const id = hash(manifest), requestHash = hash(JSON.stringify([1, request.game, packId, request.targets.map(t => [t.id, t.token])]));
  f.tx(db => db.prepare("INSERT INTO generations VALUES(?,?,?,?,?,?,?,?)").run(id, request.requestId, requestHash,
    packId, "2026-01-01T00:00:00.000Z", manifest, candidate, sidecar));
  const stored = loadGeneration(f.root, id);
  assert.equal(stored.id, id); assert.deepEqual(stored.candidate, candidate); assert.deepEqual(stored.sidecar, sidecar);
  assert.deepEqual(f.generate(request), stored);
});

test("Anime generation preserves approved cross-batch prompt acknowledgements and emits only existing franchise assignments", t => {
  const f = workspace(t), a = pack("first", 1), b = pack("second", 1);
  b.questions[0].text = a.questions[0].text;
  b.questions[0].correctCompletion = "different supported answer";
  f.add(a, "anime"); f.add(b, "anime"); f.approve();
  const result = f.generate(f.request(f.select().reverse(), "anime"));
  const questions = JSON.parse(result.candidate).questions;
  const members = result.manifest.members;
  assert.equal(questions.length, 2);
  assert.deepEqual(members.map(m => m.batchId), members.map(m => m.batchId).sort());
  assert.deepEqual(questions, members.map(m => m.reviewedEvidence.draft));
  assert.ok(members.every(m => m.duplicateAcknowledgement));
  assert.deepEqual(result.sidecar, json({ manifestVersion: 1, franchises: [], entries: questions.map(q => ({
    questionId: q.id, franchiseId: "moon" })) }));
});

test("Anime generation refuses missing, removed and malformed franchise assignments", t => {
  const f = workspace(t);
  f.add(pack("incomplete", 1), "anime", {});
  f.add(pack("valid", 1), "anime");
  f.approve();
  f.select();
  const requestFor = name => f.request(f.targets(r => r.draft.id === name), "anime");
  assert.throws(() => f.generate(requestFor("incomplete-0")), /franchiseId is required/);
  f.write(ledgers.anime, { franchises: [{ franchiseId: "Malformed ID", displayName: "Test", aliases: [] }] });
  assert.throws(() => f.generate(requestFor("valid-0")), /current selected approval/);
  f.add(pack("malformed", 1), "anime", { franchiseId: "Malformed ID" });
  f.tx(db => {
    const { rows, batches } = f.snapshot(db), row = rows.find(r => r.draft.id === "malformed-0");
    recordReview(db, row, batches.find(b => b.id === row.batchId), { decision: "approved", reviewer: "Editor", reason: "Checked the row." });
  });
  f.select(r => r.draft.id === "malformed-0");
  assert.equal(f.read(db => f.snapshot(db).rows.find(r => r.draft.id === "malformed-0").publicationReadiness.ready), false);
  assert.throws(() => f.generate(requestFor("malformed-0")), /Invalid native franchise ID/);
  assert.equal(f.count(), 0);
});

test("generation rejects invalid destinations, mixed games, incomplete evidence and non-current selections atomically", t => {
  const f = workspace(t);
  f.add(pack("good", 2)); f.add(pack("incomplete", 1), "general", {}); f.add(pack("other", 1), "anime");
  f.approve(); f.select(r => r.draft.id !== "good-1");
  const by = id => f.targets(r => r.draft.id === id)[0];
  const good = by("good-0"), request = f.request([good]);
  const reject = (override, error) => assert.throws(() => f.generate({ ...request, ...override }), error);
  for (const packId of ["../pack", "CON", "con", "a".repeat(65), "", "fixture", "anime"]) reject({ packId }, /destination pack/i);
  reject({ game: "bruh" }, /General or Anime/);
  reject({ targets: [] }, /explicit/); reject({ targets: [good, good] }, /repeated/);
  reject({ targets: [good, { ...good, id: randomUUID() }] }, /no longer exists/);
  for (const id of ["good-1", "other-0"]) reject({ targets: [good, by(id)] }, /current selected approval/);
  reject({ targets: [good, by("incomplete-0")] }, /underlyingClaimSummary is required/);
  f.tx(db => f.selection(db, f.snapshot(db).rows.filter(r => r.id === good.id), "remove"));
  f.select(r => r.id === good.id);
  reject({}, /action token/);
  f.tx(db => db.prepare("UPDATE rows SET revision=revision+1 WHERE id=?").run(good.id));
  reject({ targets: [by("good-0")] }, /current selected approval/);
  f.approve(); reject({ targets: [by("good-0")] }, /current selected approval/);
  f.select(r => r.id === good.id);
  f.write(ledgers.general, { taxonomy: [], classificationConventions: { questionTypes: [] } });
  reject({ targets: [by("good-0")] }, /current selected approval/);
  assert.equal(f.count(), 0);
});

test("generation cannot claim an existing manual draft or use ambiguous taxonomy definitions", t => {
  const f = workspace(t);
  f.add(pack("source", 1)); f.approve();
  const targets = f.select();
  f.write(incoming + "/manual.json", pack("manual-draft", 1));
  assert.throws(() => f.generate(f.request(targets, "general", "manual-draft")), /Ambiguous incoming/);
  f.write(incoming + "/other-classifications.json", {});
  assert.throws(() => f.generate(f.request(targets, "general", "other")), /Conflicting incoming/);
  const topic = { topicId: "space", subtopics: ["moon"] };
  f.write(ledgers.general, { taxonomy: [topic, topic], classificationConventions: { questionTypes: ["identification"] } });
  assert.throws(() => f.generate(f.request(targets)), /ambiguous General taxonomy/);
  assert.equal(f.count(), 0);
});

test("generation rejects native ID and normalized prompt-completion conflicts within a selection and across both Fact banks", t => {
  const f = workspace(t);
  const a = pack("alpha", 1), b = pack("beta", 1);
  b.questions[0].text = a.questions[0].text.toUpperCase(); b.questions[0].correctCompletion = "ANSWER!";
  f.add(a); f.add(b); f.approve();
  const both = f.select();
  assert.throws(() => f.generate(f.request(both)), /Duplicate native prompt and completion/);
  for (const game of ["general", "anime"]) {
    const bank = pack(game, 1);
    bank.questions[0].text = a.questions[0].text;
    bank.questions[0].correctCompletion = "Answer!";
    f.write(directories[game] + "/fixture.json", bank);
    f.approve();
    const targets = f.select(r => r.draft.id === "alpha-0");
    assert.throws(() => f.generate(f.request(targets)), /Duplicate native prompt and completion/);
    bank.questions[0].id = "alpha-0";
    f.write(directories[game] + "/fixture.json", bank);
    assert.throws(() => f.generate(f.request(f.targets(r => r.draft.id === "alpha-0"))), /current selected approval/);
    f.write(directories[game] + "/fixture.json", pack(game, 1));
  }
  const copy = pack("copy", 1); copy.questions[0].id = "alpha-0"; f.add(copy);
  assert.throws(() => f.generate(f.request(f.targets(() => true))), /current selected approval/);
  assert.equal(f.count(), 0);
});

test("generation rollback, lost-response retry and SQLite immutability include membership and both artifacts", t => {
  const f = workspace(t); f.add(pack("retry", 1)); f.approve();
  const request = f.request(f.select());
  f.tx(db => db.exec("CREATE TRIGGER interrupt_generation AFTER INSERT ON generations BEGIN SELECT RAISE(ABORT,'injected failure'); END"));
  assert.throws(() => f.generate(request), /injected failure/);
  assert.equal(f.count(), 0);
  f.tx(db => db.exec("DROP TRIGGER interrupt_generation"));
  const committed = f.generate(request);
  f.tx(db => {
    f.selection(db, f.snapshot(db).rows, "remove");
    for (const update of ["manifest='{}'", "candidate=X'00'", "sidecar=X'00'", "id='another'"])
      assert.throws(() => db.exec("UPDATE generations SET " + update), /Immutable generation/);
    assert.throws(() => db.exec("DELETE FROM generations"), /Immutable generation/);
    assert.throws(() => db.exec("INSERT OR REPLACE INTO generations SELECT * FROM generations"), /Immutable generation/);
  });
  assert.deepEqual(f.generate(request), committed);
  assert.deepEqual(loadGeneration(f.root, committed.id), committed);
  assert.throws(() => f.generate({ ...request, packId: "different" }), /different input/);
  assert.throws(() => f.generate({ ...request, requestId: randomUUID() }), /already generated/);
  assert.equal(f.count(), 1);
});

test("two independent SQLite writers racing the same generation return one committed artifact pair", async t => {
  const f = workspace(t); f.add(pack("concurrent", 1)); f.approve();
  const request = f.request(f.select());
  const script = `
    const { parentPort, workerData } = require('node:worker_threads');
    const { generateCandidate } = require(workerData.module);
    parentPort.once('message', () => parentPort.postMessage(generateCandidate(workerData.root, workerData.request).id));
    parentPort.postMessage('ready');`;
  const env = { ...process.env };
  if (process.platform === "win32") {
    const key = Object.keys(env).find(name => name.toLowerCase() === "systemroot");
    assert.ok(key && env[key], "Parent Windows environment must provide SystemRoot");
    const root = env[key];
    delete env[key];
    env.SystemRoot = root;
  }
  const workers = [0, 1].map(() => new Worker(script, { eval: true, env, workerData: {
    module: require.resolve("../server/candidateGeneration"), root: f.root, request } }));
  try {
    await Promise.all(workers.map(w => once(w, "message")));
    const results = workers.map(w => once(w, "message"));
    workers.forEach(w => w.postMessage("start"));
    const [[first], [second]] = await Promise.all(results);
    assert.equal(first, second); assert.equal(f.count(), 1);
    const stored = loadGeneration(f.root, first);
    assert.deepEqual(JSON.parse(stored.candidate).questions.map(q => q.id), ["concurrent-0"]);
    assert.deepEqual(JSON.parse(stored.sidecar).classifications.map(c => c.questionId), ["concurrent-0"]);
  } finally { await Promise.all(workers.map(w => w.terminate())); }
});

test("v4 generation bytes survive v5 migration and corrupted manifests or outputs fail verification", t => {
  const f = workspace(t);
  f.add(pack("upgrade", 1)); f.approve();
  const sealed = f.generate(f.request(f.select()));
  f.tx(db => db.exec(removeProofreading + "DROP TABLE handoffs; PRAGMA user_version=4"));
  assert.deepEqual(loadGeneration(f.root, sealed.id), sealed);
  assert.equal(f.read(db => db.prepare("PRAGMA user_version").get().user_version), 4);
  const { handoff } = require("../server/generationHandoff");
  const prior = new DatabaseSync(path.join(f.root, "studio/.local/import-batches/workspace.sqlite"));
  try {
    prior.exec("CREATE TABLE handoffs(operatorNote TEXT)");
    assert.throws(() => handoff(f.root, sealed.id), /already exists/);
    assert.equal(prior.prepare("PRAGMA user_version").get().user_version, 4);
    prior.exec("ALTER TABLE handoffs RENAME TO operatorNotes");
  } finally { prior.close(); }
  handoff(f.root, sealed.id);
  assert.deepEqual(loadGeneration(f.root, sealed.id), sealed);
  f.tx(db => {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 6);
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
    for (const command of ["DELETE FROM handoffs", "UPDATE handoffs SET installedAt='other'", "INSERT OR REPLACE INTO handoffs SELECT * FROM handoffs"])
      assert.throws(() => db.exec(command), /Immutable handoff/);
    db.exec("DROP TRIGGER preserve_generation");
  });
  for (const field of ["manifest", "candidate", "sidecar"]) {
    const previous = f.tx(db => {
      const old = db.prepare("SELECT * FROM generations").get()[field];
      db.exec("UPDATE generations SET " + field + "='{}'");
      return old;
    });
    assert.throws(() => handoff(f.root, sealed.id), /integrity verification/);
    f.tx(db => db.prepare("UPDATE generations SET " + field + "=?").run(previous));
  }
});

test("schema v3 reads stay read-only; v4 migration rolls back without changing prior data on collision", t => {
  const f = workspace(t); const batch = f.add(pack("migrate", 1)); f.approve();
  const targets = f.select(), request = f.request(targets);
  f.tx(db => db.exec(removeProofreading + "DROP TABLE handoffs; DROP TABLE generations; PRAGMA user_version=3; CREATE TABLE generations(operatorNote TEXT)"));
  assert.throws(() => loadGeneration(f.root, "a".repeat(64)), /Unknown generation/);
  assert.equal(f.read(db => db.prepare("PRAGMA user_version").get().user_version), 3);
  assert.throws(() => f.generate(request), /already exists/);
  f.read(db => {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 3);
    assert.deepEqual(original(db, batch.id), batch.bytes);
    assert.equal(f.snapshot(db).rows[0].actionToken, targets[0].token);
    assert.deepEqual(db.prepare("PRAGMA table_info(generations)").all().map(c => c.name), ["operatorNote"]);
  });
  const fixtureDb = new DatabaseSync(path.join(f.root, "studio/.local/import-batches/workspace.sqlite"));
  try { fixtureDb.exec("ALTER TABLE generations RENAME TO operatorNotes"); }
  finally { fixtureDb.close(); }
  const committed = f.generate(request);
  f.read(db => {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 6);
    assert.equal(f.snapshot(db).rows[0].actionToken, targets[0].token);
    assert.deepEqual(original(db, batch.id), batch.bytes);
    assert.equal(db.prepare("SELECT id FROM generations").get().id, committed.id);
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  });
});
