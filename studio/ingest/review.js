const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { directories, ledgers, read } = require("../server/inventory");
const { readBank } = require("../server/batchValidation");
const fact = require("../../server/games/fact-or-cap/questionLibrary");
const bruh = require("../../server/games/bruh-wtf/questionLibrary");
const { validateLedgerShape } = require("../../server/games/fact-or-cap/generalTopicLedgerReport");

const history = "server/games/bruh-wtf/research/question-history.json";
const catalog = "server/games/CONTENT.md";
const ledgerPaths = { ...ledgers, bruh: history };
const digest = (data) => createHash("sha256").update(data).digest("hex");
const nonempty = (value) => typeof value === "string" && !!value.trim();
const text = (q) => q.prompt ?? q.text;

function archive(file, source) {
  const args = ["-I", "-X", "utf8", path.join(__dirname, "archive.py"), file];
  if (source) args.push(source);
  const result = spawnSync(process.platform === "win32" ? "python" : "python3", args, {
    encoding: "utf8", maxBuffer: 96 * 1024 * 1024, windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim());
  return JSON.parse(result.stdout);
}

function inventory(root) {
  const banks = {}, files = new Map(), live = new Map(), metadata = {};
  function include(rel) {
    const abs = path.join(root, rel);
    if (fs.realpathSync.native(abs) !== abs) throw new Error("Linked content file: " + rel);
    const raw = rel === history || rel === catalog ? fs.readFileSync(abs) : read(root, rel);
    files.set(rel, raw);
    return raw.toString("utf8");
  }
  include(catalog);
  for (const bank of Object.keys(directories)) {
    metadata[bank] = JSON.parse(include(ledgerPaths[bank]));
    banks[bank] = readBank(root, bank);
    for (const pack of banks[bank]) {
      const raw = include(directories[bank] + "/" + pack.name);
      pack.fixture = bank === "bruh" && JSON.parse(raw).packType === "development-fixture";
      for (const q of pack.questions) {
        if (live.has(q.id)) throw new Error("Ambiguous live ID: " + q.id);
        live.set(q.id, { bank, packId: pack.packId, q, fixture: pack.fixture });
      }
    }
  }
  const hash = createHash("sha256");
  for (const [name, raw] of files) hash.update(name).update(digest(raw));
  return { banks, files, metadata, live, snapshot: hash.digest("hex") };
}

function validate(bank, q, packId) {
  const pack = { contentPackId: packId, questions: [q] };
  if (bank === "bruh") {
    return bruh.validateQuestionPack({ ...pack, formatVersion: 1, packType: "production" }).errors;
  }
  const result = fact.validateQuestionPack(pack);
  return [...result.errors, ...result.warnings];
}

const stop = new Set("this that what when which from after with they into their then where does about were would could while before there these them have player1 player2 player3".split(" "));
const words = (s) => new Set(fact.normalizeForComparison(s).split(" ").filter(w => w.length > 2 && !stop.has(w)));

// Inverted index keeps comparison local even for cumulative archives.
// Similarity is an editorial lead, never proof that the same fact was used.
function indexPrompts(live) {
  const exact = new Map(), index = new Map(), sizes = new Map();
  function add(id, prompt) {
    const tokens = words(prompt);
    sizes.set(id, tokens.size);
    exact.set(fact.normalizeForComparison(prompt), id);
    for (const word of tokens) {
      if (!index.has(word)) index.set(word, []);
      index.get(word).push(id);
    }
  }
  for (const { q } of live.values()) add(q.id, text(q));
  function match(id, prompt) {
    const identical = exact.get(fact.normalizeForComparison(prompt));
    if (identical && identical !== id) return "Same prompt as " + identical;
    const tokens = words(prompt), hits = new Map();
    for (const word of tokens) {
      for (const other of index.get(word) ?? []) {
        if (other !== id) hits.set(other, (hits.get(other) ?? 0) + 1);
      }
    }
    let best = 0.64, candidate;
    for (const [other, count] of hits) {
      const score = 2 * count / (tokens.size + sizes.get(other));
      if (count >= 3 && score > best) { candidate = other; best = score; }
    }
    return candidate && "Similar wording to " + candidate;
  }
  return { add, match };
}

function audit(data, inv, prior) {
  const oldFindings = new Set(), oldExamples = new Set();
  for (const previous of prior) {
    if (previous.kind !== "audit" || data.checkpoint.archive_sha256 !== previous.checkpoint.archive_sha256 ||
        !previous.checkpoint.processed_ids.every((id, i) => id === data.checkpoint.processed_ids[i])) {
      throw new Error("--prior must be an earlier checkpoint of the same audit");
    }
    for (const finding of previous.findings) oldFindings.add(JSON.stringify(finding));
    for (const example of previous.examples) oldExamples.add(JSON.stringify(example));
  }
  const cards = new Map();
  const stale = [];
  for (const card of data.cards) {
    const { prompt: p, key } = card, entry = inv.live.get(p.id);
    const current = entry && !entry.fixture && entry.bank === p.bank && text(entry.q) === p.prompt &&
      (p.bank === "bruh" ? key.targets === entry.q.requiredPlayers : key.answer === entry.q.correctCompletion);
    if (!current) stale.push(p.id);
    cards.set(p.id, { ...card, current });
  }
  for (const item of data.examples) {
    if (!nonempty(item.true_answer) || cards.get(item.id)?.key.answer !== item.true_answer) {
      throw new Error("Alternate answer key mismatch: " + item.id);
    }
  }
  const rows = data.findings.map(f => {
    const { id, bank, original, issue, reason } = f;
    const card = cards.get(id), entry = inv.live.get(id);
    if (card.prompt.bank !== bank || card.prompt.prompt !== original || !nonempty(issue) || !nonempty(reason)) {
      throw new Error("Finding does not match original: " + id);
    }
    const prompt = f.suggested_text.trim(), answer = f.suggested_answer.trim();
    const flags = [];
    let status = "review";
    if (!card.current) status = "stale";
    else if (!prompt) status = "advisory";
    else {
      const proposal = bank === "bruh" ? { ...entry.q, prompt } :
        { ...entry.q, text: prompt, correctCompletion: answer || card.key.answer };
      flags.push(...validate(bank, proposal, entry.packId));
      if (bank === "bruh" && answer) flags.push("Bruh WTF has no answer key");
      if (flags.length) status = "repair";
    }
    return { id, bank, round: card.round, status, issue, reason, original, originalAnswer: card.key.answer,
      prompt, answer, flags, pack: entry?.packId, sourceUrl: entry?.q.sourceUrl, blind: card.blind };
  });
  const fresh = rows.filter((r, i) => !oldFindings.has(JSON.stringify(data.findings[i])));
  const examples = data.examples.filter(x => !oldExamples.has(JSON.stringify(x)));
  return { rows: fresh, stale, examples, patterns: data.patterns, checkpoint: data.checkpoint,
    skippedFindings: rows.length - fresh.length, skippedExamples: data.examples.length - examples.length };
}

function generation(data, inv, prior) {
  const holds = new Set(data.holds);
  const past = new Map(), index = indexPrompts(inv.live);
  for (const previous of prior) {
    if (previous.kind !== "generation" || previous.packs[0].bank !== data.packs[0].bank) {
      throw new Error("--prior expects a generation ZIP for the same bank");
    }
    for (const { pack } of previous.packs) for (const q of pack.questions) {
      past.set(q.id, q);
      if (!inv.live.has(q.id)) index.add(q.id, text(q));
    }
    for (const id of previous.holds) holds.add(id);
  }
  const retired = new Set(inv.metadata.bruh.questions.filter(q => q.status === "retired").map(q => q.questionId));
  const { taxonomy } = validateLedgerShape(inv.metadata.general);
  const types = inv.metadata.general.classificationConventions.questionTypes;
  const aliases = new Map();
  for (const f of inv.metadata.anime.franchises) {
    for (const name of [f.franchiseId, f.displayName, ...f.aliases]) aliases.set(name.toLowerCase(), f.franchiseId);
  }
  const definitions = new Map(data.franchises.map(f => [f.franchiseId, f]));
  for (const { review } of data.packs) {
    for (const [id, f] of Object.entries(review.newFranchises ?? {})) definitions.set(id, f);
  }
  const rows = [];
  for (const { bank, pack, review } of data.packs) {
    const records = new Map((review.records ?? []).map(v => [v.questionId, v]));
    for (const q of pack.questions) {
      const { id } = q, flags = [], errors = validate(bank, q, pack.contentPackId);
      if (!nonempty(id) || !nonempty(text(q))) throw new Error("Malformed question in " + pack.contentPackId);
      const evidence = bank === "bruh" ? records.get(id) : review.evidence?.[id];
      const row = { bank, id, pack: pack.contentPackId, prompt: text(q), answer: q.correctCompletion,
        sourceUrl: q.sourceUrl, flags, errors, evidence, q };
      if (holds.has(id) || retired.has(id)) row.status = "held";
      else if (inv.live.has(id)) {
        const live = inv.live.get(id);
        if (live.bank !== bank) errors.push("ID belongs to another game");
        row.status = errors.length ? "blocked" : "published";
        if (text(live.q) !== text(q) || live.q.correctCompletion !== q.correctCompletion) flags.push("Live wording differs");
      } else if (past.has(id)) {
        row.status = "previous";
        if (text(past.get(id)) !== text(q) || past.get(id).correctCompletion !== q.correctCompletion) flags.push("Prior wording differs");
      } else {
        if (!bruh.STABLE_ID.test(id) || id.length > 96) errors.push("Invalid stable ID");
        if (q.contentPackId && q.contentPackId !== pack.contentPackId) errors.push("Mismatched pack ID");
        if (bank === "bruh") {
          if (pack.formatVersion !== 1 || pack.packType !== "production" || evidence?.categoryId !== q.category ||
              !nonempty(evidence?.templateFamilyId) || !nonempty(evidence?.premiseFingerprint)) errors.push("Missing or invalid Bruh review record");
          if (evidence?.closestId) flags.push("Review overlap with " + evidence.closestId);
        } else {
          if (!nonempty(evidence?.support) || !nonempty(evidence?.locator)) errors.push("Missing source support or locator");
          if ((evidence?.sourceUrl && evidence.sourceUrl !== q.sourceUrl) ||
              (evidence?.sourceName && evidence.sourceName !== q.sourceName)) errors.push("Source mismatch");
          if (evidence?.claimSummary?.includes(" → ") && evidence.claimSummary !== q.text + " → " + q.correctCompletion) {
            errors.push("Evidence prompt or answer mismatch");
          }
          if (evidence?.verificationStatus && evidence.verificationStatus !== "source opened and inspected") {
            flags.push("Check verification status: " + evidence.verificationStatus);
          }
          if (!nonempty(q.difficulty) || !nonempty(q.category)) errors.push("Missing difficulty or category");
          if (bank === "general") {
            if (!taxonomy.get(evidence?.topicId)?.has(evidence.subtopicId) ||
                !types.includes(evidence?.questionType) || !nonempty(evidence?.underlyingClaimSummary)) errors.push("Invalid General classification");
            if (evidence?.relatedIds?.length) flags.push("Related IDs: " + evidence.relatedIds.join(", "));
          } else {
            const key = evidence?.franchiseId ?? q.category;
            const definition = definitions.get(key);
            const matches = new Set([key, definition?.displayName, ...(definition?.aliases ?? [])]
              .filter(nonempty).map(name => aliases.get(name.toLowerCase())).filter(Boolean));
            if (matches.size > 1) errors.push("Ambiguous franchise aliases");
            row.franchiseId = [...matches][0] ?? key;
            if (!matches.size) {
              if (!nonempty(definition?.displayName) || !bruh.STABLE_ID.test(key)) errors.push("Unknown Anime franchise without definition");
              else row.definition = { franchiseId: key, displayName: definition.displayName, aliases: definition.aliases ?? [] };
            }
          }
          const answer = words(q.correctCompletion ?? ""), clue = words(q.text);
          if (answer.size && [...answer].every(w => clue.has(w))) flags.push("Possible answer giveaway");
        }
        const match = index.match(id, text(q));
        if (match) flags.push(match);
        index.add(id, text(q));
        row.status = errors.length ? "blocked" : "review";
      }
      rows.push(row);
    }
  }
  return { rows, holds: [...new Set(data.holds)] };
}

function inspect(root, file, { source, prior = [] } = {}) {
  const data = archive(file, source);
  const inv = inventory(root);
  const previous = prior.map(p => archive(p, source));
  const result = data.kind === "audit" ? audit(data, inv, previous) : generation(data, inv, previous);
  if (new Set(result.rows.map(r => r.id)).size !== result.rows.length) throw new Error("Duplicate candidate or finding ID");
  const summary = {};
  for (const { status } of result.rows) summary[status] = (summary[status] ?? 0) + 1;
  const binding = { archiveSha256: data.archiveSha256, inventorySha256: inv.snapshot,
    prior: previous.map(p => p.archiveSha256), reviewSha256: digest(JSON.stringify(result.rows)) };
  return { inv, report: { kind: data.kind, binding, summary, ...result } };
}

module.exports = { inspect, inventory, digest, ledgerPaths, catalog, validate, indexPrompts, nonempty, text };
