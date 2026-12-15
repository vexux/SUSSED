const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const { fixture, pack, removeProofreading } = require("./batchFixture.cjs");
const { createServer } = require("../server/index");
const { transaction, importFile, original, MAX_BYTES } = require("../server/batchStore");
const { ledgers, directories, incoming } = require("../server/inventory");

async function api(t) {
  const f = fixture();
  t.after(f.close);
  const server = createServer(f.root);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = "http://127.0.0.1:" + server.address().port;
  const base = origin + "/api/import-batches";
  async function request(route = "", options, expected = 200) {
    const res = await fetch(base + route, options);
    const body = await res.json();
    assert.equal(res.status, expected, JSON.stringify(body).slice(0, 500));
    return body;
  }
  const send = (filename, bytes, game = "general", expected = 201) => request("?" +
    new URLSearchParams({ filename, method: "upload", target: game }), { method: "POST", body: bytes,
      headers: { origin, "Content-Type": "application/octet-stream" } }, expected);
  const change = (url, body, expected = 200) => request(url, { method: "POST", body: JSON.stringify(body),
    headers: { origin, "Content-Type": "application/json" } }, expected);
  const detail = id => request("/rows/" + id);
  const decide = (row, decision = "approved", expected = 200) => change("/rows/" + row.id + "/review",
    { token: row.token, decision, reason: "Checked this revision.", reviewer: "Editor" }, expected);
  const edit = (row, draft, metadata = row.metadata, expected = 200) => change("/rows/" + row.id + "/edit",
    { token: row.token, draft, metadata }, expected);
  return { ...f, base, origin, request, send, change, detail, decide, edit };
}

test("three 50-row uploads and a 200-row upload retain independent identity, provenance, exact bytes and progress", async t => {
  const f = await api(t);
  for (const [name, size] of [["one", 50], ["two", 50], ["three", 50], ["four", 200]]) {
    const bytes = Buffer.from("\ufeff" + JSON.stringify(pack(name, size), null, 2) + "\r\n");
    const b = await f.send(name + ".json", bytes);
    const retry = await f.send(name + ".json", bytes, "general", 200);
    assert.equal(retry.id, b.id);
    assert.equal(retry.repeated, true);
    assert.deepEqual(Buffer.from(await (await fetch(f.base + "/" + b.id + "/original")).arrayBuffer()), bytes);
    const view = await f.request("?batch=" + b.id);
    assert.equal(view.total, size);
    assert.equal(view.batches.find(x => x.id === b.id).progress.unreviewed, size);
  }
  const queue = await f.request();
  assert.equal(queue.total, 350);
  assert.equal(queue.rows.length, 25);
  const chosen = await f.detail(queue.rows[0].id);
  const sibling = await f.detail(queue.rows[1].id);
  await f.decide(chosen);
  await f.edit(sibling, { ...sibling.draft, text: "Independent edit ____." });
  const approved = await f.detail(chosen.id);
  assert.equal(approved.status, "approved");
  assert.equal(approved.revision, chosen.revision);
  await f.edit(approved, { ...approved.draft, text: "New wording ____.", id: "corrected-id" });
  const edited = await f.detail(chosen.id);
  assert.equal(edited.pointer, chosen.pointer);
  assert.equal(edited.batchId, chosen.batchId);
  assert.equal(edited.status, "stale-approval");
  assert.equal(edited.history[0].revision, chosen.revision);
  assert.equal(edited.history[0].reviewer, "Editor");
  assert.deepEqual(edited.history[0].snapshot.draft, chosen.draft);
  const originalAfterEdit = await (await fetch(f.base + "/" + chosen.batchId + "/original")).text();
  assert.deepEqual(JSON.parse(originalAfterEdit).questions[chosen.sourceIndex], chosen.draft);
  await f.decide(approved, "approved", 409);
  for (const status of ["deferred", "needs-changes", "rejected"]) {
    await f.decide(await f.detail(chosen.id), status);
    assert.equal((await f.request("?status=" + status)).total, 1);
  }
  const r = await f.send("one.json", JSON.stringify(pack("bulk", 1000)));
  assert.equal((await f.request("?batch=" + r.id + "&page=40")).rows.length, 25);
  assert.equal((await f.request()).total, 1350);
});

async function verifyDraftRoute(t, action) {
  const f = await api(t);
  const p = pack("editor", 2);
  p.questions[0].extra = { preserved: true };
  const bytes = Buffer.from("\ufeff" + JSON.stringify(p, null, 2) + "\r\n");
  const b = await f.send("editor.json", bytes);
  const [first, second] = (await f.request()).rows;
  await f.decide(await f.detail(first.id)); await f.decide(await f.detail(second.id));
  const row = await f.detail(first.id);
  const route = "/rows/" + row.id;
  const persist = (payload, status) => f.change(route + "/" + action, payload, status);
  const payload = { draft: { ...row.draft, sourceUrl: "invalid" }, metadata: {}, token: row.token };
  for (const invalid of [payload, { ...payload, draft: row.draft, metadata: { topicId: "missing-topic" } }]) {
    const report = await f.change(route + "/check", invalid);
    assert.ok(report.errors.length);
    assert.equal((await persist(invalid, 422)).error, report.errors.join("\n"));
    assert.deepEqual(await f.detail(row.id), row);
  }
  const bulk = await f.change("/bulk", { action: "topicId", value: "missing-topic", confirmed: true,
    targets: [{ id: row.id, token: row.actionToken }] });
  assert.equal(bulk.results[0].ok, false);
  assert.match(bulk.results[0].error, /Unknown General topic/);
  assert.deepEqual(await f.detail(row.id), row);
  payload.draft.sourceUrl = "https://example.com/revised";
  await persist(payload, 200);
  await persist(payload, 409);
  const after = await f.detail(row.id);
  assert.deepEqual(after.draft, payload.draft);
  assert.deepEqual(after.draft.extra, { preserved: true });
  assert.equal(after.revision, row.revision + 1);
  assert.equal(after.status, "stale-approval");
  assert.deepEqual(after.history, row.history);
  assert.equal((await f.detail(second.id)).status, "approved");
  assert.deepEqual(Buffer.from(await (await fetch(f.base + "/" + b.id + "/original")).arrayBuffer()), bytes);
}

for (const route of ["edit", "save"]) {
  test("/" + route + " validates proposed drafts without touching history, siblings or original bytes",
    t => verifyDraftRoute(t, route));
}

