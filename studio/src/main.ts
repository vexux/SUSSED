import "./style.css";
import { button, el } from "./batchControls";
import { api, errorBox, group, link, links, names, title, type Page, type State } from "./ui";
import { coverage, inbox, packs, repository, type Inventory } from "./inventory";
import { review, queue, importPage, candidates } from "./batches";
import { overview, settings } from "./overview";
import { questionPage } from "./question";
import { labPage } from "./qualityLab";
import wordmark from "./wordmark.svg";

const destinations = ["overview", "content", "review", "lab", "publish", "settings"];
const paths = [
  "M3 10L12 3L21 10V21H15V14H9V21H3Z",
  "M3 4V20M8 4V20M13 5L17 20M17 4L21 19",
  "M8 4H4V21H20V4H16M8 2H16V6H8ZM8 13L11 16L17 10",
  "M4 4H20V8M4 10H11M4 16H9M13 16L16 19L22 12",
  "M4 15V21H20V15M12 16V3M6 9L12 3L18 9",
  "M3 7H7M11 7H21M3 17H14M18 17H21M7 5H11V9H7ZM14 15H18V19H14Z",
];
const rail = el("aside"),
  brand = link("", "overview"),
  img = el("img"),
  nav = el("nav"),
  local = el("small", "Local workspace");
brand.className = "brand";
img.alt = "SUSSED!";
img.src = wordmark;
brand.append(img, "Studio");
nav.id = "destinations";
nav.setAttribute("aria-label", "Studio");
const menu = button("Menu", () => toggle(!nav.classList.contains("open")));
menu.setAttribute("aria-controls", nav.id);
menu.className = "menu";
function toggle(open: boolean) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
toggle(false);
destinations.forEach((id, i) => {
  const a = link(names[id], id),
    ns = "http://www.w3.org/2000/svg",
    icon = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  path.setAttribute("d", paths[i]);
  icon.append(path);
  a.prepend(icon);
  nav.append(a);
});
rail.append(brand, menu, nav, local);
const main = el("main"),
  crumb = el("span"),
  reload = button("Refresh", () => current.refresh());
main.id = "main";
main.tabIndex = -1;
const skip = el("a", "Skip to content");
skip.href = "#main";
skip.className = "skip";
skip.onclick = (e) => {
  e.preventDefault();
  main.focus();
};
document.querySelector("#app")!.append(skip, rail, group("canvas", group("topbar", crumb, reload), main));

let current: Page,
  controller: AbortController,
  inventory: Inventory | undefined,
  scanning: Promise<Inventory> | undefined;
async function scan() {
  if (!scanning)
    scanning = api<Inventory>("/api/inventory")
      .then((data) => {
        inventory = data;
        local.textContent = "Local workspace · " + (data.git?.branch ?? "Git unavailable");
        return data;
      })
      .finally(() => {
        scanning = undefined;
      });
  return scanning;
}
function getInventory() {
  return inventory ? Promise.resolve(inventory) : scan();
}
const areaFor = (route: string) =>
  ["repository", "packs", "coverage", "reader"].includes(route)
    ? "content"
    : ["queue", "import", "selection", "candidates", "question"].includes(route)
      ? "review"
      : route;
const lastScope = new Map<string, State>();
function go(route: string, state?: State, replace = false) {
  if (!current.guard()) return;
  const next = { ...(state ?? lastScope.get(route) ?? {}) };
  if (!replace) history.pushState(next, "", "#" + route);
  else history.replaceState(next, "", "#" + route);
  mount();
}
function mount() {
  if (current) {
    controller.abort();
    current.dispose();
  }
  toggle(false);
  controller = new AbortController();
  const requested = location.hash.slice(1),
    route = Object.hasOwn(names, requested) ? requested : "overview";
  const state: State = history.state ?? {},
    area = state.area ?? areaFor(route);
  const root = el("div");
  root.className = "page " + route;
  const p: Page = {
    root,
    signal: controller.signal,
    route,
    state,
    go,
    guard: () => true,
    dispose: () => {},
    save(patch) {
      if (p.signal.aborted) return;
      Object.assign(state, patch);
      history.replaceState(state, "");
      if (["content", "repository", "packs"].includes(route))
        lastScope.set(route, { filters: state.filters, page: state.page, filtersOpen: state.filtersOpen });
    },
    refresh() {
      if (p.signal.aborted || !p.guard()) return;
      inventory = undefined;
      mount();
    },
    back() {
      if (state.back) history.back();
      else go(area);
    },
  };
  current = p;
  reload.textContent = "Refresh";
  reload.hidden = ["question", "import", "lab"].includes(route);
  document.title = names[route] + " · SUSSED! Studio";
  for (const a of nav.querySelectorAll("a")) {
    if (a.hash === "#" + area) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  crumb.textContent = (area === route ? "Local workspace" : names[area]) + " / " + names[route];
  main.replaceChildren(root);
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
  root.append(group("loading", "Loading " + names[route] + "…"));
  void render(p)
    .then(() => {
      if (p.signal.aborted) return;
      if (document.activeElement === main || document.activeElement === document.body)
        root.querySelector("h1")?.focus({ preventScroll: true });
    })
    .catch((e) => {
      if (!p.signal.aborted) root.replaceChildren(title(names[route]), errorBox(e, p.refresh));
    });
}
async function render(p: Page) {
  const clear = () => p.root.replaceChildren();
  if (["overview", "settings", "candidates"].includes(p.route)) {
    clear();
    if (p.route === "overview") return overview(p, getInventory());
    if (p.route === "settings") return settings(p, getInventory());
    return candidates(p, getInventory());
  }
  if (["repository", "packs", "coverage", "reader", "publish"].includes(p.route)) {
    const data = await getInventory();
    if (p.signal.aborted) return;
    clear();
    if (p.route === "coverage") return coverage(p, data);
    if (p.route === "packs") return packs(p, data);
    if (p.route === "publish") return inbox(p, data);
    return repository(p, data);
  }
  clear();
  if (p.route === "review") return review(p);
  if (p.route === "import") return importPage(p);
  if (p.route === "question") return questionPage(p);
  if (p.route === "lab") return labPage(p);
  return queue(p);
}
document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    event.metaKey ||
    event.button
  )
    return;
  const a = (event.target as Element).closest("a");
  if (!a || !a.getAttribute("href")?.startsWith("#")) return;
  event.preventDefault();
  go(a.hash.slice(1), links.get(a));
});
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
  const detail = (e.target as Element)?.closest?.("details[open]") as HTMLDetailsElement | null;
  if (detail) {
    detail.open = false;
    detail.querySelector("summary")?.focus();
    return;
  }
  if (nav.classList.contains("open")) {
    toggle(false);
    menu.focus();
  } else if (["question", "reader"].includes(current.route)) current.back();
});
history.scrollRestoration = "manual";
window.addEventListener("popstate", () => {
  if (document.querySelector("dialog[open]") || !current.guard()) {
    history.pushState(current.state, "", "#" + current.route);
    return;
  }
  mount();
});
mount();
