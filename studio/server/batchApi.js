const { transaction, importFile, original, targets, MAX_BYTES, fail } = require("./batchStore");
const { analyse } = require("./batchValidation");

const { queue, queryKeys } = require("./batchQueue");
const { bulkOperation } = require("./batchBulk");
const { generateCandidate, inspectSelection, listGenerations, loadGeneration } = require("./candidateGeneration");
const { handoff } = require("./generationHandoff");
const proof = require("./ai/proofRuns");
const { localAI } = require("./ai/api");

function describe({ id, requestId, createdAt, manifest }) {
  return { id, requestId, createdAt, manifest };
}

const base = "/api/import-batches";
const { uuid, record, fields, saveDraft, recordReview } = require("./batchWrites");
function rowOperation(db, repository, id, action, body) {
  const { rows, batches } = analyse(db, repository, id);
  const row = rows.find(r => r.id === id);
  if (!row) fail("Unknown question.", 404);
  if (!action) {
    const history = db.prepare("SELECT * FROM reviews WHERE rowId=? ORDER BY sequence").all(id);
    const parent = batches.find(b => b.id === row.batchId);
    const related = new Set(row.duplicates.flatMap(group => group.matches.map(m => m.batchId)));
    const sources = Object.fromEntries(batches.filter(b => related.has(b.id)).map(b => [b.id,b.filename]));
    return { ...row, parent: { filename: parent.filename, note: parent.note }, sources, history: history.map(entry => ({ ...entry, duplicateAcknowledgement: entry.duplicateAcknowledgement ?? null,
      snapshot: JSON.parse(entry.snapshot) })) };
  }
  const editing = ["edit", "check", "save"].includes(action);
  if (editing) {
    fields(body, ["token", "draft", "metadata"]);
    if (!record(body.metadata) || Object.keys(body.metadata).length > 12) fail("Expected an editorial metadata object.");
  } else {
    const names = ["token", "decision", "reviewer", "reason"];
    if (body?.decision === "approved" && row.requiresDuplicateAcknowledgement && body.duplicateAcknowledgement !== undefined)
      names.push("duplicateAcknowledgement");
    fields(body, names);
  }
  if (body.token !== row.token) fail("Question or review evidence changed. Reload this question.", 409);
  if (editing) {
    const candidate = analyse(db, repository, id, new Map([[id, body]])).rows.find(r => r.id === id);
    if (action === "check") return { errors: candidate.draftErrors, approvalErrors: candidate.errors,
      warnings: candidate.warnings, publicationReadiness: candidate.publicationReadiness };
    return saveDraft(db, row, candidate);
  }
  return recordReview(db, row, batches.find(b => b.id === row.batchId), body);
}
function updateContext(db, id, body) {
  fields(body, ["revision", "target", "note"]);
  const b = db.prepare("SELECT * FROM batches WHERE id=?").get(id);
  if (!b) fail("Unknown batch.", 404);
  if (body.revision !== b.revision) fail("Batch changed. Refresh the queue.", 409);
  if (!targets.includes(body.target) || (body.target === "bruh") !== Object.hasOwn(JSON.parse(b.header), "packType") ||
      typeof body.note !== "string" || body.note.length > 2000) fail("Invalid batch target or shared note.");
  if (body.target !== b.target || body.note !== b.note)
    db.prepare("UPDATE batches SET target=?,note=?,revision=revision+1,contextRevision=contextRevision+1 WHERE id=?")
      .run(body.target, body.note, id);
  return { id };
}