test("General publication readiness requires each native classification field and rejects invalid evidence", async t => {
  const f = await api(t);
  await f.send("readiness.json", JSON.stringify(pack("readiness", 1)));
  f.write(ledgers.general, { taxonomy: [
    { topicId: "space", subtopics: ["moon"] }, { topicId: "nature", subtopics: ["plants"] }
  ], classificationConventions: { questionTypes: ["identification"] } });
  const row = await f.detail((await f.request()).rows[0].id);
  const url = "/rows/" + row.id;
  const complete = { topicId: "space", subtopicId: "moon", questionType: "identification",
    underlyingClaimSummary: "The visible side of the Moon faces Earth.", repetitionReview: {
      outcome: "no-known-overlap", note: "Compared the lunar rotation claim with the published questions." } };
  const payload = metadata => ({ draft: row.draft, token: row.token, metadata });
  for (const field of ["topicId", "subtopicId", "questionType", "underlyingClaimSummary", "repetitionReview.outcome", "repetitionReview.note"]) {
    const partial = structuredClone(complete);
    if (field.startsWith("repetitionReview.")) delete partial.repetitionReview[field.split(".")[1]];
    else delete partial[field];
    const report = await f.change(url + "/check", payload(partial));
    assert.equal(report.publicationReadiness.ready, false);
    assert.ok(report.publicationReadiness.reasons.includes(field + " is required for publication."), field);
  }
  for (const [change, error] of [
    [{ topicId: "unknown" }, /Unknown General topic/], [{ subtopicId: "plants" }, /Unknown subtopic/],
    [{ questionType: "unknown" }, /Unknown question type/], [{ underlyingClaimSummary: "  " }, /underlyingClaimSummary/],
    [{ repetitionReview: { outcome: "likely" } }, /repetitionReview.outcome/],
    [{ repetitionReview: { note: "  " } }, /repetitionReview.note/], [{ repetitionReview: [] }, /must be an object/],
    [{ repetitionReview: { invented: true } }, /repetitionReview.invented/],
  ]) {
    const body = payload({ ...complete, ...change });
    assert.match((await f.change(url + "/save", body, 422)).error, error);
    assert.equal((await f.change(url + "/check", body)).publicationReadiness.ready, false);
  }
  await f.change(url + "/save", { ...payload(complete), publicationReadiness: { ready: true } }, 400);
  assert.deepEqual(await f.detail(row.id), row);
  await f.edit(row, row.draft, complete);
  const pending = await f.detail(row.id);
  assert.equal(pending.status, "unreviewed");
  assert.deepEqual(pending.publicationReadiness.reasons, ["This revision needs a current editorial approval."]);
  await f.decide(pending);
  assert.deepEqual((await f.detail(row.id)).publicationReadiness, { ready: true, reasons: [] });
  await f.decide(await f.detail(row.id), "rejected");
  assert.equal((await f.detail(row.id)).publicationReadiness.ready, false);
});

test("metadata revisions preserve original bytes, sibling approval and immutable selection history", async t => {
  const f = await api(t);
  const bytes = Buffer.from("\ufeff" + JSON.stringify(pack("revision", 2), null, 2) + "\r\n");
  const batch = await f.send("revision.json", bytes);
  const [a, b] = (await f.request()).rows;
  await f.decide(await f.detail(a.id)); await f.decide(await f.detail(b.id));
  await f.change("/bulk", { action: "select", confirmed: true, targets: (await f.request("/targets")).targets });
  const before = await f.detail(a.id), sibling = await f.detail(b.id);
  assert.equal(before.status, "approved");
  assert.equal(before.selection, "selected");
  assert.equal(before.publicationReadiness.ready, false);
  assert.equal(before.publicationReadiness.reasons.length, 6);
  const metadata = { topicId: "space", subtopicId: "moon", questionType: "identification",
    underlyingClaimSummary: "Both questions ask about the same lunar feature.",
    repetitionReview: { outcome: "flagged", note: "Adjacent claim identified during human review." } };
  await f.edit(before, before.draft, metadata);
  await f.edit(before, before.draft, metadata, 409);
  const stale = await f.detail(a.id);
  assert.equal(stale.revision, before.revision + 1);
  assert.equal(stale.status, "stale-approval");
  assert.equal(stale.selection, "outdated");
  assert.equal(stale.publicationReadiness.ready, false);
  assert.deepEqual(stale.history, before.history);
  assert.deepEqual(await f.detail(b.id), sibling);
  await f.decide(stale);
  const ready = await f.detail(a.id);
  assert.deepEqual(ready.publicationReadiness, { ready: true, reasons: [] });
  assert.equal(ready.selection, "outdated");
  assert.deepEqual(ready.history.at(-1).snapshot.metadata, metadata);
  assert.deepEqual(Buffer.from(await (await fetch(f.base + "/" + batch.id + "/original")).arrayBuffer()), bytes);
});

test("Anime publication readiness requires a reviewed existing franchise assignment", async t => {
  const f = await api(t);
  f.write(ledgers.anime, { franchises: [{ franchiseId: "moon", displayName: "Moon", aliases: [] }] });
  await f.send("assignment.json", JSON.stringify(pack("assignment", 1)), "anime");
  const id = (await f.request()).rows[0].id;
  await f.decide(await f.detail(id));
  const incomplete = await f.detail(id);
  assert.deepEqual(incomplete.publicationReadiness, { ready: false, reasons: ["franchiseId is required for publication."] });
  await f.edit(incomplete, incomplete.draft, { franchiseId: "new-franchise" }, 422);
  await f.edit(incomplete, incomplete.draft, { franchiseId: "moon" });
  await f.decide(await f.detail(id));
  const ready = await f.detail(id);
  assert.deepEqual(ready.metadata, { franchiseId: "moon" });
  assert.deepEqual(ready.publicationReadiness, { ready: true, reasons: [] });
  f.write(ledgers.anime, { franchises: [] });
  const stale = await f.detail(id);
  assert.equal(stale.status, "stale-approval");
  assert.equal(stale.publicationReadiness.ready, false);
  assert.ok(stale.publicationReadiness.reasons.includes("Unknown Anime franchise."));
});

