const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { fixture } = require("./publicationFixture.cjs");
const { pack } = require("./batchFixture.cjs");
const { directories, incoming, ledgers } = require("../server/inventory");
const { git, transactionDir } = require("../server/publicationWorktree");
const { preview } = require("../server/publicationPreview");
const { publish, pathsFor, readReceipt } = require("../server/publicationBridge");
const { workspace, operation, digest } = require("../server/drafts");
const { analyse } = require("../server/batchValidation");
const { transaction, importFile } = require("../server/batchStore");
const { saveDraft, recordReview } = require("../server/batchWrites");
const { bulkOperation } = require("../server/batchBulk");
const { generateCandidate } = require("../server/candidateGeneration");
const { handoff } = require("../server/generationHandoff");

const classification = { topicId: "science", subtopicId: "space", questionType: "identification",
  underlyingClaimSummary: "Synthetic claim", repetitionReview: { outcome: "no-known-overlap", note: "Checked fixtures." } };

function generated(t, target = "anime") {
  const f = fixture(t);
  const { repo } = f;
  const data = path.join(f.temp, "data");
  for (const game of ["anime", "general"])
    f.write(directories[game] + "/" + game + ".json", JSON.stringify(pack(game, 1)));
  const ledger = { ledgerVersion: 1, bankSnapshot: { questionCount: 1, contentPackCount: 1 },
    franchises: [{ franchiseId: "moon", displayName: "Moon", aliases: [], questionCount: 1,
      packMemberships: [{ contentPackId: "anime", questionIds: ["anime-0"] }] }] };
  f.write(ledgers.anime, JSON.stringify(ledger));
  const { id: questionId, sourceName, sourceUrl } = pack("general", 1).questions[0];
  f.write(ledgers.general, JSON.stringify({
    ledgerVersion: 1,
    baselineSnapshot: { publishedQuestionCount: 1, publishedContentPackCount: 1, attributionMetadataPresentCount: 1,
      contentPacks: [{ fileName: "general.json", contentPackId: "general", questionCount: 1 }],
      editorialDistribution: { basis: "fixture", topicCounts: { science: 1 }, questionTypeCounts: { identification: 1 } } },
    taxonomy: [{ topicId: "science", label: "Science", subtopics: ["space"] }],
    classificationConventions: { questionTypes: ["identification"] },
    questionRecords: [{ legacyIdentity: { gameId: "fact-or-cap", contentPackId: "general", questionId },
      editorialClassification: { ...classification, status: "provisional-editorial-classification" }, legacyMetadata: {},
      sourceReview: { attributionMetadataPresent: true, sourceName, sourceUrl, rightsOrReuse: "unknown",
        claimVerification: "not-assessed-by-this-ledger", claimSourceSupport: "not-assessed-by-this-ledger" } }],
    repetitionReviewClusters: [], suspectedSemanticDuplicates: []
  }));
  git(repo, ["add", "--", directories.anime, directories.general, ledgers.anime, ledgers.general]);
  git(repo, ["commit", "-m", "Synthetic reference data"]);
  git(repo, ["worktree", "add", "-b", "data", data, "dev"]);
  const paths = pathsFor(fs.realpathSync.native(data));
  t.after(() => fs.rmSync(paths.temporaryEvidenceDirectory, { recursive: true, force: true }));
  const tx = run => transaction(repo, true, run);
  const decide = (db, decision) => {
    const { rows, batches } = analyse(db, repo);
    recordReview(db, rows[0], batches[0], { reviewer: "Source editor", reason: "Checked source", decision });
  };
  const targets = tx(db => {
    importFile(db, Buffer.from(JSON.stringify(pack("origin", 1))), "input.json", "upload", target);
    const [row] = analyse(db, repo).rows;
    const metadata = target === "anime" ? { franchiseId: "moon" } : classification;
    const edit = new Map([[row.id, { draft: row.draft, metadata }]]);
    saveDraft(db, row, analyse(db, repo, row.id, edit).rows[0]);
    decide(db, "approved");
    const current = () => analyse(db, repo).rows.map(r => ({ id: r.id, token: r.actionToken }));
    bulkOperation(db, repo, { confirmed: true, targets: current(), action: "select" });
    return current();
  });
  const g = generateCandidate(repo, { game: target, packId: "out", targets, requestId: randomUUID() });
  const transfer = () => handoff(repo, g.id);
  const file = name => path.join(repo, incoming, name);
  function ready() {
    const { draftId: id, filename, sideName } = transfer();
    const draft = workspace(repo, id);
    assert.equal(preview(repo, id, { version: draft.version }).status, "blocked");
    const reviewed = operation(repo, id, "review", { ...f.review, version: draft.version });
    const pending = preview(repo, id, { version: reviewed.version });
    assert.equal(pending.status, "needs-decisions", JSON.stringify(pending.blockers));
    const body = { version: reviewed.version, approval: { ...f.body.approval, target: pending.review.target, contentPackId: "out",
      candidateSha256: pending.review.candidateSha256, ledgerMetadataSha256: pending.review.ledgerMetadataSha256,
      decisions: [{ questionId: "origin-0", outcome: "publish" }] } };
    const exact = preview(repo, id, body);
    assert.equal(exact.status, "preview-ready", JSON.stringify(exact.blockers));
    assert.equal(exact.evidence.generationId, g.id);
    const confirm = () => publish(repo, id, { ...body, expectedPreviewId: exact.previewId, confirmation: "publish " + exact.previewId });
    return { confirm, id, body, filename, sideName };
  }
  return { ...f, data, paths, tx, decide, g, transfer, file, ready };
}

