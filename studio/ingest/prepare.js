const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { isDeepStrictEqual } = require("node:util");
const { directories } = require("../server/inventory");
const { makeAnimeLedgerUpdate } = require("../../server/games/fact-or-cap/animeLedgerPreview");
const { buildGeneralTopicLedgerUpdate } = require("../../server/games/fact-or-cap/generalTopicLedgerPreview");
const { compareGeneralTopicLedger } = require("../../server/games/fact-or-cap/generalTopicLedgerReport");
const { buildQuestionInventory } = require("../../server/games/fact-or-cap/questionInventory");
const { loadQuestionPacks } = require("../../server/games/bruh-wtf/questionLibrary");
const { ledgerPaths, catalog, validate, indexPrompts, nonempty, text, inventory } = require("./review");

const json = value => JSON.stringify(value, null, 2) + "\n";
const count = n => n.toLocaleString("en-US");
const pad = n => String(n).padStart(3, "0");

function select({ inv, report }, decisions) {
  if (!isDeepStrictEqual(decisions.binding, report.binding)) throw new Error("Stale review. Inspect again.");
  if (!nonempty(decisions.reviewerId) || !nonempty(decisions.rationale) ||
      !nonempty(decisions.approvedAt) || !Number.isFinite(Date.parse(decisions.approvedAt)) ||
      !Array.isArray(decisions.approve) || !decisions.approve.length) {
    throw new Error("Explicit approvals, reviewerId, approvedAt and rationale required");
  }
  const byId = new Map(report.rows.map(row => [row.id, row]));
  const index = indexPrompts(inv.live);
  return decisions.approve.map(decision => {
    if (!decision || !nonempty(decision.id) || Object.entries(decision).some(([key, value]) =>
      !["id", "note", "text", "answer"].includes(key) || !nonempty(value))) {
      throw new Error("Each approval needs an id and only nonempty note, text or answer overrides");
    }
    const { id, note } = decision;
    const row = byId.get(id);
    if (!row || !["review", "repair"].includes(row.status)) throw new Error("Unavailable or repeated approval: " + id);
    byId.delete(id);
    const audit = report.kind === "audit", { bank } = row;
    if (row.status === "repair" && !nonempty(decision.text)) throw new Error("Edited text required for " + id);
    const q = { ...(audit ? inv.live.get(id).q : row.q) };
    q[bank === "bruh" ? "prompt" : "text"] = decision.text ?? row.prompt;
    if (bank !== "bruh") q.correctCompletion = decision.answer ?? (row.answer || q.correctCompletion);
    else if (decision.answer != null) throw new Error("Bruh prompts cannot have answers");
    const errors = validate(bank, q, row.pack);
    if (errors.length) throw new Error(id + ": " + errors.join(", "));
    const match = index.match(id, text(q));
    if (match?.startsWith("Same prompt")) throw new Error(id + ": " + match);
    if ((match || row.flags.length) && !nonempty(note)) throw new Error("Review note required for " + id);
    if (audit && text(q) === row.original && q.correctCompletion === row.originalAnswer) {
      throw new Error("Unchanged edit: " + id);
    }
    index.add(id, text(q));
    return { ...row, q, note: note || decisions.rationale };
  });
}

function allocate(bank, selected, existing) {
  const groups = new Map();
  for (const row of selected) {
    const { q, franchiseId, evidence } = row;
    const prefix = bank === "general" ? "general-" + evidence.topicId :
      bank === "bruh" ? "bruh-wtf-" + q.category :
        "anime-" + ["0-c", "d-g", "h-k", "l-o", "p-s", "t-z"].find(r => r[0] <= franchiseId[0] && franchiseId[0] <= r[2]);
    const key = franchiseId ?? evidence.subtopicId ?? String(q.requiredPlayers);
    if (!groups.has(prefix)) groups.set(prefix, new Map());
    const group = groups.get(prefix);
    if (!group.has(key)) group.set(key, []);
    group.get(key).push(row);
  }
  const additions = [];
  for (const [prefix, groupsByKey] of groups) {
    let seq = 0, current;
    for (const { packId } of existing) {
      if (packId.startsWith(prefix + "-") && /^\d+$/.test(packId.slice(prefix.length + 1))) {
        seq = Math.max(seq, Number(packId.slice(prefix.length + 1)));
      }
    }
    for (const key of [...groupsByKey.keys()].sort()) {
      const rows = groupsByKey.get(key).sort((a, b) => a.id.localeCompare(b.id));
      if (bank === "anime" && current && current.rows.length + rows.length > 100) current = null;
      for (const row of rows) {
        if (!current || current.rows.length === 100) {
          if (++seq > 999) throw new Error("Pack numbering exhausted for " + prefix);
          current = { prefix, name: prefix + "-" + pad(seq), rows: [] };
          additions.push(current);
        }
        current.rows.push(row);
      }
    }
  }
  return additions;
}