test("workspace search, sorting, filters and explicit targets span multiple pages", async t => {
  const f = await api(t);
  const b = await f.send("large.json", JSON.stringify(pack("large", 200)));
  await f.send("anime.json", JSON.stringify(pack("anime-import", 50)), "anime");
  const q = "?game=general&search=LARGE&sort=id";
  const first = await f.request(q);
  assert.equal(first.total, 200);
  assert.equal(first.rows.length, 25);
  assert.equal(first.rows[2].questionId, "large-2");
  const last = await f.request(q + "&page=8");
  assert.equal(last.rows.at(-1).questionId, "large-199");
  const matches = await f.request("/targets" + q);
  assert.equal(matches.targets.length, 200);
  assert.equal(new Set(matches.targets.map(r => r.id)).size, 200);
  assert.deepEqual(Object.keys(matches.targets[0]).sort(), ["id", "token"]);
  const row = await f.detail(first.rows[0].id);
  await f.decide(row);
  assert.equal((await f.request("?approval=eligible&batch=" + b.id)).total, 1);
  assert.equal((await f.request("?sort=modified")).rows[0].id, row.id);
  assert.equal((await f.request("?search=" + row.id)).total, 1);
  await f.request("?sort=arbitrary", {}, 400);
  const start = performance.now();
  const { targets } = await f.request("/targets" + q);
  const listed = performance.now();
  const updates = await f.change("/bulk", { action: "category", value: "history", targets, confirmed: true });
  t.diagnostic("200 of 250 rows: matching IDs " + Math.round(listed - start) + "ms, bulk edit " + Math.round(performance.now() - listed) + "ms");
  assert.equal(updates.results.length, 200);
  assert.ok(updates.results.every(r => r.ok && r.changed));
  assert.equal((await f.detail(row.id)).status, "stale-approval");
  assert.ok(!(await f.detail((await f.request("?game=anime")).rows[0].id)).draft.category);
});

test("Anime and Bruh drafts use native game fields and taxonomy, including malformed Bruh templates", async t => {
  const f = await api(t);
  const title = await f.send("anime-editor.json", JSON.stringify(pack("anime-editor", 1)), "anime");
  f.write(ledgers.anime, { franchises: [{ franchiseId: "moon", displayName: "Moon", aliases: [] }] });
  const [a] = (await f.request("?batch=" + title.id)).rows;
  const row = await f.detail(a.id);
  await f.change("/rows/" + a.id + "/save", { token: row.token, draft: { ...row.draft, difficulty: "hard" }, metadata: { franchiseId: "moon" } });
  assert.equal((await f.detail(a.id)).metadata.franchiseId, "moon");
  const party = { formatVersion: 1, packType: "production", contentPackId: "party-editor", questions: [
    { id: "party-editor-1", prompt: "Which task suits {{player1}}?", requiredPlayers: 1, category: "ordinary-life", contentPackId: "party-editor" },
  ] };
  const bruh = await f.send("bruh-editor.json", JSON.stringify(party), "bruh");
  const [b] = (await f.request("?batch=" + bruh.id)).rows;
  const detail = await f.detail(b.id);
  const payload = { token: detail.token, draft: { ...detail.draft, requiredPlayers: 2 }, metadata: {} };
  await f.change("/rows/" + b.id + "/save", payload, 422);
  payload.draft.prompt = "Can {{player1}} teach {{player2}}?";
  await f.change("/rows/" + b.id + "/save", payload);
  const valid = await f.detail(b.id);
  assert.equal(valid.draft.requiredPlayers, 2);
  assert.equal(valid.publicationReadiness.ready, false);
  await f.edit(valid, { ...valid.draft, tags: ["unsupported"] }, {}, 422);
  await f.edit(valid, valid.draft, { franchiseId: "moon" }, 422);
  await f.decide(valid);
  const { targets } = await f.request("/targets?game=bruh");
  await f.change("/bulk", { action: "select", confirmed: true, targets });
  const request = { requestId: require("node:crypto").randomUUID(), game: "bruh", packId: "local",
    targets: (await f.request("/targets?game=bruh")).targets };
  await f.change("/generations", request, 400);
  await f.change("/generations/inspect", { ...request, game: "anime" }, 409);
  assert.deepEqual(await f.request("/generations"), []);
});

test("generation HTTP routes inspect, seal and hand off only an explicit selection with server-owned paths", async t => {
  const f = await api(t);
  assert.deepEqual(await f.request("/generations"), []);
  await f.send("source.json", JSON.stringify(pack("source", 2)));
  const row = await f.detail((await f.request()).rows[1].id);
  await f.edit(row, row.draft, { topicId: "space", subtopicId: "moon", questionType: "identification",
    underlyingClaimSummary: "Reviewed claim", repetitionReview: { outcome: "flagged", note: "See related claim" } });
  await f.decide(await f.detail(row.id));
  const { targets } = await f.request("/targets?approval=eligible");
  await f.change("/bulk", { action: "select", confirmed: true, targets });
  const request = { requestId: require("node:crypto").randomUUID(), game: "general", packId: "sealed",
    targets: (await f.request("/targets?approval=selected")).targets };
  await f.request("/generations", { method: "POST" }, 403);
  for (const extra of [{ path: "../file" }, { manifest: {} }, { approved: true }, { filename: "other" }])
    await f.change("/generations", { ...request, ...extra }, 400);
  await f.change("/generations", { ...request, targets: [{ ...request.targets[0], approved: true }] }, 400);
  const inspected = await f.change("/generations/inspect", request);
  assert.deepEqual(await f.request("/generations"), []);
  const saved = await f.change("/generations", request);
  assert.equal(saved.id, inspected.id);
  assert.deepEqual(saved.manifest, inspected.manifest);
  assert.deepEqual(saved.manifest.members.map(m => m.sourceIndex), [1]);
  assert.deepEqual(await f.change("/generations", request), saved);
  const route = "/generations/" + saved.id;
  assert.deepEqual(await f.request(route), saved);
  await f.change(route + "/handoff", { path: "other" }, 400);
  await f.change(route + "/handoff?approved=true", {}, 400);
  const transfer = await f.change(route + "/handoff", {});
  assert.deepEqual(await f.change(route + "/handoff", {}), transfer);
  const draft = await (await fetch(f.origin + "/api/drafts/" + transfer.draftId)).json();
  assert.equal(draft.generated, true);
  assert.equal(draft.target, "general");
  assert.equal(draft.candidateHash, saved.manifest.candidateSha256);
  assert.equal(draft.metadataHash, saved.manifest.sidecarSha256);
  assert.deepEqual(draft.history, []);
});

