const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { fixture, pack, removeProofreading } = require("./batchFixture.cjs");
const { transaction, importFile, original } = require("../server/batchStore");
const { analyse } = require("../server/batchValidation");
const { recordReview, saveDraft } = require("../server/batchWrites");
const { bulkOperation } = require("../server/batchBulk");
const { createLocalAI } = require("../server/ai/service");
const { proofreadingTask, eligible } = require("../server/ai/proofreading");
const { start, report, step, decide } = require("../server/ai/proofRuns");

const typo = { field: "text", original: "plannet", replacement: "planet", category: "spelling", explanation: "Remove extra n." };
const answer = { ...typo, field: "correctCompletion", original: "Jupiterr", replacement: "Jupiter" };
const punctuation = { ...typo, original: "!!", replacement: ".", category: "punctuation", explanation: "Use one period." };
const sample = { game: "general", draftErrors: [], draft: { text: "The largest plannet is ____!!", correctCompletion: "Jupiterr",
  id: "secret-id", sourceUrl: "https://private.invalid", tags: ["private-tag"] } };

test("General allows disjoint wording and completion spans and rejects unsafe or malformed responses", () => {
  const { prompt, validate } = proofreadingTask(sample);
  assert.doesNotMatch(prompt, /secret-id|private|sourceUrl/);
  assert.ok(validate({ issues: [typo, answer, punctuation] }));
  assert.equal(validate({ issues: [] }), false);
  const none = { ...typo, category: "none", original: "largest", replacement: "largest", explanation: "No issues." };
  assert.equal(validate({ issues: [none] }), true);
  assert.equal(validate({ issues: [none, answer] }), false);
  assert.equal(validate({ issues: [{ ...none, replacement: "smallest" }] }), false);
  assert.equal(validate({ issues: [{ ...none, original: "missing", replacement: "missing" }] }), false);
  for (const data of [null, [], {}, { issues: {} }, { issues: [], revision: 1 }, { issues: [null] },
    { issues: [typo, typo] }, { issues: [typo, { ...typo, original: "largest plannet" }] }])
    assert.equal(validate(data), false);
  for (const key of Object.keys(typo)) {
    const issue = { ...typo };
    delete issue[key];
    assert.equal(validate({ issues: [issue] }), false);
  }
  for (const edit of [{ field: "id" }, { field: "sourceUrl" }, { field: "__proto__" }, { revision: 2 },
    { original: "unknown" }, { original: " " }, { replacement: "plannet" }, { replacement: " " },
    { replacement: "<script>" }, { replacement: "\uFFFD" }, { explanation: "" }, { category: "factual" },
    { original: "____" }, { replacement: "not" }, { replacement: "100" }, { ...answer, replacement: "Saturn" }])
    assert.equal(validate({ issues: [{ ...typo, ...edit }] }), false, JSON.stringify(edit));
  const corrupt = proofreadingTask({ ...sample, draft: { ...sample.draft, text: "It?s ____." } });
  assert.ok(corrupt.validate({ issues: [{ ...typo, original: "It?s", replacement: "It’s", category: "special-character" }] }));
  assert.equal(corrupt.validate({ issues: [] }), false);
  const direction = proofreadingTask({ ...sample, draft: { ...sample.draft, correctCompletion: "west" } });
  assert.equal(direction.validate({ issues: [{ ...answer, original: "west", replacement: "best" }] }), false);
});

test("clean results must quote one unchanged, unambiguous whole word in the actual field", () => {
  const quote = (word, field = "text") => ({ field, category: "none", original: word, replacement: word, explanation: "No issues." });
  const { validate } = proofreadingTask({ ...sample, draft: { text: "The café by the sea is ____.", correctCompletion: "open" } });
  assert.ok(validate({ issues: [quote("café")] }));
  assert.ok(validate({ issues: [quote("open", "correctCompletion")] }));
  for (const word of ["The", "the", "café by", "ca", "cafe", "Café", "____", "sea ", ".", "open", "unknown"]) {
    assert.equal(validate({ issues: [quote(word)] }), false, word);
  }
  assert.equal(validate({ issues: [quote("café"), quote("sea")] }), false);
  assert.equal(validate({ issues: [{ ...quote("sea"), metadata: {} }] }), false);
  const bruh = proofreadingTask({ game: "bruh", draft: { prompt: "Can {{player1}} sing?", requiredPlayers: 1 } });
  for (const word of ["player", "player1", "{{player1}}"]) assert.equal(bruh.validate({ issues: [quote(word, "prompt")] }), false);
  assert.ok(bruh.validate({ issues: [quote("sing", "prompt")] }));
});

