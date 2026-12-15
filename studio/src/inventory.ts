import { button, el, label, select } from "./batchControls";
import {
  api,
  badge,
  disclosure,
  errorBox,
  games,
  group,
  link,
  live,
  optionList,
  pager,
  remember,
  restore,
  tabs,
  title,
  type Page,
} from "./ui";
import { promotionPanel } from "./promotion";
import { openEditor } from "./editor";

export type Pack = {
  filename: string;
  id: string | null;
  type?: string;
  count: number | null;
  errors: string[];
  warnings: string[];
};
type Game = {
  id: string;
  count: number;
  partial: boolean;
  packs: Pack[];
  errors: string[];
  warnings: string[];
  charts: Record<string, [string, number][]>;
  coverage?: {
    mapped?: number;
    unclassifiedPublishedQuestions?: number;
    topicCounts?: {
      label: string;
      count: number;
      lowCoverage: boolean;
      subtopics: { subtopicId: string; count: number }[];
    }[];
  };
};
type FileEntry = {
  index: number;
  draftId?: string;
  filename: string;
  kind: string;
  target: string | null;
  packId?: string;
  count?: number;
  json: boolean | null;
  error?: string;
  sidecars: string[];
};
export type Inventory = {
  games: Game[];
  batches: FileEntry[];
  git: { branch: string; commit: string; dirty: boolean } | null;
  refreshed: string;
};
type RepoRow = { pack: string; identity: string; record: Record<string, unknown> | null; franchise?: string };
type Results = { rows: RepoRow[]; total: number };
export function contentNav(p: Page) {
  return tabs(
    p,
    [
      ["content", "Working drafts"],
      ["repository", "Repository · read only"],
      ["packs", "Packs"],
      ["coverage", "Coverage"],
    ],
    "Content",
  );
}
function warnings(g: Game) {
  const items = [...g.errors, ...g.warnings],
    box = group("findings");
  if (g.partial) box.append(badge("Partial inventory · readable records only", "warn"));
  if (items.length)
    box.append(disclosure("Validation findings (" + items.length + ")", ...items.map((t) => el("p", t))));
  return box;
}
const listRoute = (game: string, filters: Record<string, string>) =>
  "/api/games/" + game + "/questions?" + new URLSearchParams(filters);