test("bulk commands enforce explicit current targets, duplicate policy, partial outcomes and history", async t => {
  const f = await api(t);
  const p = pack("bulk-review", 8);
  p.questions[2].sourceUrl = "bad";
  p.questions[3].text = "Question about general 0 ____."; // Published prompt.
  p.questions[4].text = p.questions[5].text;
  p.questions[6].id = "anime-0";
  p.questions[7].unknown = true; // Native warning.
  await f.send("bulk-review.json", JSON.stringify(p));
  const peer = pack("peer", 1); peer.questions[0].text = p.questions[1].text;
  await f.send("peer.json", JSON.stringify(peer), "anime");
  const targets = async () => (await f.request("/targets?game=general")).targets;
  const initial = await targets();
  const command = (targets, action = "approved") => ({ action, targets, confirmed: true, reviewer: "Editor", reason: "Reviewed questions" });
  await f.change("/bulk", command([]), 400);
  await f.change("/bulk", { ...command(initial), confirmed: false }, 400);
  await f.change("/bulk", { ...command(initial), status: "approved" }, 400);
  await f.change("/bulk", command([initial[0], initial[0]]), 400);
  const result = await f.change("/bulk", command(initial));
  assert.deepEqual(result.results.map(r => r.ok), [true, false, false, false, false, false, false, false]);
  assert.match(result.results[1].error, /individually/);
  assert.match(result.results[3].error, /individually/);
  assert.equal((await f.detail(initial[0].id)).history.length, 1);
  assert.equal((await f.request("?status=unreviewed")).total, 8);
  const mixed = await f.change("/bulk", command(initial.slice(0, 2), "rejected"));
  assert.deepEqual(mixed.results.map(r => r.ok), [false, true]);
  const pending = await f.change("/bulk", command((await targets()).slice(0, 2), "unreviewed"));
  assert.ok(pending.results.every(r => r.ok));
  const history = (await f.detail(initial[1].id)).history;
  assert.deepEqual(history.map(r => r.decision), ["rejected", "unreviewed"]);
  assert.ok(history.every(r => r.revision === 1 && r.binding && r.snapshot));
});

test("bulk tags, category and taxonomy merge per question and roll back storage failures", async t => {
  const f = await api(t);
  const p = pack("labels", 3); p.questions[0].tags = ["original"]; p.questions[0].custom = "kept";
  await f.send("labels.json", JSON.stringify(p));
  await f.send("mixed-anime.json", JSON.stringify(pack("other-anime", 1)), "anime");
  const targets = async game => (await f.request("/targets?game=" + game)).targets;
  const general = await targets("general"), anime = await targets("anime");
  await f.decide(await f.detail(general[0].id));
  await f.decide(await f.detail(general[2].id));
  const apply = (action, targets, value, expected = 200) => f.change("/bulk", { confirmed: true, action, targets, value }, expected);
  const category = await apply("category", (await targets("general")).slice(0, 2), "history");
  assert.ok(category.results.every(r => r.ok));
  const tags = await apply("tag", (await targets("general")).slice(0, 2), "new-tag");
  assert.ok(tags.results.every(r => r.ok));
  const taxonomy = await apply("topicId", [(await targets("general"))[0], anime[0]], "space");
  assert.deepEqual(taxonomy.results.map(r => r.ok), [true, false]);
  const changed = await f.detail(general[0].id);
  assert.deepEqual(changed.draft.tags, ["original", "new-tag"]);
  assert.equal(changed.draft.category, "history");
  assert.equal(changed.draft.custom, "kept");
  assert.equal(changed.metadata.topicId, "space");
  assert.equal(changed.status, "stale-approval");
  assert.equal((await f.detail(general[2].id)).status, "approved");
  const before = await targets("general");
  transaction(f.root, true, db => db.exec("CREATE TRIGGER fail_edit BEFORE UPDATE ON rows WHEN OLD.sourceIndex=1 BEGIN SELECT RAISE(ABORT,'fixture storage failure'); END"));
  await apply("category", before, "failed-change", 503);
  assert.deepEqual(await targets("general"), before);
  assert.equal((await f.detail(general[0].id)).draft.category, "history");
});

test("approved selection persists exact approval and provenance and never revives after reapproval", async t => {
  const f = await api(t);
  const batch = await f.send("selection.json", JSON.stringify(pack("selection", 2)));
  const targets = async () => (await f.request("/targets")).targets;
  const [a, b] = await targets();
  await f.decide(await f.detail(a.id));
  const select = (action, targets) => f.change("/bulk", { action, targets, confirmed: true });
  const prior = await targets();
  assert.deepEqual((await select("select", prior)).results.map(r => r.ok), [true, false]);
  assert.equal((await select("remove", [prior[0]])).results[0].ok, false);
  const q = await f.request("?approval=selected");
  assert.equal(q.selectedCount, 1); assert.equal(q.rows[0].id, a.id);
  assert.equal(q.rows[0].batchId, batch.id); assert.equal(q.rows[0].sourceIndex, 0);
  const processCheck = spawnSync(process.execPath, ["-e",
    "const {transaction}=require(process.argv[1]);const {analyse}=require(process.argv[2]);" +
    "console.log(transaction(process.argv[3],false,db=>analyse(db,process.argv[3]).rows.find(r=>r.selection==='selected').id))",
    require.resolve("../server/batchStore"), require.resolve("../server/batchValidation"), f.root], { encoding: "utf8" });
  assert.equal(processCheck.status, 0, processCheck.stderr); assert.equal(processCheck.stdout.trim(), a.id);
  const originalApproval = await f.detail(a.id);
  await f.decide(originalApproval);
  const renewed = await f.detail(a.id);
  assert.equal(renewed.revision, originalApproval.revision);
  assert.notEqual(renewed.approvalSequence, originalApproval.approvalSequence);
  assert.equal(renewed.eligible, true);
  assert.equal(renewed.selection, "outdated");
  assert.equal((await select("select", [(await targets())[0]])).results[0].ok, true);
  const row = await f.detail(a.id);
  await f.edit(row, { ...row.draft, text: "Revised selection ____." });
  assert.equal((await f.request("?approval=selected")).total, 0);
  assert.equal((await f.request("?approval=outdated")).rows[0].id, a.id);
  await f.decide(await f.detail(a.id));
  assert.equal((await f.request("?approval=selected")).total, 0);
  assert.equal((await select("select", [(await targets())[0]])).results[0].ok, true);
  assert.equal((await select("remove", [(await targets())[0]])).results[0].ok, true);
  assert.equal((await f.request()).selectedCount, 0);
  assert.equal((await f.detail(b.id)).history.length, 0);
  const fresh = await f.detail(a.id);
  await select("select", [{ id: a.id, token: fresh.actionToken }]);
  const incoming = pack("another-selection", 1);
  incoming.questions[0].text = fresh.draft.text;
  await f.send("another-selection.json", JSON.stringify(incoming));
  const withMatch = await f.detail(a.id);
  assert.equal(withMatch.status, "stale-approval");
  assert.equal(withMatch.selection, "outdated");
  assert.equal((await f.request("?approval=selected")).total, 0);
});

