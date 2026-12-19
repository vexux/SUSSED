const assert = require("node:assert/strict");
const test = require("node:test");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { inspect, digest } = require("../ingest/review");
const { allocate, prepare, select } = require("../ingest/prepare");
const { csv, writeReport, checkOutput } = require("../ingest/cli");

const root = fs.realpathSync.native(path.resolve(__dirname, "../.."));
function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sussed-dot-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function zip(dir, file, members) {
  const dest = path.join(dir, file);
  const script = `import json,zipfile,sys
with zipfile.ZipFile(sys.argv[1],"w") as z:
 for name,value in json.load(sys.stdin).items():
  z.writestr(name, value if isinstance(value,str) else json.dumps(value))`;
  execFileSync(process.platform === "win32" ? "python" : "python3",
    ["-I", "-X", "utf8", "-c", script, dest], { input: JSON.stringify(members) });
  return dest;
}

function approval(review, ...items) {
  return { binding: review.report.binding, reviewerId: "test", approvedAt: "2026-12-19",
    rationale: "Test fixture only", approve: items };
}

const sample = { text: "What did the imaginary cartographer stash in the attic?",
  correctCompletion: "A gigantic brass compass", sourceName: "Fixture", sourceUrl: "https://example.org/source",
  category: "space-astronomy", tags: ["test"], difficulty: "medium" };
function batch(bank, q, evidence, definitions = {}) {
  const pid = (bank === "bruh" ? "bruh-wtf-dot" : bank + "-s5k") + "-999";
  const pack = { contentPackId: pid, questions: [q] };
  if (bank === "bruh") Object.assign(pack, { formatVersion: 1, packType: "production" });
  const review = bank === "bruh" ? { records: [evidence] } :
    { evidence: { [q.id]: { support: "test only", locator: "test", ...evidence } }, newFranchises: definitions };
  return { ["playable/" + pid + ".json"]: pack, ["review/" + pid + "-review.json"]: review };
}

function checkPatch(patch) {
  execFileSync("git", ["apply", "--check", "--whitespace=error", "-"], { cwd: root, input: patch });
  return patch.toString("utf8");
}

test("Dot audit binds prompts, answers and decisions to the original, keeps equivalents informational", t => {
  const dir = workspace(t);
  const anime = path.join(root, "server/games/fact-or-cap/content/anime");
  const pack = fs.readdirSync(anime).filter(name => name.endsWith(".json"))
    .map(name => JSON.parse(fs.readFileSync(path.join(anime, name), "utf8"))).find(p => p.questions.length >= 3);
  const [q, stale, advisory] = pack.questions;
  const cards = [q, stale, advisory].map(item => ({ bank: "anime", id: item.id, prompt: item.text }));
  const ids = cards.map(c => c.id);
  const keys = pack.questions.slice(0, 3).map(item => ({ id: item.id, answer: item.correctCompletion }));
  keys[1].answer += " (old)";
  const src = zip(dir, "input.zip", { "prompts/001.json": cards, "keys/001.json": keys });
  const checkpoint = { completed_rounds: 1, next_round: 2, processed_ids: ids,
    archive: "input.zip", archive_sha256: digest(fs.readFileSync(src)) };
  const findings = cards.map((c, i) => ({ id: c.id, bank: "anime", issue: "test", original: c.prompt,
    suggested_text: i === 2 ? "" : "A new, much clearer test prompt?", suggested_answer: "", reason: "test" }));
  const equivalents = [{ id: q.id, true_answer: q.correctCompletion, player_answer: "Not an edit" }];
  const contents = {
    "checkpoint.json": checkpoint, "blind/001.json": cards, "equivalent-answers.json": equivalents,
    "rounds/001.json": { round: 1, processed_ids: ids, findings, equivalents },
    "findings.csv": csv([Object.keys(findings[0]), ...findings.map(f => Object.values(f))]),
  };
  const review = inspect(root, zip(dir, "audit.zip", contents));
  assert.deepEqual(review.report.summary, { review: 1, stale: 1, advisory: 1 });
  const delta = inspect(root, path.join(dir, "audit.zip"), { prior: [path.join(dir, "audit.zip")] }).report;
  assert.equal(delta.rows.length, 0);
  assert.equal(delta.skippedFindings, 3);
  assert.equal(delta.skippedExamples, 1);
  assert.throws(() => select(review, approval(review, { id: q.id, promt: "typo" })), /overrides/);
  assert.throws(() => prepare(review, approval(review)), /Explicit approvals/);
  assert.throws(() => select(review, { ...approval(review), binding: {} }), /Stale/);
  for (const item of [stale, advisory]) assert.throws(() => select(review, approval(review, { id: item.id })), /Unavailable/);
  const patch = checkPatch(prepare(review, approval(review, { id: q.id })));
  assert.match(patch, /much clearer test prompt/);
  assert.doesNotMatch(patch, /Not an edit|CONTENT.md|ledger.json/);
  writeReport(dir, review.report);
  fs.writeFileSync(path.join(dir, "decisions.json"), "preserve me");
  writeReport(dir, review.report);
  assert.equal(fs.readFileSync(path.join(dir, "decisions.json"), "utf8"), "preserve me");
  checkpoint.archive_sha256 = "changed";
  assert.throws(() => inspect(root, zip(dir, "bad.zip", contents)), /checksum mismatch/);
});

