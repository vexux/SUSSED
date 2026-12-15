import { button, el } from "./batchControls";

export type MatchGroup = {
  kind: string;
  count: number;
  matches: { questionId?: string; rowId?: string; pack?: string; batchId?: string; game: string }[];
};
export type Review = {
  sequence: number;
  revision: number;
  decision: string;
  reviewer: string;
  reason: string;
  at: string;
  snapshot: unknown;
  duplicateAcknowledgement: string | null;
};

export function reviewEvidence(
  groups: MatchGroup[],
  history: Review[],
  filenames: Map<string, string>,
  active: { draft: unknown; metadata: unknown },
) {
  const panel = el("details");
  panel.open = groups.length > 0;
  panel.append(el("summary", "Duplicate evidence and review history"));
  for (const group of groups) {
    const list = el("ul"),
      more = button("Show more matches", append);
    let count = 0;
    function append() {
      for (const m of group.matches.slice(count, count + 25)) {
        const origin = m.batchId ? (filenames.get(m.batchId) ?? m.batchId) : "Published · " + m.pack;
        list.append(el("li", [m.game, origin, m.questionId || m.rowId].filter(Boolean).join(" · ")));
      }
      count += 25;
      more.hidden = count >= group.matches.length;
    }
    panel.append(
      el(
        "h4",
        (group.kind === "id" ? "Question ID" : "Normalized prompt") + " · " + group.count + " matches",
      ),
      list,
      more,
    );
    append();
  }
  panel.append(el("p", "Only reviewed revisions have snapshots here. Intermediate edits may be absent."));
  const list = el("ol"),
    more = button("Show older reviews", appendHistory);
  let end = history.length;
  function appendHistory() {
    for (const r of history.slice(Math.max(0, end - 10), end).reverse()) {
      const item = el("li"),
        snapshot = el("details");
      snapshot.append(el("summary", "Reviewed evidence"));
      snapshot.ontoggle = () => {
        if (snapshot.open && snapshot.childElementCount === 1) {
          const prior = r.snapshot as { draft: unknown; metadata: unknown };
          const delta = el("dl");
          for (const key of ["draft", "metadata"] as const) {
            const old = Object(prior[key]),
              next = Object(active[key]);
            for (const name of new Set([...Object.keys(old), ...Object.keys(next)])) {
              if (JSON.stringify(old[name]) === JSON.stringify(next[name])) continue;
              delta.append(
                el("dt", name),
                el(
                  "dd",
                  (JSON.stringify(old[name]) ?? "Absent") + " → " + (JSON.stringify(next[name]) ?? "Absent"),
                ),
              );
            }
          }
          snapshot.append(
            el("p", delta.childElementCount ? "Reviewed → current" : "No changed fields."),
            delta,
            el("pre", JSON.stringify(r.snapshot, null, 2)),
          );
        }
      };
      item.append(
        el("strong", r.decision + " · revision " + r.revision),
        el("p", r.reviewer + " · " + r.at),
        el("p", r.reason),
      );
      if (r.duplicateAcknowledgement)
        item.append(el("p", "Duplicate acknowledgement · " + r.duplicateAcknowledgement));
      item.append(snapshot);
      list.append(item);
    }
    end = Math.max(0, end - 10);
    more.hidden = end === 0;
  }
  if (history.length) {
    panel.append(list, more);
    appendHistory();
  } else panel.append(el("p", "No review decisions recorded."));
  return panel;
}
