const fs = require("node:fs");
const { decodeUtf8 } = require("../../server/content/textIntegrity");
const { duplicateKey, validateQuestionPack } = require("../../server/games/fact-or-cap/questionLibrary");
const { transaction, original, hash, fail } = require("./batchStore");
const { analyse, publicationReadiness, readBank } = require("./batchValidation");
const { fields, uuid } = require("./batchWrites");

// Version 2 uses compact UTF-8 JSON followed by LF, including for the manifest
// whose exact stored text determines the generation ID. Sort keys by UTF-16 code unit.
function canonicalJson(value) {
  function encode(item) {
    if (Array.isArray(item)) return "[" + item.map(encode).join(",") + "]";
    if (item === null || typeof item !== "object") return JSON.stringify(item);
    return "{" + Object.keys(item).sort().map(key => JSON.stringify(key) + ":" + encode(item[key])).join(",") + "}";
  }
  return encode(value) + "\n";
}

function checkRequest(request) {
  fields(request, ["requestId", "game", "packId", "targets"]);
  const { requestId, game, packId, targets } = request;
  if (typeof requestId !== "string" || !uuid.test(requestId)) fail("Invalid generation request ID.");
  if (!["general", "anime"].includes(game)) fail("Generation requires General or Anime Fact or Cap.");
  if (typeof packId !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/u.test(packId) ||
      /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/u.test(packId)) fail("Invalid destination pack ID.");
  if (!Array.isArray(targets) || !targets.length || targets.length > 50000) fail("An explicit, bounded selection is required.");
  const tokens = new Map();
  for (const target of targets) {
    fields(target, ["id", "token"]);
    if (typeof target.id !== "string" || !uuid.test(target.id) || tokens.has(target.id) ||
        typeof target.token !== "string" || !/^[a-f0-9]{64}$/u.test(target.token)) fail("Invalid or repeated generation target.");
    tokens.set(target.id, target.token);
  }
  const sortedIds = [...tokens.keys()].sort();
  return { tokens, requestHash: hash(JSON.stringify([1, game, packId, sortedIds.map(id => [id, tokens.get(id)])])) };
}

// Native files use two-space UTF-8 JSON and one final LF. All inputs are local snapshots.
function buildArtifacts(game, packId, rows, banks) {
  const ids = new Set(), pairs = new Set();
  for (const bank of Object.values(banks)) {
    for (const pack of bank) {
      if (pack.packId.toLowerCase() === packId || pack.name.toLowerCase() === packId + ".json")
        fail("Destination pack already exists in a Fact bank.", 409);
      for (const question of pack.questions) {
        ids.add(question.id);
        pairs.add(duplicateKey(question));
      }
    }
  }
  const questions = [], entries = [];
  for (const { draft, metadata } of rows) {
    const pair = duplicateKey(draft);
    if (ids.has(draft.id)) fail("Duplicate native question ID: " + draft.id, 409);
    if (pairs.has(pair)) fail("Duplicate native prompt and completion: " + draft.id, 409);
    ids.add(draft.id);
    pairs.add(pair);
    const question = { ...draft };
    if (Object.hasOwn(question, "contentPackId")) question.contentPackId = packId;
    questions.push(question);
    if (game === "anime") {
      if (!/^[a-z0-9][a-z0-9-]{0,95}$/u.test(metadata.franchiseId)) fail("Invalid native franchise ID: " + metadata.franchiseId, 422);
      entries.push({ questionId: question.id, franchiseId: metadata.franchiseId });
    } else entries.push({ contentPackId: packId, questionId: question.id, topicId: metadata.topicId,
      subtopicId: metadata.subtopicId, questionType: metadata.questionType, underlyingClaimSummary: metadata.underlyingClaimSummary,
      repetitionReview: { outcome: metadata.repetitionReview.outcome, note: metadata.repetitionReview.note } });
  }
  const pack = { contentPackId: packId, questions };
  const errors = validateQuestionPack(pack, packId + ".json").errors;
  if (errors.length) fail(errors.join("\n"), 422);
  const metadata = game === "anime" ? { manifestVersion: 1, franchises: [], entries } : { manifestVersion: 1, classifications: entries };
  const bytes = obj => Buffer.from(canonicalJson(obj), "utf8");
  const candidate = bytes(pack), sidecar = bytes(metadata);
  if (Math.max(candidate.length, sidecar.length) > 16 * 1024 * 1024) fail("Native artifact exceeds Studio's file size limit.", 413);
  return { candidate, sidecar };
}

function storedResult(record) {
  const manifest = JSON.parse(record.manifest);
  const candidate = Buffer.from(record.candidate), sidecar = Buffer.from(record.sidecar);
  if (hash(record.manifest) !== record.id || manifest.packId !== record.packId ||
      hash(candidate) !== manifest.candidateSha256 || hash(sidecar) !== manifest.sidecarSha256)
    fail("Stored generation failed integrity verification.", 409);
  return { id: record.id, requestId: record.requestId, createdAt: record.createdAt, manifest, candidate, sidecar };
}

