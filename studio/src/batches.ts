import { base, el, label, select, button, request, change } from "./batchControls";
import { bulkActions, checkedList } from "./bulkActions";
import { generationPanel } from "./generations";
import { contentNav, inbox, type Inventory } from "./inventory";
import {
  badge,
  disclosure,
  errorBox,
  fmt,
  games,
  group,
  guardUnload,
  link,
  live,
  optionList,
  pager,
  primary,
  remember,
  restore,
  tabs,
  title,
  words,
  type Page,
} from "./ui";
import type { Batch, Checked, Queue, Row, Target } from "./types";

function reviewNav(p: Page) {
  return tabs(
    p,
    [
      ["review", "Batches"],
      ["queue", "Question queue"],
      ["selection", "Approved selection"],
      ["candidates", "Candidates"],
    ],
    "Review",
  );
}
function original(batch: Batch) {
  const a = el("a", "Download original JSON");
  a.href = base + "/" + batch.id + "/original";
  return a;
}
export async function review(p: Page) {
  p.root.append(title("Review", primary(link("Import batch", "import"))), reviewNav(p));
  const { batches } = await request<Queue>("?page=1", { signal: p.signal });
  const box = group("results");
  p.root.append(box);
  if (!batches.length)
    box.append(el("h2", "No imported batches"), el("p", "Import a native JSON pack to begin review."));
  function draw(n: number) {
    p.save({ page: n });
    box.replaceChildren();
    for (const [i, b] of batches
      .slice()
      .reverse()
      .slice((n - 1) * 25, n * 25)
      .entries()) {
      const a = link(b.filename, "queue", { filters: { batch: b.id } });
      remember(p, a, b.id, i);
      const progress = b.progress.approved + " of " + b.total + " approved";
      const open = link("Open batch", "queue", { filters: { batch: b.id } });
      remember(p, open, "open-" + b.id, i);
      box.append(
        group(
          "pack",
          group(
            "grow",
            a,
            el(
              "small",
              [games[b.target], b.packId, fmt(b.importedAt), b.id.slice(0, 8)].filter(Boolean).join(" · "),
            ),
            ...(b.issue ? [el("p", b.issue), original(b)] : []),
          ),
          badge(
            b.issue ? "Blocked" : b.target === "unassigned" ? "Assign game" : words(b.processingStatus),
            b.issue ? "bad" : "neutral",
          ),
          el("span", progress),
          open,
        ),
      );
    }
    box.append(pager(n, batches.length, draw));
    restore(p, box);
  }
  if (batches.length) draw(p.state.page ?? 1);
}

