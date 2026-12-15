import { link, title as pageTitle, type Page } from "./ui";
import type { Queue } from "./types";
import { button, change, el, label, request, select } from "./batchControls";
import { localAIPanel } from "./localAI";

type Batch = { id: string; filename: string; target: string; total: number };
type Run = { id: string; provider: string; model: string | null; createdAt: string; game: string };
type Issue = { field: string; original: string; replacement: string; category: string; explanation: string };
type Suggestion = {
  id: string;
  issue: Issue;
  beforeText: string;
  afterText: string;
  revision: number;
  stale: boolean;
  decision: string | null;
  decidedAt: string | null;
  resultRevision: number | null;
  parentId: string | null;
};
type Item = {
  rowId: string;
  questionId: string | null;
  sourceIndex: number;
  state: string;
  message: string | null;
  attempts: number;
  revision: number;
  suggestions: Suggestion[];
};
type Report = { runs: Run[]; run?: Run; items: Item[]; counts: Record<string, number> };
type Step = { state: string; model: string | null; message: string | null; pause: boolean };
const route = "/proofreading";
const title = (item: Item) => "#" + (item.sourceIndex + 1) + (item.questionId ? " · " + item.questionId : "");
const pending = (s: Suggestion) => !s.decision && !s.stale;
const when = (at: string) => new Date(at).toLocaleString();
const fieldLabels: Record<string, string> = {
  text: "Question",
  correctCompletion: "Correct answer",
  prompt: "Prompt",
};

// The model sometimes describes the wrong letter even when its edit is right.
// For simple spelling changes, show the operation directly from the two spans.
function explanation(issue: Issue) {
  if (issue.category === "spelling") {
    const before = Array.from(issue.original),
      after = Array.from(issue.replacement);
    while (before.length && before[0] === after[0]) {
      before.shift();
      after.shift();
    }
    while (before.length && before.at(-1) === after.at(-1)) {
      before.pop();
      after.pop();
    }
    if (before.length === 1 && !after.length) return "Remove the extra “" + before[0] + "”.";
    if (after.length === 1 && !before.length) return "Insert “" + after[0] + "”.";
    if (before.length === 2 && after.length === 2 && before[0] === after[1] && before[1] === after[0])
      return "Swap “" + before[0] + "” and “" + before[1] + "”.";
  }
  return "Model explanation · " + issue.explanation;
}

function compare(s: Suggestion) {
  const pair = el("div");
  pair.className = "proof-compare";
  const start = s.beforeText.indexOf(s.issue.original);
  function side(name: string, text: string, span: string) {
    const part = el("div"),
      body = el("p");
    body.append(text.slice(0, start), el("mark", span), text.slice(start + span.length));
    part.append(el("strong", name), body);
    return part;
  }
  pair.append(
    side("Original", s.beforeText, s.issue.original),
    side("Proposed", s.afterText, s.issue.replacement),
  );
  return pair;
}

