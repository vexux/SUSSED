# Studio content pipeline

Studio runs locally on `127.0.0.1`. Use Node.js 22.13 or later and run `npm --prefix studio run dev` from the repository root. The default UI is at <http://127.0.0.1:43202>. The API uses port 43201.

## Find the next question

**Overview** links to recent imports, exact review filters, the three latest local proofreading runs, saved candidates and inventory warnings. Counts can overlap. **Settings** shows the last successful inventory scan, Git state and workspace limits.

In **Content**, choose **Working drafts** to search imported questions or **Repository · read only** to inspect a game’s files. **Packs** and **Coverage** link back to repository results. A changed repository record requires a fresh inspection. Use Back or Close to return to a filtered list.

**Review** keeps batch context, saved approvals and generated candidates separate. **AI Quality Lab** is optional. See [local proofreading](LOCAL_AI.md). **Publish & Release** opens the existing publication inbox and receipt tools.

## From a batch to editorial review

1. Open **Review → Import batch**. Choose a game, stage a native JSON pack and confirm the import. Open the batch from the result. Use **Batch details → Edit batch details** for shared notes and game assignment. Inspect each question, resolve validation errors and record a review decision.
2. Check **Publication readiness**. General requires a valid topic and subtopic pair, a recognized question type, a claim summary, and a repetition review with an outcome and note. Anime requires an existing franchise ID. Bruh WTF validates native prompts, placeholders and metadata and shows a local preview only.
3. Add the current approvals to the approved selection. Open **Review → Approved selection** and check the exact rows to assemble. A checkbox alone grants no approval. Rows with incomplete metadata can remain in the editorial selection but block generation.
4. Open **Inspect candidate subset**. Choose General or Anime and a new destination pack ID. Select **Inspect checked questions**. Check the order, source positions, revisions and approval evidence. Studio orders rows by batch UUID and then original source index, independent of the current queue sort.
5. **Generate immutable candidate** reserves the pack ID in this workspace. Use **Review → Candidates → Load saved candidates** to reopen a generation after a reload or lost response. The SHA-256 of the exact manifest identifies it.
6. **Send to editorial review** installs the sidecar and candidate in the existing inbox. Complete the assembled candidate checklist separately. To change generated content, edit the source rows, review and select the new revisions, then generate under a new pack ID.
7. The existing **Preview publication** flow requires the repository root on `dev`. Without a registered `data` worktree, preview is a simulation. Installation requires the dedicated data worktree, native approval with a disposition for every question, and confirmation of the exact preview. A source approval change invalidates the generation even if the files remain byte-identical.

## Before a bulk operation

Page checks and **Check all matching** add exact saved versions to the current list’s temporary checked set. Checkmarks persist when paging or filtering that list. Reload clears temporary checks. The approved selection survives reloads.

**Review checked** shows filenames, source positions and revisions, including checks outside the page. Clear unwanted checks before continuing. Studio refuses to expand a changed result set. If a checked revision changed, inspect it and explicitly uncheck and recheck it.

Choose an operation, inspect the list in the confirmation and acknowledge any off-page targets. Successful rows leave the checked set. Inspect each failure before retrying. Never assume that every checked row was eligible.

## Local records and recovery

The SQLite workspace is `studio/.local/import-batches/workspace.sqlite`. Schema v4 stores original generation bytes and ordered members in one immutable generation. Schema v5 adds an immutable `handoffs` receipt keyed by generation ID. The first write upgrades an older workspace in a transaction. A read leaves the schema unchanged. Serialization v1 generations remain readable and retryable as historical records. New handoffs require verifiable v2 membership.

- **Lost response.** Retry the same request or reopen the saved generation. Repeating a completed handoff checks both files against SQLite. Studio never overwrites an existing inbox file.
- **Interrupted handoff.** Preserve the inbox and local workspace. Compare the files with the saved output hashes. The expected names are `studio-generated-<manifest SHA-256>.json` and `<packId>-classifications.json` or `<packId>-franchises.json`. A partial pair, a pair without a committed handoff receipt, extra matching files or links require inspection. For an uncommitted handoff, isolate the conflicting files outside the inbox after verifying their ownership, then retry from the saved generation. For a committed handoff, investigate missing or changed files before restoring verified originals. Keep any completed publication cleanup intact.
- **Interrupted publication.** Use **Publication Center → Inspect transaction recovery**. Review the journal and destinations before confirming recovery. Preserve unexpected files and the journal for investigation if verification fails. Recovery operates on journaled outputs. A new installation always needs a fresh eligibility check.
- **Revoked or stale approval.** Revisit the source questions. Reapproval and reselection create new bindings. They cannot revive an older generation. Manual candidates retain the existing editable draft workflow.

## Phase 1 audit at `a1e5a2e`

| Area | Baseline finding | Phase 1 change |
| --- | --- | --- |
| Import and review | Original bytes, hashes, row revisions, review snapshots and versioned selection existed. | Reuse those records and compare the selected review with its source evidence. |
| Readiness | Detailed checks existed in the question editor. Queue visibility and malformed or ambiguous taxonomy handling were incomplete. | Return readiness on queue rows, reject ambiguous definitions and check native franchise ID syntax before generation. |
| Generation | The internal generator already sealed deterministic JSON, ordered provenance, output hashes and idempotent requests. | Expose inspection, generation and history through strict local routes. Check destination conflicts before reserving a pack ID. |
| Handoff | No verified transition connected the sealed pair to incoming review. | Install the sidecar first using exclusive creation, verify both files and record completion. |
| Publication | Git checks, review, native decisions, exact preview confirmation and journal recovery existed. Source revocation was invisible to those checks. Anime exclusions could leave extra assignments. | Rebuild and compare live provenance at preview and under a SQLite write lock during installation. Bind the generation ID to preview and receipt. Validate the Anime sidecar before filtering excluded assignments. |
| Verification | Existing tests covered the generator and manual publication separately. | Exercise both generated games in temporary Git repositories, including revocation, file changes, retries, migration rollback, recovery and browser handoff. |
