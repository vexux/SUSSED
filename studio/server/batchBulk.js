const { fail } = require("./batchStore");
const { analyse } = require("./batchValidation");
const { uuid, record, fields, recordReview, saveDraft } = require("./batchWrites");

const reviewActions = new Set(["approved", "rejected", "unreviewed"]);
const metadataFields = ["topicId", "subtopicId", "questionType", "franchiseId"];
const editActions = new Set(["category", "tag", ...metadataFields]);
const selectionActions = new Set(["select", "remove"]);

function validateCommand(body) {
  const action = body?.action;
  const names = ["action", "targets", "confirmed"];
  if (reviewActions.has(action)) names.push("reviewer", "reason");
  else if (editActions.has(action)) names.push("value");
  else if (!selectionActions.has(action)) fail("Unknown bulk operation.");
  fields(body, names);
  if (body.confirmed !== true || !Array.isArray(body.targets) || !body.targets.length || body.targets.length > 50000)
    fail("Confirm an explicit, nonempty question selection.");
  const ids = new Set();
  for (const target of body.targets) {
    fields(target, ["id", "token"]);
    if (typeof target.id !== "string" || !uuid.test(target.id) || typeof target.token !== "string" ||
        !/^[a-f0-9]{64}$/.test(target.token) || ids.has(target.id)) fail("Invalid or repeated question selection.");
    ids.add(target.id);
  }
  if (editActions.has(action) && (typeof body.value !== "string" || !body.value.trim() || body.value.length > 256))
    fail("Enter a value of up to 256 characters.");
}

function propose(row, action, value) {
  if (!record(row.draft)) return null;
  const draft = { ...row.draft }, metadata = { ...row.metadata };
  if (action === "category") draft.category = value;
  else if (action === "tag") {
    if (draft.tags !== undefined && !Array.isArray(draft.tags)) return null;
    if (!draft.tags?.includes(value)) draft.tags = [...(draft.tags ?? []), value];
  } else metadata[action] = value;
  return { draft, metadata };
}

function updateSelection(db, row, action) {
  if (action === "select" && !row.eligible) fail("A current, valid approval is required.", 409);
  if ((action === "select" && row.selection === "selected") || (action === "remove" && row.selection === "none"))
    return { saved: false };
  db.prepare(`INSERT INTO approvedSelection(rowId, reviewSequence, version) VALUES(?,?,1)
    ON CONFLICT(rowId) DO UPDATE SET reviewSequence=excluded.reviewSequence, version=version+1`)
    .run(row.id, action === "select" ? row.approvalSequence : null);
  return { saved: true };
}

// The caller holds one IMMEDIATE transaction. Policy failures have no writes;
// unexpected storage errors escape and roll back every write in the command.
function bulkOperation(db, repository, body) {
  validateCommand(body);
  const snapshot = analyse(db, repository);
  const rows = new Map(snapshot.rows.map(r => [r.id, r])), batches = new Map(snapshot.batches.map(b => [b.id, b]));
  const proposals = new Map();
  if (editActions.has(body.action)) {
    for (const { id, token } of body.targets) {
      const row = rows.get(id);
      if (row && row.actionToken === token) proposals.set(id, propose(row, body.action, body.value.trim()));
    }
  }
  const checked = proposals.size ? new Map(analyse(db, repository, undefined, proposals).rows.map(r => [r.id, r])) : null;
  const results = body.targets.map(({ id, token }) => {
    const row = rows.get(id);
    const result = { id, questionId: typeof row?.draft?.id === "string" ? row.draft.id : null,
      batchId: row?.batchId ?? null, filename: batches.get(row?.batchId)?.filename, pointer: row?.pointer };
    try {
      if (!row || row.actionToken !== token) fail("Selection changed. Inspect and check this question again.", 409);
      let outcome;
      if (reviewActions.has(body.action)) {
        if (body.action === "approved" && (row.requiresDuplicateAcknowledgement || row.warnings.length))
          fail("Open this question to review its warnings or acknowledge the duplicate evidence individually.", 409);
        outcome = recordReview(db, row, batches.get(row.batchId), { ...body, decision: body.action });
      } else if (selectionActions.has(body.action)) outcome = updateSelection(db, row, body.action);
      else {
        if (!proposals.get(id)) fail("Repair the question in the editor first.", 422);
        outcome = saveDraft(db, row, checked.get(id));
      }
      return { ...result, ok: true, changed: outcome.saved };
    } catch (error) {
      if (![400, 409, 422].includes(error.status)) throw error;
      return { ...result, ok: false, error: error.message };
    }
  });
  return { results };
}

module.exports = { bulkOperation };