test("generated General classifications reach the native ledger with exact question identity", t => {
  const f = generated(t, "general");
  const { confirm } = f.ready();
  assert.equal(confirm().status, "published");
  const ledger = JSON.parse(fs.readFileSync(f.paths.generalLedger));
  const record = ledger.questionRecords.find(r => r.legacyIdentity.contentPackId === "out");
  assert.equal(record.legacyIdentity.questionId, "origin-0");
  assert.deepEqual(record.editorialClassification.repetitionReview, classification.repetitionReview);
});

test("revocation after exact preview blocks confirmation even with byte-identical artifacts", t => {
  const f = generated(t);
  const { confirm, id, body, filename, sideName } = f.ready();
  const before = fs.readFileSync(f.paths.animeLedger);
  f.tx(db => f.decide(db, "rejected"));
  assert.deepEqual(fs.readFileSync(f.file(filename)), f.g.candidate);
  assert.deepEqual(fs.readFileSync(f.file(sideName)), f.g.sidecar);
  assert.throws(confirm, /current selected approval/);
  assert.throws(() => preview(f.repo, id, body), /current selected approval/);
  f.tx(db => f.decide(db, "approved"));
  assert.throws(f.transfer, /current selected approval/);
  assert.deepEqual(fs.readFileSync(f.paths.animeLedger), before);
  assert.equal(fs.existsSync(transactionDir(f.data)), false);
  assert.equal(git(f.data, ["status", "--porcelain"]), "");
});

test("generated publication locks source writes during installation, binds receipt and permits exact retries", t => {
  const f = generated(t);
  const { confirm } = f.ready();
  const link = fs.linkSync;
  let checked = false;
  t.mock.method(fs, "linkSync", (src, dst) => {
    if (dst === path.join(f.data, directories.anime, "out.json")) {
      const competing = new DatabaseSync(path.join(f.repo, "studio/.local/import-batches/workspace.sqlite"));
      try { assert.throws(() => competing.exec("BEGIN IMMEDIATE"), /locked/); checked = true; }
      finally { competing.close(); }
    }
    link(src, dst);
  });
  const result = confirm();
  assert.ok(checked);
  assert.equal(result.status, "published");
  assert.equal(readReceipt(f.data, result.receipt.transactionId).receipt.generationId, f.g.id);
  assert.equal(confirm().status, "already-published");
  assert.equal(fs.existsSync(transactionDir(f.data)), false);
  const file = path.join(f.paths.trackedReceiptDirectory, result.receipt.transactionId + ".json");
  fs.writeFileSync(file, JSON.stringify({ ...result.receipt, generationId: "0".repeat(64) }));
  assert.throws(confirm, /Invalid tracked receipt/);
});

test("changed generated sidecar during installation rolls back the native transaction", t => {
  const f = generated(t);
  const { confirm, sideName } = f.ready();
  const link = fs.linkSync;
  t.mock.method(fs, "linkSync", (src, dst) => {
    link(src, dst);
    if (dst === path.join(f.data, directories.anime, "out.json")) fs.appendFileSync(f.file(sideName), " ");
  });
  assert.throws(confirm, /rolled back/);
  assert.equal(fs.existsSync(transactionDir(f.data)), false);
  assert.equal(git(f.data, ["status", "--porcelain"]), "");
  assert.throws(f.transfer, /changed generated file/);
});

test("interruption after sidecar install never accepts a partial or externally completed pair", t => {
  const f = generated(t);
  const link = fs.linkSync;
  let filename;
  t.mock.method(fs, "linkSync", (src, dst) => {
    if (dst.endsWith("-franchises.json")) return link(src, dst);
    filename = dst;
    throw Error("Simulated interruption");
  });
  assert.throws(f.transfer, /Simulated interruption/);
  t.mock.restoreAll();
  assert.deepEqual(fs.readFileSync(f.file("out-franchises.json")), f.g.sidecar);
  assert.equal(fs.existsSync(filename), false);
  assert.throws(f.transfer, /Partial or foreign/);
  fs.writeFileSync(filename, f.g.candidate);
  assert.throws(f.transfer, /Partial or foreign/);
  const id = digest(path.basename(filename));
  assert.throws(() => preview(f.repo, id, { version: workspace(f.repo, id).version }), /no verified handoff/);
});

test("handoff refuses ambiguous files, renamed candidates, modified approval evidence and lost selections", t => {
  const f = generated(t);
  const first = f.transfer();
  assert.deepEqual(f.transfer(), first);
  const { filename, draftId } = first;
  const draft = workspace(f.repo, draftId);
  const linked = f.file("hardlink.tmp");
  fs.linkSync(f.file(filename), linked);
  assert.throws(f.transfer, /linked/);
  fs.unlinkSync(linked);
  for (const [action, body] of [["candidate", { pack: draft.pack }], ["metadata", { metadata: {} }], ["target", { target: "general" }]])
    assert.throws(() => operation(f.repo, draftId, action, { version: draft.version, ...body }), /immutable/);
  fs.renameSync(f.file(filename), f.file("renamed.json"));
  const id = digest("renamed.json");
  assert.throws(() => preview(f.repo, id, { version: workspace(f.repo, id).version }), /sealed handoff/);
  fs.renameSync(f.file("renamed.json"), f.file(filename));
  fs.writeFileSync(f.file("another.json"), f.g.candidate);
  assert.throws(f.transfer, /Ambiguous incoming/);
  fs.unlinkSync(f.file("another.json"));
  f.tx(db => db.exec("UPDATE reviews SET reviewer='Different'"));
  assert.throws(f.transfer, /membership/);
  f.tx(db => db.exec("UPDATE reviews SET reviewer='Source editor'; UPDATE approvedSelection SET version=version+1"));
  assert.throws(f.transfer, /current selected approval/);
});