test("Anime protects proper names and Bruh preserves exact native placeholder order and syntax", () => {
  const anime = proofreadingTask({ game: "anime", draft: { text: "Luffy travel with ____.", correctCompletion: "Nami" } });
  assert.match(anime.prompt, /romanization/);
  assert.ok(anime.validate({ issues: [{ ...typo, original: "travel", replacement: "travels" }] }));
  assert.equal(anime.validate({ issues: [{ ...typo, original: "Luffy", replacement: "Lucky" }] }), false);
  const party = { game: "bruh", draftErrors: [], draft: { prompt: "Can {{player1}} outurn {{player2}}?", requiredPlayers: 2 } };
  const task = proofreadingTask(party);
  assert.doesNotMatch(task.prompt, /correctCompletion|requiredPlayers/);
  const edit = { ...typo, field: "prompt", original: "outurn", replacement: "outrun" };
  assert.ok(task.validate({ issues: [edit] }));
  for (const replacement of ["Who?", "{{player2}} vs {{player1}}", "{{player1}} {player2}",
    "{{player1}} {{player3}}", "{{player1}} {{player2}} {{player2}}", "{{player1}} {{player2}} {}"])
    assert.equal(task.validate({ issues: [{ ...edit, original: party.draft.prompt, replacement }] }), false);
  assert.match(eligible({ ...party, draft: { ...party.draft, requiredPlayers: 3 } }), /placeholders/);
});

function workspace(t, count = 1) {
  const f = fixture();
  t.after(f.close);
  const tx = fn => transaction(f.root, true, fn);
  const read = fn => transaction(f.root, false, fn);
  const data = pack("proof", count);
  Object.assign(data.questions[0], { text: sample.draft.text, correctCompletion: sample.draft.correctCompletion });
  const bytes = Buffer.from("\ufeff" + JSON.stringify(data, null, 2) + "\r\n");
  const batchId = tx(db => importFile(db, bytes, "proof.json", "upload", "general")).id;
  const provider = {
    name: "Fixture",
    discover: async () => ({ version: "1", models: [{ id: "test:3b", bytes: 2 ** 30, local: true, parameters: 3e9, completion: true }] }),
    generate: async () => JSON.stringify({ issues: [typo, answer, punctuation] }),
  };
  const ai = createLocalAI(provider, { memory: { totalmem: () => 16 * 2 ** 30, freemem: () => 4 * 2 ** 30 } });
  const body = { id: randomUUID(), batchId, model: null };
  const begin = db => start(db, f.root, body, ai);
  const row = db => analyse(db, f.root).rows[0];
  const view = db => report(db, f.root, batchId, body.id);
  const advance = (item, signal) => step(f.root, { runId: body.id, rowId: item.rowId, attempts: item.attempts }, ai, signal);
  return { ...f, tx, read, row, bytes, body, begin, view, advance, provider };
}

