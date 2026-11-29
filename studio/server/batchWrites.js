const { fail } = require("./batchStore");

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/u;
const decisions = ["needs-changes", "approved", "rejected", "deferred", "unreviewed"];
const record = v => v !== null && typeof v === "object" && !Array.isArray(v);
function fields(body, names) {
  if (!record(body) || Object.keys(body).length !== names.length || !names.every(n => Object.hasOwn(body, n)))
    fail("Invalid request fields.");
}

function saveDraft(db, row, candidate) {
  if (candidate.draftErrors.length) fail(candidate.draftErrors.join("\n"), 422);
  const draft = JSON.stringify(candidate.draft), metadata = JSON.stringify(candidate.metadata);
  if (draft === JSON.stringify(row.draft) && metadata === JSON.stringify(row.metadata)) return { saved: false };
  db.prepare("UPDATE rows SET draft=?,metadata=?,revision=revision+1,modifiedAt=? WHERE id=?").run(draft, metadata, new Date().toISOString(), row.id);
  db.prepare("UPDATE batches SET revision=revision+1 WHERE id=?").run(row.batchId);
  return { saved: true };
}

function recordReview(db, row, batch, body) {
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
  const snapshot = { draft: row.draft, metadata: row.metadata, game: row.game, sharedNote: batch.note,
    errors: row.errors, warnings: row.warnings, duplicates: row.duplicates };
  db.prepare("INSERT INTO reviews(rowId,revision,binding,decision,reviewer,reason,at,snapshot,duplicateAcknowledgement) VALUES(?,?,?,?,?,?,?,?,?)")
    .run(row.id, row.revision, row.binding, body.decision, body.reviewer.trim(), body.reason.trim(), new Date().toISOString(), JSON.stringify(snapshot), duplicateReason);
  db.prepare("UPDATE batches SET revision=revision+1 WHERE id=?").run(row.batchId);
  return { saved: true };
}

module.exports = { uuid, record, fields, saveDraft, recordReview };