function reader(p: Page, g: Game, r: RepoRow) {
  const q = r.record ?? {},
    wrap = group("reader");
  wrap.append(
    badge(games[g.id]),
    badge("Read only"),
    el("h2", String(q.id ?? "Invalid record")),
    el("blockquote", String(q.text ?? q.prompt ?? "Unreadable record")),
  );
  const info = el("dl");
  const fields: Record<string, string> = {
    correctCompletion: "Correct answer",
    requiredPlayers: "Required players",
    sourceName: "Source",
    sourceUrl: "Source URL",
    category: "Category",
    difficulty: "Difficulty",
    tags: "Tags",
  };
  for (const [key, name] of Object.entries(fields))
    if (q[key] != null) info.append(el("dt", name), el("dd", String(q[key])));
  if (r.franchise) info.append(el("dt", "Franchise"), el("dd", r.franchise));
  info.append(el("dt", "Pack"), el("dd", r.pack));
  wrap.append(
    info,
    link("View questions in this pack", "repository", { filters: { game: g.id, pack: r.pack } }),
    disclosure("Raw record", el("pre", JSON.stringify(r, null, 2))),
  );
  p.root.append(wrap);
}
export async function repository(p: Page, data: Inventory) {
  const f = { ...p.state.filters },
    game = select([]),
    search = el("input"),
    sort = select([]),
    extras = group("fields");
  const gameId = f.game ?? "general",
    g = data.games.find((item) => item.id === gameId);
  if (!g) throw Error("Choose a supported game.");
  const query = () => {
    const q = { ...f, page: String(p.state.page ?? 1) };
    delete (q as Record<string, string>).game;
    return listRoute(gameId, q);
  };
  if (p.route === "reader") {
    p.root.append(title("Repository question", button("Back to results", p.back)));
    const r = await api<Results>(query(), p.signal);
    const current = r.rows.find((row) => row.identity === p.state.identity);
    if (current) reader(p, g, current);
    else p.root.append(el("p", "This record moved or changed. Return to results and inspect it again."));
    return;
  }
  p.root.append(title("Question Library"), contentNav(p), warnings(g));
  for (const item of data.games) game.add(new Option(games[item.id], item.id));
  p.save({ filters: { ...f, game: gameId } });
  game.value = gameId;
  game.onchange = () => p.go("repository", { filters: { game: game.value } });
  const fields = [
    ["pack", "Pack", g.packs.map((pack) => pack.filename)],
    ...Object.entries({ category: "Categories", difficulty: "Difficulty", franchise: "Franchises" })
      .filter(([, label]) => g.charts[label])
      .map(([k, label]) => [k, label, g.charts[label].map((pair) => pair[0])]),
  ] as [string, string, string[]][];
  for (const [k, name, choices] of fields) {
    const field = select([]);
    optionList(
      field,
      "All",
      choices.map((v) => {
        const id = k === "pack" ? g.packs.find((pack) => pack.filename === v)?.id : null;
        return [v, id ? id + " · " + v : v];
      }),
      f[k] ?? "",
    );
    field.onchange = () => filter(k, field.value);
    extras.append(label(name, field));
  }
  optionList(
    sort,
    "File order",
    [
      ["id", "Question ID"],
      ["pack", "Pack"],
    ],
    f.sort ?? "",
  );
  sort.onchange = () => filter("sort", sort.value);
  search.type = "search";
  search.maxLength = 256;
  search.placeholder = "Text, ID or filename";
  search.value = f.search ?? "";
  search.oninput = () => filter("search", search.value, 200);
  search.onkeydown = (e) => {
    if (e.key === "Enter") filter("search", search.value);
  };
  const filters = disclosure("Filters", extras),
    chips = group("chips"),
    box = group("results"),
    status = live();
  filters.open = !!p.state.filtersOpen;
  filters.ontoggle = () => p.save({ filtersOpen: filters.open });
  p.root.append(
    group("filters", label("Search questions", search), label("Game", game), label("Sort", sort), filters),
    chips,
    status,
    box,
  );
  let timer: number | undefined, active: AbortController | undefined;
  const cancel = () => {
    clearTimeout(timer);
    active?.abort();
  };
  p.dispose = cancel;
  function filter(k: string, v: string, delay = 0) {
    cancel();
    if (v) f[k] = v;
    else delete f[k];
    box.inert = true;
    status.textContent = "Loading repository…";
    p.save({ filters: f, page: 1, focus: undefined });
    timer = window.setTimeout(load, delay);
  }
  async function load(): Promise<void> {
    cancel();
    active = new AbortController();
    const signal = active.signal;
    chips.replaceChildren();
    for (const [key, name] of fields)
      if (f[key])
        chips.append(
          button(name + " · " + f[key] + " ×", () => {
            delete f[key];
            p.go("repository", { filters: f }, true);
          }),
        );
    if (chips.childElementCount || search.value)
      chips.append(link("Clear filters", "repository", { filters: { game: gameId } }));
    box.inert = true;
    status.textContent = "Loading repository…";
    box.setAttribute("aria-busy", "true");
    try {
      const response = await api<Results>(query(), signal);
      if (signal.aborted) return;
      box.inert = false;
      if (!response.rows.length && (p.state.page ?? 1) > 1) {
        p.save({ page: Math.max(1, Math.ceil(response.total / 25)) });
        return load();
      }
      status.textContent = response.total + " matching questions · Read only";
      box.replaceChildren();
      if (!response.total)
        box.append(
          el("p", "No questions match these filters."),
          link("Clear filters", "repository", { filters: { game: gameId } }),
        );
      const list = group("rows");
      list.setAttribute("role", "list");
      if (response.rows.length) box.append(list);
      for (const [index, r] of response.rows.entries()) {
        const a = link("", "reader", {
          filters: { ...f, game: gameId },
          page: p.state.page,
          identity: r.identity,
          back: "repository",
        });
        a.className = "question";
        remember(p, a, r.identity, index);
        a.append(
          el("strong", String(r.record?.text ?? r.record?.prompt ?? "Inspect invalid record")),
          el("small", [r.record?.id, r.franchise ?? r.record?.category, r.pack].filter(Boolean).join(" · ")),
        );
        const fixture = g!.packs.find((pack) => pack.filename === r.pack)?.type === "development-fixture";
        const item = group(
          "repo-row",
          a,
          badge(fixture ? "Development fixture" : "Read only", fixture ? "warn" : "neutral"),
        );
        item.setAttribute("role", "listitem");
        list.append(item);
      }
      box.append(
        pager(p.state.page ?? 1, response.total, (page) => {
          p.save({ page, focus: undefined });
          void load();
          status.tabIndex = -1;
          status.focus();
        }),
      );
      restore(p, box);
    } catch (e) {
      if (!signal.aborted) {
        status.textContent = "Repository unavailable";
        box.replaceChildren(errorBox(e, () => void load()));
      }
    } finally {
      if (!signal.aborted) {
        box.inert = false;
        box.removeAttribute("aria-busy");
      }
    }
  }
  await load();
}
export function packs(p: Page, data: Inventory) {
  const game = select([], "All games"),
    type = select(["production", "development-fixture"], "All types"),
    condition = select(["Errors", "Warnings", "Valid"], "Any"),
    sort = select(["Filename", "Largest first"]),
    search = el("input"),
    results = group("results"),
    message = live();
  type.add(new Option("No declared type", "none"));
  search.type = "search";
  search.placeholder = "Pack ID or filename";
  for (const g of data.games) game.add(new Option(games[g.id], g.id));
  const inputs = { game, type, condition, sort, search };
  p.root.append(
    title("Packs"),
    contentNav(p),
    group(
      "filters",
      label("Find pack", search),
      label("Game", game),
      label("Type", type),
      label("Validation", condition),
      label("Sort", sort),
    ),
    message,
    results,
  );
  for (const [k, n] of Object.entries(inputs)) {
    n.value = p.state.filters?.[k] ?? n.value;
    n.oninput = render;
  }
  function render() {
    p.save({ filters: Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, v.value])) });
    results.replaceChildren();
    const matches = data.games
      .flatMap((g) =>
        g.packs.map((pack) => ({
          g,
          pack,
          state: pack.errors.length ? "Errors" : pack.warnings.length ? "Warnings" : "Valid",
        })),
      )
      .filter(
        ({ g, pack, state }) =>
          (!game.value || g.id === game.value) &&
          (!type.value || (pack.type ?? "none") === type.value) &&
          (!condition.value || condition.value === state) &&
          [pack.id, pack.filename].some((s) => s?.toLowerCase().includes(search.value.trim().toLowerCase())),
      );
    matches.sort((a, b) =>
      sort.value === "Filename"
        ? a.pack.filename.localeCompare(b.pack.filename)
        : (b.pack.count ?? -1) - (a.pack.count ?? -1),
    );
    message.textContent = matches.length
      ? matches.length + " repository files"
      : "No packs match. Clear filters to see all packs.";
    if (!matches.length) results.append(link("Clear filters", "packs", {}));
    for (const [i, { g, pack, state }] of matches.entries()) {
      const info = disclosure(
        pack.id ?? pack.filename,
        el("p", "File · " + pack.filename),
        el("p", "Type · " + (pack.type ?? "Undeclared")),
        ...[...pack.errors, ...pack.warnings].map((t) => el("p", t)),
        el("pre", JSON.stringify(pack, null, 2)),
      );
      const row = group(
        "pack",
        group("grow", info, el("small", games[g.id] + " · " + (pack.count ?? "Unknown") + " records")),
        badge(state, state === "Valid" ? "ok" : "warn"),
      );
      if (pack.type === "development-fixture") row.append(badge("Development fixture", "warn"));
      if (pack.count !== null) {
        const a = link("View questions", "repository", { filters: { game: g.id, pack: pack.filename } });
        remember(p, a, g.id + pack.filename, i);
        row.append(a);
      }
      results.append(row);
    }
    restore(p, results);
  }
  render();
}
export function coverage(p: Page, data: Inventory) {
  p.root.append(title("Coverage"), contentNav(p));
  for (const g of data.games) {
    const section = el("section"),
      charts = group("charts");
    section.append(
      el("h2", games[g.id]),
      el("p", g.count + " readable · " + g.packs.length + " files"),
      warnings(g),
    );
    if (g.coverage?.mapped != null) section.append(el("p", g.coverage.mapped + " mapped to franchises"));
    if (g.coverage?.unclassifiedPublishedQuestions != null)
      section.append(el("p", g.coverage.unclassifiedPublishedQuestions + " unclassified"));
    for (const [name, pairs] of Object.entries(g.charts)) {
      const list = el("table"),
        caption = el("caption", name),
        sort = button("Sort by name", () => {
          const byName = sort.textContent === "Sort by name";
          sort.textContent = byName ? "Sort by count" : "Sort by name";
          draw(byName);
        });
      caption.append(sort);
      list.append(caption);
      const body = el("tbody");
      list.append(body);
      function draw(byName: boolean) {
        body.replaceChildren();
        const facet: Record<string, string> = {
          Categories: "category",
          Difficulty: "difficulty",
          Franchises: "franchise",
          "Questions per pack": "pack",
        };
        for (const [value, n] of pairs
          .slice()
          .sort((a, b) => (byName ? a[0].localeCompare(b[0]) : b[1] - a[1]))) {
          const row = el("tr"),
            head = el("th");
          head.scope = "row";
          head.append(
            facet[name]
              ? link(value, "repository", { filters: { game: g.id, [facet[name]]: value } })
              : value,
          );
          row.append(head, el("td", String(n)));
          body.append(row);
        }
      }
      draw(false);
      charts.append(disclosure(name + " · " + pairs.length, list));
    }
    for (const t of g.coverage?.topicCounts ?? [])
      charts.append(
        disclosure(
          t.label + " · " + t.count + (t.lowCoverage ? " · Low coverage" : ""),
          ...t.subtopics.map((s) => el("p", s.subtopicId + " · " + s.count)),
        ),
      );
    section.append(charts);
    p.root.append(section);
  }
}
export function inbox(p: Page, data: Inventory) {
  const publishing = p.route === "publish";
  if (publishing) {
    p.root.append(title("Publish & Release"), el("h2", "Publication Center"));
    if (data.git?.branch !== "dev")
      p.root.append(
        el("p", "Publication requires the dev repository root. Local editing and review remain available."),
      );
  }
  const files = data.batches.filter((b) => publishing || b.draftId),
    message = live();
  p.root.append(el("h2", publishing ? "Incoming files" : "Editorial inbox"), message);
  if (!files.length) p.root.append(el("p", "No candidates in the incoming folder."));
  for (const file of files) {
    const open = button(file.filename, async () => {
      open.disabled = true;
      try {
        if (file.draftId) {
          await openEditor(
            file.draftId,
            () => {
              if (!p.signal.aborted) p.refresh();
            },
            p.signal,
          );
        } else {
          const info = await api<FileEntry>("/api/batches/" + file.index, p.signal);
          if (info.filename !== file.filename) throw Error("Inbox changed. Refresh and inspect again.");
          const d = el("dialog");
          d.setAttribute("aria-label", file.filename);
          d.append(
            button("Close", () => d.close()),
            el("h2", file.filename),
            el("pre", JSON.stringify(info, null, 2)),
          );
          d.onclose = () => d.remove();
          p.root.append(d);
          d.showModal();
        }
      } catch (e) {
        message.textContent = String(e);
      } finally {
        open.disabled = false;
      }
    });
    const id = file.draftId ?? file.filename;
    open.dataset.focus = id;
    open.addEventListener("click", () => p.save({ focus: id, y: scrollY }));
    const text = [
      file.kind,
      file.target ? games[file.target] : "Unassigned",
      file.count != null ? file.count + " questions" : "",
      file.json === null ? "Uninspected" : file.json ? "Valid JSON" : "Invalid JSON",
      file.error,
      ...file.sidecars,
    ].filter(Boolean);
    p.root.append(
      group(
        "pack",
        group("grow", el("strong", file.packId ?? file.kind), el("small", text.join(" · "))),
        open,
      ),
    );
  }
  if (publishing) p.root.append(promotionPanel());
  restore(p, p.root);
}