export async function labPage(p: Page) {
  const { batches } = await request<Queue>("?page=1", { signal: p.signal });
  if (p.signal.aborted) return;
  function inspect(id: string) {
    p.save({ focus: id, y: scrollY });
    p.go("question", { row: id, back: "lab", area: "lab" });
  }
  const panel = el("section"),
    settings = el("div"),
    batch = select([]),
    history = select([]);
  const selected = el("span"),
    message = el("p"),
    output = el("div"),
    progress = el("progress");
  const live = el("p"),
    attention = el("input");
  attention.type = "checkbox";
  const filter = label("Show only suggestions to review, failures and stale results", attention);
  filter.className = "proof-filter";
  const toolbar = el("div"),
    modelTools = el("div"),
    historyLabel = label("Saved run", history);
  const start = button("Run proofreading", () => void process("new"));
  const resume = button("Resume remaining", () => void process("pending"));
  const retry = button("Retry failed", () => void process("failed"));
  const stop = button("Cancel run", () => controller?.abort());
  const reload = button("Refresh report", () => void load(history.value));
  let model: string | null = null;
  const runtime = localAIPanel((choice, name) => {
    model = choice;
    selected.textContent = "New run · " + name;
  });
  const choose = button("Choose model", runtime.choose);
  let controller: AbortController | undefined,
    busy = false,
    data: Report | undefined;
  const sources: Batch[] = batches;
  const context = el("div");
  let deciding = false;
  const opened = new Set<string>();

  function controls() {
    const source = sources.find((b) => b.id === batch.value);
    context.replaceChildren();
    if (source) context.append(link("Open batch details", "queue", { filters: { batch: source.id } }));
    batch.disabled = history.disabled = choose.disabled = busy;
    start.disabled = busy || !source?.total || source.target === "unassigned";
    reload.disabled = busy || !source;
    resume.hidden = !data?.items?.some((i) => i.state === "pending");
    retry.hidden = !data?.items?.some((i) => i.state === "failed");
    resume.disabled = retry.disabled = busy;
    stop.hidden = !controller;
    progress.hidden = !controller;
    live.hidden = !controller;
    output.hidden = !!controller;
    filter.hidden = !!controller || !data?.run;
    output.inert = busy;
    historyLabel.hidden = !history.options.length;
    const ready = !!source?.total && source.target !== "unassigned";
    const outstanding = data?.items?.some((i) => i.suggestions.some(pending));
    start.classList.toggle("primary", ready && !busy && resume.hidden && retry.hidden && !outstanding);
    resume.classList.toggle("primary", !busy && !resume.hidden && !outstanding);
    retry.classList.toggle("primary", !busy && resume.hidden && !outstanding);
    stop.classList.toggle("primary", !!controller);
    highlightDecision();
    if (data?.items) {
      resume.textContent =
        "Resume remaining (" + data.items.filter((i) => i.state === "pending").length + ")";
      retry.textContent = "Retry failed (" + data.items.filter((i) => i.state === "failed").length + ")";
    }
  }

  function highlightDecision() {
    const issues = output.querySelectorAll<HTMLButtonElement>("article button:first-child");
    const first = output.querySelector("details[open] article button:first-child");
    issues.forEach((b) => b.classList.toggle("primary", b === first && !busy));
  }

  async function fetchReport(run?: string) {
    const query = new URLSearchParams({ batch: batch.value });
    if (run) query.set("run", run);
    data = await request<Report>(route + "?" + query, { signal: p.signal });
    p.save({ batch: batch.value, run: data.run?.id });
    history.replaceChildren();
    for (const r of data.runs)
      history.add(
        new Option([when(r.createdAt), r.game, r.provider, r.model ?? "Automatic"].join(" · "), r.id),
      );
    if (data.run) history.value = data.run.id;
    render(data);
    if (p.state.focus) {
      const summary = output.querySelector<HTMLElement>(
        '[data-row-id="' + CSS.escape(p.state.focus) + '"] summary',
      );
      summary?.focus();
      if (summary) p.save({ focus: undefined });
    }
    return data;
  }

  async function load(run?: string) {
    if (busy) return;
    data = undefined;
    output.replaceChildren();
    history.replaceChildren();
    if (!batch.value) {
      message.textContent = "Import a batch to get started.";
      controls();
      return;
    }
    busy = true;
    controls();
    message.textContent = "Loading saved runs…";
    try {
      const result = await fetchReport(run);
      const source = sources.find((b) => b.id === batch.value);
      message.textContent =
        source?.target === "unassigned"
          ? "Assign a game in the question queue first."
          : !source?.total
            ? "This batch has no questions."
            : result.run
              ? ""
              : "No runs yet. Start a local check when ready.";
    } catch (e) {
      message.textContent = String(e);
    } finally {
      busy = false;
      controls();
    }
  }

  async function process(mode: "new" | "pending" | "failed") {
    if (busy) return;
    busy = true;
    controller = new AbortController();
    const { signal } = controller;
    let runId = history.value;
    live.textContent = "";
    attention.checked = false;
    progress.removeAttribute("value");
    controls();
    message.textContent = "Checking saved drafts…";
    let notice = "";
    try {
      if (mode === "new") {
        runId = crypto.randomUUID();
        opened.clear();
        await change(route, { id: runId, batchId: batch.value, model });
      }
      const { items, run } = await fetchReport(runId);
      const work = items.filter((i) => i.state === (mode === "failed" ? "failed" : "pending"));
      progress.max = work.length || 1;
      progress.value = 0;
      let active = run?.model ?? "Automatic";
      function showProgress() {
        const count = (state: string) => items.filter((i) => i.state === state).length;
        live.textContent =
          count("checked") +
          " of " +
          items.length +
          " checked · " +
          count("failed") +
          " failed · " +
          count("skipped") +
          " skipped · " +
          count("stale") +
          " stale";
      }
      showProgress();
      for (const item of work) {
        if (!panel.isConnected || signal.aborted) break;
        message.textContent =
          active + " · Checking " + (progress.value + 1) + " of " + work.length + " · " + title(item);
        const step = await request<Step>(route + "/step", {
          method: "POST",
          signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ runId, rowId: item.rowId, attempts: item.attempts }),
        });
        progress.value++;
        item.state = step.state;
        showProgress();
        active = step.model ?? active;
        if (step.pause) {
          notice = "Run paused. " + step.message + " Completed results are saved.";
          break;
        }
      }
    } catch (e) {
      notice = String(e);
    } finally {
      if (signal.aborted)
        notice = "Run cancelled. Completed results are saved. Resume pending questions or retry failures.";
      controller = undefined;
      if (panel.isConnected) {
        try {
          await fetchReport(runId);
        } catch (e) {
          notice ||= String(e);
        }
      }
      const failed = data?.items?.filter((i) => i.state === "failed").length;
      message.textContent =
        notice ||
        (failed
          ? "Results saved. Review failures below, then retry failed questions."
          : "Results saved. Review suggestions individually.");
      busy = false;
      controls();
    }
  }

  async function decide(s: Suggestion, decision: "accepted" | "rejected", rowId: string) {
    if (busy) return;
    busy = true;
    controls();
    deciding = true;
    message.textContent = "Saving decision…";
    try {
      const result = await change<{ revision: number | null }>(route + "/decision", { id: s.id, decision });
      message.textContent = result.revision
        ? "Saved revision " + result.revision + ". Editorial approval is required again."
        : "Suggestion rejected. The draft is unchanged.";
    } catch (e) {
      message.textContent = String(e);
    } finally {
      try {
        await fetchReport(history.value);
      } catch (e) {
        message.textContent += " " + String(e);
      }
      busy = false;
      controls();
      deciding = false;
      const current = output.querySelector<HTMLElement>('[data-row-id="' + rowId + '"] summary');
      (current ?? attention).focus();
    }
  }

  function render(result: Report) {
    output.replaceChildren();
    if (!result.run) return;
    const { items, counts, run } = result;
    const total = (state: string) => items.filter((i) => i.state === state).length;
    const findings = items.filter((i) => i.suggestions.length).length;
    const awaiting = items.flatMap((i) => i.suggestions).filter(pending).length;
    const outdated = items.filter((i) => i.suggestions.some((s) => s.stale)).length;
    const stats = el("div"),
      list = el("div");
    stats.className = "proof-stats";
    for (const [name, n] of Object.entries({
      checked: total("checked"),
      "no issues": total("checked") - findings,
      "with suggestions": findings,
      failed: total("failed"),
      skipped: total("skipped"),
      stale: total("stale") + outdated,
      remaining: total("pending"),
    })) {
      const stat = el("span");
      stat.append(el("strong", String(n)), " " + name);
      stats.append(stat);
    }
    output.append(
      el("h3", "Quality report · " + items.length + " questions"),
      stats,
      el(
        "p",
        Object.entries(counts)
          .map(([k, v]) => k + " " + v)
          .join(" · "),
      ),
      el("p", run.provider + " · " + (run.model ?? "Automatic") + " · " + awaiting + " awaiting a decision"),
      el("small", "Resume and retry use this run’s model. To switch models, start a new run."),
      list,
    );
    list.className = "proof-list";
    for (const item of items) {
      const details = el("details");
      details.dataset.rowId = item.rowId;
      const stale = item.suggestions.some((s) => s.stale);
      const left = item.suggestions.filter(pending).length;
      if (attention.checked && !left && !stale && !["failed", "stale"].includes(item.state)) continue;
      const state =
        item.state !== "checked"
          ? item.state
          : stale
            ? "stale revision"
            : left
              ? left + " to review"
              : item.suggestions.length
                ? "reviewed"
                : "no issues";
      details.open = opened.has(item.rowId);
      details.ontoggle = () => {
        if (details.open) opened.add(item.rowId);
        else opened.delete(item.rowId);
        highlightDecision();
      };
      details.append(el("summary", title(item) + " · revision " + item.revision + " · " + state));
      if (item.message) details.append(el("p", item.message));
      for (const s of item.suggestions) {
        const block = el("article"),
          actions = el("div");
        actions.className = "editor-actions";
        block.append(
          el("strong", fieldLabels[s.issue.field] + " · " + s.issue.category + " · revision " + s.revision),
          compare(s),
          el("p", explanation(s.issue)),
        );
        if (s.decision)
          block.append(
            el(
              "p",
              s.decision +
                (s.resultRevision ? " · saved revision " + s.resultRevision : "") +
                " · " +
                when(s.decidedAt!),
            ),
          );
        else if (s.stale)
          block.append(el("p", "Stale suggestion. This draft or its review changed. Start a new run."));
        else {
          if (s.parentId)
            block.append(el("p", "Rechecked against the revised draft. Compare again before accepting."));
          actions.append(
            button("Accept correction", () => void decide(s, "accepted", item.rowId)),
            button("Reject suggestion", () => void decide(s, "rejected", item.rowId)),
          );
          block.append(actions);
        }
        details.append(block);
      }
      details.append(button("Open question review", () => inspect(item.rowId)));
      list.append(details);
    }
    if (!list.childElementCount) list.append(el("p", "No questions match this filter."));
  }

  panel.className = "bulk-panel proof-lab";
  settings.className = "batch-filters";
  modelTools.className = toolbar.className = "editor-actions";
  message.setAttribute("role", "status");
  progress.setAttribute("aria-label", "Proofreading progress");
  attention.onchange = () => {
    if (data) {
      render(data);
      controls();
    }
  };
  batch.onchange = () => {
    opened.clear();
    attention.checked = false;
    void load();
  };
  history.onchange = () => {
    opened.clear();
    attention.checked = false;
    void load(history.value);
  };

  settings.append(label("Proofreading batch", batch), historyLabel);
  modelTools.append(selected, choose);
  toolbar.append(start, resume, retry, stop, reload);
  panel.append(
    el("h2", "Proofreading"),
    el(
      "p",
      "Checks all saved questions in this batch, regardless of filters. Review meaning and names before accepting. Each accepted edit creates a revision and requires editorial review. Facts are not checked.",
    ),
    settings,
    context,
    modelTools,
    toolbar,
    progress,
    live,
    message,
    filter,
    output,
  );
  controls();
  for (const b of batches)
    batch.add(
      new Option(b.filename + " · " + b.target + " · " + b.total + " questions · " + b.id.slice(0, 8), b.id),
    );
  if (p.state.batch) batch.value = p.state.batch;
  if (p.state.focus) opened.add(p.state.focus);
  p.root.append(pageTitle("AI Quality Lab", link("Manual review", "queue")), panel, runtime.panel);
  if (!batches.length) p.root.append(link("Import batch", "import"));
  if (p.state.runtime) runtime.choose();
  p.guard = () => (controller ? confirm("Stop this run and leave? Completed checks are saved.") : !deciding);
  p.dispose = () => {
    controller?.abort();
    runtime.dispose();
  };
  await load(p.state.run);
}
