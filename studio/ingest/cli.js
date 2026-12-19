const fs = require("node:fs");
const path = require("node:path");
const { parseArgs } = require("node:util");
const { execFileSync } = require("node:child_process");
const { inspect, digest } = require("./review");
const { prepare } = require("./prepare");

function csv(rows) {
  function cell(value) {
    const raw = String(value ?? "");
    const escaped = /^[\s\u0000-\u001f]*[=+@-]/u.test(raw) ? "'" + raw : raw;
    return '"' + escaped.replaceAll('"', '""') + '"';
  }
  return "\ufeff" + rows.map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

function writeReport(out, report) {
  const isAudit = report.kind === "audit";
  const header = ["ID", "Bank", "Status", isAudit ? "Round" : "Pack", "Issue", "Prompt", "Answer",
    "Proposed prompt", "Proposed answer", "Reason", "Validation", "Source", "Evidence"];
  const rows = report.rows.map(r => [r.id, r.bank, r.status, r.round ?? r.pack, r.issue,
    isAudit ? r.original : r.prompt, isAudit ? r.originalAnswer : r.answer,
    isAudit ? r.prompt : "", isAudit ? r.answer : "", r.reason,
    [...r.flags, ...(r.errors ?? [])].join(" / "), r.sourceUrl, r.evidence?.support]);
  const files = {
    "review.json": JSON.stringify(report, null, 2) + "\n",
    "review.csv": csv([header, ...rows]),
    "decisions.json": JSON.stringify({ binding: report.binding, reviewerId: "", approvedAt: "",
      rationale: "", approve: [] }, null, 2) + "\n",
  };
  if (isAudit) {
    files["alternate-answers.csv"] = csv([["ID", "Correct answer", "Simulated answer", "Reason"],
      ...report.examples.map(x => [x.id, x.true_answer, x.player_answer, x.explanation])]);
  }
  fs.mkdirSync(out, { recursive: true, mode: 0o700 });
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(out, name);
    if (fs.existsSync(file)) {
      if (name !== "decisions.json" && fs.readFileSync(file, "utf8") !== data) {
        throw new Error("Output already contains a different review. Choose a new --out directory.");
      }
      continue;
    }
    fs.writeFileSync(file, data, { flag: "wx", mode: 0o600 });
  }
}

// Keep unpublished prompts and audit keys outside tracked project paths.
function checkOutput(root, out) {
  let ancestor = out;
  while (!fs.existsSync(ancestor)) {
    if (ancestor === path.dirname(ancestor)) throw new Error("Output path unavailable");
    ancestor = path.dirname(ancestor);
  }
  const actual = path.resolve(fs.realpathSync.native(ancestor), path.relative(ancestor, out));
  const local = path.join(root, "studio", ".local");
  if (actual === local || actual.startsWith(local + path.sep)) return;
  for (let dir = actual; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, ".git"))) throw new Error("Choose an output folder outside Git or in studio/.local");
  }
}

function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      source: { type: "string" }, prior: { type: "string", multiple: true },
      out: { type: "string" }, decisions: { type: "string" }, help: { type: "boolean" },
    },
  });
  const [command, input] = positionals;
  const usage = "ingest inspect <zip> [--source original.zip] [--prior earlier.zip] [--out folder]\n" +
    "ingest prepare <zip> --decisions decisions.json [same import options]";
  if (values.help) return console.log(usage);
  if (!["inspect", "prepare"].includes(command) || positionals.length !== 2 ||
      (command === "prepare") !== !!values.decisions) throw new Error(usage);
  const resolve = p => path.resolve(process.env.INIT_CWD || process.cwd(), p);
  const root = fs.realpathSync.native(path.resolve(__dirname, "../.."));
  const review = inspect(root, resolve(input), {
    source: values.source && resolve(values.source), prior: values.prior?.map(resolve),
  });
  const { report } = review;
  const out = values.out ? resolve(values.out) :
    path.join(root, "studio", ".local", "ingest", digest(JSON.stringify(report)).slice(0, 16));
  checkOutput(root, out);
  console.log(report.kind, report.summary);
  if (report.checkpoint) {
    if (values.prior) console.log("Skipped prior findings:", report.skippedFindings, "Prior examples:", report.skippedExamples);
    console.log("Audited:", report.checkpoint.processed_ids.length, "Stale:", report.stale.length,
      "Informational examples:", report.examples.length, "Next round:", report.checkpoint.next_round);
  } else console.log("Archive hold IDs:", report.holds.length);
  if (command === "inspect") {
    writeReport(out, report);
    console.log("Review folder:", out);
    return;
  }
  const decisions = JSON.parse(fs.readFileSync(resolve(values.decisions), "utf8").replace(/^\uFEFF/u, ""));
  const patch = prepare(review, decisions);
  execFileSync("git", ["apply", "--check", "--whitespace=error", "-"], { cwd: root, input: patch, windowsHide: true });
  fs.mkdirSync(out, { recursive: true, mode: 0o700 });
  const file = path.join(out, "approved-" + digest(patch).slice(0, 16) + ".patch");
  if (!fs.existsSync(file)) fs.writeFileSync(file, patch, { flag: "wx", mode: 0o600 });
  if (!patch.equals(fs.readFileSync(file))) throw new Error("Existing patch mismatch");
  console.log("Validated", decisions.approve.length, "approved rows. No repository files changed.");
  console.log("Patch:", file);
}

if (require.main === module) {
  try { run(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { csv, writeReport, checkOutput };