function updateCatalog(markdown, bank, additions, totals) {
  function replace(pattern, value) {
    if (!pattern.test(markdown)) throw new Error("Unrecognized catalog layout: " + pattern);
    markdown = markdown.replace(pattern, () => value);
  }
  replace(/[\d,]+ production questions in \d+ packs/, count(totals.all) + " production questions in " + totals.packs + " packs");
  const dir = directories[bank].slice("server/games/".length);
  const unit = bank === "bruh" ? " prompts" : " questions";
  replace(new RegExp("\\[[0-9,]+" + unit + "\\]\\(" + dir + "/\\)"), "[" + count(totals.size) + unit + "](" + dir + "/)");
  if (bank === "anime") {
    replace(/\d+ franchises across \d+ packs/, totals.series + " franchises across " + totals.bankPacks + " packs");
    const start = markdown.indexOf("| [anime-"), end = markdown.indexOf("\n\n## Bruh WTF", start);
    if (start < 0 || end < 0) throw new Error("Anime directory not found");
    const lines = markdown.slice(start, end).split("\n");
    for (const { name, rows } of additions) {
      lines.push(`| [${name}](${dir}/${name}.json) | \`${rows[0].franchiseId}\` | \`${rows.at(-1).franchiseId}\` | ${rows.length} |`);
    }
    return markdown.slice(0, start) + lines.sort().join("\n") + markdown.slice(end);
  }
  const lines = markdown.split("\n");
  for (const { name, prefix, rows } of additions) {
    let i = lines.findIndex(line => line.includes("(" + dir + "/" + prefix + "-001.json)"));
    const link = `[${name.slice(-3)}](${dir}/${name}.json)`;
    if (i === -1) {
      const end = lines.indexOf("## Adding questions");
      if (end < 0 || !name.endsWith("-001")) throw new Error("Missing directory row for " + prefix);
      const label = prefix.replace(/^bruh-wtf-|^general-/, "").replaceAll("-", " ");
      i = bank === "bruh" ? end - 1 : lines.indexOf("## Anime") - 1;
      if (i < 0) throw new Error("Missing directory section");
      lines.splice(i, 0, `| ${label[0].toUpperCase() + label.slice(1)} | ${rows.length} | ${link} |`);
    } else {
      const cells = lines[i].split(" | ");
      if (cells.length !== 3 || !/^\d+$/.test(cells[1])) throw new Error("Invalid directory row for " + prefix);
      cells[1] = String(Number(cells[1]) + rows.length);
      cells[2] = cells[2].slice(0, -2) + " · " + link + " |";
      lines[i] = cells.join(" | ");
    }
  }
  return lines.join("\n");
}

function addPacks(root, inv, bank, selected, approval) {
  const additions = allocate(bank, selected, inv.banks[bank]);
  const existing = inv.banks[bank].map(p => ({ contentPackId: p.packId, questions: p.questions, fileName: p.name }));
  let ledger = structuredClone(inv.metadata[bank]);
  const classifications = [];
  const known = new Set(ledger.franchises?.map(f => f.franchiseId));
  for (const { name, rows } of additions) {
    const questions = rows.map(({ q }) => {
      const item = { ...q };
      if (bank === "bruh") item.contentPackId = name;
      else delete item.contentPackId;
      return item;
    });
    const pack = { contentPackId: name, questions };
    if (bank === "bruh") {
      Object.assign(pack, { formatVersion: 1, packType: "production" });
      for (const { id, evidence, note, q } of rows) {
        ledger.questions.push({ questionId: id, status: "accepted", categoryId: q.category,
          templateFamilyId: evidence.templateFamilyId, premiseFingerprint: evidence.premiseFingerprint,
          packId: name, reviewDate: new Date(approval.approvedAt).toISOString().slice(0, 10),
          trendReferences: evidence.trendReferences ?? [], editorialNotes: note });
      }
    } else if (bank === "anime") {
      const manifest = { manifestVersion: 1, entries: [], franchises: [] };
      for (const row of rows) {
        if (!known.has(row.franchiseId)) {
          known.add(row.franchiseId);
          manifest.franchises.push(row.definition);
        }
        manifest.entries.push({ questionId: row.id, franchiseId: row.franchiseId });
      }
      const result = makeAnimeLedgerUpdate(ledger, manifest, pack, existing);
      if (!result.valid) throw new Error(result.errors.join("\n"));
      ledger = result.updatedLedger;
      existing.push({ ...pack, fileName: name + ".json" });
    } else {
      for (const row of rows) {
        const { topicId, subtopicId, questionType, underlyingClaimSummary } = row.evidence;
        classifications.push({ contentPackId: name, questionId: row.id, topicId, subtopicId,
          questionType, underlyingClaimSummary, repetitionReview: {
            outcome: row.flags.some(s => /Similar wording|Related IDs|Same prompt/.test(s)) ? "flagged" : "no-known-overlap",
            note: row.note } });
      }
    }
    fs.writeFileSync(path.join(root, directories[bank], name + ".json"), json(pack), { flag: "wx" });
  }
  if (bank === "general") {
    const result = buildGeneralTopicLedgerUpdate({ ledger, contentDirectory: path.join(root, directories.general),
      manifest: { manifestVersion: 1, classifications } });
    if (!result.valid) throw new Error(result.errors.join("\n"));
    ledger = result.updatedLedger;
  }
  const ledgerText = bank === "bruh" ?
    '{\n  "formatVersion": 1,\n  "questions": [\n' + ledger.questions.map(q =>
      "    { " + Object.entries(q).map(([k, v]) => JSON.stringify(k) + ": " + JSON.stringify(v)).join(", ") + " }"
    ).join(",\n") + "\n  ]\n}\n" : json(ledger);
  fs.writeFileSync(path.join(root, ledgerPaths[bank]), ledgerText);
  const production = Object.values(inv.banks).flat().filter(p => !p.fixture);
  const counts = {
    all: production.reduce((n, p) => n + p.questions.length, 0) + selected.length,
    packs: production.length + additions.length,
    size: inv.banks[bank].filter(p => !p.fixture).reduce((n, p) => n + p.questions.length, 0) + selected.length,
    series: ledger.franchises?.length, bankPacks: inv.banks[bank].length + additions.length,
  };
  fs.writeFileSync(path.join(root, catalog), updateCatalog(inv.files.get(catalog).toString().replaceAll("\r\n", "\n"), bank, additions, counts));
}