function loadGeneration(repository, id) {
  if (typeof id !== "string" || !/^[a-f0-9]{64}$/u.test(id)) fail("Invalid generation ID.");
  return transaction(repository, false, db => {
    if (db.prepare("PRAGMA user_version").get().user_version < 4) fail("Unknown generation.", 404);
    const record = db.prepare("SELECT * FROM generations WHERE id=?").get(id);
    if (!record) fail("Unknown generation.", 404);
    return storedResult(record);
  });
}

function generateCandidate(repository, request) {
  const { tokens, requestHash } = checkRequest(request);
  const { requestId, game, packId } = request;
  return transaction(repository, true, db => {
    const prior = db.prepare("SELECT * FROM generations WHERE requestId=?").get(requestId);
    if (prior) {
      if (prior.requestHash !== requestHash) fail("Generation request ID was used with different input.", 409);
      return storedResult(prior);
    }
    if (db.prepare("SELECT 1 FROM generations WHERE packId=?").get(packId)) fail("Destination pack already generated.", 409);
    const root = fs.realpathSync.native(repository);
    const banks = { general: readBank(root, "general"), anime: readBank(root, "anime") };
    const snapshot = analyse(db, root, undefined, undefined, banks);
    // analyse orders by batch UUID and original source index (unique within each batch).
    const rows = snapshot.rows.filter(row => tokens.has(row.id));
    if (rows.length !== tokens.size) fail("Selected question no longer exists.", 409);
    const batches = new Map(snapshot.batches.map(batch => [batch.id, batch]));
    const sources = new Map();
    const review = db.prepare(`SELECT r.*, s.version AS selectionVersion FROM approvedSelection s
      JOIN reviews r ON r.sequence=s.reviewSequence AND r.rowId=s.rowId WHERE s.rowId=?`);
    const members = rows.map(row => {
      if (row.game !== game || row.actionToken !== tokens.get(row.id) || !row.eligible || row.selection !== "selected")
        fail("Question requires its current selected approval and action token: " + row.id, 409);
      const readiness = publicationReadiness(game, row.metadata, row.status, row.errors);
      if (!readiness.ready) fail(row.id + ": " + readiness.reasons.join(" "), 422);
      const approval = review.get(row.id);
      if (approval?.sequence !== row.approvalSequence || approval.revision !== row.revision || approval.binding !== row.binding)
        fail("Approval does not match the selected revision: " + row.id, 409);
      const batch = batches.get(row.batchId);
      if (!sources.has(batch.id)) {
        const sourcePack = JSON.parse(decodeUtf8(original(db, batch.id), batch.filename));
        if (sourcePack.contentPackId !== batch.packId || !Array.isArray(sourcePack.questions))
          fail("Import provenance differs from the original pack.", 409);
        sources.set(batch.id, sourcePack.questions);
      }
      if (!Object.hasOwn(sources.get(batch.id), row.sourceIndex)) fail("Original question position is missing.", 409);
      const source = sources.get(batch.id)[row.sourceIndex];
      return { batchId: batch.id, filename: batch.filename, originalSha256: batch.sha256, sourceIndex: row.sourceIndex,
        pointer: row.pointer, sourceQuestionId: source?.id ?? null, rowId: row.id, questionId: row.draft.id,
        revision: row.revision, approvalSequence: approval.sequence, approvalBinding: approval.binding,
        selectionVersion: approval.selectionVersion, actionToken: row.actionToken, sourcePackId: batch.packId,
        destinationPackId: packId, questionPackIdReassigned: Object.hasOwn(row.draft, "contentPackId") && row.draft.contentPackId !== packId,
        reviewer: approval.reviewer, reason: approval.reason, reviewedAt: approval.at,
        duplicateAcknowledgement: approval.duplicateAcknowledgement, reviewedEvidence: JSON.parse(approval.snapshot) };
    });
    const { candidate, sidecar } = buildArtifacts(game, packId, rows, banks);
    const manifest = canonicalJson({ manifestVersion: 1, serializationVersion: 2, game, packId, members,
      candidateSha256: hash(candidate), sidecarSha256: hash(sidecar) });
    const record = { id: hash(manifest), requestId, packId, createdAt: new Date().toISOString(), manifest, candidate, sidecar };
    db.prepare("INSERT INTO generations(id,requestId,requestHash,packId,createdAt,manifest,candidate,sidecar) VALUES(?,?,?,?,?,?,?,?)")
      .run(record.id, requestId, requestHash, packId, record.createdAt, manifest, candidate, sidecar);
    return storedResult(record);
  });
}

module.exports = { generateCandidate, loadGeneration, canonicalJson };