test("simultaneous import retries, conflicting row edits and independent sibling reviews", async t => {
  const f = await api(t);
  const contents = JSON.stringify(pack("parallel", 2));
  const upload = () => fetch(f.base + "?filename=parallel.json&method=upload&target=general", {
    method: "POST", headers: { origin: f.origin, "Content-Type": "application/octet-stream" }, body: contents,
  });
  const responses = await Promise.all([upload(), upload()]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 201]);
  const [first, retry] = await Promise.all(responses.map(r => r.json()));
  assert.equal(first.id, retry.id);
  const queue = await f.request();
  assert.equal(queue.batches.length, 1);
  assert.equal(queue.total, 2);
  const [a, b] = await Promise.all(queue.rows.map(row => f.detail(row.id)));
  const submit = text => fetch(f.base + "/rows/" + a.id + "/edit", {
    method: "POST", headers: { origin: f.origin, "Content-Type": "application/json" },
    body: JSON.stringify({ token: a.token, draft: { ...a.draft, text }, metadata: {} }),
  });
  const texts = ["First edit ____.", "Second edit ____."];
  const edits = await Promise.all(texts.map(submit));
  assert.deepEqual(edits.map(r => r.status).sort(), [200, 409]);
  await Promise.all(edits.map(r => r.json()));
  const winner = await f.detail(a.id);
  assert.equal(winner.revision, a.revision + 1);
  assert.equal(winner.draft.text, texts[edits.findIndex(r => r.status === 200)]);
  await Promise.all([f.decide(winner), f.decide(b)]);
  const reviewed = await f.request("?status=approved");
  assert.equal(reviewed.total, 2);
  assert.equal(reviewed.batches[0].revision, 4);
});

test("incoming, published and native duplicate evidence invalidates only affected approvals", async t => {
  const f = await api(t);
  const first = pack("first", 2);
  const b = await f.send("first.json", JSON.stringify(first));
  const [a, sibling] = (await f.request()).rows;
  await f.decide(await f.detail(a.id));
  await f.decide(await f.detail(sibling.id));
  const conflict = pack("second", 4);
  conflict.questions[0].id = first.questions[0].id;
  conflict.questions[1].id = "anime-0";
  conflict.questions[2].text = first.questions[0].text.toUpperCase();
  conflict.questions[3].id = conflict.questions[2].id;
  await f.send("second.json", JSON.stringify(conflict), "anime");
  const stale = await f.detail(a.id);
  assert.equal(stale.status, "stale-approval");
  assert.deepEqual(stale.duplicates.map(m => m.kind), ["id", "text"]);
  assert.equal((await f.detail(sibling.id)).status, "approved");
  await f.decide(stale, "approved", 409);
  assert.equal((await f.request("?game=anime&duplicates=yes&validation=invalid")).total, 4);
  assert.equal((await f.request("?batch=" + b.id + "&status=stale-approval")).total, 1);
});

test("external text matches require an explicit evidence-bound acknowledgement, while ID and same-batch matches block", async t => {
  const f = await api(t);
  const p = pack("policy", 6);
  p.questions[0].text = "QUESTION ABOUT GENERAL 0 ____.";
  p.questions[0].correctCompletion = "Different from the published answer";
  p.questions[2].text = p.questions[3].text.toUpperCase();
  p.questions[2].correctCompletion = "Different within this batch";
  p.questions[4].id = "anime-0";
  const before = await f.send("policy.json", JSON.stringify(p));
  const other = pack("peer", 1);
  other.questions[0].text = p.questions[1].text;
  other.questions[0].correctCompletion = "Different across batches";
  await f.send("peer.json", JSON.stringify(other));
  const rows = (await f.request("?batch=" + before.id)).rows;
  const approve = (r, ack, code) => f.change("/rows/" + r.id + "/review", {
    token: r.token, decision: "approved", reviewer: "Editor", reason: "Editorial review complete.", duplicateAcknowledgement: ack,
  }, code);
  const ack = { acknowledged: true, reason: "Different audience and question context." };
  for (const r of rows.slice(0, 2)) {
    const row = await f.detail(r.id);
    assert.equal(row.requiresDuplicateAcknowledgement, true);
    assert.equal(row.errors.length, 0);
    await f.decide(row, "approved", 409);
    await approve(row, { ...ack, acknowledged: false }, 409);
    await approve(row, { ...ack, reason: "  " }, 409);
    await approve(row, ack, 200);
    const recorded = await f.detail(r.id);
    assert.equal(recorded.status, "approved");
    assert.equal(recorded.history[0].duplicateAcknowledgement, ack.reason);
    assert.deepEqual(recorded.history[0].snapshot.duplicates, row.duplicates);
  }
  for (const r of rows.slice(2, 5)) {
    const row = await f.detail(r.id);
    assert.ok(row.errors.some(e => e.includes("Resolve duplicate")));
    await f.decide(row, "approved", 409);
    await approve(row, ack, 400);
    await f.decide(row, "deferred");
  }
  other.questions[0].id = "another-peer";
  await f.send("another.json", JSON.stringify(other));
  assert.equal((await f.detail(rows[1].id)).status, "stale-approval");
  assert.equal((await f.detail(rows[0].id)).status, "approved");
  const b = { formatVersion: 1, contentPackId: "bruh-policy", packType: "production", questions: [
    { id: "new-bruh", prompt: "Where is {{player1}}?", requiredPlayers: 1, category: "friend-roasts", contentPackId: "bruh-policy" },
  ] };
  const imported = await f.send("bruh.json", JSON.stringify(b), "bruh");
  const bruh = await f.detail((await f.request("?batch=" + imported.id)).rows[0].id);
  await f.decide(bruh, "approved", 409);
  await approve(bruh, ack, 200);
});

