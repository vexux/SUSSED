import { button, el } from "./batchControls";

export const games: Record<string, string> = {
  general: "Fact or Cap · General",
  anime: "Fact or Cap · Anime",
  bruh: "Bruh WTF",
  unassigned: "Unassigned",
};
export const names: Record<string, string> = {
  overview: "Overview",
  content: "Content",
  review: "Review",
  lab: "AI Quality Lab",
  publish: "Publish & Release",
  settings: "Settings",
  repository: "Repository",
  packs: "Packs",
  coverage: "Coverage",
  queue: "Batch review",
  selection: "Approved selection",
  candidates: "Candidates",
  import: "Import batches",
  reader: "Question",
  question: "Question review",
};
export const fmt = (s: string) =>
  new Date(s).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
export const words = (s: string) => s.replaceAll("-", " ").replace(/^./, (a) => a.toUpperCase());
export function group(cls: string, ...children: (Node | string)[]) {
  const node = el("div");
  node.className = cls;
  node.append(...children);
  return node;
}
export function disclosure(title: string, ...items: Node[]) {
  const d = el("details");
  d.append(el("summary", title), ...items);
  return d;
}
export function badge(text: string, tone = "neutral") {
  const node = el("span", text);
  node.className = "badge " + tone;
  return node;
}
export function live() {
  const node = el("p");
  node.setAttribute("role", "status");
  node.className = "notice";
  return node;
}
export function primary<T extends HTMLElement>(node: T) {
  node.classList.add("primary");
  return node;
}
export function title(text: string, ...tools: Node[]) {
  const heading = el("h1", text);
  heading.tabIndex = -1;
  return group("heading", heading, ...tools);
}
export type Filters = Record<string, string>;
export type State = {
  filtersOpen?: boolean;
  filters?: Filters;
  page?: number;
  focus?: string;
  y?: number;
  back?: string;
  identity?: string;
  row?: string;
  batch?: string;
  run?: string;
  generation?: string;
  file?: string;
  runtime?: boolean;
  neighbors?: string[];
  area?: string;
  index?: number;
  key?: string;
  target?: string;
};
export type Page = {
  root: HTMLElement;
  route: string;
  state: State;
  signal: AbortSignal;
  save: (patch: State) => void;
  guard: () => boolean;
  dispose: () => void;
  refresh: () => void;
  go: (route: string, state?: State, replace?: boolean) => void;
  back: () => void;
};
export function link(text: string, route: string, state?: State) {
  const a = el("a", text);
  a.href = "#" + route;
  if (state) links.set(a, state);
  return a;
}
export const links = new WeakMap<HTMLAnchorElement, State>();
export function tabs(page: Page, items: [string, string][], name: string) {
  const bar = el("nav");
  bar.className = "tabs";
  bar.setAttribute("aria-label", name);
  for (const [route, label] of items) {
    const a = link(label, route);
    if (page.route === route) a.setAttribute("aria-current", "page");
    bar.append(a);
  }
  return bar;
}
export function pager(n: number, total: number, load: (page: number) => void) {
  const bar = el("footer"),
    prev = button("Previous", () => load(n - 1)),
    next = button("Next", () => load(n + 1));
  prev.disabled = n === 1;
  next.disabled = n * 25 >= total;
  if (total)
    bar.append(
      prev,
      el("span", "Page " + n + " of " + Math.ceil(total / 25)),
      el("small", (n - 1) * 25 + 1 + "–" + Math.min(total, n * 25) + " of " + total),
      next,
    );
  return bar;
}
export function optionList(
  select: HTMLSelectElement,
  all: string,
  items: [string, string][],
  current: string,
) {
  select.replaceChildren(new Option(all, ""));
  for (const [value, label] of items) select.add(new Option(label, value));
  if (current && !items.some(([k]) => k === current)) select.add(new Option(current, current));
  select.value = current;
}
const restored = new WeakSet<Page>();
export function restore(p: Page, box: HTMLElement) {
  if (p.signal.aborted || !p.state.focus || restored.has(p)) return;
  restored.add(p);
  const { focus, y, index } = p.state,
    rows = box.querySelectorAll<HTMLElement>("[data-focus]");
  const target = Array.from(rows).find((n) => n.dataset.focus === focus);
  const fallback = rows[Math.min(index ?? 0, rows.length - 1)] ?? p.root.querySelector("h1");
  if (!target) {
    const note = live();
    note.textContent = "That item is no longer in these results. Showing the current list.";
    box.prepend(note);
  }
  if (y !== undefined) window.scrollTo(0, y);
  const destination = target ?? fallback;
  destination?.focus({ preventScroll: true });
  const b = destination?.getBoundingClientRect();
  if (b && (b.top < 72 || b.bottom > innerHeight)) destination?.scrollIntoView({ block: "center" });
}
export function remember(p: Page, node: HTMLElement, id: string, index: number) {
  node.dataset.focus = id;
  node.addEventListener("click", () => p.save({ focus: id, index, y: scrollY }));
}
export function errorBox(error: unknown, retry: () => void) {
  const box = group("error", el("span", String(error)), button("Retry", retry));
  box.setAttribute("role", "alert");
  return box;
}
export async function api<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(__API_ORIGIN__ + url, { signal });
  const body = await r.json();
  if (!r.ok) throw Error(body.error ?? r.statusText);
  return body;
}
declare const __API_ORIGIN__: string;
export function modal(caption: string, body: HTMLElement, accept: string, acknowledge?: string) {
  return new Promise<boolean>((resolve) => {
    const d = el("dialog"),
      h = el("h2", caption);
    h.id = "confirm-title";
    d.setAttribute("aria-labelledby", h.id);
    const cancel = button("Cancel", () => d.close()),
      ok = primary(button(accept, () => d.close("ok")));
    if (acknowledge) {
      const label = el("label"),
        check = el("input");
      check.type = "checkbox";
      ok.disabled = true;
      label.append(check, acknowledge);
      body.append(label);
      check.onchange = () => {
        ok.disabled = !check.checked;
      };
    }
    d.append(h, body, group("actions", cancel, ok));
    document.body.append(d);
    d.onclose = () => {
      d.remove();
      resolve(d.returnValue === "ok");
    };
    d.showModal();
    cancel.focus();
  });
}

export function guardUnload(p: Page, dirty: () => boolean) {
  window.addEventListener(
    "beforeunload",
    (e) => {
      if (dirty()) {
        e.preventDefault();
        e.returnValue = "";
      }
    },
    { signal: p.signal },
  );
}
