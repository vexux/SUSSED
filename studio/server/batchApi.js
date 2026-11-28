const { transaction, importFile, original, targets, MAX_BYTES, fail } = require("./batchStore");
const { analyse, statuses } = require("./batchValidation");

const base = "/api/import-batches";
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/u;
const decisions = ["needs-changes", "approved", "rejected", "deferred"];
const record = v => v !== null && typeof v === "object" && !Array.isArray(v);
function fields(body, names) {
  if (!record(body) || Object.keys(body).length !== names.length || !names.every(n => Object.hasOwn(body, n)))
    fail("Invalid request fields.");
}
function queryKeys(query, allowed) {
  for (const [key, value] of query)
    if (!allowed.includes(key) || query.getAll(key).length !== 1 || value.length > 256) fail("Invalid query.");
}
function batchSummary({ header, contextRevision, ...batch }) {
  return { ...batch, nativeGame: Object.hasOwn(header, "packType") ? "bruh" : "fact",
    importStatus: batch.issue ? "error" : "imported",
    processingStatus: batch.issue ? "blocked" : batch.progress.approved + batch.progress.rejected === batch.total ? "reviewed" : "active" };
}
function queue(snapshot, query) {
  queryKeys(query, ["batch", "game", "validation", "duplicates", "status", "page"]);
  const { batch, game, validation, duplicates, status, page = "1" } = Object.fromEntries(query);
  if ((batch && !snapshot.batches.some(b => b.id === batch)) || (game && !targets.includes(game)) ||
      (validation && !["valid", "invalid"].includes(validation)) || (duplicates && !["yes", "no"].includes(duplicates)) ||
      (status && !statuses.includes(status)) || !/^[1-9]\d{0,6}$/u.test(page)) fail("Invalid queue filter.");
  const matching = snapshot.rows.filter(r => (!batch || batch === r.batchId) && (!game || r.game === game) &&
    (!status || r.status === status) && (!validation || (validation === "valid") === !r.errors.length) &&
    (!duplicates || (duplicates === "yes") === !!r.duplicates.length));
  const start = (Number(page) - 1) * 25;
  return { batches: snapshot.batches.map(batchSummary), total: matching.length, page: Number(page),
    rows: matching.slice(start, start + 25).map(r => ({ id: r.id, batchId: r.batchId, sourceIndex: r.sourceIndex,
      questionId: typeof r.draft?.id === "string" ? r.draft.id : "", game: r.game, status: r.status,
      text: typeof r.draft?.prompt === "string" ? r.draft.prompt : typeof r.draft?.text === "string" ? r.draft.text : "",
      invalid: !!r.errors.length, duplicates: !!r.duplicates.length })) };
}
function rowOperation(db, repository, id, action, body) {
  const { rows, batches } = analyse(db, repository, id);
  const row = rows.find(r => r.id === id);
  if (!row) fail("Unknown question.", 404);
  if (!action) {
    const history = db.prepare("SELECT * FROM reviews WHERE rowId=? ORDER BY sequence").all(id);
    return { ...row, history: history.map(entry => ({ ...entry, snapshot: JSON.parse(entry.snapshot) })) };
  }
  if (action === "edit") {
    fields(body, ["token", "draft", "metadata"]);
    if (!record(body.metadata) || Object.keys(body.metadata).length > 12) fail("Expected an editorial metadata object.");
  } else {
    const names = ["token", "decision", "reviewer", "reason"];
    if (body?.decision === "approved" && row.requiresDuplicateAcknowledgement && body.duplicateAcknowledgement !== undefined)
      names.push("duplicateAcknowledgement");
    fields(body, names);
  }
  if (body.token !== row.token) fail("Question or review evidence changed. Reload this question.", 409);
  if (action === "edit") {
    const draft = JSON.stringify(body.draft), metadata = JSON.stringify(body.metadata);
    if (draft === JSON.stringify(row.draft) && metadata === JSON.stringify(row.metadata)) return { saved: false };
    db.prepare("UPDATE rows SET draft=?,metadata=?,revision=revision+1 WHERE id=?").run(draft, metadata, id);
  } else {
    if (!decisions.includes(body.decision) || typeof body.reason !== "string" || !body.reason.trim() ||
        body.reason.length > 4000 || typeof body.reviewer !== "string" || !body.reviewer.trim() || body.reviewer.length > 120)
      fail("A decision, reviewer and reason are required.");
    if (body.decision === "approved" && row.errors.length) fail("Resolve validation errors before approval.", 409);
    let duplicateReason = null;
    if (body.decision === "approved" && row.requiresDuplicateAcknowledgement) {
      const ack = body.duplicateAcknowledgement;
      if (!ack) fail("Acknowledge the duplicate matches and explain the approval.", 409);
      fields(ack, ["acknowledged", "reason"]);
      if (ack.acknowledged !== true || typeof ack.reason !== "string" || !ack.reason.trim() || ack.reason.length > 4000)
        fail("Acknowledge the duplicate matches and explain the approval.", 409);
      duplicateReason = ack.reason.trim();
    }
    const batch = batches.find(b => b.id === row.batchId);
    const snapshot = { draft: row.draft, metadata: row.metadata, game: row.game, sharedNote: batch.note,
      errors: row.errors, warnings: row.warnings, duplicates: row.duplicates };
    db.prepare("INSERT INTO reviews(rowId,revision,binding,decision,reviewer,reason,at,snapshot,duplicateAcknowledgement) VALUES(?,?,?,?,?,?,?,?,?)")
      .run(id, row.revision, row.binding, body.decision, body.reviewer.trim(), body.reason.trim(), new Date().toISOString(), JSON.stringify(snapshot), duplicateReason);
  }
  db.prepare("UPDATE batches SET revision=revision+1 WHERE id=?").run(row.batchId);
  return { saved: true };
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

async function batchApi(repository, req, res, reply) {
  try {
    const [pathname, search = ""] = req.url.split("?");
    const query = new URLSearchParams(search);
    const parts = pathname.slice(base.length).split("/").slice(1);
    const list = pathname === base;
    const isOriginal = parts.length === 2 && uuid.test(parts[0]) && parts[1] === "original";
    const context = parts.length === 2 && uuid.test(parts[0]) && parts[1] === "context";
    const row = parts[0] === "rows" && uuid.test(parts[1]) &&
      (parts.length === 2 || (parts.length === 3 && ["edit", "review"].includes(parts[2])));
    if (!list && !isOriginal && !context && !row) fail("Unknown batch resource.", 404);
    if (req.method === "GET") {
      if (!list) queryKeys(query, []);
      if (isOriginal) {
        const buffer = transaction(repository, false, db => original(db, parts[0]));
        res.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff", "Content-Disposition": 'attachment; filename="original.json"' });
        return res.end(buffer);
      }
      if (list) return reply(200, transaction(repository, false, db => queue(analyse(db, repository), query)));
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
    if (req.method !== "POST" || isOriginal || (row && !parts[2])) fail("Unsupported method.", 405);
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
    const body = JSON.parse((await bytes(req, 256 * 1024)).toString("utf8"));
    return reply(200, transaction(repository, true, db => context ? updateContext(db, parts[0], body) :
      rowOperation(db, repository, parts[1], parts[2], body)));
  } catch (e) {
    return reply(e.status ?? (e instanceof SyntaxError ? 400 : 503), { error: e.message });
  }
}
module.exports = { batchApi };
