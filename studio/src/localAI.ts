import { button, el, label, select } from "./batchControls";
declare const __API_ORIGIN__: string;

type Runtime = {
  provider: string; version: string; automatic: string | null; maxBytes: number; busy: boolean;
  models: { id: string; bytes: number; reason: string | null }[];
};
type Diagnostic = { model: string; verified: true; elapsedMs: number };
const size = (bytes: number) => (bytes / 1024 ** 3).toFixed(2) + " GiB";

export function localAIPanel(changed: (choice: string | null, title: string) => void) {
  const panel = el("details"), state = el("p"), details = el("p"), actions = el("div");
  const model = select([], "Automatic");
  const check = button("Check local models", () => void run(false));
  const test = button("Test inference", () => void run(true));
  const cancel = button("Cancel check", () => pending?.abort());
  let pending: AbortController | undefined;
  let ready = false;

  function controls() {
    test.disabled = model.disabled = !ready || !!pending;
    check.disabled = !!pending;
    cancel.hidden = !pending;
    changed(model.value || null, model.selectedOptions[0]?.text ?? "Automatic");
  }

  function show(data: Runtime) {
    const previous = model.value;
    model.replaceChildren(new Option(data.automatic ? "Automatic · " + data.automatic : "Automatic", ""));
    for (const item of data.models) {
      const option = new Option([item.id, size(item.bytes), item.reason].filter(Boolean).join(" · "), item.id);
      option.disabled = !!item.reason;
      model.add(option);
    }
    const keep = previous && data.models.some(item => item.id === previous && !item.reason);
    model.value = keep ? previous : "";
    ready = !!data.automatic;
    details.textContent = data.provider + " " + data.version + " · Model size limit " + size(data.maxBytes);
    state.textContent = !ready ? "No suitable local text model. Install a small quantized model manually, then check again." :
      data.busy ? "Local AI is busy. Wait for the current test to finish." :
      previous && !keep ? "The previous choice is unavailable. Automatic selection restored." : "Ready to test.";
  }

  async function run(inference: boolean) {
    if (pending) return;
    pending = new AbortController();
    controls();
    state.textContent = inference ? "Testing structured output. A cold start may take a few minutes…" : "Checking local models…";
    try {
      const response = await fetch(__API_ORIGIN__ + "/api/ai/" + (inference ? "test" : "status"), {
        signal: pending.signal,
        ...(inference && { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: model.value || null }) }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || "Local AI check failed.");
      if (inference) {
        const result: Diagnostic = data;
        state.textContent = result.model + " returned the expected JSON in " + (result.elapsedMs / 1000).toFixed(1) + " s.";
      } else show(data);
    } catch (error) {
      if (!inference) { ready = false; details.textContent = ""; }
      state.textContent = pending.signal.aborted ? "Check cancelled." : String(error);
    } finally {
      pending = undefined;
      controls();
    }
  }

  panel.className = "bulk-panel";
  actions.className = "editor-actions";
  state.setAttribute("role", "status");
  model.onchange = () => { state.textContent = "Ready to test."; controls(); };
  panel.ontoggle = () => { if (!panel.open) pending?.abort(); };
  actions.append(check, test, cancel);
  panel.append(el("summary", "Local AI · Runtime check"),
    el("p", "This optional test uses a built-in sample. Your questions stay untouched. Studio never downloads models."),
    details, label("Local model", model), actions, state);
  controls();
  return { panel, dispose(){pending?.abort()}, choose() { panel.open = true; (model.disabled ? check : model).focus(); } };
}
