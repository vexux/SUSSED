import { base, el, label, select, button, request, change } from "./batchControls";
import { reviewEvidence, type MatchGroup, type Review } from "./reviewEvidence";
import { bulkActions } from "./bulkActions";
import { generationPanel } from "./generations";
import { qualityLab } from "./qualityLab";
import { questionEditor, type PublicationReadiness } from "./questionEditor";
const games = ["unassigned", "general", "anime", "bruh"];
const states = ["unreviewed", "approved", "needs-changes", "deferred", "rejected", "stale-approval"];
type Batch = { id: string; filename: string; total: number; progress: Record<string, number>; revision: number;
  nativeGame: string; target: string; note: string; issue: string | null; sha256: string; importedAt: string;
  packId: string | null; method: string; processingStatus: string; importStatus: string };
type Item = { id: string; batchId: string; sourceIndex: number; questionId: string; text: string; game: string; status: string; invalid: boolean; duplicates: boolean; token: string; eligible: boolean; selection: string; modifiedAt: string; publicationReadiness: PublicationReadiness };
type Detail = { id: string; pointer: string; draft: unknown; revision: number; metadata: Record<string, unknown>;
  token: string; game: string; status: string; errors: string[]; warnings: string[]; duplicates: MatchGroup[]; history: Review[];
  requiresDuplicateAcknowledgement: boolean; actionToken: string; eligible: boolean; selection: string; choices: Record<string, string[]>;
  publicationReadiness: PublicationReadiness };