test("General classification, prior drafts, holds, exact duplicates and missing evidence", t => {
  const dir = workspace(t);
  const q = { ...sample, id: "general-s5k-999-001" };
  const metadata = { topicId: "space-astronomy", subtopicId: "solar-system-objects", questionType: "identification",
    underlyingClaimSummary: "Fixture only" };
  const members = batch("general", q, metadata);
  const file = zip(dir, "general.zip", members);
  const cli = path.join(root, "studio/ingest/cli.js");
  const run = (command, ...args) => execFileSync(process.execPath, [cli, command, file, "--out", dir, ...args],
    { cwd: root, stdio: "pipe" });
  run("inspect");
  const decisionsFile = path.join(dir, "decisions.json");
  const decisions = JSON.parse(fs.readFileSync(decisionsFile));
  assert.deepEqual(decisions.approve, []);
  fs.writeFileSync(decisionsFile, JSON.stringify({ ...decisions, reviewerId: "test", approvedAt: "2026-12-19",
    rationale: "Verified synthetic test record.", approve: [{ id: q.id }] }));
  run("inspect");
  run("prepare", "--decisions", decisionsFile);
  const patches = fs.readdirSync(dir).filter(file => file.endsWith(".patch"));
  assert.equal(patches.length, 1);
  const patch = checkPatch(fs.readFileSync(path.join(dir, patches[0])));
  assert.match(patch, /general-space-astronomy-\d{3}\.json/);
  assert.match(patch, /general-topic-ledger.json/);
  assert.match(patch, /CONTENT.md/);
  assert.deepEqual(inspect(root, file, { prior: [file] }).report.summary, { previous: 1 });
  const pack = members["playable/general-s5k-999.json"];
  const notes = members["review/general-s5k-999-review.json"].evidence;
  pack.questions.push({ ...q, id: "dupe" }, { ...q, id: "missing" }, { ...q, id: "held" });
  notes.dupe = notes[q.id];
  pack.questions.push({ ...q, id: "different-source" });
  notes["different-source"] = { ...notes[q.id], sourceName: "Different source" };
  members["general-s5k-overlap-review.json"] = { newCandidateSignals: [{ disposition: "hold", candidateId: "held" }] };
  const check = inspect(root, zip(dir, "more.zip", members));
  assert.deepEqual(check.report.summary, { review: 2, blocked: 2, held: 1 });
  assert.throws(() => select(check, approval(check, { id: q.id }, { id: "dupe", note: "test" })), /Same prompt/);
});

test("Anime allocations preserve franchise groups, add definitions and cap packs at 100", t => {
  const dir = workspace(t);
  const q = { ...sample, category: "test-new-show", id: "anime-s5k-999-001" };
  const file = zip(dir, "anime.zip", batch("anime", q, { franchiseId: q.category },
    { [q.category]: { displayName: "Test New Show", aliases: [] } }));
  const review = inspect(root, file);
  const patch = checkPatch(prepare(review, approval(review, { id: q.id })));
  assert.match(patch, /anime-t-z-\d{3}\.json/);
  assert.match(patch, /anime-franchise-ledger.json/);
  assert.match(patch, /Test New Show/);
  const rows = Array.from({ length: 207 }, (_, i) => ({ franchiseId: i < 99 ? "one" : "other", id: "q" + i }));
  const packs = allocate("anime", rows, [{ packId: "anime-l-o-005" }]);
  assert.deepEqual(packs.map(p => p.rows.length), [99, 100, 8]);
  assert.equal(packs[0].name, "anime-l-o-006");
});

test("Bruh keeps required player slots and updates history and category links", t => {
  const dir = workspace(t);
  const q = { contentPackId: "bruh-wtf-dot-999", id: "bruh-dot-999-001", requiredPlayers: 1,
    category: "work-life", prompt: "{{player1}} hires a singing cactus. What does it do at lunch?", tags: ["evergreen"] };
  const file = zip(dir, "bruh.zip", batch("bruh", q, { questionId: q.id, categoryId: q.category,
    templateFamilyId: "test-family", premiseFingerprint: "cactus-hire" }));
  const review = inspect(root, file);
  assert.throws(() => select(review, approval(review, { id: q.id, text: "{{player1}} and {{player1}}" })), /placeholder|player/);
  const patch = checkPatch(prepare(review, approval(review, { id: q.id })));
  assert.match(patch, /bruh-wtf-work-life-\d{3}\.json/);
  assert.match(patch, /question-history.json/);
  assert.match(patch, /cactus-hire/);
  const production = [...review.inv.live.values()].filter(entry => !entry.fixture);
  const total = (production.length + 1).toLocaleString("en-US");
  assert.ok(patch.includes(total + " production questions"));
  // Appending also adds a comma to the former final history record.
  const history = patch.split("\n").filter(line => /^[+-]    \{ "questionId"/.test(line));
  assert.equal(history.length, 3);
  assert.equal(history[1].slice(1), history[0].slice(1) + ",");
  assert.ok(history[2].includes(q.id));
  assert.match(patch, /CONTENT.md/);
});

test("unsafe ZIP members are refused and spreadsheet formulas are escaped", t => {
  const dir = workspace(t);
  assert.throws(() => inspect(root, zip(dir, "unsafe.zip", { "../outside.json": {} })), /Unsafe/);
  assert.throws(() => checkOutput(root, path.join(root, "server/games")), /outside Git/);
  assert.doesNotThrow(() => checkOutput(root, path.join(root, "studio/.local/ingest")));
  assert.match(csv([["=SUM(2,3)"]]), /'=SUM/);
});
