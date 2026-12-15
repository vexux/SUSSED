const { createHash } = require("node:crypto");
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

const byIdOrder = new Intl.Collator("en", { numeric: true });

function queue(snapshot, query, targetsOnly = false) {
  queryKeys(query, ["batch", "game", "validation", "duplicates", "status", "page", "search", "sort", "approval", "category", "pack", "readiness", "missingCategory", "summary"]);
  const { batch, game, validation, duplicates, status, page = "1", search = "", sort = "source", approval, category, missingCategory, pack, readiness, summary } = Object.fromEntries(query);
  const byBatch = new Map(snapshot.batches.map(b => [b.id, b]));
  if ((category !== undefined && (!category || missingCategory)) ||
      (missingCategory !== undefined && missingCategory !== "yes") ||
      (pack !== undefined && !snapshot.batches.some(b => b.packId === pack)) ||
      (readiness !== undefined && !["ready", "blocked", "local"].includes(readiness)) ||
      (summary !== undefined && (summary !== "overview" || targetsOnly || query.size !== 1)) ||
      (batch && !byBatch.has(batch)) || (game && !targets.includes(game)) ||
      (validation && !["valid", "invalid"].includes(validation)) || (duplicates && !["yes", "no"].includes(duplicates)) ||
      (status && !statuses.includes(status)) || (approval && !["eligible", "selected", "outdated"].includes(approval)) ||
      !["source", "id", "modified", "validation", "review"].includes(sort) || !/^[1-9]\d{0,6}$/u.test(page)) fail("Invalid queue filter.");
  const needle = search.trim().toLowerCase();
  const matching = [], categories = new Set();
  const totals = { invalid: 0, duplicates: 0, general: 0, anime: 0, local: 0, blocked: 0 };
  let missing = false;
  let selectedCount = 0, outdatedCount = 0;
  for (const r of snapshot.rows) {
    if (r.selection === "selected") selectedCount++;
    if (r.selection === "outdated") outdatedCount++;
    if (summary) {
      if (r.errors.length) totals.invalid++;
      if (r.duplicates.length) totals.duplicates++;
      if (r.selection === "selected") {
        if (r.game === "bruh") totals.local++;
        else if (r.publicationReadiness.ready) totals[r.game]++;
        else totals.blocked++;
      }
    }
    if ((pack && byBatch.get(r.batchId).packId !== pack) ||
        (readiness === "ready" && !r.publicationReadiness.ready) ||
        (readiness === "blocked" && (r.game === "bruh" || r.publicationReadiness.ready)) ||
        (readiness === "local" && r.game !== "bruh") ||
        (batch && batch !== r.batchId) || (game && game !== r.game) || (status && status !== r.status) ||
        (validation && (validation === "valid") !== !r.errors.length) ||
        (duplicates && (duplicates === "yes") !== !!r.duplicates.length) ||
        (approval && !(approval === "eligible" ? r.eligible : r.selection === approval))) continue;
    const parent = byBatch.get(r.batchId);
    const questionId = typeof r.draft?.id === "string" ? r.draft.id : "";
    const text = typeof r.draft?.prompt === "string" ? r.draft.prompt : typeof r.draft?.text === "string" ? r.draft.text : "";
    if (needle && ![text, questionId, r.id, r.batchId, parent.packId, parent.filename, r.pointer].some(v => v?.toLowerCase().includes(needle))) continue;
    const value = typeof r.draft?.category === "string" && r.draft.category ? r.draft.category : null;
    if (value) categories.add(value);
    else missing = true;
    if ((category && category !== value) || (missingCategory && value !== null)) continue;
    matching.push({ revision: r.revision, category: value, warning: !!r.warnings.length, id: r.id, batchId: r.batchId, sourceIndex: r.sourceIndex, questionId, text,
      game: r.game, status: r.status, invalid: !!r.errors.length, duplicates: !!r.duplicates.length,
      modifiedAt: r.modifiedAt, token: r.actionToken, selection: r.selection, eligible: r.eligible,
      publicationReadiness: r.publicationReadiness });
  }

  const importOrder = new Map(snapshot.batches.map((b, index) => [b.id, index]));
  const compare = { source: (a, b) => importOrder.get(a.batchId) - importOrder.get(b.batchId) || a.sourceIndex - b.sourceIndex,
    id: (a, b) => byIdOrder.compare(a.questionId, b.questionId),
    modified: (a, b) => b.modifiedAt.localeCompare(a.modifiedAt), validation: (a, b) => Number(b.invalid) - Number(a.invalid),
    review: (a, b) => a.status.localeCompare(b.status) };
  matching.sort((a, b) => compare[sort](a, b) || compare.source(a,b) || a.id.localeCompare(b.id));
  // A count alone cannot detect replacement rows or changed evidence between reads.
  const digest = createHash("sha256");
  for (const { id, token } of matching) digest.update(JSON.stringify([id, token]));
  const matchHash = digest.digest("hex");
  // Keep command targets strict. Labels are a separate, parallel projection of this snapshot.
  if (targetsOnly) return { matchHash, targets: matching.map(({ id, token }) => ({ id, token })),
    labels: matching.map(({ questionId, batchId, sourceIndex, revision, game }) =>
      ({ questionId, batchId, sourceIndex, revision, game })) };
  const start = (Number(page) - 1) * 25;
  return { matchHash, batches: snapshot.batches.map(batchSummary), total: matching.length, page: Number(page), selectedCount, outdatedCount,
    categories: [...categories].sort(), missing, ...(summary ? { totals } : {}),
    rows: matching.slice(start, start + 25) };
}

module.exports = { queue, queryKeys };
