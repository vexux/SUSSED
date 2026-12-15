import { el, label, select, button, request, change } from "./batchControls";
import { link } from "./ui";
import type { Checked } from "./types";
import { openEditor } from "./editor";

type Summary = { id: string; packId: string; createdAt: string };
type Generation = {
  id: string;
  manifest: {
    game: string;
    packId: string;
    members: {
      rowId?: string;
      questionId: string;
      revision: number;
      filename: string;
      pointer: string;
      approvalSequence: number;
      selectionVersion: number;
    }[];
  };
};

export function generationPanel(
  chosen: Checked,
  closed: () => void,
  signal: AbortSignal,
  savedOnly = false,
  initial?: string,
) {
  const panel = el("details"),
    controls = el("div"),
    output = el("section"),
    message = el("p");
  const game = select(["general", "anime"], "Choose game"),
    pack = el("input");
  const history = select([], "Choose saved candidate");
  panel.className = "bulk-panel candidates";
  controls.className = "batch-filters";
  message.setAttribute("role", "status");
  const route = "/generations";
  const selection = () => ({
    game: game.value,
    packId: pack.value,
    targets: Array.from(chosen, ([id, { token }]) => ({ id, token })),
  });

  async function run(action: () => Promise<void>) {
    if (panel.inert) return;
    panel.inert = true;
    message.textContent = "Checking candidate…";
    try {
      await action();
    } catch (e) {
      message.textContent = String(e);
    } finally {
      panel.inert = false;
    }
  }
  function show({ id, manifest }: Generation, action: HTMLButtonElement) {
    const members = el("ol"),
      detail = el("details");
    for (const m of manifest.members) {
      const item = el(
        "li",
        m.questionId +
          " · revision " +
          m.revision +
          " · " +
          m.filename +
          " " +
          m.pointer +
          " · approval " +
          m.approvalSequence +
          " · selection version " +
          m.selectionVersion,
      );
      if (m.rowId)
        item.append(
          " ",
          link("Open current source", "question", { row: m.rowId, back: "candidates", area: "review" }),
        );
      members.append(item);
    }
    detail.append(
      el("summary", "Full provenance and output hashes"),
      el("pre", JSON.stringify(manifest, null, 2)),
    );
    action.className = "primary";
    output.replaceChildren(
      el("h3", manifest.game + " / " + manifest.packId + " · " + manifest.members.length + " questions"),
      members,
      el("code", "Manifest SHA-256 " + id),
      detail,
      action,
    );
  }
  function saved(generation: Generation) {
    message.textContent =
      "Immutable candidate saved. Editorial review and publication approval are separate steps.";
    show(
      generation,
      button(
        "Send to editorial review",
        () =>
          void run(async () => {
            const { draftId } = await change<{ draftId: string }>(
              route + "/" + generation.id + "/handoff",
              {},
            );
            await openEditor(draftId, closed, signal);
            message.textContent = "Candidate and sidecar verified in Incoming.";
          }),
      ),
    );
  }
  const inspect = button(
    "Inspect checked questions",
    () =>
      void run(async () => {
        output.replaceChildren();
        const body = { ...selection(), requestId: crypto.randomUUID() };
        if (!body.game || !body.packId || !body.targets.length)
          throw Error("Choose a game, enter a new pack ID and check questions in the approved selection.");
        if ([...chosen.values()].some((t) => t.game !== body.game))
          throw Error("Check only questions from the chosen game before inspection.");
        const proposed = await change<Generation>(route + "/inspect", body);
        message.textContent =
          "Check the order and provenance below. Generation permanently reserves this pack ID.";
        if (
          JSON.stringify(selection()) !==
          JSON.stringify({ game: body.game, packId: body.packId, targets: body.targets })
        )
          throw Error("Selection changed. Inspect again.");
        show(
          proposed,
          button(
            "Generate immutable candidate",
            () =>
              void run(async () => {
                if (JSON.stringify(body) !== JSON.stringify({ ...selection(), requestId: body.requestId }))
                  throw Error("The checked questions or destination changed. Inspect them again.");
                const result = await change<Generation>(route, body);
                if (result.id !== proposed.id)
                  throw Error("The saved manifest differs from the inspection. Review saved candidates.");
                saved(result);
              }),
          ),
        );
      }),
  );
  const list = button(
    "Load saved candidates",
    () =>
      void run(async () => {
        const records = await request<Summary[]>(route, { signal });
        history.replaceChildren(new Option("Choose saved candidate", ""));
        for (const r of records) history.add(new Option(r.packId + " · " + r.createdAt, r.id));
        if (initial) {
          const id = initial;
          initial = undefined;
          history.value = id;
          saved(await request<Generation>(route + "/" + id, { signal }));
          return;
        }
        message.textContent =
          records.length === 1 ? "1 saved candidate" : records.length + " saved candidates";
      }),
  );
  history.onchange = () => {
    output.replaceChildren();
    if (history.value)
      void run(async () => saved(await request<Generation>(route + "/" + history.value, { signal })));
  };
  controls.append(label("Candidate game", game), label("Destination pack ID", pack), inspect);
  function reset() {
    if (!savedOnly) {
      output.replaceChildren();
      message.textContent = "";
    }
  }
  game.onchange = pack.oninput = reset;
  panel.open = savedOnly;
  panel.append(
    el("summary", savedOnly ? "Saved generations" : "Inspect candidate subset"),
    el(
      "p",
      "Add approved questions to the approved selection, then check the rows to include. Bruh WTF supports local preview only.",
    ),
    ...(savedOnly ? [list, label("Saved candidates", history)] : [controls]),
    message,
    output,
  );
  if (savedOnly) list.click();
  return { panel, reset };
}
