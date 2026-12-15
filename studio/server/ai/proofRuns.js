const { randomUUID } = require("node:crypto");
const { transaction, fail } = require("../batchStore");
const { analyse } = require("../batchValidation");
const { fields, uuid, saveDraft } = require("../batchWrites");
const { AIError, validName } = require("./service");
const { categories, eligible, correction, proofreadingTask } = require("./proofreading");

const now = () => new Date().toISOString();
const stale = "Question or review evidence changed. Start a new run for this revision.";
const current = (source, row) => row && row.revision === source.revision && row.token === source.token;
const findRow = (db, root, id, edits) => analyse(db, root, id, edits).rows.find(row => row.id === id);

function checkId(id) {
  if (typeof id !== "string" || !uuid.test(id)) fail("Invalid proofreading identifier.");
}

function start(db, root, body, ai) {
  fields(body, ["id", "batchId", "model"]);
  const { id, batchId, model } = body;
  checkId(id);
  checkId(batchId);
  if (model !== null && !validName(model)) throw new AIError("invalid");
  const prior = db.prepare("SELECT * FROM proofRuns WHERE id=?").get(id);
  if (prior) {
    if (prior.batchId !== batchId || prior.requestedModel !== model) fail("Run ID already used.", 409);
    return { id };
  }
  const snapshot = analyse(db, root);
  const batch = snapshot.batches.find(b => b.id === batchId);
  if (!batch) fail("Unknown batch.", 404);
  if (!batch.total || batch.target === "unassigned") fail("Choose a nonempty batch with an assigned game.", 422);
  const at = now();
  db.prepare("INSERT INTO proofRuns(id,batchId,game,provider,requestedModel,model,createdAt) VALUES(?,?,?,?,?,?,?)")
    .run(id, batchId, batch.target, ai.provider, model, model, at);
  const insert = db.prepare(`INSERT INTO proofItems(runId,rowId,revision,token,questionId,state,message,updatedAt)
    VALUES(?,?,?,?,?,?,?,?)`);
  for (const row of snapshot.rows) {
    if (row.batchId !== batchId) continue;
    const reason = eligible(row);
    insert.run(id, row.id, row.revision, row.token, typeof row.draft?.id === "string" ? row.draft.id : null,
      reason ? "skipped" : "pending", reason, at);
  }
  return { id };
}

function report(db, root, batchId, runId) {
  checkId(batchId);
  if (runId !== null) checkId(runId);
  if (db.prepare("PRAGMA user_version").get().user_version < 6) return { runs: [] };
  const runs = db.prepare("SELECT * FROM proofRuns WHERE batchId=? ORDER BY createdAt DESC,rowid DESC").all(batchId);
  const run = runId === null ? runs[0] : runs.find(r => r.id === runId);
  if (!run && runId !== null) fail("Unknown proofreading run.", 404);
  if (!run) return { runs };
  const rows = new Map(analyse(db, root).rows.map(r => [r.id, r]));
  return { runs, run, ...results(db, run, rows) };
}

// The dashboard and run detail must agree on stale evidence and superseded decisions.
function recent(db, snapshot) {
  if (db.prepare("PRAGMA user_version").get().user_version < 6) return [];
  const rows = new Map(snapshot.rows.map(r => [r.id, r]));
  const runs = db.prepare("SELECT id,batchId,createdAt,model FROM proofRuns ORDER BY createdAt DESC,rowid DESC LIMIT 3").all();
  return runs.map(run => {
    const { items } = results(db, run, rows);
    const counts = { checked: 0, pending: 0, stale: 0, skipped: 0, failed: 0, awaiting: 0 };
    for (const item of items) {
      counts[item.state]++;
      if (item.state === "checked" && item.suggestions.some(s => s.stale)) counts.stale++;
      counts.awaiting += item.suggestions.filter(s => !s.decision && !s.stale).length;
    }
    return { ...run, ...counts };
  });
}

function results(db, run, rows) {
  const items = db.prepare(`SELECT p.*,r.sourceIndex FROM proofItems p JOIN rows r ON r.id=p.rowId
    WHERE runId=? ORDER BY r.sourceIndex`).all(run.id);
  const byId = new Map(items.map(item => [item.rowId, item]));
  const counts = Object.fromEntries(categories.map(k => [k, 0]));
  for (const item of items) {
    item.suggestions = [];
    if (["pending", "failed"].includes(item.state) && !current(item, rows.get(item.rowId))) {
      item.state = "stale";
      item.message = stale;
    }
  }
  const suggestions = db.prepare(`SELECT id,rowId,revision,token,issue,beforeText,afterText,createdAt,
    parentId,decision,decidedAt,resultRevision FROM proofSuggestions WHERE runId=? ORDER BY _rowid_`).all(run.id);
  for (const s of suggestions) {
    const issue = JSON.parse(s.issue);
    const item = byId.get(s.rowId);
    if (!s.parentId) counts[issue.category]++;
    if (s.decision === "superseded") continue;
    item.suggestions.push({ ...s, issue, stale: !s.decision && !current(s, rows.get(s.rowId)) });
  }
  // A clean check belongs to its original evidence too. Never count it as
  // a clean result on a later revision, even if some words are unchanged.
  for (const item of items) {
    if (item.state === "checked" && !item.suggestions.length && !current(item, rows.get(item.rowId))) {
      item.state = "stale";
      item.message = stale;
    }
  }
  return { items, counts };
}

function insertSuggestion(db, runId, row, issue, edit, parentId = null) {
  db.prepare(`INSERT INTO proofSuggestions(id,runId,rowId,revision,token,issue,beforeText,afterText,createdAt,parentId)
    VALUES(?,?,?,?,?,?,?,?,?,?)`).run(randomUUID(), runId, row.id, row.revision, row.token,
    JSON.stringify(issue), edit.before, edit.after, now(), parentId);
}

