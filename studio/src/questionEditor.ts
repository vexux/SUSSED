import { el, label, button, change, select } from "./batchControls";

type Model = Record<string, unknown>;
export type PublicationReadiness = { ready: boolean; reasons: string[] };
type RecordDetail = {
  draft: unknown;
  metadata: Model;
  game: string;
  token: string;
  errors: string[];
  warnings: string[];
  choices: Record<string, string[]>;
  publicationReadiness: PublicationReadiness;
};
type Report = {
  errors: string[];
  approvalErrors: string[];
  warnings: string[];
  publicationReadiness: PublicationReadiness;
};
const object = (v: unknown): v is Model => v !== null && typeof v === "object" && !Array.isArray(v);
const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const names: Record<string, string> = {
  id: "Question ID",
  text: "Question text",
  correctCompletion: "Correct answer",
  prompt: "Prompt",
  requiredPlayers: "Required players",
  sourceName: "Source name",
  sourceUrl: "Source URL",
  category: "Category",
  difficulty: "Difficulty",
  tags: "Tags (one per line)",
  contentPackId: "Content pack ID",
  topicId: "Topic ID",
  subtopicId: "Subtopic ID",
  questionType: "Question type",
  franchiseId: "Franchise ID",
  underlyingClaimSummary: "Underlying claim summary",
  outcome: "Repetition review outcome",
  note: "Repetition review note",
};