test("v1 migration preserves the original and review history, and flags legacy approvals needing acknowledgement", async t => {
  const f = await api(t);
  const p = pack("legacy", 2);
  p.questions[1].text = "Question about general 0 ____.";
  const bytes = JSON.stringify(p);
  const b = await f.send("legacy.json", bytes);
  const [clean, matched] = await Promise.all((await f.request()).rows.map(r => f.detail(r.id)));
  await f.decide(clean);
  const oldClean = (await f.detail(clean.id)).history[0];
  const db = new DatabaseSync(path.join(f.root, "studio/.local/import-batches/workspace.sqlite"));
  try {
    db.exec(removeProofreading + "DROP TABLE handoffs; DROP TABLE generations; DROP TABLE approvedSelection; ALTER TABLE rows DROP COLUMN modifiedAt; ALTER TABLE reviews DROP COLUMN duplicateAcknowledgement; PRAGMA user_version=1");
    db.prepare("INSERT INTO reviews(rowId,revision,binding,decision,reviewer,reason,at,snapshot) VALUES(?,?,?,?,?,?,?,?)")
      .run(matched.id, matched.revision, matched.binding, "approved", "Legacy editor", "Prior decision", "2026-01-01", '{"legacy":true}');
  } finally { db.close(); }
  const legacy = await f.detail(matched.id);
  assert.equal(transaction(f.root, false, db => db.prepare("PRAGMA user_version").get().user_version), 1);
  assert.equal(legacy.status, "stale-approval");
  assert.equal(legacy.history.length, 1);
  assert.deepEqual(legacy.history[0].snapshot, { legacy: true });
  assert.equal(legacy.history[0].reason, "Prior decision");
  assert.equal(legacy.history[0].duplicateAcknowledgement, null);
  const untouched = await f.detail(clean.id);
  assert.equal(untouched.status, "approved");
  assert.deepEqual(untouched.history[0], oldClean);
  assert.equal(await (await fetch(f.base + "/" + b.id + "/original")).text(), bytes);
  transaction(f.root, true, () => {});
  assert.deepEqual(await f.detail(matched.id), legacy);
});

test("v2 upgrade preserves review tokens and bytes, and a failed v3 migration rolls back its DDL", async t => {
  const f = await api(t);
  const bytes = JSON.stringify(pack("upgrade", 1));
  const batch = await f.send("upgrade.json", bytes);
  const id = (await f.request()).rows[0].id;
  await f.decide(await f.detail(id));
  const before = await f.detail(id);
  const file = path.join(f.root, "studio/.local/import-batches/workspace.sqlite");
  const previous = new DatabaseSync(file);
  try {
    previous.exec(removeProofreading + "DROP TABLE handoffs; DROP TABLE generations; DROP TABLE approvedSelection; ALTER TABLE rows DROP COLUMN modifiedAt; PRAGMA user_version=2");
    previous.exec("CREATE TABLE approvedSelection(operatorNote TEXT); INSERT INTO approvedSelection VALUES('keep me')");
  } finally { previous.close(); }
  assert.throws(() => transaction(f.root, true, () => {}), /already exists/);
  const repair = new DatabaseSync(file);
  try {
    assert.equal(repair.prepare("PRAGMA user_version").get().user_version, 2);
    assert.equal(repair.prepare("SELECT operatorNote FROM approvedSelection").get().operatorNote, "keep me");
    assert.ok(!repair.prepare("PRAGMA table_info(rows)").all().some(c => c.name === "modifiedAt"));
    repair.exec("ALTER TABLE approvedSelection RENAME TO fixtureNote");
  } finally { repair.close(); }
  const after = await f.detail(id);
  assert.equal(after.token, before.token); assert.deepEqual(after.history, before.history);
  assert.equal(after.eligible, true); assert.equal(after.selection, "none");
  assert.equal(await (await fetch(f.base + "/" + batch.id + "/original")).text(), bytes);
  transaction(f.root, true, db => {
    assert.throws(() => db.prepare("INSERT INTO approvedSelection VALUES(?,?,1)").run(id, 9000), /FOREIGN KEY/);
  });
});

test("schema initialization, repeated opens, foreign keys and unsupported versions", t => {
  const f = fixture(); t.after(f.close);
  assert.throws(() => transaction(f.root, false, () => {}), /does not exist/);
  assert.equal(fs.existsSync(path.join(f.root, "studio/.local")), false);
  for (const write of [true, true, false]) transaction(f.root, write, db => {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 6);
    assert.equal(db.prepare("PRAGMA foreign_keys").get().foreign_keys, 1);
    if (!write) {
      assert.throws(() => db.exec("INSERT INTO originals VALUES('absent',X'00')"), /readonly/);
      return;
    }
    assert.throws(() => db.exec("INSERT INTO originals VALUES('absent',X'00')"), /FOREIGN KEY constraint/);
    assert.throws(() => db.exec("INSERT INTO rows(id,batchId,sourceIndex,draft) VALUES('x','absent',0,'null')"), /FOREIGN KEY constraint/);
    assert.throws(() => db.exec("INSERT INTO reviews(rowId,revision,binding,decision,reviewer,reason,at,snapshot) VALUES('absent',1,'x','deferred','a','b','c','{}')"), /FOREIGN KEY constraint/);
    assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  });
  const file = path.join(f.root, "studio/.local/import-batches/workspace.sqlite");
  for (const version of [99, 0]) {
    const setup = new DatabaseSync(file);
    setup.exec("PRAGMA user_version=" + version); setup.close();
    assert.throws(() => transaction(f.root, true, () => assert.fail("unexpected operation")), /workspace version|Unversioned nonempty/);
    const check = new DatabaseSync(file);
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, version);
    check.close();
  }
});

test("migration refuses orphaned v1 records without rewriting or discarding them", t => {
  const f = fixture(); t.after(f.close);
  transaction(f.root, true, () => {});
  const file = path.join(f.root, "studio/.local/import-batches/workspace.sqlite");
  const prior = new DatabaseSync(file);
  try {
    prior.exec("PRAGMA foreign_keys=OFF; DROP TABLE approvedSelection; ALTER TABLE rows DROP COLUMN modifiedAt; ALTER TABLE reviews DROP COLUMN duplicateAcknowledgement; PRAGMA user_version=1");
    prior.exec("INSERT INTO originals VALUES('missing-batch',X'00FF')");
  } finally { prior.close(); }
  assert.throws(() => transaction(f.root, true, () => assert.fail("unexpected operation")), /orphan records/);
  const check = new DatabaseSync(file);
  try {
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, 1);
    assert.equal(check.prepare("SELECT hex(bytes) AS bytes FROM originals").get().bytes, "00FF");
    assert.equal(check.prepare("PRAGMA table_info(reviews)").all().some(c => c.name === "duplicateAcknowledgement"), false);
  } finally { check.close(); }
});

