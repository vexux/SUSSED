const fs = require("node:fs");
const { directories, ledgers, safePath, read } = require("./inventory");
const fact = require("../../server/games/fact-or-cap/questionLibrary");
const bruh = require("../../server/games/bruh-wtf/questionLibrary");
const { decodeUtf8 } = require("../../server/content/textIntegrity");
const { hash, fail } = require("./batchStore");

const digest = value => hash(JSON.stringify(value));
const statuses = ["unreviewed", "needs-changes", "approved", "rejected", "deferred", "stale-approval"];
const generalFields = ["topicId", "subtopicId", "questionType", "underlyingClaimSummary"];
const repetitionOutcomes = ["no-known-overlap", "flagged"];
const nonblank = value => typeof value === "string" && !!value.trim();

function keys(game, q) {
  const namespace = game === "bruh" ? "bruh" : "fact";
  const id = typeof q?.id === "string" && q.id ? namespace + ":id:" + q.id : null;
  let text = null;
  if (game === "bruh" && typeof q?.prompt === "string") text = bruh.normalizePrompt(q.prompt);
  if (game !== "bruh" && typeof q?.text === "string") text = fact.normalizeForComparison(q.text);
  return { id, text: text ? namespace + ":text:" + text : null };
}

function reference(root, game, name) {
  return JSON.parse(decodeUtf8(read(root, name), game));
}

function readBank(root, game) {
  const dir = directories[game];
  const names = fs.readdirSync(safePath(root, dir)).filter(n => n.endsWith(".json")).sort();
  if (!names.length) fail("Published library unavailable: " + game, 503);
  return names.map(name => {
    const pack = reference(root, game, dir + "/" + name);
    const result = (game === "bruh" ? bruh : fact).validateQuestionPack(pack, name);
    if (result.errors.length) fail("Invalid reference pack: " + name, 503);
    return { name, packId: pack.contentPackId ?? name.slice(0, -5), questions: result.questions };
  });
}