function itemFor(db, runId, rowId) {
  const item = db.prepare(`SELECT i.*,r.model,r.provider FROM proofItems i JOIN proofRuns r ON r.id=i.runId
    WHERE i.runId=? AND i.rowId=?`).get(runId, rowId);
  if (!item) fail("Unknown proofreading item.", 404);
  return item;
}

// Each POST advances exactly one item. A crash before commit leaves the same
// attempt resumable. No SQLite transaction or workspace lock spans inference.
async function step(root, body, ai, signal) {
  fields(body, ["runId", "rowId", "attempts"]);
  const { runId, rowId, attempts } = body;
  checkId(runId);
  checkId(rowId);
  if (!Number.isSafeInteger(attempts) || attempts < 0) fail("Invalid attempt.");
  function runnable(item) {
    if (attempts > item.attempts) fail("Refresh proofreading progress.", 409);
    return attempts === item.attempts && ["pending", "failed"].includes(item.state);
  }
  const { item, row } = transaction(root, false, db => {
    const item = itemFor(db, runId, rowId);
    return { item, row: runnable(item) && findRow(db, root, rowId) };
  });
  if (!row) return item;
  if (item.provider !== ai.provider) fail("Provider changed. Start a new run.", 409);
  let result, error, selected;
  if (current(item, row)) {
    try {
      result = await ai.infer(proofreadingTask(row, item.attempts > 0), item.model, signal, model => { selected = model; });
    } catch (e) {
      if (e instanceof AIError && e.code === "busy") throw e;
      error = e instanceof AIError ? e : new AIError("unavailable");
    }
  }
  return transaction(root, true, db => {
    const fresh = itemFor(db, runId, rowId);
    if (!runnable(fresh)) return fresh;
    const latest = findRow(db, root, rowId);
    if (selected) {
      if (fresh.model && fresh.model !== selected) fail("Run model changed. Retry this question.", 409);
      db.prepare("UPDATE proofRuns SET model=? WHERE id=? AND model IS NULL").run(selected, runId);
    }
    if (signal?.aborted) error = new AIError("cancelled");
    let state = "stale", message = stale;
    if (current(fresh, latest) && current(item, row)) {
      if (error) {
        state = "failed";
        message = error.message;
      } else {
        for (const issue of result.value.issues) {
          if (issue.category !== "none") insertSuggestion(db, runId, latest, issue, correction(latest, issue));
        }
        state = "checked";
        message = null;
      }
    }
    db.prepare("UPDATE proofItems SET state=?,message=?,attempts=attempts+1,updatedAt=? WHERE runId=? AND rowId=?")
      .run(state, message, now(), runId, rowId);
    return { ...itemFor(db, runId, rowId), pause: state === "failed" && !["output", "response"].includes(error.code) };
  });
}

// Reissue only unaffected siblings of the accepted span, with new IDs and a
// fresh review token. The old IDs can never operate on the new revision.
function reissue(db, chosen, row, updated, accepted, field) {
  const siblings = db.prepare(`SELECT * FROM proofSuggestions WHERE runId=? AND rowId=?
    AND token=? AND decision IS NULL AND id<>?`).all(chosen.runId, row.id, row.token, chosen.id);
  for (const sibling of siblings) {
    const issue = JSON.parse(sibling.issue);
    const old = correction(row, issue), next = correction(updated, issue);
    if (!old || !next || old.before !== sibling.beforeText || old.after !== sibling.afterText) continue;
    if (issue.field === field) {
      if (old.end > accepted.start && old.start < accepted.end) continue;
      const offset = old.start >= accepted.end ? accepted.after.length - accepted.before.length : 0;
      if (next.start !== old.start + offset) continue;
    }
    db.prepare("UPDATE proofSuggestions SET decision='superseded',decidedAt=? WHERE id=?").run(now(), sibling.id);
    insertSuggestion(db, chosen.runId, updated, issue, next, sibling.id);
  }
}

function decide(db, root, body) {
  fields(body, ["id", "decision"]);
  const { id, decision } = body;
  checkId(id);
  if (!["accepted", "rejected"].includes(decision)) fail("Choose one correction decision.");
  const s = db.prepare("SELECT * FROM proofSuggestions WHERE id=?").get(id);
  if (!s) fail("Unknown suggestion.", 404);
  if (s.decision === decision) return { decision, revision: s.resultRevision };
  if (s.decision) fail(s.decision === "superseded" ? stale : "Already decided.", 409);
  const row = findRow(db, root, s.rowId);
  if (!current(s, row)) fail(stale, 409);
  let revision = null, snapshot = null;
  if (decision === "accepted") {
    const issue = JSON.parse(s.issue);
    const edit = correction(row, issue);
    if (!edit || edit.before !== s.beforeText || edit.after !== s.afterText) fail(stale, 409);
    const draft = { ...row.draft, [issue.field]: edit.after };
    const candidate = findRow(db, root, row.id, new Map([[row.id, { draft, metadata: row.metadata }]]));
    if (!saveDraft(db, row, candidate).saved) fail(stale, 409);
    const updated = findRow(db, root, row.id);
    revision = updated.revision;
    snapshot = JSON.stringify({ draft: row.draft, metadata: row.metadata });
    reissue(db, s, row, updated, edit, issue.field);
  }
  db.prepare("UPDATE proofSuggestions SET decision=?,decidedAt=?,resultRevision=?,priorSnapshot=? WHERE id=?")
    .run(decision, now(), revision, snapshot, id);
  return { decision, revision };
}

module.exports = { start, report, recent, step, decide };