test("shared context and referenced taxonomy revisions stale the affected reviews", async t => {
  const f = await api(t);
  const b = await f.send("facts.json", JSON.stringify(pack("facts", 2)));
  const [r, s] = (await f.request()).rows;
  const item = await f.detail(r.id);
  await f.edit(item, item.draft, { topicId: "space", subtopicId: "moon" });
  await f.decide(await f.detail(r.id)); await f.decide(await f.detail(s.id));
  f.write(ledgers.general, { taxonomy: [{ topicId: "space", definition: "Revised definition", subtopics: ["moon"] }],
    classificationConventions: { questionTypes: [] } });
  assert.equal((await f.detail(r.id)).status, "stale-approval");
  assert.equal((await f.detail(s.id)).status, "approved");
  const batch = (await f.request()).batches[0];
  await f.change("/" + b.id + "/context", { revision: batch.revision, target: "anime", note: "Anime review" });
  assert.equal((await f.detail(s.id)).status, "stale-approval");
  assert.ok((await f.detail(r.id)).errors.length);
  await f.change("/" + b.id + "/context", { revision: batch.revision, target: "general", note: "" }, 409);
  await f.decide(await f.detail(s.id));
  const latest = (await f.request()).batches[0];
  await f.change("/" + b.id + "/context", { revision: latest.revision, target: "anime", note: "Recheck license." });
  assert.equal((await f.detail(s.id)).status, "stale-approval");
});

test("mixed validity and file-level errors retain evidence without suppressing healthy siblings", async t => {
  const f = await api(t);
  const p = pack("mixed", 1);
  p.questions.push(null, { id: p.questions[0].id + "-broken" });
  const b = await f.send("mixed.json", JSON.stringify(p), "unassigned");
  const q = await f.request();
  assert.equal(q.total, 3);
  assert.equal(new Set(q.rows.map(x => x.id)).size, 3);
  await f.change("/" + b.id + "/context", { revision: 1, target: "general", note: "" });
  assert.equal((await f.request("?validation=valid")).total, 1);
  assert.equal((await f.request("?validation=invalid")).total, 2);
  await f.decide(await f.detail(q.rows[0].id));
  for (const source of ["{", Buffer.from([255]), '{"manifestVersion":1,"entries":[]}']) {
    const result = await f.send("problem.json", source);
    assert.ok(result.issue);
    assert.equal((await f.request("?batch=" + result.id)).total, 0);
  }
  const bruh = { formatVersion: 1, contentPackId: "party-new", packType: "production", questions: [
    { id: "unique", prompt: "How is {{player1}}?", requiredPlayers: 1, category: "ordinary-life", contentPackId: "party-new" },
    { id: "second", prompt: "Where is {{player1}}?", requiredPlayers: 2, category: "ordinary-life", contentPackId: "party-new" },
  ] };
  await f.send("party.json", JSON.stringify(bruh), "unassigned");
  assert.equal((await f.request("?game=bruh&validation=valid")).total, 1);
  const bad = await f.detail((await f.request("?game=bruh&validation=invalid")).rows[0].id);
  assert.ok(bad.errors.some(e => e.includes("placeholder")));
  assert.equal(bad.duplicates[0].kind, "text");
});

test("a process exit during import exposes no partial rows and retry recovers exact original", t => {
  const f = fixture(); t.after(f.close);
  transaction(f.root, true, () => {});
  const script = [
    "const {transaction, importFile}=require(process.argv[1]);",
    "transaction(process.argv[2], true, db => {",
    "db.function('interrupt', () => process.exit(73));",
    "db.exec(\"CREATE TEMP TRIGGER interrupt_import AFTER INSERT ON rows WHEN NEW.sourceIndex=1 BEGIN SELECT interrupt(); END\");",
    "importFile(db, Buffer.from(process.argv[3]), 'crash.json', 'upload','general'); });",
  ].join("\n");
  const data = JSON.stringify(pack("crash", 3));
  const crash = spawnSync(process.execPath, ["-e", script, require.resolve("../server/batchStore"), f.root, data]);
  assert.equal(crash.status, 73, String(crash.stderr));
  const id = transaction(f.root, true, db => {
    for (const table of ["originals", "rows", "batches"]) assert.equal(db.prepare("SELECT count(*) AS n FROM " + table).get().n, 0);
    return importFile(db, Buffer.from(data), "crash.json", "upload", "general").id;
  });
  transaction(f.root, false, db => {
    assert.equal(original(db, id).toString(), data);
    assert.equal(db.prepare("SELECT count(*) AS n FROM rows WHERE batchId=?").get(id).n, 3);
  });
  const restarted = spawnSync(process.execPath, ["-e", [
    "const {transaction,original}=require(process.argv[1]);",
    "transaction(process.argv[2],false,db=>console.log(JSON.stringify({",
    "ids:db.prepare('SELECT id FROM rows ORDER BY sourceIndex').all().map(r=>r.id),",
    "original:original(db,process.argv[3]).toString()})));",
  ].join("\n"), require.resolve("../server/batchStore"), f.root, id], { encoding: "utf8" });
  assert.equal(restarted.status, 0, restarted.stderr);
  const restored = JSON.parse(restarted.stdout);
  const ids = transaction(f.root, false, db => db.prepare("SELECT id FROM rows ORDER BY sourceIndex").all().map(r => r.id));
  assert.deepEqual(restored, { ids, original: data });
});