function analyse(db, repository, inspectedId, proposed, factBanks) {
  const batches = db.prepare("SELECT * FROM batches ORDER BY importedAt,id").all().map(b => ({
    ...b, header: JSON.parse(b.header), progress: Object.fromEntries(statuses.map(s => [s, 0])), total: 0,
  }));
  const byId = new Map(batches.map(b => [b.id, b]));
  const rows = db.prepare("SELECT * FROM rows ORDER BY batchId,sourceIndex").all().map(r => ({
    ...r, draft: JSON.parse(r.draft), metadata: JSON.parse(r.metadata), pointer: "/questions/" + r.sourceIndex,
  }));
  if (proposed) {
    for (const row of rows) {
      const edit = proposed.get(row.id);
      if (edit) Object.assign(row, { draft: edit.draft, metadata: edit.metadata });
    }
  }
  if (!rows.length) return { batches, rows };
  const root = fs.realpathSync.native(repository);
  const groups = new Map();
  function index(game, q, member) {
    for (const key of Object.values(keys(game, q))) {
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(member);
    }
  }
  const games = new Set(rows.map(r => byId.get(r.batchId).target));
  const published = [...games].some(g => g !== "bruh") ? ["anime", "general"] : [];
  if (games.has("bruh")) published.push("bruh");
  for (const game of published) {
    for (const { name, questions } of factBanks?.[game] ?? readBank(root, game)) {
      for (const q of questions)
        index(game, q, { game, pack: name, questionId: q.id, digest: digest(q) });
    }
  }
  const taxonomy = {};
  if (games.has("general")) {
    const ledger = reference(root, "general", ledgers.general);
    taxonomy.topics = new Map(ledger.taxonomy.map(t => [t.topicId, t]));
    const types = ledger.classificationConventions.questionTypes;
    if (taxonomy.topics.size !== ledger.taxonomy.length || !Array.isArray(types) ||
        new Set(types).size !== types.length || ledger.taxonomy.some(t => t.subtopics !== undefined &&
          (!Array.isArray(t.subtopics) || new Set(t.subtopics).size !== t.subtopics.length)))
      fail("Malformed or ambiguous General taxonomy.", 503);
    taxonomy.types = new Set(types);
  }
  if (games.has("anime")) {
    const { franchises } = reference(root, "anime", ledgers.anime);
    taxonomy.franchises = new Map(franchises.map(f => [
      f.franchiseId, { displayName: f.displayName, aliases: f.aliases },
    ]));
    if (taxonomy.franchises.size !== franchises.length) fail("Ambiguous Anime franchise taxonomy.", 503);
  }
  for (const row of rows) {
    const batch = byId.get(row.batchId);
    index(batch.target, row.draft, { game: batch.target, batchId: batch.id, rowId: row.id,
      questionId: row.draft?.id, digest: digest(row.draft) });
  }
  // The queue needs counts and hashes; only the inspected row needs its list of peers.
  const collisions = new Map();
  for (const [key, members] of groups) {
    if (members.length < 2) continue;
    const countsByBatch = new Map();
    for (const member of members) {
      if (member.batchId) countsByBatch.set(member.batchId, (countsByBatch.get(member.batchId) ?? 0) + 1);
    }
    collisions.set(key, { members, count: members.length, countsByBatch, hash: digest(members) });
  }
  // Older workspaces can be inspected before the next write upgrades them.
  const version = db.prepare("PRAGMA user_version").get().user_version;
  const selections = new Map(version < 3 ? [] : db.prepare("SELECT * FROM approvedSelection").all().map(s => [s.rowId, s]));
  const acknowledgement = version < 2 ? "NULL AS duplicateAcknowledgement" : "duplicateAcknowledgement";
  const latest = new Map(db.prepare(`SELECT rowId, sequence, decision, binding, ${acknowledgement}, at FROM reviews WHERE sequence IN (SELECT MAX(sequence) FROM reviews GROUP BY rowId)`)
    .all().map(review => [review.rowId, review]));
  for (const row of rows) {
    const batch = byId.get(row.batchId);
    const game = batch.target;
    const q = row.draft;
    const report = (game === "bruh" ? bruh : fact).validateQuestionPack({ ...batch.header, questions: [q] }, "Draft");
    const errors = [...report.errors];
    const schemaErrorCount = errors.length;
    if (batch.issue) errors.push(batch.issue);
    if (game === "unassigned") errors.push("Choose the target game.");
    const contextErrorEnd = errors.length;
    if (game !== "bruh") {
      if (typeof q?.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,95}$/u.test(q.id)) errors.push("Invalid stable question ID.");
      if (!q?.sourceName || !q?.sourceUrl) errors.push("Source name and URL are required.");
      if (q?.contentPackId !== undefined && q.contentPackId !== batch.packId) errors.push("Question pack ID differs from batch.");
    }
    const referenceValues = validateMetadata(game, row.metadata, taxonomy, errors);
    const draftErrors = errors.slice(0, schemaErrorCount).concat(errors.slice(contextErrorEnd));
    if (row.id === inspectedId) {
      row.choices = game === "general" ? {
        topicId: [...taxonomy.topics.keys()], questionType: [...taxonomy.types], outcome: repetitionOutcomes,
        subtopicId: [...new Set([...taxonomy.topics.values()].flatMap(t => t.subtopics ?? []))],
      } : game === "anime" ? { franchiseId: [...taxonomy.franchises.keys()] } :
        game === "bruh" ? { category: [...bruh.CATEGORIES] } : {};
    }
    const duplicates = [];
    let requiresDuplicateAcknowledgement = false;
    for (const [kind, key] of Object.entries(keys(game, q))) {
      const match = collisions.get(key);
      if (!match) continue;
      duplicates.push({ kind, count: match.count - 1, hash: match.hash,
        matches: inspectedId === row.id ? match.members.filter(m => m.rowId !== row.id) : [] });
      if (kind === "id" || match.countsByBatch.get(batch.id) > 1)
        errors.push("Resolve duplicate " + kind + " before approval.");
      else requiresDuplicateAcknowledgement = true;
    }
    // An asynchronous finding can use (row ID, revision, binding) to identify the exact evidence reviewed.
    const binding = digest([1, batch.id, row.id, row.revision, row.draft, row.metadata,
      batch.contextRevision, game, batch.note, referenceValues, errors, report.warnings, duplicates.map(d => d.hash)]);
    const last = latest.get(row.id);
    let status = last?.decision ?? "unreviewed";
    if (last && last.binding !== binding) status = status === "approved" ? "stale-approval" : "unreviewed";
    if (status === "approved" && requiresDuplicateAcknowledgement && !last.duplicateAcknowledgement)
      status = "stale-approval";
    Object.assign(row, { game, errors, draftErrors, warnings: report.warnings ?? [], duplicates, requiresDuplicateAcknowledgement, binding, status,
      token: digest([binding, last?.sequence ?? null]) });
    const entry = selections.get(row.id);
    row.eligible = status === "approved" && !errors.length;
    row.publicationReadiness = publicationReadiness(game, row.metadata, status, errors);
    row.selection = entry?.reviewSequence == null ? "none" :
      row.eligible && entry.reviewSequence === last?.sequence ? "selected" : "outdated";
    row.approvalSequence = row.eligible ? last.sequence : null;
    row.actionToken = digest([row.token, entry?.version ?? 0]);
    row.modifiedAt = [row.modifiedAt, last?.at, batch.importedAt].filter(Boolean).sort().at(-1);
    batch.progress[status]++;
    batch.total++;
  }
  return { batches, rows };
}