export function questionEditor(
  row: RecordDetail,
  route: string,
  saved: () => Promise<void>,
  canSave: () => boolean,
) {
  const pane = el("section"),
    toolbar = el("div"),
    form = el("div"),
    validation = el("ul"),
    state = el("p");
  const fields = new Map<string, HTMLElement>();
  const readiness = el("section"),
    readinessStatus = el("p"),
    requirements = el("ul");
  const preview = el("p");
  preview.setAttribute("aria-label", "Local prompt preview");
  readiness.setAttribute("aria-label", "Publication readiness");
  readiness.append(el("h3", "Publication readiness"), readinessStatus, requirements);
  function showReadiness(result?: PublicationReadiness, pending = "Awaiting draft validation") {
    readinessStatus.textContent = result
      ? result.ready
        ? "Ready for candidate"
        : row.game === "bruh"
          ? "Local preview only"
          : "Not ready for candidate"
      : pending;
    requirements.replaceChildren(...(result?.reasons ?? []).map((reason) => el("li", reason)));
    if (row.game === "bruh") {
      preview.textContent =
        result && object(draft) && typeof draft.prompt === "string" && !syntax && !errors.length
          ? draft.prompt.replace(/\{\{player([1-8])\}\}/g, "Player $1")
          : "";
    }
  }
  let draft: unknown = structuredClone(row.draft),
    metadata = structuredClone(row.metadata);
  let raw = !object(draft),
    source = pretty(draft),
    syntax = "",
    generation = 0,
    busy = false;
  let metadataSource = pretty(metadata),
    metadataSyntax = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let errors = row.errors,
    invalidDraft = false;
  const dirty = () => source !== pretty(row.draft) || metadataSource !== pretty(row.metadata);
  function unload(e: BeforeUnloadEvent) {
    if (dirty()) {
      e.preventDefault();
      e.returnValue = "";
    }
  }
  window.addEventListener("beforeunload", unload);
  function dispose() {
    clearTimeout(timer);
    generation++;
    window.removeEventListener("beforeunload", unload);
  }
  function update() {
    const invalid = !!(syntax || metadataSyntax) || invalidDraft;
    save.classList.toggle("primary", dirty());
    save.disabled = busy || invalid || !dirty();
    cancel.disabled = busy || !dirty();
    state.textContent = busy
      ? "Saving…"
      : invalid
        ? "Fix validation errors to save"
        : dirty()
          ? "Unsaved changes"
          : "Saved draft";
    visual.disabled = busy || !!(syntax || metadataSyntax) || !object(draft) || !raw;
    json.disabled = busy || raw;
  }
  function display(messages: string[]) {
    validation.replaceChildren();
    for (const m of messages) {
      const item = el("li");
      const field = Array.from(fields).find(([name]) => new RegExp("\\b" + name + "\\b", "i").test(m));
      const input = field?.[1].parentElement?.querySelector<HTMLInputElement>("input,select,textarea");
      item.append(input ? button(m, () => input.focus()) : m);
      validation.append(item);
    }
    for (const [key, node] of fields) {
      const related = messages.filter((m) => new RegExp("\\b" + key + "\\b", "i").test(m));
      node.textContent = related.join(" ");
      node.parentElement
        ?.querySelector("input,select,textarea")
        ?.setAttribute("aria-invalid", String(!!related.length));
    }
  }
  function changed() {
    invalidDraft = false;
    if (!raw) {
      source = pretty(draft);
      metadataSource = pretty(metadata);
    }
    update();
    clearTimeout(timer);
    const seq = ++generation;
    if (syntax || metadataSyntax) {
      showReadiness(undefined, "Fix the JSON to check publication readiness.");
      display([syntax, metadataSyntax].filter(Boolean));
      return;
    }
    showReadiness();
    display([]);
    timer = setTimeout(async () => {
      try {
        const report = await change<Report>(route + "/check", { draft, metadata, token: row.token });
        if (seq === generation) {
          invalidDraft = report.errors.length > 0;
          errors = [...report.approvalErrors, ...report.warnings];
          display(errors);
          update();
          showReadiness(report.publicationReadiness);
        }
      } catch (e) {
        if (seq === generation) {
          showReadiness(undefined, "Publication readiness could not be checked.");
          display([String(e)]);
        }
      }
    }, 350);
  }
  function field(model: Model, key: string, onEdit?: () => void) {
    const multiline = ["text", "prompt", "tags", "underlyingClaimSummary", "note"].includes(key);
    const input =
      key === "outcome"
        ? select(row.choices.outcome, "Choose an outcome")
        : multiline
          ? el("textarea")
          : el("input");
    const value = model[key];
    if (
      input instanceof HTMLSelectElement &&
      typeof value === "string" &&
      !row.choices.outcome.includes(value)
    )
      input.add(new Option(value, value));
    input.value = Array.isArray(value) ? value.join("\n") : value == null ? "" : String(value);
    if (input instanceof HTMLInputElement && key === "requiredPlayers") {
      input.type = "number";
      input.min = "1";
      input.max = "8";
    }
    const message = el("small");
    message.id = "draft-error-" + key;
    input.setAttribute("aria-describedby", message.id);
    input.oninput = () => {
      if (!input.value) delete model[key];
      else if (key === "tags")
        model[key] = input.value
          .split("\n")
          .map((t) => t.trim())
          .filter(Boolean);
      else if (key === "requiredPlayers") model[key] = Number(input.value);
      else model[key] = input.value;
      onEdit?.();
      changed();
    };
    fields.set(key, message);
    const wrapper = label(names[key], input);
    wrapper.append(message);
    form.append(wrapper);
    if (row.choices[key]?.length && input instanceof HTMLInputElement) {
      const options = el("datalist");
      options.id = "draft-options-" + key;
      for (const choice of row.choices[key]) options.append(new Option(choice, choice));
      input.setAttribute("list", options.id);
      form.append(options);
    }
  }
  function render() {
    fields.clear();
    form.replaceChildren();
    if (raw) {
      const input = el("textarea");
      input.rows = 14;
      input.spellcheck = false;
      input.value = source;
      input.oninput = () => {
        source = input.value;
        try {
          const parsed: unknown = JSON.parse(source);
          if (!object(parsed)) throw Error("A question must be a JSON object.");
          draft = parsed;
          syntax = "";
        } catch (e) {
          syntax = "Question JSON: " + String(e);
        }
        changed();
      };
      form.append(label("Question JSON", input));
      const meta = el("textarea");
      meta.rows = 4;
      meta.spellcheck = false;
      meta.value = metadataSource;
      meta.oninput = () => {
        metadataSource = meta.value;
        try {
          const parsed: unknown = JSON.parse(metadataSource);
          if (!object(parsed)) throw Error("Editorial metadata must be a JSON object.");
          metadata = parsed;
          metadataSyntax = "";
        } catch (e) {
          metadataSyntax = "Editorial metadata JSON: " + String(e);
        }
        changed();
      };
      form.append(label("Editorial metadata JSON", meta));
    } else if (object(draft)) {
      const keys =
        row.game === "bruh"
          ? ["id", "prompt", "requiredPlayers", "category", "tags", "contentPackId"]
          : [
              "id",
              "text",
              "correctCompletion",
              "sourceName",
              "sourceUrl",
              "category",
              "difficulty",
              "tags",
              "contentPackId",
            ];
      for (const key of keys) field(draft, key);
      for (const key of row.game === "general"
        ? ["topicId", "subtopicId", "questionType", "underlyingClaimSummary"]
        : row.game === "anime"
          ? ["franchiseId"]
          : [])
        field(metadata, key);
      if (row.game === "general") {
        const review = object(metadata.repetitionReview) ? metadata.repetitionReview : {};
        const editReview = () => {
          if (Object.keys(review).length) metadata.repetitionReview = review;
          else delete metadata.repetitionReview;
        };
        field(review, "outcome", editReview);
        field(review, "note", editReview);
      }
    }
    display(errors);
    update();
  }
  const visual = button("Visual editor", () => {
    raw = false;
    render();
    changed();
  });
  const json = button("Raw JSON", () => {
    raw = true;
    render();
    changed();
  });
  const cancel = button("Discard edits", () => {
    if (!window.confirm("Discard unsaved question edits?")) return;
    generation++;
    clearTimeout(timer);
    draft = structuredClone(row.draft);
    metadata = structuredClone(row.metadata);
    metadataSource = pretty(metadata);
    metadataSyntax = "";
    source = pretty(draft);
    syntax = "";
    invalidDraft = false;
    raw = !object(draft);
    errors = row.errors;
    render();
    showReadiness(row.publicationReadiness);
  });
  const save = button("Save question", async () => {
    if (syntax || metadataSyntax || invalidDraft || busy || !canSave()) return;
    generation++;
    clearTimeout(timer);
    busy = true;
    form.inert = true;
    update();
    try {
      await change(route + "/save", { draft, metadata, token: row.token });
      await saved();
    } catch (e) {
      errors = String(e).split("\n");
      display(errors);
      validation.tabIndex = -1;
      validation.focus();
    } finally {
      busy = false;
      form.inert = false;
      update();
    }
  });
  state.setAttribute("aria-live", "polite");
  state.setAttribute("aria-label", "Draft status");
  validation.setAttribute("aria-live", "polite");
  form.className = "editor-fields";
  toolbar.className = "editor-actions";
  toolbar.append(visual, json, state);
  const actions = el("div");
  actions.className = "actions save-bar";
  actions.append(save, cancel);
  pane.append(toolbar, form, validation, readiness, actions);
  if (row.game === "bruh") readiness.append(el("h3", "Local prompt preview"), preview);
  showReadiness(row.publicationReadiness);
  render();
  display([...row.errors, ...row.warnings]);
  return {
    pane,
    dirty,
    dispose,
    canClose: () => !busy && (!dirty() || window.confirm("Discard unsaved question edits?")),
  };
}
