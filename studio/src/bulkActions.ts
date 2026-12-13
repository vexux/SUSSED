import { el, label, button, change } from "./batchControls";

type Outcome = { id: string; questionId: string | null; filename?: string; pointer?: string; ok: boolean; changed?: boolean; error?: string };
const actions = [
  ["approved", "Approve eligible questions"], ["rejected", "Reject questions"], ["unreviewed", "Return to pending review"],
  ["category", "Set category"], ["tag", "Add tag"], ["topicId", "Set General topic"], ["subtopicId", "Set General subtopic"],
  ["questionType", "Set General question type"], ["franchiseId", "Set Anime franchise"],
  ["select", "Add to approved selection"], ["remove", "Remove from approved selection"],
];

export function bulkActions(chosen: Map<string, string>, refresh: () => Promise<void>) {
  const panel = el("details"), controls = el("div"), select = el("select"), value = el("input");
  const reviewer = el("input"), reason = el("textarea"), instructions = el("small"), report = el("div");
  const valueField = label("New value", value), reviewerField = label("Bulk reviewer", reviewer), reasonField = label("Bulk reason", reason);
  const isReview = () => ["approved", "rejected", "unreviewed"].includes(select.value);
  const isEdit = () => !isReview() && !["select", "remove"].includes(select.value);
  for (const [id, title] of actions) select.add(new Option(title, id));
  function configure() {
    valueField.hidden = !isEdit(); reviewerField.hidden = reasonField.hidden = !isReview();
    instructions.textContent = select.value === "approved" ? "Questions with warnings or duplicate acknowledgements need individual review." :
      select.value === "select" ? "Stores the current approval for future publication. No content is published." : "";
  }
  function results(outcomes: Outcome[], page = 0) {
    const successes = outcomes.filter(r => r.ok).length;
    const details = el("details"), list = el("ul");
    details.open = successes !== outcomes.length;
    const ordered = outcomes.filter(r => !r.ok).concat(outcomes.filter(r => r.ok));
    for (const r of ordered.slice(page * 25, (page + 1) * 25))
      list.append(el("li", [r.questionId || r.id, r.filename, r.pointer, r.error || (r.changed ? "Updated" : "Already current")].filter(Boolean).join(" · ")));
    const prev = button("Previous outcomes", () => results(outcomes, page - 1));
    const next = button("Next outcomes", () => results(outcomes, page + 1));
    prev.disabled = page === 0; next.disabled = (page + 1) * 25 >= outcomes.length;
    details.append(el("summary", "Question outcomes"), list);
    if (outcomes.length > 25) details.append(prev, next);
    report.replaceChildren(el("p", successes + " succeeded · " + (outcomes.length - successes) + " failed"), details);
  }
  const apply = button("Apply to checked questions", async () => {
    const targets = Array.from(chosen, ([id, token]) => ({ id, token }));
    if (!targets.length) { report.textContent = "Check at least one question."; return; }
    if ((isReview() && (!reviewer.value.trim() || !reason.value.trim())) || (isEdit() && !value.value.trim())) {
      report.textContent = "Complete the operation fields first."; return;
    }
    const title = select.selectedOptions[0].text;
    if (!window.confirm(title + (isEdit() ? " to “" + value.value + "”" : "") + " for " + targets.length + " checked question(s)?")) return;
    const body = { action: select.value, targets, confirmed: true,
      ...(isReview() && { reviewer: reviewer.value, reason: reason.value }), ...(isEdit() && { value: value.value }) };
    apply.disabled = true; report.textContent = "Applying changes…";
    try {
      const response = await change<{results: Outcome[]}>("/bulk", body);
      const tokens = new Map(targets.map(t => [t.id, t.token]));
      for (const r of response.results) if (r.ok && chosen.get(r.id) === tokens.get(r.id)) chosen.delete(r.id);
      results(response.results); await refresh();
    } catch (e) { report.textContent = String(e) + " Refresh and inspect the checked rows before retrying."; }
    finally { apply.disabled = false; }
  });
  report.setAttribute("aria-live", "polite"); controls.className = "batch-filters"; select.onchange = configure;
  controls.append(label("Bulk action", select), valueField, reviewerField, reasonField);
  panel.className = "bulk-panel"; panel.append(el("summary", "Bulk operations"), controls, instructions, apply, report); configure();
  return panel;
}