export function importPage(p: Page) {
  const files = el("input"),
    target = select(Object.keys(games).reverse()),
    paste = el("textarea"),
    filename = el("input"),
    box = group("intake"),
    staged = group("staged"),
    outcomes = el("ul"),
    status = live();
  let inputs: { file: File; method: string }[] = [],
    busy = false;
  target.value = "unassigned";
  filename.value = "pasted.json";
  paste.rows = 7;
  files.type = "file";
  files.multiple = true;
  files.accept = ".json,application/json";
  const submit = primary(button("Import files", () => void send(inputs.slice())));
  function draw() {
    staged.replaceChildren();
    submit.disabled = !inputs.length || busy;
    submit.textContent = "Import " + inputs.length + (inputs.length === 1 ? " file" : " files");
    for (const [i, { file }] of inputs.entries())
      staged.append(
        group(
          "pack",
          el("span", file.name + " · " + file.size.toLocaleString() + " bytes"),
          button("Remove", () => {
            inputs.splice(i, 1);
            draw();
          }),
        ),
      );
  }
  function add(incoming: FileList | null, method: string) {
    if (!busy) for (const file of Array.from(incoming ?? [])) inputs.push({ file, method });
    draw();
  }
  files.onchange = () => {
    add(files.files, "upload");
    files.value = "";
  };
  p.root.ondragover = (e) => e.preventDefault();
  p.root.ondrop = (e) => {
    e.preventDefault();
    add(e.dataTransfer?.files ?? null, "drop");
  };
  async function send(submitted: typeof inputs) {
    if (busy) return;
    busy = box.inert = true;
    const failed: typeof inputs = [];
    for (const item of submitted) {
      const { file, method } = item,
        row = el("li", file.name + " · Importing…");
      outcomes.prepend(row);
      try {
        if (file.size > 4 * 1024 * 1024) throw Error("Maximum file size is 4 MiB.");
        const query = new URLSearchParams({ filename: file.name, method, target: target.value });
        const r = await request<{ id: string; issue: string | null; repeated: boolean }>("?" + query, {
          method: "POST",
          body: file,
          headers: { "Content-Type": "application/octet-stream" },
        });
        row.replaceChildren(
          file.name +
            " · " +
            (r.repeated ? "Already imported" : r.issue ? "Retained with issues" : "Imported") +
            " ",
          link("Open batch", "queue", { filters: { batch: r.id } }),
        );
        if (r.issue) row.append(el("p", r.issue));
        if (method === "paste") paste.value = "";
      } catch (e) {
        failed.push(item);
        row.textContent = file.name + " · " + String(e);
      }
    }
    if (submitted[0]?.method !== "paste") inputs = failed;
    busy = box.inert = false;
    draw();
    status.textContent = failed.length
      ? failed.length + " failed. Check the file and target before retrying."
      : "Import finished. Open a batch to review its questions.";
  }
  const pasted = disclosure(
    "Paste JSON",
    label("Filename", filename),
    label("Batch JSON", paste),
    button(
      "Import pasted JSON",
      () => void send([{ file: new File([paste.value], filename.value), method: "paste" }]),
    ),
  );
  box.append(
    label("Import target", target),
    el("p", "One game per import. Bruh WTF uses its native header. Assign Fact or Cap before review."),
    group("drop", label("Choose or drop JSON files", files), staged, submit),
    pasted,
  );
  outcomes.setAttribute("aria-live", "polite");
  draw();
  p.root.append(
    title("Import batches", link("Back to batches", "review")),
    el("p", "Native JSON packs · 4 MiB and 5,000 questions per file. Originals stay local and unchanged."),
    box,
    status,
    outcomes,
  );
  guardUnload(p, () => busy || !!inputs.length || !!paste.value);
  p.guard = () =>
    !busy &&
    ((!inputs.length && !paste.value) || confirm("Leave without importing the staged files or pasted text?"));
}
export async function candidates(p: Page, data: Promise<Inventory>) {
  const generator = generationPanel(new Map(), p.refresh, p.signal, true, p.state.generation);
  p.guard = () => !generator.panel.inert;
  p.root.append(
    title("Candidates", link("Assemble from selection", "selection")),
    reviewNav(p),
    generator.panel,
  );
  try {
    inbox(p, await data);
  } catch (e) {
    p.root.append(errorBox(e, p.refresh));
  }
}

function batchDetails(batch: Batch, refresh: () => Promise<void>) {
  const target = select(batch.nativeGame === "bruh" ? ["bruh"] : ["unassigned", "general", "anime"]),
    note = el("textarea"),
    status = live();
  target.value = batch.target;
  note.value = batch.note;
  const dirty = () => target.value !== batch.target || note.value !== batch.note;
  const save = button("Save batch context", async () => {
    if (
      !dirty() ||
      !confirm(
        "Change evidence across this batch? " +
          batch.progress.approved +
          " approvals, saved selections and AI results may become outdated.",
      )
    )
      return;
    save.disabled = true;
    try {
      await change("/" + batch.id + "/context", {
        revision: batch.revision,
        target: target.value,
        note: note.value,
      });
      await refresh();
    } catch (e) {
      status.textContent = String(e) + " Keep a copy of your note before refreshing.";
    } finally {
      save.disabled = false;
    }
  });
  target.disabled = note.readOnly = true;
  const edit = button("Edit batch details", () => {
    target.disabled = note.readOnly = save.hidden = false;
    edit.hidden = true;
    target.focus();
  });
  save.hidden = true;
  const panel = disclosure(
    "Batch details · " + batch.filename,
    el("p", [fmt(batch.importedAt), batch.method, batch.packId, batch.id].join(" · ")),
    el("code", batch.sha256),
    el(
      "p",
      Object.entries(batch.progress)
        .map(([k, n]) => n + " " + words(k))
        .join(" · "),
    ),
    original(batch),
    edit,
    label("Batch target", target),
    label("Shared editorial note", note),
    save,
    status,
  );
  panel.open = !!batch.issue || batch.target === "unassigned";
  if (batch.issue) panel.prepend(el("p", batch.issue));
  return { panel, dirty, busy: () => save.disabled };
}