test("individual decisions preserve upload, previous revision and review, invalidate selection and rebind independent spans", async t => {
  const f = workspace(t);
  const item = f.tx(db => {
    const row = f.row(db);
    recordReview(db, row, analyse(db, f.root).batches[0], { decision: "approved", reviewer: "Ed", reason: "Read." });
    bulkOperation(db, f.root, { confirmed: true, action: "select", targets: [{ id: row.id, token: f.row(db).actionToken }] });
    assert.equal(f.row(db).selection, "selected");
    f.begin(db); f.begin(db);
    assert.equal(f.view(db).runs.length, 1);
    assert.throws(() => start(db, f.root, { ...f.body, model: "other" }, { provider: "Fixture" }), /already used/);
    return f.view(db).items[0];
  });
  assert.equal((await f.advance(item)).state, "checked");
  assert.equal((await f.advance(item)).attempts, 1);
  f.tx(db => {
    const { run, items, counts } = f.view(db);
    const latest = require("../server/ai/proofRuns").recent(db,analyse(db,f.root))[0];
    assert.equal(latest.awaiting,3);
    assert.equal(latest.checked,1);
    assert.equal("items" in latest,false);
    assert.equal(run.model, "test:3b");
    assert.equal(counts.spelling, 2);
    const [a,b,c] = [typo, answer, punctuation].map(issue =>
      items[0].suggestions.find(s => s.issue.original === issue.original));
    const apply = (s, decision = "accepted") => decide(db, f.root, { id: s.id, decision });
    assert.throws(() => decide(db, f.root, { id: a.id, decision: "accepted", draft: {} }), /Invalid request fields/);
    apply(b, "rejected"); apply(b, "rejected");
    assert.equal(f.row(db).revision, 1);
    assert.equal(f.row(db).selection, "selected");
    assert.throws(() => apply(b), /decided/);
    assert.equal(apply(a).revision, 2);
    assert.equal(apply(a).revision, 2);
    assert.throws(() => apply(c), /changed/);
    const updated = f.row(db);
    assert.equal(updated.status, "stale-approval");
    assert.equal(updated.selection, "outdated");
    assert.equal(updated.publicationReadiness.ready, false);
    assert.equal(updated.draft.correctCompletion, "Jupiterr");
    const next = f.view(db).items[0].suggestions.find(s => s.parentId === c.id);
    assert.equal(next.revision, 2);
    assert.equal(next.beforeText, updated.draft.text);
    assert.equal(apply(next).revision, 3);
    assert.equal(f.row(db).draft.text, "The largest planet is ____.");
    assert.equal(f.view(db).counts.punctuation, 1);
    assert.equal(JSON.parse(db.prepare("SELECT priorSnapshot FROM proofSuggestions WHERE id=?").get(a.id).priorSnapshot).draft.text, sample.draft.text);
    assert.equal(db.prepare("SELECT count(*) n FROM reviews").get().n, 1);
    assert.deepEqual(original(db, f.body.batchId), f.bytes);
  });
  assert.equal(f.read(f.view).items[0].suggestions.filter(s => s.decision === "accepted").length, 2);
});

test("manual edits during and after inference invalidate results without blocking manual editing", async t => {
  const f = workspace(t);
  const edit = db => {
    const r = f.row(db);
    saveDraft(db, r, { ...r, draft: { ...r.draft, text: "New " + r.draft.text } });
  };
  const begin = () => f.tx(db => { f.begin(db); return f.view(db).items[0]; });
  const generate = f.provider.generate;
  f.provider.generate = () => { f.tx(edit); return generate(); };
  assert.equal((await f.advance(begin())).state, "stale");
  assert.deepEqual(f.read(f.view).items[0].suggestions, []);
  f.body.id = randomUUID();
  f.provider.generate = generate;
  await f.advance(begin());
  f.tx(db => {
    edit(db);
    const suggestion = f.view(db).items[0].suggestions[0];
    assert.equal(suggestion.stale, true);
    const latest = require("../server/ai/proofRuns").recent(db, analyse(db, f.root))[0];
    assert.equal(latest.stale, 1);
    assert.equal(latest.awaiting, 0);
    assert.throws(() => decide(db, f.root, { id: suggestion.id, decision: "accepted" }), /changed/);
    assert.equal(f.row(db).revision, 3);
  });
});

test("a clean response cannot certify a newer revision even when its quoted word remains", async t => {
  const f = workspace(t);
  const item = f.tx(db => { f.begin(db); return f.view(db).items[0]; });
  f.provider.generate = async () => {
    f.tx(db => {
      const r = f.row(db);
      saveDraft(db, r, { ...r, draft: { ...r.draft, text: "The largest planet is ____." } });
    });
    return JSON.stringify({ issues: [{ ...typo, original: "largest", replacement: "largest", category: "none" }] });
  };
  assert.equal((await f.advance(item)).state, "stale");
  const result = f.read(f.view);
  assert.equal(result.items[0].state, "stale");
  assert.deepEqual(result.items[0].suggestions, []);
  assert.ok(Object.values(result.counts).every(n => n === 0));
});

