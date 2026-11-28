declare const __API_ORIGIN__: string;
const base = __API_ORIGIN__ + "/api/import-batches";
const games = ["unassigned", "general", "anime", "bruh"];
const states = ["unreviewed", "approved", "needs-changes", "deferred", "rejected", "stale-approval"];
type Batch = { id: string; filename: string; total: number; progress: Record<string, number>; revision: number;
  nativeGame: string; target: string; note: string; issue: string | null; sha256: string; importedAt: string;
  packId: string | null; method: string; processingStatus: string; importStatus: string };
type Item = { id: string; batchId: string; sourceIndex: number; questionId: string; text: string; game: string; status: string; invalid: boolean; duplicates: boolean };
type Detail = { id: string; pointer: string; draft: unknown; revision: number; metadata: unknown;
  token: string; game: string; status: string; errors: string[]; warnings: string[]; duplicates: unknown[]; history: unknown[];
  requiresDuplicateAcknowledgement: boolean };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}
function label(text: string, input: HTMLElement) {
  const wrapper = el("label", text);
  wrapper.append(input);
  return wrapper;
}
function select(values: string[], all = "") {
  const field = el("select");
  if (all) field.add(new Option(all, ""));
  for (const v of values) field.add(new Option(v, v));
  return field;
}
function button(text: string, click: () => void) {
  const b = el("button", text);
  b.onclick = click;
  return b;
}
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(base + path, options);
  const body = await res.json();
  if (!res.ok) throw Error(body.error || res.statusText);
  return body;
}
function change(path: string, body: unknown) {
  return request(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

export function batchWorkspace(root: HTMLElement) {
  const upload = el("section"), queue = el("section"), controls = el("div"), context = el("div");
  const message = el("p"), outcomes = el("ul"), items = el("div"), pager = el("footer");
  const batch = select([], "All batches"), game = select(games, "All games"), validation = select(["valid", "invalid"], "Any"),
    duplicates = select(["yes", "no"], "Any"), status = select(states, "Any");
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
  controls.append(label("Batch", batch), label("Game", game), label("Validation", validation), label("Duplicates", duplicates), label("Review status", status));
  for (const f of [batch, game, validation, duplicates, status]) f.onchange = () => { page = 1; void refresh(); };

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
    const query = new URLSearchParams({ page: String(page) });
    for (const [name, field] of Object.entries({ batch, game, validation, duplicates, status }))
      if (field.value) query.set(name, field.value);
    try {
      const r = await request<{ batches: Batch[]; rows: Item[]; total: number }>("?" + query);
      if (seq !== generation || !root.isConnected) return;
      batches = r.batches;
      const selected = batch.value;
      batch.replaceChildren(new Option("All batches", ""));
      for (const b of batches) batch.add(new Option(b.filename + " · " + b.progress.approved + "/" + b.total + " approved", b.id));
      batch.value = selected;
      context.replaceChildren();
      const active = batches.find(b => b.id === selected);
      if (active) showBatch(active);
      if (!r.rows.length && page > 1) { page--; return void refresh(); }
      message.textContent = r.total ? r.total + (r.total === 1 ? " matching question" : " matching questions") : "No questions match this view.";
      items.replaceChildren();
      for (const row of r.rows) {
        const b = button("", () => void inspect(row));
        b.className = "question";
        b.append(el("small", row.questionId || "Source row " + (row.sourceIndex + 1)), el("strong", row.text || "Inspect record"),
          el("span", [row.game, row.status, row.invalid && "invalid", row.duplicates && "duplicate"].filter(Boolean).join(" · ")));
        items.append(b);
      }
      const prev = button("Previous", () => { page--; void refresh(); }), next = button("Next", () => { page++; void refresh(); });
      prev.disabled = page === 1; next.disabled = page * 25 >= r.total;
      pager.replaceChildren(prev, el("span", "Page " + page + " of " + Math.max(1, Math.ceil(r.total / 25))), next);
    } catch (e) { if (seq === generation) message.textContent = String(e); }
  }
  async function inspect(item: Item) {
    const dialog = el("dialog"), content = el("section"), feedback = el("p");
    dialog.className = "batch-detail"; dialog.setAttribute("aria-label", "Question review");
    feedback.setAttribute("role", "status");
    dialog.append(button("Close", () => dialog.close()), content, feedback);
    root.append(dialog); dialog.onclose = () => dialog.remove(); dialog.showModal();
    const route = "/rows/" + item.id;
    async function read() {
      try {
        const row = await request<Detail>(route);
        if (!dialog.open) return;
        const draft = el("textarea"), metadata = el("textarea"), reviewer = el("input"), reason = el("textarea");
        draft.rows = 10; draft.value = JSON.stringify(row.draft, null, 2);
        metadata.value = JSON.stringify(row.metadata, null, 2);
        const decision = select(["approved", "needs-changes", "rejected", "deferred"], "Choose a decision");
        async function save(action: string, payload: () => object) {
          try {
            await change(route + "/" + action, { token: row.token, ...payload() });
            feedback.textContent = "Saved."; await read(); await refresh();
          } catch (e) { feedback.textContent = String(e); }
        }
        const evidence = el("details");
        evidence.open = row.duplicates.length > 0;
        evidence.append(el("summary", "Duplicate evidence and review history"),
          el("pre", JSON.stringify({ duplicates: row.duplicates, history: row.history }, null, 2)));
        const edit = button("Save question", () => void save("edit", () => ({ draft: JSON.parse(draft.value), metadata: JSON.parse(metadata.value) })));
        const confirmation = el("fieldset"), acknowledged = el("input"), duplicateReason = el("textarea");
        acknowledged.type = "checkbox";
        confirmation.append(el("legend", "Duplicate review"), label("I reviewed the matching questions", acknowledged),
          label("Why approve this question despite the matches?", duplicateReason));
        confirmation.hidden = true;
        decision.onchange = () => { confirmation.hidden = decision.value !== "approved" || !row.requiresDuplicateAcknowledgement; };
        const record = button("Record decision", () => {
          if (draft.value !== JSON.stringify(row.draft, null, 2) || metadata.value !== JSON.stringify(row.metadata, null, 2)) {
            feedback.textContent = "Save question edits before recording a decision."; return;
          }
          if (!confirmation.hidden && (!acknowledged.checked || !duplicateReason.value.trim())) {
            feedback.textContent = "Acknowledge the duplicate matches and explain the approval."; return;
          }
          void save("review", () => ({ decision: decision.value, reviewer: reviewer.value, reason: reason.value,
            ...(!confirmation.hidden && { duplicateAcknowledgement: { acknowledged: acknowledged.checked, reason: duplicateReason.value } }) }));
        });
        const parent = batches.find(b => b.id === item.batchId);
        content.replaceChildren(el("h2", "Question review"), el("p", (parent?.filename ?? "") + " " + row.pointer + " · revision " + row.revision + " · " + row.status),
          el("p", parent?.note ?? ""), el("p", [...row.errors, ...row.warnings].join(" ")), evidence, label("Question JSON", draft),
          label("Editorial metadata JSON", metadata), el("small", row.game === "general" ? "Optional fields: topicId, subtopicId, questionType." :
            row.game === "anime" ? "Optional field: franchiseId." : "No additional taxonomy fields."), edit,
          label("Decision", decision), confirmation, label("Reviewer", reviewer), label("Reason", reason), record);
      } catch (e) { feedback.textContent = String(e); }
    }
    await read();
  }
  queue.append(el("h2", "Question queue"), controls, context, message, items, pager);
  root.append(upload, queue); void refresh();
  return refresh;
}