async function bytes(req, limit) {
  if (Number(req.headers["content-length"]) > limit) fail("Request exceeds the size limit.", 413);
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > limit) fail("Request exceeds the size limit.", 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function batchApi(repository, req, res, reply, ai = localAI) {
  try {
    const [pathname, search = ""] = req.url.split("?");
    const query = new URLSearchParams(search);
    const parts = pathname.slice(base.length).split("/").slice(1);
    const list = pathname === base;
    const matches = pathname === base + "/targets";
    const bulk = pathname === base + "/bulk";
    const generations = pathname === base + "/generations";
    const inspect = pathname === base + "/generations/inspect";
    const proofreading = /^\/api\/import-batches\/proofreading(?:\/(step|decision))?$/.exec(pathname);
    const generation = /^\/api\/import-batches\/generations\/([a-f0-9]{64})(\/handoff)?$/.exec(pathname);
    const isOriginal = parts.length === 2 && uuid.test(parts[0]) && parts[1] === "original";
    const context = parts.length === 2 && uuid.test(parts[0]) && parts[1] === "context";
    const row = parts[0] === "rows" && uuid.test(parts[1]) &&
      (parts.length === 2 || (parts.length === 3 && ["edit", "review", "check", "save"].includes(parts[2])));
    if (!bulk && !matches && !list && !isOriginal && !context && !row && !generations && !inspect && !generation && !proofreading)
      fail("Unknown batch resource.", 404);
    if (req.method === "GET") {
      if (proofreading && !proofreading[1]) {
        queryKeys(query, ["batch", "run"]);
        return reply(200, transaction(repository, false, db =>
          proof.report(db, repository, query.get("batch"), query.get("run"))));
      }
      if (!list && !matches) queryKeys(query, []);
      if (generations) return reply(200, listGenerations(repository));
      if (generation && !generation[2]) return reply(200, describe(loadGeneration(repository, generation[1])));
      if (isOriginal) {
        const buffer = transaction(repository, false, db => original(db, parts[0]));
        res.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff", "Content-Disposition": 'attachment; filename="original.json"' });
        return res.end(buffer);
      }
      if (list || matches) return reply(200, transaction(repository, false,
        db => {
          const snapshot = analyse(db, repository);
          const page = queue(snapshot, query, matches);
          if (page.totals) page.runs = proof.recent(db, snapshot);
          return page;
        }, () => queue({ batches: [], rows: [] }, query, matches)));
      if (row && !parts[2]) return reply(200, transaction(repository, false, db => rowOperation(db, repository, parts[1])));
      fail("POST required.", 405);
    }
    if (!req.headers.origin) fail("Local browser origin required.", 403);
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.writeHead(204);
      return res.end();
    }
    if (req.method !== "POST" || matches || isOriginal || (row && !parts[2]) || (generation && !generation[2]))
      fail("Unsupported method.", 405);
    const type = req.headers["content-type"]?.split(";")[0];
    if (type !== (list ? "application/octet-stream" : "application/json")) fail("Unexpected content type.", 415);
    if (list) {
      queryKeys(query, ["filename", "method", "target"]);
      const buffer = await bytes(req, MAX_BYTES);
      const result = transaction(repository, true, db => importFile(db, buffer, query.get("filename"),
        query.get("method"), query.get("target") ?? "unassigned"));
      return reply(result.repeated ? 200 : 201, result);
    }
    queryKeys(query, []);
    if (proofreading) {
      const body = JSON.parse((await bytes(req, 1024)).toString("utf8"));
      if (proofreading[1] === "step") {
        const caller = new AbortController();
        res.once("close", () => caller.abort());
        const result = await proof.step(repository, body, ai, caller.signal);
        if (!res.destroyed) reply(200, result);
        return;
      }
      return reply(200, transaction(repository, true, db => proofreading[1] === "decision"
        ? proof.decide(db, repository, body) : proof.start(db, repository, body, ai)));
    }
    const body = JSON.parse((await bytes(req, bulk || generations || inspect ? 8 * 1024 * 1024 : 256 * 1024)).toString("utf8"));
    if (inspect) return reply(200, inspectSelection(repository, body));
    if (generations) return reply(200, describe(generateCandidate(repository, body)));
    if (generation) {
      fields(body, []);
      return reply(200, handoff(repository, generation[1]));
    }
    if (bulk) return reply(200, transaction(repository, true, db => bulkOperation(db, repository, body)));
    return reply(200, transaction(repository, parts[2] !== "check", db => context ? updateContext(db, parts[0], body) :
      rowOperation(db, repository, parts[1], parts[2], body)));
  } catch (e) {
    return reply(e.status ?? (e instanceof SyntaxError ? 400 : 503), { error: e.message });
  }
}
module.exports = { batchApi };
