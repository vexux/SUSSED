const { targets, fail } = require("./batchStore");
const { statuses } = require("./batchValidation");

function queryKeys(query, allowed) {
  for (const [key, value] of query)
    if (!allowed.includes(key) || query.getAll(key).length !== 1 || value.length > 256) fail("Invalid query.");
}
function batchSummary({ header, contextRevision, ...batch }) {
  return { ...batch, nativeGame: Object.hasOwn(header, "packType") ? "bruh" : "fact",
    importStatus: batch.issue ? "error" : "imported",
    processingStatus: batch.issue ? "blocked" : batch.progress.approved + batch.progress.rejected === batch.total ? "reviewed" : "active" };
}

function queue(snapshot, query, targetsOnly = false) {
  queryKeys(query, ["batch", "game", "validation", "duplicates", "status", "page", "search", "sort", "approval"]);
  const { batch, game, validation, duplicates, status, page = "1", search = "", sort = "source", approval } = Object.fromEntries(query);
  const byBatch = new Map(snapshot.batches.map(b => [b.id, b]));
  if ((batch && !byBatch.has(batch)) || (game && !targets.includes(game)) ||
      (validation && !["valid", "invalid"].includes(validation)) || (duplicates && !["yes", "no"].includes(duplicates)) ||
      (status && !statuses.includes(status)) || (approval && !["eligible", "selected", "outdated"].includes(approval)) ||
      !["source", "id", "modified", "validation", "review"].includes(sort) || !/^[1-9]\d{0,6}$/u.test(page)) fail("Invalid queue filter.");
  const needle = search.trim().toLowerCase();
  const matching = [];
  let selectedCount = 0, outdatedCount = 0;
  for (const r of snapshot.rows) {
    if (r.selection === "selected") selectedCount++;
    if (r.selection === "outdated") outdatedCount++;
    if ((batch && batch !== r.batchId) || (game && game !== r.game) || (status && status !== r.status) ||
        (validation && (validation === "valid") !== !r.errors.length) ||
        (duplicates && (duplicates === "yes") !== !!r.duplicates.length) ||
        (approval && !(approval === "eligible" ? r.eligible : r.selection === approval))) continue;
    const parent = byBatch.get(r.batchId);
    const questionId = typeof r.draft?.id === "string" ? r.draft.id : "";
    const text = typeof r.draft?.prompt === "string" ? r.draft.prompt : typeof r.draft?.text === "string" ? r.draft.text : "";
    if (needle && ![text, questionId, r.id, r.batchId, parent.packId, parent.filename, r.pointer].some(v => v?.toLowerCase().includes(needle))) continue;
    matching.push({ id: r.id, batchId: r.batchId, sourceIndex: r.sourceIndex, questionId, text,
      game: r.game, status: r.status, invalid: !!r.errors.length, duplicates: !!r.duplicates.length,
      modifiedAt: r.modifiedAt, token: r.actionToken, selection: r.selection, eligible: r.eligible,
      publicationReadiness: r.publicationReadiness });
  }
  if (targetsOnly) return { targets: matching.map(({ id, token }) => ({ id, token })) };
  const importOrder = new Map(snapshot.batches.map((b, index) => [b.id, index]));
  const compare = { source: (a, b) => importOrder.get(a.batchId) - importOrder.get(b.batchId) || a.sourceIndex - b.sourceIndex,
    id: (a, b) => a.questionId.localeCompare(b.questionId, "en", { numeric: true }),
    modified: (a, b) => b.modifiedAt.localeCompare(a.modifiedAt), validation: (a, b) => Number(b.invalid) - Number(a.invalid),
    review: (a, b) => a.status.localeCompare(b.status) };
  matching.sort(compare[sort]);
  const start = (Number(page) - 1) * 25;
  return { batches: snapshot.batches.map(batchSummary), total: matching.length, page: Number(page), selectedCount, outdatedCount,
    rows: matching.slice(start, start + 25) };
}

module.exports = { queue, queryKeys };