function validateMetadata(game, meta, taxonomy, errors) {
  const allowed = game === "general" ? generalFields : game === "anime" ? ["franchiseId"] : [];
  for (const [key, value] of Object.entries(meta)) {
    if (game === "general" && key === "repetitionReview") {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        errors.push("repetitionReview must be an object.");
        continue;
      }
      for (const field of Object.keys(value)) {
        if (field !== "outcome" && field !== "note") errors.push("Unsupported editorial metadata: repetitionReview." + field);
      }
      if (Object.hasOwn(value, "outcome") && !repetitionOutcomes.includes(value.outcome))
        errors.push("repetitionReview.outcome must be no-known-overlap or flagged.");
      if (Object.hasOwn(value, "note") && !nonblank(value.note)) errors.push("repetitionReview.note must contain a nonblank editorial note.");
    } else if (game === "general" && key === "underlyingClaimSummary" && !nonblank(value)) {
      errors.push("underlyingClaimSummary must contain a nonblank claim summary.");
    } else if (!allowed.includes(key) || !nonblank(value)) errors.push("Unsupported editorial metadata: " + key);
  }
  const topic = taxonomy.topics?.get(meta.topicId);
  if (meta.topicId && !topic) errors.push("Unknown General topic.");
  if (meta.subtopicId && !topic?.subtopics?.includes(meta.subtopicId)) errors.push("Unknown subtopic for this topic.");
  if (meta.questionType && !taxonomy.types?.has(meta.questionType)) errors.push("Unknown question type.");
  const franchise = taxonomy.franchises?.get(meta.franchiseId);
  if (meta.franchiseId && !franchise) errors.push("Unknown Anime franchise.");
  return [topic?.label, topic?.definition, franchise];
}

// Completeness is an additional publication gate. Missing fields do not change historical M2 approval bindings.
function publicationReadiness(game, meta, status, errors) {
  if (game !== "general" && game !== "anime") return { ready: false, reasons: [
    game === "bruh" ? "Bruh WTF publication is unavailable." : "Choose a publication target."
  ] };
  const reasons = [...errors];
  const requireField = (name, value) => {
    if (!nonblank(value)) reasons.push(name + " is required for publication.");
  };
  if (game === "general") {
    for (const field of generalFields) requireField(field, meta[field]);
    requireField("repetitionReview.outcome", meta.repetitionReview?.outcome);
    requireField("repetitionReview.note", meta.repetitionReview?.note);
  } else {
    requireField("franchiseId", meta.franchiseId);
    if (nonblank(meta.franchiseId) && !/^[a-z0-9][a-z0-9-]{0,95}$/u.test(meta.franchiseId))
      reasons.push("Invalid native franchise ID: " + meta.franchiseId);
  }
  if (status !== "approved") reasons.push("This revision needs a current editorial approval.");
  return { ready: reasons.length === 0, reasons };
}

module.exports = { analyse, publicationReadiness, readBank, statuses };
