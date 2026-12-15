import { base, button, change, el, label, request, select } from "./batchControls";
import { questionEditor, type PublicationReadiness } from "./questionEditor";
import { reviewEvidence, type Review, type MatchGroup } from "./reviewEvidence";
import { badge, games, group, guardUnload, live, title, type Page } from "./ui";

type Detail = {
  batchId: string;
  parent: { filename: string; note: string };
  sources: Record<string, string>;
  id: string;
  pointer: string;
  draft: unknown;
  revision: number;
  metadata: Record<string, unknown>;
  token: string;
  game: string;
  status: string;
  errors: string[];
  warnings: string[];
  duplicates: MatchGroup[];
  history: Review[];
  requiresDuplicateAcknowledgement: boolean;
  actionToken: string;
  eligible: boolean;
  selection: string;
  choices: Record<string, string[]>;
  publicationReadiness: PublicationReadiness;
};

export async function questionPage(p: Page) {
  const id = p.state.row;
  if (!id) throw Error("Choose a question in the Library.");
  const content = group("batch-detail"),
    feedback = live();
  feedback.tabIndex = -1;
  let editor: ReturnType<typeof questionEditor> | undefined;
  const controls = group("actions", button("Close", p.back)),
    ids = p.state.neighbors ?? [],
    index = ids.indexOf(id);
  for (const step of [-1, 1]) {
    const next = ids[index + step];
    if (index >= 0 && next)
      controls.append(
        button(step < 0 ? "Previous question" : "Next question", () => {
          p.go("question", { ...p.state, row: next }, true);
        }),
      );
  }
  p.root.append(title("Question review", controls), feedback, content);
  let pendingDecision = () => false;
  p.guard = () =>
    !content.inert &&
    (!editor || editor.canClose()) &&
    (!pendingDecision() || confirm("Discard the unfinished review decision?"));
  function warn(text: string) {
    feedback.textContent = text;
    feedback.focus();
  }
  guardUnload(p, () => pendingDecision());
  p.dispose = () => editor?.dispose();
  const route = "/rows/" + id;
  async function read() {
    try {
      const row = await request<Detail>(route, { signal: p.signal });
      if (p.signal.aborted) return;
      const reviewer = el("input"),
        reason = el("textarea");
      editor?.dispose();
      editor = questionEditor(
        row,
        route,
        async () => {
          feedback.textContent = "Saved. Review this revision before selecting it.";
          await read();
        },
        () =>
          !pendingDecision() ||
          confirm("Saving a new revision discards the unfinished decision. Save question?"),
      );
      const decision = select(["approved", "needs-changes", "rejected", "deferred"], "Choose a decision");
      async function save(write: () => Promise<unknown>) {
        if (content.inert) return;
        content.inert = true;
        try {
          await write();
          feedback.textContent = "Saved.";
          await read();
        } catch (e) {
          warn(String(e));
        } finally {
          content.inert = false;
        }
      }
      const evidence = reviewEvidence(row.duplicates, row.history, new Map(Object.entries(row.sources)), row);
      const confirmation = el("fieldset"),
        acknowledged = el("input"),
        duplicateReason = el("textarea");
      acknowledged.type = "checkbox";
      pendingDecision = () =>
        !!(decision.value || reviewer.value || reason.value || acknowledged.checked || duplicateReason.value);
      confirmation.append(
        el("legend", "Duplicate review"),
        label("I reviewed the matching questions", acknowledged),
        label("Why approve this question despite the matches?", duplicateReason),
      );
      confirmation.hidden = true;
      decision.onchange = () => {
        confirmation.hidden = decision.value !== "approved" || !row.requiresDuplicateAcknowledgement;
      };
      const record = button("Record decision", () => {
        if (editor?.dirty()) {
          feedback.textContent = "Save question edits before recording a decision.";
          return;
        }
        if (!confirmation.hidden && (!acknowledged.checked || !duplicateReason.value.trim())) {
          warn("Acknowledge the duplicate matches and explain the approval.");
          return;
        }
        void save(() =>
          change(route + "/review", {
            token: row.token,
            decision: decision.value,
            reviewer: reviewer.value,
            reason: reason.value,
            ...(!confirmation.hidden && {
              duplicateAcknowledgement: { acknowledged: acknowledged.checked, reason: duplicateReason.value },
            }),
          }),
        );
      });
      const included = row.selection !== "none";
      const selectionButton = (remove: boolean) =>
        button(remove ? "Remove from approved selection" : "Add to approved selection", () => {
          if (editor?.dirty()) {
            feedback.textContent = "Save or discard edits first.";
            return;
          }
          if (pendingDecision()) {
            warn("Finish or clear the review decision before changing selection.");
            return;
          }
          if (
            !window.confirm(
              (remove ? "Remove this question from" : "Add this approval to") + " the approved selection?",
            )
          )
            return;
          void save(async () => {
            const { results } = await change<{ results: { ok: boolean; error?: string }[] }>("/bulk", {
              action: remove ? "remove" : "select",
              confirmed: true,
              targets: [{ id: row.id, token: row.actionToken }],
            });
            if (!results[0].ok) throw Error(results[0].error);
          });
        });
      const selection = selectionButton(included);
      selection.disabled = !included && !row.eligible;
      const parent = row.parent;

      const meta = el(
        "p",
        parent.filename + " " + row.pointer + " · revision " + row.revision + " · " + row.status,
      );
      const source = el("a", "Download original JSON");
      source.href = base + "/" + row.batchId + "/original";
      const info = group("question-meta", badge(games[row.game]), meta, source);
      const controls = group(
        "review-form",
        el("h2", "Review this revision"),
        label("Decision", decision),
        confirmation,
        label("Reviewer", reviewer),
        label("Reason", reason),
        record,
      );
      const shelf = group(
        "selection-card",
        el("h3", "Approved selection"),
        el(
          "p",
          row.selection === "outdated"
            ? "Previous selection needs review."
            : row.selection === "selected"
              ? "Current approval selected."
              : "Only current approvals can be selected.",
        ),
        selection,
      );
      if (row.selection === "outdated" && row.eligible) shelf.append(selectionButton(false));
      if (row.game === "bruh") shelf.append(badge("Local preview only"));
      if (row.errors.length) {
        decision.querySelector<HTMLOptionElement>('option[value="approved"]')!.disabled = true;
        controls.prepend(el("p", "Resolve errors before approval."));
      }
      const why = el("p", "Save or discard edits before reviewing.");
      const side = group("review-side", why, controls, shelf, evidence);
      function update() {
        const editing = editor!.dirty();
        why.hidden = !editing;
        controls.hidden = shelf.hidden = editing;
        record.classList.toggle("primary", !editing);
      }
      editor.pane.addEventListener("input", update);
      editor.pane.addEventListener("change", update);
      editor.pane.addEventListener("click", () => queueMicrotask(update));
      update();
      const issues = group("issues", ...row.errors.concat(row.warnings).map((msg) => el("p", msg)));
      content.replaceChildren(info, el("p", parent.note), issues, group("editor-layout", editor.pane, side));
      if (row.status === "stale-approval")
        issues.prepend(badge("Approval outdated · review this revision again", "warn"));
      feedback.focus();
    } catch (e) {
      warn(String(e));
      feedback.append(button("Retry reading question", () => void read()));
    }
  }
  await read();
}
