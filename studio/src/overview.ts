import { el, request } from "./batchControls";
import { badge, errorBox, fmt, games, group, link, primary, title, words, type Page } from "./ui";
import type { Overview, Saved } from "./types";
import type { Inventory } from "./inventory";

declare const __API_ORIGIN__: string;
function line(text: string, action: HTMLElement, detail = "") {
  return group("line", group("grow", el("strong", text), el("small", detail)), action);
}
function tasks(
  data: Overview,
  lead: HTMLElement,
  attention: HTMLElement,
  imports: HTMLElement,
  proof: HTMLElement,
) {
  const { batches, totals, runs = [] } = data;
  const queue = (filters: Record<string, string>, text: string) => link(text, "queue", { filters });
  const blocked = batches.filter((b) => b.issue || b.target === "unassigned");
  const statuses = ["stale-approval", "needs-changes", "unreviewed", "deferred"];
  const prior = batches.find(
    (b) =>
      b.id === sessionStorage.getItem("studio.lastBatch") && statuses.slice(0, 3).some((s) => b.progress[s]),
  );
  const next =
    prior ??
    blocked[0] ??
    batches.find((b) => b.progress["stale-approval"]) ??
    batches.find((b) => b.progress["needs-changes"] || b.progress.unreviewed);
  function feature(top: string, what: string, detail: string, a: HTMLAnchorElement) {
    lead.replaceChildren(el("small", top), el("h2", what), el("p", detail), primary(a));
  }
  const pending = runs.find((r) => r.awaiting);
  if (next) {
    const b = next,
      issue = b.issue || b.target === "unassigned",
      status = statuses.find((s) => b.progress[s]);
    feature(
      issue ? "Import needs attention" : "Continue review · " + games[b.target],
      b.filename,
      b.issue ||
        (issue
          ? "Assign a game in Batch details."
          : b.progress.approved +
            " of " +
            b.total +
            " approved · " +
            b.progress[status!] +
            " " +
            words(status!)),
      queue(
        { batch: b.id, ...(!issue && status ? { status } : {}) },
        issue ? "Inspect batch" : "Resume review",
      ),
    );
  } else if (pending)
    feature(
      "Local proofreading",
      "Review wording",
      pending.awaiting + " suggestions awaiting a decision",
      link("Open report", "lab", { batch: pending.batchId, run: pending.id }),
    );
  else if (data.outdatedCount)
    feature(
      "Approved selection",
      "Review outdated selections",
      data.outdatedCount + " previous approvals need attention.",
      link("Inspect outdated", "selection", { filters: { approval: "outdated" } }),
    );
  else if (totals.general || totals.anime)
    feature(
      "Approved selection",
      "Prepare a candidate",
      "Check the exact questions to include.",
      link("Inspect selection", "selection"),
    );
  else if (!batches.length)
    feature(
      "Local workspace",
      "Bring in your first batch",
      "Start with a native question pack. Your original file stays unchanged.",
      link("Import batch", "import"),
    );
  else
    feature(
      "Review",
      "Browse your library",
      "See the current pack inventory and validation findings.",
      link("Browse packs", "packs"),
    );

  attention.replaceChildren(el("h2", "Needs attention"));
  for (const b of blocked.slice(0, 3))
    attention.append(line(b.filename, queue({ batch: b.id }, "Inspect"), b.issue ?? "Game unassigned"));
  for (const status of statuses) {
    const n = batches.reduce((sum, b) => sum + b.progress[status], 0);
    if (n) attention.append(line(words(status), queue({ status }, n + " questions")));
  }
  if (totals.invalid)
    attention.append(
      line("Validation blockers", queue({ validation: "invalid" }, totals.invalid + " affected")),
    );
  if (totals.duplicates)
    attention.append(
      line("Duplicate matches", queue({ duplicates: "yes" }, totals.duplicates + " affected")),
    );
  if (data.outdatedCount)
    attention.append(
      line(
        "Outdated selection",
        link(data.outdatedCount + " to revisit", "selection", { filters: { approval: "outdated" } }),
      ),
    );
  if (attention.children.length === 1) attention.append(el("p", "No open question issues."));
  else attention.append(el("small", "A question may appear in more than one list."));
  attention.append(el("h2", "Approved selection"));
  for (const [game, label] of [
    ["general", "General · ready for candidate"],
    ["anime", "Anime · ready for candidate"],
    ["blocked", "Missing requirements"],
    ["local", "Bruh WTF · local preview"],
  ]) {
    const filters: Record<string, string> = {
      readiness: game === "blocked" || game === "local" ? game : "ready",
    };
    if (filters.readiness === "ready") filters.game = game;
    if (totals[game])
      attention.append(line(label, link(totals[game] + " selected", "selection", { filters })));
  }
  attention.append(link("View approved selection", "selection"));
  imports.replaceChildren(el("h2", "Recent imports"));
  for (const b of batches.slice(-3).reverse())
    imports.append(
      line(
        b.filename,
        queue({ batch: b.id }, "Open batch"),
        games[b.target] + " · " + b.total + " rows · " + fmt(b.importedAt),
      ),
    );
  imports.append(link("All batches", "review"));
  proof.replaceChildren(el("h2", "Recent proofreading"));
  for (const r of runs)
    proof.append(
      line(
        batches.find((b) => b.id === r.batchId)?.filename ?? r.batchId,
        link(r.awaiting + " awaiting a decision", "lab", { batch: r.batchId, run: r.id }),
        fmt(r.createdAt) +
          " · " +
          (r.model ?? "Automatic") +
          " · " +
          r.checked +
          " checked · " +
          r.failed +
          " failed · " +
          r.pending +
          " remaining · " +
          r.stale +
          " stale · " +
          r.skipped +
          " skipped",
      ),
    );
  if (!runs.length) proof.append(link("Open AI Quality Lab", "lab"));
}
export async function overview(p: Page, data: Promise<Inventory>) {
  const lead = group("lead", "Loading review…"),
    attention = el("section"),
    imports = el("section"),
    proof = el("section"),
    bank = el("section"),
    generations = el("section");
  p.root.append(
    title("Overview", link("Import batch", "import")),
    lead,
    group("columns", group("stack", attention, proof), group("stack", imports, generations, bank)),
  );
  await Promise.all([
    request<Overview>("?summary=overview", { signal: p.signal })
      .then((q) => tasks(q, lead, attention, imports, proof))
      .catch((e) => lead.replaceChildren(el("h2", "Review unavailable"), errorBox(e, p.refresh))),
    request<Saved[]>("/generations", { signal: p.signal })
      .then((list) => {
        generations.append(el("h2", "Saved candidates"));
        for (const r of list.slice(0, 3))
          generations.append(
            line(r.packId, link("Inspect", "candidates", { generation: r.id }), fmt(r.createdAt)),
          );
        generations.append(link("All candidates", "candidates"));
      })
      .catch((e) => generations.append(errorBox(e, p.refresh))),
    data
      .then((inv) => {
        bank.append(el("h2", "Repository inventory"), el("small", "Last scan · " + fmt(inv.refreshed)));
        for (const g of inv.games) {
          const fixtures = g.packs
            .filter((pack) => pack.type === "development-fixture")
            .reduce((sum, pack) => sum + (pack.count ?? 0), 0);
          bank.append(
            line(
              games[g.id],
              link(g.packs.length + " files", "packs", { filters: { game: g.id } }),
              g.count + " readable" + (fixtures ? " · includes " + fixtures + " fixtures" : ""),
            ),
          );
          if (g.partial || g.errors.length || g.warnings.length)
            bank.append(
              badge(g.partial ? "Partial inventory" : "Validation findings", "warn"),
              link("Inspect coverage", "coverage"),
            );
        }
        const issues = inv.batches.filter((b) =>
          ["Malformed", "Unreadable", "Unrecognised"].includes(b.kind),
        );
        if (issues.length)
          bank.append(line(issues.length + " inbox files need inspection", link("Open inbox", "publish")));
        bank.append(link("View coverage", "coverage"));
      })
      .catch((e) => bank.append(errorBox(e, p.refresh))),
  ]);
}
export async function settings(p: Page, data: Promise<Inventory>) {
  const workspace = el("dl");
  p.root.append(title("Settings"), el("h2", "Local workspace"), workspace);
  const info = (key: string, v: string) => workspace.append(el("dt", key), el("dd", v));
  info("Access", "Loopback only · " + location.origin);
  info("Studio API", __API_ORIGIN__);
  info("Import limits", "4 MiB and 5,000 questions per file");
  info("Workspace limits", "128 MiB of uploads · 2,000 batches · 50,000 questions");
  info(
    "Local inference",
    "Ollama · 127.0.0.1:11434 · maximum 4.5B parameters and the smaller of 3 GiB or ¼ of system RAM.",
  );
  info("Model choice", "Applies to new runs in the current Lab view. Studio never downloads models.");
  p.root.append(link("Open runtime diagnostics", "lab", { runtime: true }));
  try {
    const inv = await data;
    info(
      "Git",
      inv.git
        ? [inv.git.branch, inv.git.commit, inv.git.dirty ? "Modified" : "Clean"].join(" · ")
        : "Unavailable",
    );
    info("Last successful scan", fmt(inv.refreshed));
  } catch (e) {
    p.root.append(errorBox(e, p.refresh));
  }
}