// Each list history entry owns an independent transient set. Reload never reconstructs write tokens.
const checks = new Map<string, Checked>();
export async function queue(p: Page) {
  const selection = p.route === "selection",
    library = p.route === "content",
    f: Record<string, string> = { ...p.state.filters };
  if (selection && f.approval !== "outdated") f.approval = "selected";
  const key = p.state.key ?? crypto.randomUUID();
  p.save({ key });
  const chosen: Checked = checks.get(key) ?? new Map();
  checks.set(key, chosen);
  if (checks.size > 10) checks.delete(checks.keys().next().value!);
  const search = el("input"),
    sort = select([]),
    game = select([]),
    batch = select([]),
    category = select([]),
    pack = select([]),
    validation = select(["valid", "invalid"], "Any"),
    duplicates = select(["yes", "no"], "Any"),
    status = select([]),
    approval = select([]),
    readiness = select([]);
  const message = live(),
    context = group("context"),
    results = group("results"),
    summary = el("small"),
    chips = group("chips"),
    fields = group("fields");
  const header = title(library ? "Question Library" : selection ? "Approved selection" : "Batch review");
  const subnav = library ? contentNav(p) : reviewNav(p);
  const tools = group("selection-tools"),
    checked = el("strong"),
    targets = disclosure("Review checked"),
    count = el("span");
  let rows: Row[] = [],
    current: Queue | undefined,
    active: AbortController | undefined,
    timer: number | undefined,
    batchForm: ReturnType<typeof batchDetails> | undefined;
  const visible = () => new Set(rows.map((r) => r.id));
  const bulk = bulkActions(
      chosen,
      refresh,
      visible,
      () => {
        if (!batchForm?.dirty() && !batchForm?.busy()) return true;
        batchForm.panel.open = true;
        batchForm.panel.querySelector("summary")?.focus();
        message.textContent = "Save the batch details before changing checked questions.";
        return false;
      },
      (pending) => {
        context.inert = pending;
      },
    ),
    generation = generationPanel(chosen, p.refresh, p.signal);
  const checkPage = el("input");
  checkPage.type = "checkbox";
  checkPage.setAttribute("aria-label", "Check this page");
  const all = button("Check all matching", async () => {
    const ref = active;
    if (!current || !ref || ref.signal.aborted) return;
    const before = current;
    all.disabled = true;
    try {
      const list = await request<{
        matchHash: string;
        targets: { id: string; token: string }[];
        labels: Target[];
      }>("/targets?" + query(), { signal: ref.signal });
      if (ref.signal.aborted) return;
      if (list.targets.length !== before.total || list.matchHash !== before.matchHash)
        throw Error("Matches changed. Refresh and inspect the current questions.");
      list.targets.forEach(({ id, token }, i) => add(id, token, list.labels[i]));
      update();
    } catch (e) {
      if (!ref.signal.aborted) message.textContent = String(e);
    } finally {
      all.disabled = false;
    }
  });
  const cancel = () => {
    clearTimeout(timer);
    active?.abort();
  };
  p.dispose = cancel;
  const canLeave = () =>
    !batchForm?.busy() &&
    !bulk.busy() &&
    !generation.panel.inert &&
    (!batchForm?.dirty() || confirm("Discard the unsaved batch context?"));
  p.guard = canLeave;
  guardUnload(p, () => !!batchForm?.dirty() || bulk.busy());
  const query = () => new URLSearchParams({ ...f, page: String(p.state.page ?? 1) });
  const filesById = new Map<string, string>();
  function filename(id: string) {
    return filesById.get(id) ?? id;
  }
  function add(id: string, token: string, detail: Target) {
    if (!chosen.has(id)) {
      const { questionId, batchId, sourceIndex, revision, game } = detail;
      chosen.set(id, {
        questionId,
        batchId,
        sourceIndex,
        revision,
        game,
        token,
        filename: filename(batchId),
      });
    }
  }
  function pageCheck(value: boolean) {
    for (const r of rows)
      if (value) add(r.id, r.token, r);
      else chosen.delete(r.id);
    update();
  }
  checkPage.onchange = () => pageCheck(checkPage.checked);
  function update() {
    const selected = rows.filter((r) => chosen.has(r.id)).length;
    checkPage.checked = !!rows.length && selected === rows.length;
    checkPage.indeterminate = !!selected && selected < rows.length;
    checked.textContent = chosen.size + " checked";
    count.textContent = chosen.size - selected + " outside this page";
    tools.querySelector(":scope > small")?.remove();
    tools.hidden = !chosen.size;
    header.querySelector(".next-review")?.classList.toggle("primary", !chosen.size);
    targets.replaceChildren(el("summary", "Review checked"), checkedList(chosen, visible()));
    bulk.sync();
    generation.reset();
    generation.panel.hidden = !selection || !chosen.size || f.approval !== "selected";
    const scopes = new Set([...chosen.values()].map((v) => v.game));
    if (!generation.panel.hidden && (scopes.size !== 1 || scopes.has("bruh"))) {
      generation.panel.hidden = true;
      tools.append(
        el(
          "small",
          "Check a single General or Anime game for assembly. Bruh WTF supports local preview only.",
        ),
      );
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const input of results.querySelectorAll<HTMLInputElement>("[data-check]")) {
      const id = input.dataset.check!;
      input.checked = chosen.has(id);
      input.closest(".workspace-row")!.querySelector<HTMLElement>(".changed")!.hidden =
        !chosen.has(id) || chosen.get(id)?.token === byId.get(id)?.token;
    }
  }
  tools.append(
    checked,
    count,
    targets,
    button("Clear checked", () => {
      chosen.clear();
      update();
    }),
  );
  const actions = group("actions", label("Check this page", checkPage), all);
  const filter = disclosure(
    "Filters",
    fields,
    button("Refresh results", () => p.refresh()),
  );
  filter.open = !!p.state.filtersOpen;
  filter.ontoggle = () => p.save({ filtersOpen: filter.open });
  search.type = "search";
  search.placeholder = "Text, ID or filename";
  search.maxLength = 256;
  search.value = f.search ?? "";
  optionList(
    sort,
    "Import order",
    [
      ["id", "Question ID"],
      ["modified", "Recently modified"],
      ["validation", "Invalid first"],
      ["review", "Review status"],
    ],
    f.sort ?? "",
  );
  optionList(game, "All games", Object.entries(games), f.game ?? "");
  optionList(
    status,
    "Any",
    ["unreviewed", "approved", "needs-changes", "deferred", "rejected", "stale-approval"].map((v) => [
      v,
      words(v),
    ]),
    f.status ?? "",
  );
  optionList(
    approval,
    "Any approval",
    [
      ["eligible", "Currently approved"],
      ["selected", "In approved selection"],
      ["outdated", "Selection needs review"],
    ],
    f.approval ?? "",
  );
  optionList(
    readiness,
    "Any",
    [
      ["ready", "Ready for candidate"],
      ["blocked", "Not ready"],
      ["local", "Local preview only"],
    ],
    f.readiness ?? "",
  );
  const controls: Record<string, [string, HTMLSelectElement]> = {
    game: ["Game", game],
    sort: ["Sort questions", sort],
    batch: ["Batch", batch],
    category: ["Category", category],
    pack: ["Source pack", pack],
    status: ["Review status", status],
    approval: ["Approval state", approval],
    validation: ["Validation", validation],
    duplicates: ["Duplicates", duplicates],
    readiness: ["Readiness", readiness],
  };
  function changeFilter(name: string, v: string, delay = 0) {
    if (!canLeave()) {
      if (name === "search") search.value = f.search ?? "";
      else resetChoices();
      return;
    }
    cancel();
    loading();
    if (name === "category") {
      delete f.missingCategory;
      if (v === "missing") {
        f.missingCategory = "yes";
        v = "";
      } else v = v.slice(1);
    }
    if (v) f[name] = v;
    else delete f[name];
    if (name === "game") {
      delete f.category;
      delete f.missingCategory;
      delete f.pack;
    }
    p.save({ filters: f, page: 1, focus: undefined });
    timer = window.setTimeout(refresh, delay);
  }
  for (const [k, [name, node]] of Object.entries(controls)) {
    if (f[k] && node.options.length) node.value = f[k];
    node.onchange = () => {
      if (compact.matches) {
        if (k === "game") {
          category.value = pack.value = "";
        }
        return;
      }
      changeFilter(k, node.value);
    };
    if (!["game", "sort"].includes(k) && !(selection && k === "approval")) fields.append(label(name, node));
  }
  search.oninput = () => changeFilter("search", search.value, 200);
  search.onkeydown = (e) => {
    if (e.key === "Enter") changeFilter("search", search.value);
  };
  const gameField = label("Game", game),
    sortField = label("Sort questions", sort);
  const toolbar = group("filters", label("Search questions", search), filter);
  const compact = matchMedia("(max-width:679px)");
  const apply = button("Apply filters", () => {
    if (!canLeave()) return;
    for (const [k, [, node]] of Object.entries(controls)) {
      if (selection && k === "approval") continue;
      if (k === "category") {
        delete f.missingCategory;
        delete f.category;
        if (node.value === "missing") f.missingCategory = "yes";
        else if (node.value) f.category = node.value.slice(1);
      } else if (node.value) f[k] = node.value;
      else delete f[k];
    }
    p.save({ page: 1, filters: f, focus: undefined });
    filter.open = false;
    filter.querySelector("summary")!.focus();
    void refresh();
  });
  fields.after(apply);
  function resetChoices() {
    for (const [k, [, node]] of Object.entries(controls))
      node.value =
        k === "category"
          ? f.missingCategory
            ? "missing"
            : f.category
              ? "=" + f.category
              : ""
          : (f[k] ?? "");
  }
  filter.addEventListener("toggle", () => {
    if (!filter.open) resetChoices();
  });
  function arrange() {
    apply.hidden = !compact.matches;
    resetChoices();
    if (compact.matches) fields.prepend(gameField, sortField);
    else filter.before(gameField, sortField);
  }
  compact.addEventListener("change", arrange, { signal: p.signal });
  arrange();
  p.root.append(header, subnav, context);
  if (selection) {
    const now = link("Current", "selection"),
      old = link("Outdated", "selection", { filters: { approval: "outdated" } });
    (f.approval === "selected" ? now : old).setAttribute("aria-current", "page");
    p.root.append(group("actions selection-tabs", now, old, summary));
  }
  p.root.append(
    toolbar,
    chips,
    group("result-head", message, actions),
    tools,
    bulk.panel,
    bulk.report,
    generation.panel,
    results,
  );
  if (!selection) p.root.append(summary);
  function show(data: Queue) {
    current = data;
    filesById.clear();
    for (const batch of data.batches) filesById.set(batch.id, batch.filename);
    rows = data.rows;
    if (!selection) summary.className = "selection-info";
    summary.textContent =
      data.selectedCount + " in approved selection · " + data.outdatedCount + " need review";
    optionList(
      batch,
      "All batches",
      data.batches.map((b) => [b.id, b.filename + " · " + fmt(b.importedAt) + " · " + b.id.slice(0, 8)]),
      f.batch ?? "",
    );
    optionList(
      pack,
      "All packs",
      [
        ...new Set(
          data.batches
            .filter((b) => !f.game || b.target === f.game)
            .flatMap((b) => (b.packId ? [b.packId] : [])),
        ),
      ]
        .sort()
        .map((v) => [v, v]),
      f.pack ?? "",
    );
    const categories: [string, string][] = data.categories.map((v) => ["=" + v, v]);
    if (data.missing) categories.unshift(["missing", "Unspecified"]);
    optionList(
      category,
      "All categories",
      categories,
      f.missingCategory ? "missing" : f.category ? "=" + f.category : "",
    );
    chips.replaceChildren();
    for (const [k, v] of Object.entries(f)) {
      if (
        k === "search" ||
        (!compact.matches && ["sort", "game"].includes(k)) ||
        (selection && k === "approval") ||
        (k === "batch" && !library && !selection)
      )
        continue;
      const control = controls[k] ?? controls.category;
      chips.append(
        button(control[0] + " · " + (control[1].selectedOptions[0]?.text ?? v) + " ×", () => {
          control[1].value = "";
          changeFilter(k === "missingCategory" ? "category" : k, "");
          search.focus();
        }),
      );
    }
    if (
      Object.keys(f).some(
        (k) => !(k === "approval" && selection) && !(k === "batch" && !selection && !library),
      )
    )
      chips.append(
        button("Clear filters", () => {
          p.go(
            p.route,
            {
              key,
              filters: selection ? { approval: f.approval } : f.batch && !library ? { batch: f.batch } : {},
            },
            true,
          );
        }),
      );
    filter.querySelector("summary")!.textContent =
      chips.childElementCount > 1 ? "Filters · " + (chips.childElementCount - 1) : "Filters";
    const b = data.batches.find((b) => b.id === f.batch);
    context.replaceChildren();
    batchForm = undefined;
    const scoped = b && !library && !selection;
    subnav.hidden = !!scoped;
    header.replaceChildren(header.querySelector("h1")!);
    if (selection) header.append(link("Saved candidates", "candidates"));
    else if (!library && !b) header.append(link("Import batch", "import"));
    if (scoped) {
      header.append(link("All batches", "review"));
      const next = rows.find((r) => ["stale-approval", "needs-changes", "unreviewed"].includes(r.status));
      if (next) {
        const a = primary(
          link("Review next", "question", {
            row: next.id,
            back: p.route,
            area: "review",
            neighbors: rows.map((item) => item.id),
          }),
        );
        a.classList.add("next-review");
        remember(p, a, next.id, rows.indexOf(next));
        header.append(a);
      }
    }
    if (b && !library && !selection) {
      batchForm = batchDetails(b, refresh);
      context.append(
        batchForm.panel,
        el("span", b.progress.approved + " / " + b.total + " approved"),
        link("Proofread batch", "lab", { batch: b.id }),
      );
      sessionStorage.setItem("studio.lastBatch", b.id);
    }
    message.textContent = data.total
      ? data.total + (data.total === 1 ? " matching question" : " matching questions")
      : "No questions match this view.";
    results.replaceChildren();
    actions.hidden = !rows.length;
    if (!rows.length)
      results.append(
        data.batches.length
          ? link("View all drafts", "content", { filters: {} })
          : link("Import a batch", "import"),
      );
    const list = group("rows");
    list.setAttribute("role", "list");
    if (rows.length) results.append(list);
    for (const [i, r] of rows.entries()) {
      const a = link("", "question", {
        row: r.id,
        back: p.route,
        area: library ? "content" : "review",
        neighbors: rows.map((item) => item.id),
      });
      remember(p, a, r.id, i);
      a.className = "question";
      a.append(
        el("strong", r.text || "Inspect source row " + (r.sourceIndex + 1)),
        el(
          "small",
          [r.questionId || "Missing ID", games[r.game], filename(r.batchId), "r" + r.revision, r.category]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const check = el("input");
      check.type = "checkbox";
      check.dataset.check = r.id;
      check.setAttribute("aria-label", "Check " + (r.questionId || r.id));
      check.onchange = () => {
        if (check.checked) add(r.id, r.token, r);
        else chosen.delete(r.id);
        update();
      };
      const flags = group(
        "flags",
        badge(
          words(r.status),
          r.status === "approved" ? "ok" : r.status === "stale-approval" ? "warn" : "neutral",
        ),
      );
      if (r.invalid) flags.append(badge("Invalid", "bad"));
      if (r.duplicates) flags.append(badge("Duplicate", "warn"));
      if (r.warning) flags.append(badge("Warning", "warn"));
      if (r.selection !== "none")
        flags.append(
          badge(
            r.selection === "selected" ? "In selection" : "Selection outdated",
            r.selection === "selected" ? "ok" : "warn",
          ),
        );
      const hint =
        r.game === "bruh"
          ? "Local preview only"
          : r.publicationReadiness.ready
            ? "Ready for candidate"
            : !r.eligible
              ? ""
              : r.publicationReadiness.reasons[0];
      if (hint) flags.append(el("small", hint));
      flags.append(badge("Checked version changed · recheck", "bad changed"));
      const tick = el("label");
      tick.className = "tick";
      tick.append(check);
      const item = group("workspace-row", tick, a, flags);
      item.setAttribute("role", "listitem");
      list.append(item);
    }
    results.append(
      pager(p.state.page ?? 1, data.total, (n) => {
        if (!canLeave()) return;
        p.save({ page: n, focus: undefined });
        void refresh();
        message.tabIndex = -1;
        message.focus();
      }),
    );
    update();
    restore(p, results);
  }
  function loading() {
    message.textContent = "Loading questions…";
    results.setAttribute("aria-busy", "true");
    generation.reset();
    results.inert = actions.inert = bulk.panel.inert = header.inert = context.inert = true;
  }
  async function refresh(): Promise<void> {
    cancel();
    active = new AbortController();
    const signal = active.signal;
    loading();
    try {
      const data = await request<Queue>("?" + query(), { signal });
      if (signal.aborted) return;
      if (!data.rows.length && (p.state.page ?? 1) > 1) {
        p.save({ page: Math.max(1, Math.ceil(data.total / 25)) });
        return refresh();
      }
      results.inert = actions.inert = bulk.panel.inert = header.inert = context.inert = false;
      show(data);
    } catch (e) {
      if (!signal.aborted) {
        header.inert = context.inert = false;
        message.replaceChildren(errorBox(e, () => p.refresh()));
        generation.panel.hidden = true;
      }
    } finally {
      if (!signal.aborted) results.removeAttribute("aria-busy");
    }
  }
  p.refresh = () => {
    if (canLeave()) void refresh();
  };
  await refresh();
}