test("interrupted runs retain completed work, reject concurrent calls, retry failures and skip malformed rows", async t => {
  const f = workspace(t, 4);
  const items = f.tx(db => {
    db.exec("UPDATE rows SET draft='null' WHERE sourceIndex=3");
    f.begin(db);
    return f.view(db).items;
  });
  assert.equal(items[3].state, "skipped");
  await f.advance(items[0]);
  let ready;
  const started = new Promise(resolve => { ready = resolve; });
  const controller = new AbortController();
  f.provider.generate = async ({ signal }) => { ready(); return delay(30000, "", { signal }); };
  const pending = f.advance(items[1], controller.signal);
  await started;
  try { await assert.rejects(f.advance(items[2]), { code: "busy" }); }
  finally { controller.abort(); }
  assert.match((await pending).message, /cancelled/);
  f.provider.generate = async () => { throw Error("private runtime detail"); };
  const failure = await f.advance(items[2]);
  assert.equal(failure.pause, true);
  assert.match(failure.message, /unavailable/);
  const saved = f.read(f.view);
  assert.deepEqual(saved.items.map(i => i.state), ["checked","failed","failed","skipped"]);
  assert.equal(saved.items[0].suggestions.length, 3);
  f.provider.generate = async () => "{}";
  assert.equal((await f.advance(saved.items[1])).state, "failed");
  f.provider.generate = async () => JSON.stringify({ issues: [
    { ...typo, category: "none", original: "Question", replacement: "Question" },
  ] });
  for (const failed of f.read(f.view).items.filter(i => i.state === "failed")) await f.advance(failed);
  assert.deepEqual(f.read(f.view).items.map(i => i.attempts), [1,3,2,0]);
  assert.deepEqual(f.read(f.view).items.map(i => i.suggestions.length), [3,0,0,0]);
  f.tx(db => {
    db.exec("UPDATE rows SET revision=revision+1 WHERE sourceIndex=1");
    assert.equal(f.view(db).items[1].state, "stale");
    assert.equal(f.view(db).items[2].state, "checked");
  });
});

test("a 20-question run pins the automatic model and never generates twice on replay", async t => {
  const f = workspace(t, 20);
  const seen = [];
  const inventory = f.provider.discover;
  f.provider.discover = async () => {
    const catalog = await inventory();
    if (seen.length) catalog.models.push({ ...catalog.models[0], id: "other:4b", parameters: 4e9 });
    return catalog;
  };
  f.provider.generate = async ({ model, prompt }) => {
    seen.push(model);
    return JSON.stringify({ issues: [prompt.includes("plannet") ? typo :
      { field: "text", original: "Question", replacement: "Question", category: "none", explanation: "No issues." }] });
  };
  const items = f.tx(db => { f.begin(db); return f.view(db).items; });
  for (const item of items) assert.equal((await f.advance(item)).state, "checked");
  assert.equal((await f.advance(items[0])).attempts, 1);
  assert.deepEqual(seen, Array(20).fill("test:3b"));
  f.read(db => {
    const report = f.view(db);
    assert.equal(report.counts.spelling, 1);
    assert.equal(report.items.filter(i => i.suggestions.length === 0).length, 19);
    assert.equal(db.prepare("SELECT count(*) n FROM proofSuggestions").get().n, 1);
    assert.deepEqual(original(db, f.body.batchId), f.bytes);
  });
});

test("v5 reads and failed v6 migration preserve data, followed by a clean transactional upgrade", t => {
  const f = workspace(t);
  f.tx(db => db.exec(removeProofreading + "PRAGMA user_version=5; CREATE TABLE proofItems(operatorNote TEXT)"));
  assert.deepEqual(f.read(f.view), { runs: [] });
  assert.throws(() => f.tx(f.begin), /already exists/);
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(require("node:path").join(f.root, "studio/.local/import-batches/workspace.sqlite"));
  try {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 5);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_schema WHERE name='proofRuns'").get(), undefined);
    db.exec("ALTER TABLE proofItems RENAME TO operatorNotes");
  } finally { db.close(); }
  f.tx(f.begin);
  f.read(db => {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 6);
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
    assert.deepEqual(original(db, f.body.batchId), f.bytes);
  });
});