export function batchWorkspace(root: HTMLElement, refreshInventory: () => void) {
  const upload = el("section"), queue = el("section"), controls = el("div"), context = el("div");
  const message = el("p"), outcomes = el("ul"), items = el("div"), pager = el("footer");
  const batch = select([], "All batches"), game = select(games, "All games"), validation = select(["valid", "invalid"], "Any"),
    duplicates = select(["yes", "no"], "Any"), status = select(states, "Any");
  const search = el("input"), sort = select([]), approval = select([]);
  search.type = "search"; search.placeholder = "Question, ID or filename";
  for (const [value, title] of [["source","Import order"],["id","Question ID"],["modified","Recently modified"],["validation","Invalid first"],["review","Review status"]]) sort.add(new Option(title,value));
  for (const [value,title] of [["","Any approval"],["eligible","Currently approved"],["selected","In approved selection"],["outdated","Selection needs review"]]) approval.add(new Option(title,value));
  const chosen = new Map<string, string>();
  let visible: Item[] = [];
  const selectionInfo = el("span"), chosenTools = el("div"), approvedInfo = el("p");
  chosenTools.className = "editor-actions";
  const target = select(games), files = el("input"), paste = el("textarea"), pasteName = el("input");
  files.type = "file"; files.multiple = true; files.accept = ".json,application/json"; pasteName.value = "pasted.json";
  upload.className = "batch-intake"; controls.className = "batch-filters";
  message.setAttribute("role", "status"); outcomes.setAttribute("aria-live", "polite");
  let page = 1, generation = 0, batches: Batch[] = [];
  async function intake(inputs: Iterable<File>, method: string) {
    const destination = target.value;
    for (const file of inputs) {
      const result = el("li", file.name + " · importing");
      outcomes.append(result);
      try {
        if (file.size > 4 * 1024 * 1024) throw Error("Maximum file size is 4 MiB.");
        const query = new URLSearchParams({ filename: file.name, method, target: destination });
        const r = await request<{ id: string; issue: string | null; repeated: boolean }>("?" + query, {
          method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file,
        });
        result.textContent = file.name + " · " + (r.issue ?? (r.repeated ? "Already imported" : "Imported"));
      } catch (e) { result.textContent = file.name + " · " + String(e); }
    }
    await refresh();
  }
  files.onchange = () => { const chosen = Array.from(files.files ?? []); files.value = ""; void intake(chosen, "upload"); };
  upload.ondragover = event => event.preventDefault();
  upload.ondrop = event => {
    event.preventDefault();
    if (event.dataTransfer) void intake(Array.from(event.dataTransfer.files), "drop");
  };
  const pasted = el("details");
  pasted.append(el("summary", "Paste JSON"), label("Filename", pasteName), label("Batch JSON", paste),
    button("Import pasted JSON", () => void intake([new File([paste.value], pasteName.value)], "paste")));
  upload.append(el("h2", "Import batches"), label("Import target", target), label("Choose or drop JSON files", files), pasted, outcomes);
  controls.append(label("Search questions", search), label("Sort questions", sort), label("Approval state", approval), label("Batch", batch), label("Game", game), label("Validation", validation), label("Duplicates", duplicates), label("Review status", status));
  for (const f of [batch, game, validation, duplicates, status, approval, sort]) f.onchange = () => { page = 1; void refresh(); };

  let searchTimer: ReturnType<typeof setTimeout>;
  search.oninput = () => { clearTimeout(searchTimer); generation++; page = 1; searchTimer = setTimeout(refresh, 160); };
  function filters() {
    const query = new URLSearchParams({ page: String(page) });
    for (const [name, field] of Object.entries({ batch, game, validation, duplicates, status, approval, sort, search }))
      if (field.value) query.set(name, field.value);
    return query;
  }
  const operations = bulkActions(chosen, refresh);
  const lab = qualityLab(refresh, (id, batchId) => void inspect({ id, batchId }));
  let lastCount = 0;
  function showSelection() {
    if (!lastCount && chosen.size) operations.open = true;
    lastCount = chosen.size;
    selectionInfo.textContent = chosen.size + " checked";
    for (const input of items.querySelectorAll<HTMLInputElement>("input[data-row]")) input.checked = chosen.has(input.dataset.row!);
  }
  chosenTools.append(selectionInfo, button("Check this page", () => { for (const r of visible) chosen.set(r.id, r.token); showSelection(); }),
    button("Check all matching", async () => {
      const query = filters().toString(), seq = generation;
      try {
        const result = await request<{targets: { id: string; token: string }[]}>("/targets?" + query);
        if (seq !== generation || filters().toString() !== query) return;
        for (const r of result.targets) chosen.set(r.id, r.token);
        showSelection();
      } catch (e) { message.textContent = String(e); }
    }), button("Clear checked", () => { chosen.clear(); showSelection(); }));
  function showBatch(b: Batch) {
    const summary = el("p", Object.entries(b.progress).map(([k, n]) => k + " " + n).join(" · "));
    const note = el("input"), sharedTarget = select(b.nativeGame === "bruh" ? ["bruh"] : games.slice(0, 3));
    note.value = b.note; sharedTarget.value = b.target;
    const original = el("a", "Download original JSON");
    original.href = base + "/" + b.id + "/original";
    context.append(el("h3", b.filename), el("p", [b.importedAt, b.method, b.packId, b.importStatus, b.processingStatus].filter(Boolean).join(" · ")),
      el("code", b.sha256), summary, original, label("Batch target", sharedTarget), label("Shared editorial note", note),
      button("Save batch context", async () => {
        try { await change("/" + b.id + "/context", { revision: b.revision, target: sharedTarget.value, note: note.value }); await refresh(); }
        catch (e) { message.textContent = String(e); }
      }));
    if (b.issue) context.append(el("p", b.issue));
  }
  async function refresh() {
    const seq = ++generation;
    message.textContent = "Loading questions…";
    const query = filters();
    visible = []; items.replaceChildren();
    try {
      const r = await request<{ batches: Batch[]; rows: Item[]; total: number; selectedCount: number; outdatedCount: number }>("?" + query);
      if (seq !== generation || !root.isConnected) return;
      batches = r.batches; visible = r.rows;
      approvedInfo.textContent = r.selectedCount + " in approved selection · " + r.outdatedCount + " need review";
      const selected = batch.value;
      batch.replaceChildren(new Option("All batches", ""));
      for (const b of batches) batch.add(new Option(b.filename + " · " + b.progress.approved + "/" + b.total + " approved", b.id));
      batch.value = selected;
      context.replaceChildren();
      const active = batches.find(b => b.id === selected);
      lab.update(batches, selected);
      if (active) showBatch(active);
      if (!r.rows.length && page > 1) { page--; return void refresh(); }
      message.textContent = r.total ? r.total + (r.total === 1 ? " matching question" : " matching questions") : "No questions match this view.";
      items.replaceChildren();
      for (const row of r.rows) {
        const b = button("", () => void inspect(row));
        b.className = "question";
        b.append(el("small", row.questionId || "Source row " + (row.sourceIndex + 1)), el("strong", row.text || "Inspect record"),
          el("span", [row.game, row.status, row.invalid && "invalid", row.duplicates && "duplicate"].filter(Boolean).join(" · ")));
        const line = el("div"), check = el("input"); line.className = "workspace-row"; check.type = "checkbox"; check.dataset.row = row.id;
        check.setAttribute("aria-label", "Check " + (row.questionId || row.id));
        check.onchange = () => { if (check.checked) chosen.set(row.id, row.token); else chosen.delete(row.id); showSelection(); };
        b.append(el("small", [batches.find(batch => batch.id === row.batchId)?.filename, row.selection !== "none" && row.selection].filter(Boolean).join(" · ")));
        b.append(el("small", row.publicationReadiness.ready ? "Publication-ready" :
          row.game === "bruh" ? "Local preview only" : row.publicationReadiness.reasons[0]));
        line.append(check, b); items.append(line);
      }
      showSelection();
      const prev = button("Previous", () => { page--; void refresh(); }), next = button("Next", () => { page++; void refresh(); });
      prev.disabled = page === 1; next.disabled = page * 25 >= r.total;
      pager.replaceChildren(prev, el("span", "Page " + page + " of " + Math.max(1, Math.ceil(r.total / 25))), next);
    } catch (e) { if (seq === generation) message.textContent = String(e); }
  }
  async function inspect(item: Pick<Item, "id" | "batchId">) {
    const dialog = el("dialog"), content = el("section"), feedback = el("p");
    dialog.className = "batch-detail"; dialog.setAttribute("aria-label", "Question review");
    feedback.setAttribute("role", "status");
    let editor: ReturnType<typeof questionEditor> | undefined;
    const canClose = () => !content.inert && (!editor || editor.canClose());
    dialog.oncancel = e => { if (!canClose()) e.preventDefault(); };
    dialog.append(button("Close", () => { if (canClose()) dialog.close(); }), content, feedback);
    root.append(dialog); dialog.onclose = () => { editor?.dispose(); dialog.remove(); }; dialog.showModal();
    const route = "/rows/" + item.id;
    async function read() {
      try {
        const row = await request<Detail>(route);
        if (!dialog.open) return;
        const reviewer = el("input"), reason = el("textarea");
        editor?.dispose();
        editor = questionEditor(row, route, async () => { await read(); await refresh(); });
        const decision = select(["approved", "needs-changes", "rejected", "deferred"], "Choose a decision");
        async function save(write: () => Promise<unknown>) {
          if (content.inert) return;
          content.inert = true;
          try {
            await write();
            feedback.textContent = "Saved."; await read(); await refresh();
          } catch (e) { feedback.textContent = String(e); }
          finally { content.inert = false; }
        }
        const evidence = reviewEvidence(row.duplicates, row.history, new Map(batches.map(b => [b.id, b.filename])));
        const confirmation = el("fieldset"), acknowledged = el("input"), duplicateReason = el("textarea");
        acknowledged.type = "checkbox";
        confirmation.append(el("legend", "Duplicate review"), label("I reviewed the matching questions", acknowledged),
          label("Why approve this question despite the matches?", duplicateReason));
        confirmation.hidden = true;
        decision.onchange = () => { confirmation.hidden = decision.value !== "approved" || !row.requiresDuplicateAcknowledgement; };
        const record = button("Record decision", () => {
          if (editor?.dirty()) {
            feedback.textContent = "Save question edits before recording a decision."; return;
          }
          if (!confirmation.hidden && (!acknowledged.checked || !duplicateReason.value.trim())) {
            feedback.textContent = "Acknowledge the duplicate matches and explain the approval."; return;
          }
          void save(() => change(route + "/review", { token: row.token, decision: decision.value, reviewer: reviewer.value, reason: reason.value,
            ...(!confirmation.hidden && { duplicateAcknowledgement: { acknowledged: acknowledged.checked, reason: duplicateReason.value } }) }));
        });
        const included = row.selection !== "none";
        const selectionButton = (remove: boolean) => button(remove ? "Remove from approved selection" : "Add to approved selection", () => {
          if (editor?.dirty()) { feedback.textContent = "Save or discard edits first."; return; }
          if (!window.confirm((remove ? "Remove this question from" : "Add this approval to") + " the approved selection?")) return;
          void save(async () => {
            const { results } = await change<{ results: { ok: boolean; error?: string }[] }>("/bulk", {
              action: remove ? "remove" : "select", confirmed: true, targets: [{ id: row.id, token: row.actionToken }] });
            if (!results[0].ok) throw Error(results[0].error);
          });
        });
        const selection = selectionButton(included);
        selection.disabled = !included && !row.eligible;
        const parent = batches.find(b => b.id === item.batchId);
        content.replaceChildren(el("h2", "Question review"), el("p", (parent?.filename ?? "") + " " + row.pointer + " · revision " + row.revision + " · " + row.status),
          el("p", parent?.note ?? ""), el("p", [...row.errors, ...row.warnings].join(" ")), evidence, editor.pane,
          label("Decision", decision), confirmation, label("Reviewer", reviewer), label("Reason", reason), record, el("h3", "Approved selection"), el("p", row.selection === "outdated" ? "Previous selection needs review." : row.selection === "selected" ? "Current approval selected." : "Choose approved questions for future publication."), selection);
        if (row.selection === "outdated" && row.eligible) content.append(selectionButton(false));
      } catch (e) { feedback.textContent = String(e); }
    }
    await read();
  }
  queue.append(el("h2", "Question queue"), approvedInfo, controls, context, chosenTools, operations,
    generationPanel(chosen, refreshInventory), message, items, pager);
  root.append(upload, lab.panel, lab.runtime, queue); void refresh();
  return refresh;
}
