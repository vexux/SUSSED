import { el, label, button, change } from "./batchControls";
import { group, modal, pager } from "./ui";
import type { Checked } from "./types";

export function checkedList(chosen: Checked, visible: Set<string>) {
  const entries = [...chosen],
    box = group("target-list"),
    outside = entries.filter(([id]) => !visible.has(id)).length;
  function draw(page: number) {
    const list = el("ol");
    list.start = (page - 1) * 25 + 1;
    for (const [id, item] of entries.slice(list.start - 1, list.start + 24)) {
      const row = el(
        "li",
        [
          item.questionId || "Missing ID",
          item.filename,
          "row " + (item.sourceIndex + 1),
          "r" + item.revision,
          item.game,
          !visible.has(id) && "Outside page",
        ]
          .filter(Boolean)
          .join(" · "),
      );
      row.append(el("small", item.batchId + " / " + id));
      list.append(row);
    }
    box.replaceChildren(
      el("strong", entries.length + " checked · " + outside + " outside this page"),
      list,
      pager(page, entries.length, draw),
    );
  }
  draw(1);
  return box;
}

type Outcome = {
  id: string;
  questionId: string | null;
  filename?: string;
  pointer?: string;
  ok: boolean;
  changed?: boolean;
  error?: string;
};
const actions = [
  ["approved", "Approve eligible questions"],
  ["rejected", "Reject questions"],
  ["unreviewed", "Return to pending review"],
  ["category", "Set category"],
  ["tag", "Add tag"],
  ["topicId", "Set General topic"],
  ["subtopicId", "Set General subtopic"],
  ["questionType", "Set General question type"],
  ["franchiseId", "Set Anime franchise"],
  ["select", "Add to approved selection"],
  ["remove", "Remove from approved selection"],
];

export function bulkActions(
  chosen: Checked,
  refresh: () => Promise<void>,
  visible: () => Set<string>,
  ready: () => boolean,
  setPending: (busy: boolean) => void,
) {
  const panel = el("details"),
    controls = el("div"),
    select = el("select"),
    value = el("input");
  const reviewer = el("input"),
    reason = el("textarea"),
    instructions = el("small"),
    report = el("div");
  const valueField = label("New value", value),
    reviewerField = label("Bulk reviewer", reviewer),
    reasonField = label("Bulk reason", reason);
  const isReview = () => ["approved", "rejected", "unreviewed"].includes(select.value);
  const isEdit = () => !isReview() && !["select", "remove"].includes(select.value);
  select.add(new Option("Choose an action", ""));
  for (const [id, title] of actions) select.add(new Option(title, id));
  function configure() {
    valueField.hidden = !select.value || !isEdit();
    reviewerField.hidden = reasonField.hidden = !isReview();
    instructions.textContent =
      select.value === "approved"
        ? "Questions with warnings or duplicate acknowledgements need individual review."
        : select.value === "select"
          ? "Stores the current approval for future publication. No content is published."
          : "";
  }
  function results(outcomes: Outcome[], page = 0) {
    const successes = outcomes.filter((r) => r.ok).length;
    const details = el("details"),
      list = el("ul");
    details.open = successes !== outcomes.length;
    const ordered = outcomes.filter((r) => !r.ok).concat(outcomes.filter((r) => r.ok));
    for (const r of ordered.slice(page * 25, (page + 1) * 25))
      list.append(
        el(
          "li",
          [
            r.questionId || r.id,
            r.filename,
            r.pointer,
            r.error || (r.changed ? "Updated" : "Already current"),
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
    const prev = button("Previous outcomes", () => results(outcomes, page - 1));
    const next = button("Next outcomes", () => results(outcomes, page + 1));
    prev.disabled = page === 0;
    next.disabled = (page + 1) * 25 >= outcomes.length;
    details.append(el("summary", "Question outcomes"), list);
    if (outcomes.length > 25) details.append(prev, next);
    report.replaceChildren(
      el("p", successes + " succeeded · " + (outcomes.length - successes) + " failed"),
      details,
    );
  }
  const apply = button("Apply to checked questions", async () => {
    if (!select.value) {
      report.textContent = "Choose a bulk action.";
      return;
    }
    const targets = Array.from(chosen, ([id, { token }]) => ({ id, token }));
    if (!targets.length) {
      report.textContent = "Check at least one question.";
      return;
    }
    if (
      (isReview() && (!reviewer.value.trim() || !reason.value.trim())) ||
      (isEdit() && !value.value.trim())
    ) {
      report.textContent = "Complete the operation fields first.";
      return;
    }
    if (!ready()) return;
    const title = select.selectedOptions[0].text;
    const page = visible();
    const detail = group(
      "confirm-body",
      el(
        "p",
        isEdit()
          ? "Set value to “" +
              value.value +
              "”. Changed rows get new revisions. Old approvals and selections become outdated."
          : isReview()
            ? "This records decisions under " +
              reviewer.value +
              " (“" +
              reason.value +
              "”). Previous selection bindings may become outdated."
            : "This changes saved membership only. Nothing is published.",
      ),
      checkedList(chosen, page),
    );
    const outside = targets.filter((t) => !page.has(t.id)).length;
    if (
      !(await modal(
        title + " · " + targets.length + " checked",
        detail,
        "Confirm " + title.toLowerCase(),
        outside ? "Include the " + outside + " checked outside this page" : undefined,
      )) ||
      !panel.isConnected
    )
      return;
    const body = {
      action: select.value,
      targets,
      confirmed: true,
      ...(isReview() && { reviewer: reviewer.value, reason: reason.value }),
      ...(isEdit() && { value: value.value }),
    };
    setPending(true);
    apply.disabled = true;
    report.textContent = "Applying changes…";
    try {
      const response = await change<{ results: Outcome[] }>("/bulk", body);
      const tokens = new Map(targets.map((t) => [t.id, t.token]));
      for (const r of response.results)
        if (r.ok && chosen.get(r.id)?.token === tokens.get(r.id)) chosen.delete(r.id);
      results(response.results);
      await refresh();
    } catch (e) {
      report.textContent = String(e) + " Refresh and inspect the checked rows before retrying.";
    } finally {
      setPending(false);
      apply.disabled = false;
    }
  });
  report.setAttribute("role", "region");
  report.setAttribute("aria-label", "Bulk results");
  report.setAttribute("aria-live", "polite");
  controls.className = "batch-filters";
  select.onchange = configure;
  controls.append(label("Bulk action", select), valueField, reviewerField, reasonField);
  panel.className = "bulk-panel";
  panel.append(el("summary", "Bulk operations"), controls, instructions, apply);
  configure();
  function sync() {
    panel.hidden = !chosen.size;
    if (!chosen.size) select.value = value.value = reviewer.value = reason.value = "";
    const games = new Set([...chosen.values()].map((v) => v.game));
    for (const option of select.options) {
      const needed =
        option.value === "franchiseId"
          ? "anime"
          : ["topicId", "subtopicId", "questionType"].includes(option.value)
            ? "general"
            : null;
      option.disabled = !!needed && (games.size !== 1 || !games.has(needed));
    }
    if (select.selectedOptions[0]?.disabled) select.value = "";
    configure();
  }
  return { panel, report, sync, busy: () => apply.disabled };
}