test("private workspace permissions protect fresh and existing data", t => {
  const f = fixture(); t.after(f.close);
  const bytes = Buffer.from(JSON.stringify(pack("private", 1)));
  const id = transaction(f.root, true, db => importFile(db, bytes, "private.json", "upload", "general").id);
  const dir = path.join(f.root, "studio/.local/import-batches");
  const file = path.join(dir, "workspace.sqlite");
  if (process.platform === "win32") {
    const shell = path.join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
    for (const name of [file, dir]) {
      const acl = action => {
        const result = spawnSync(shell, ["-NoProfile", "-NonInteractive", "-Command", [
          "$ErrorActionPreference='Stop'; $item=Get-Item -LiteralPath $env:BATCH_FIXTURE_PATH;",
          "$acl=$item.GetAccessControl([Security.AccessControl.AccessControlSections]::Access);",
          "$sid=[Security.Principal.SecurityIdentifier]::new('S-1-1-0');",
          "$rule=[Security.AccessControl.FileSystemAccessRule]::new($sid,'Read','Allow');",
          action, "$item.SetAccessControl($acl)",
        ].join(" ")], { env: { ...process.env, BATCH_FIXTURE_PATH: name }, encoding: "utf8" });
        assert.equal(result.status, 0, result.stderr);
      };
      acl("$acl.AddAccessRule($rule);");
      assert.throws(() => transaction(f.root, false, () => {}), /private batch workspace/);
      acl("$acl.RemoveAccessRuleSpecific($rule);");
    }
  } else {
    const mode = name => fs.statSync(name).mode & 0o777;
    assert.equal(mode(dir), 0o700);
    assert.equal(mode(file), 0o600);
    fs.chmodSync(dir, 0o775); fs.chmodSync(file, 0o664);
    transaction(f.root, false, () => {});
    assert.equal(mode(dir), 0o700);
    assert.equal(mode(file), 0o600);
  }
  assert.deepEqual(transaction(f.root, false, db => original(db, id)), bytes);
});

test("refuses linked workspace paths and a hard-linked database", t => {
  const f = fixture(); t.after(f.close);
  const storage = path.join(f.root, "studio", ".local");
  const external = path.join(f.root, "private");
  fs.mkdirSync(external);
  fs.symlinkSync(external, storage, process.platform === "win32" ? "junction" : "dir");
  assert.throws(() => transaction(f.root, false, () => {}), /Unsafe batch workspace directory/);
  assert.deepEqual(fs.readdirSync(external), []);
  fs.unlinkSync(storage);
  transaction(f.root, true, () => {});
  fs.linkSync(path.join(storage, "import-batches", "workspace.sqlite"), path.join(external, "copy"));
  assert.throws(() => transaction(f.root, false, () => {}), /Unsafe batch workspace file/);
});

test("batch endpoints enforce local origin, containment, size, exact contracts and the publication boundary", async t => {
  const f = await api(t);
  const protectedPaths = [ledgers.general, ledgers.anime, directories.general + "/fixture.json",
    directories.anime + "/fixture.json", directories.bruh + "/fixture.json", incoming + "/sentinel.json",
    "server/games/fact-or-cap/.publication-recovery/transaction.json"];
  for (const p of protectedPaths.slice(-2)) f.write(p, { sentinel: true });
  const before = protectedPaths.map(p => fs.readFileSync(path.join(f.root, p)));
  const data = JSON.stringify(pack("test", 1));
  await f.send("../test.json", data, "general", 400);
  await f.send("big.json", Buffer.alloc(MAX_BYTES + 1), "general", 413);
  await f.request("", { method: "POST" }, 403);
  await f.request("", { method: "POST", headers: { origin: "http://untrusted.test" } }, 403);
  const hostResponse = await new Promise((resolve, reject) => {
    http.get(f.base, { headers: { Host: "untrusted.test" } }, res => {
      res.resume();
      resolve(res.statusCode);
    }).on("error", reject);
  });
  assert.equal(hostResponse, 403);
  await f.request("", { method: "POST", headers: { origin: f.origin } }, 415);
  await f.request("?path=secret", {}, 400);
  await f.send("safe.json", data);
  const row = (await f.request()).rows[0];
  await f.change("/rows/" + row.id + "/review", { decision: "approved" }, 400);
  await f.request("/rows/" + row.id + "/publish", { method: "POST" }, 404);
  const detail = await f.detail(row.id);
  await f.change("/rows/" + row.id + "/save", { token: detail.token, draft: { ...detail.draft, difficulty: "easy" }, metadata: {} });
  await f.decide(await f.detail(row.id));
  const { targets } = await f.request("/targets?approval=eligible");
  await f.change("/bulk", { action: "select", confirmed: true, targets });
  await f.change("/bulk", { action: "publish", confirmed: true, targets }, 400);
  await f.request("/bulk", { method: "POST", headers: { origin: "https://untrusted.test" } }, 403);
  assert.deepEqual(before, protectedPaths.map(p => fs.readFileSync(path.join(f.root, p))));
  assert.equal(Object.keys(require.cache).some(p => /(?:publicationBridge|publicationTransaction|promotionGit|contentPublication)\.js$/u.test(p)), false);
});

test("queue facets, status counts and named targets agree before pagination", async t => {
  const f = await api(t);
  const data = pack("facets", 64);
  for (const [i,q] of data.questions.entries()) if (i % 2) q.category = "space";
  await f.send("science.json", JSON.stringify(data));
  const query = "?game=general&category=space&pack=facets&sort=id&readiness=blocked";
  const first = await f.request(query), last = await f.request(query + "&page=2");
  assert.equal(first.total,32);
  assert.equal(last.rows.length,7);
  assert.deepEqual(first.categories,["space"]);
  const rows = first.rows.concat(last.rows);
  const {targets,labels,matchHash} = await f.request("/targets"+query);
  assert.equal(first.matchHash, matchHash);
  assert.equal(last.matchHash, matchHash);
  assert.deepEqual(targets,rows.map(({id, token})=>({id,token})));
  assert.deepEqual(labels.map(l=>l.questionId), rows.map(r=>r.questionId));
  assert.equal((await f.request("?missingCategory=yes")).total,32);
  assert.equal((await f.request("?readiness=ready")).total,0);
  const summary = await f.request("?summary=overview");
  assert.deepEqual(summary.runs,[]);
  assert.equal(summary.totals.invalid,0);
  assert.equal(summary.batches[0].progress.unreviewed,64);
  const edited = await f.detail(rows.at(-1).id);
  await f.change("/rows/" + edited.id + "/save", {
    token: edited.token, draft: { ...edited.draft, text: "Updated question ____?" }, metadata: {},
  });
  const changed = await f.request("/targets"+query);
  assert.equal(changed.targets.length, targets.length);
  assert.notEqual(changed.matchHash, matchHash);
  for(const q of ["readiness=no","category=x&category=y","missingCategory=no","pack=unknown","summary=overview&game=general"])
    await f.request("?"+q,{},400);
});