function editPacks(root, inv, selected) {
  const edits = new Map();
  for (const row of selected) {
    const file = directories[row.bank] + "/" + row.pack + ".json";
    if (!edits.has(file)) edits.set(file, JSON.parse(inv.files.get(file)));
    const q = edits.get(file).questions.find(q => q.id === row.id);
    if (row.bank === "bruh") q.prompt = row.q.prompt;
    else Object.assign(q, { text: row.q.text, correctCompletion: row.q.correctCompletion });
  }
  for (const [name, pack] of edits) fs.writeFileSync(path.join(root, name), json(pack));
}

function verify(root) {
  const inv = inventory(root);
  const contentDirectory = path.join(root, directories.general);
  const facts = buildQuestionInventory({ contentDirectories: {
    "fact-or-cap": contentDirectory, "fact-or-cap-anime": path.join(root, directories.anime),
  } });
  if (facts.hasErrors) throw new Error("Fact or Cap inventory validation failed");
  const general = compareGeneralTopicLedger({ ledger: inv.metadata.general, contentDirectory });
  if (!general.reconciliation.valid) throw new Error(general.reconciliation.errors.join("\n"));
  const packs = inv.banks.anime.map(p => ({ contentPackId: p.packId, fileName: p.name, questions: p.questions }));
  const anime = makeAnimeLedgerUpdate(inv.metadata.anime, { manifestVersion: 1, entries: [] },
    { contentPackId: "check-only", questions: [] }, packs);
  if (!anime.valid) throw new Error(anime.errors.join("\n"));
  loadQuestionPacks(path.join(root, directories.bruh));
  const accepted = inv.metadata.bruh.questions.filter(q => q.status === "accepted")
    .map(q => [q.packId, q.questionId, q.categoryId]).sort();
  const published = inv.banks.bruh.filter(p => !p.fixture)
    .flatMap(p => p.questions.map(q => [p.packId, q.id, q.category])).sort();
  if (!isDeepStrictEqual(accepted, published)) throw new Error("Bruh WTF history mismatch");
  return inv;
}

// Build the diff against an isolated, throwaway index. Never stage the user's work.
function prepare(review, decisions) {
  const selected = select(review, decisions);
  const { inv, report } = review;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sussed-ingest-"));
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (name.startsWith("GIT_")) delete env[name];
  const git = (...args) => execFileSync("git", ["-c", "core.autocrlf=input", ...args], {
    cwd: tmp, env, maxBuffer: 64 * 1024 * 1024, windowsHide: true,
  });
  try {
    for (const [name, raw] of inv.files) {
      const file = path.join(tmp, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, raw.toString("utf8").replaceAll("\r\n", "\n"));
    }
    git("init", "--quiet");
    git("add", "--force", "--", "server/games");
    if (report.kind === "audit") editPacks(tmp, inv, selected);
    else addPacks(tmp, inv, selected[0].bank, selected, decisions);
    const after = verify(tmp);
    for (const { id, q } of selected) {
      const actual = after.live.get(id)?.q;
      if (!actual || text(actual) !== text(q) || actual.correctCompletion !== q.correctCompletion) {
        throw new Error("Prepared content does not match approval: " + id);
      }
    }
    git("add", "--intent-to-add", "--force", "--", "server/games");
    return git("diff", "--no-ext-diff", "--no-textconv", "--full-index", "--", "server/games");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

module.exports = { prepare, select, allocate, verify };
