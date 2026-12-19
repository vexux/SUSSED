# Review Dot downloads

Run the commands from the repository root. The importer needs Node.js 22.13 or later, Git and Python 3.8 or later (`python` on Windows, `python3` elsewhere). It reads ZIPs in memory using the Python standard library. It runs locally without model calls, source downloads or a running Studio server. It leaves Studio's database, the input archives and the working banks alone.

## Inspect a ZIP

Keep the downloaded files together. For playability audits, keep the original prompts and keys ZIP that Dot used. The importer looks for it beside the audit by filename and checks its SHA-256. Use `--source <original.zip>` if you renamed or moved it.

```powershell
$zip = "$HOME/Downloads/SUSSED-playability-through-024.zip"
npm --prefix studio run ingest -- inspect $zip
```

Open `review.csv` in the printed folder. It shows current and proposed wording side by side for audits. The full `review.json` includes the binding, findings, blind responses for flagged cards, patterns and checkpoint. Check `alternate-answers.csv` for simulated answers. They cannot change scoring or bluff matching.

Generated packs use the same command. Supply the full ZIP with review notes for one bank at a time. Supported layouts use numbered `general-s5k`, `anime-s5k` or `bruh-wtf-dot` packs at the root or under `playable/` with corresponding `-review.json` files at the root, under `review/` or under `evidence/`. ZIP limits are 32 MiB compressed, 64 MiB expanded, 16 MiB per file and 6,000 entries.

### Continuing a review

Pass `--prior` for each finished checkpoint you want to skip. In this example, use Round 24 as the prior only once you have finished reviewing it.

```powershell
npm --prefix studio run ingest -- inspect "$HOME/Downloads/next-audit.zip" --prior $zip
```

- Audits compare the original archive hash and processed card order. Unchanged earlier findings and answer examples drop out. Edited findings appear again.
- Generation compares IDs against the live banks and prior ZIPs. Keep prior ZIPs for unpublished drafts. Without them, rejected drafts absent from the bank can reappear. A previously seen ID with different wording is flagged for reconciliation and cannot overwrite the live card.
- Output goes under ignored `studio/.local/ingest/<hash>/` by default. Use `--out <folder>` for a separate private directory outside Git. Use a fresh folder for each new review. Repeating an inspection preserves existing decisions. Keep reports and keys private.

## Decide what to include

| Status | Action |
| --- | --- |
| `review` | Read the prompt, answer, evidence and any flags. Approve by ID only after editorial review. |
| `repair` | Supply corrected text and a note. The game validator will check the replacement again. |
| `advisory` | Dot supplied no replacement prompt. Handle manually. |
| `stale` | The current game, prompt, player count or answer differs from the source. Recheck against the latest bank. |
| `held`, `published`, `previous`, `blocked` | Excluded from approval. Check the status and validation details before requesting a revised batch. |

Similarity and answer giveaways are wording heuristics. Read the original sources and check that the proposed wording still asks for the intended fact. The tool checks evidence fields and classifications. It cannot establish factual accuracy, judge a joke or decide whether two differently worded facts are equivalent.

Edit the generated `decisions.json`. Preserve its entire `binding` object. Fill in the reviewer ID, approval date or timestamp, rationale and individual approvals. For example, the fields **alongside** the binding could be

```json
{
  "reviewerId": "editor",
  "approvedAt": "2026-12-19T12:00:00Z",
  "rationale": "Checked each selected card against its source.",
  "approve": [
    { "id": "example-id" },
    { "id": "another-id", "text": "What did the studio use for the sound?", "note": "Similar setup, different reveal." }
  ]
}
```

Approving an ID accepts the proposed prompt and proposed answer if present. A blank proposed answer retains the existing answer. Use `text` for a custom prompt and `answer` for a custom Fact or Cap answer. Include a `note` for flagged items and similar wording. A duplicate live prompt needs a rewrite. Omitted IDs stay untouched. Use wording edits only for the same underlying claim, franchise, classification and sources.

## Prepare the reviewed patch

Use the same ZIP, source and prior options used for inspection. Replace the example folder with the one printed by the command.

```powershell
$review = "studio/.local/ingest/<hash>"
npm --prefix studio run ingest -- prepare $zip --decisions "$review/decisions.json" --out $review
```

The command rebuilds the review and rejects stale decisions if the inputs, live bank, ledgers, directory or review rows changed. It works in a disposable Git repository. Approved audit edits keep existing IDs and pack locations. Approved new questions go into new numbered packs of up to 100, grouped by General topic, Anime franchise range or Bruh WTF category. The command updates the affected ledger and [content directory](../../server/games/CONTENT.md) for additions. It validates the resulting banks, reconciles the ledgers and checks that the patch applies.

Inspect the printed `approved-*.patch` and check it against the intended clean `data` worktree. These checks are read-only.

```powershell
$patch = "C:/path/to/approved-<hash>.patch"
git -C ../SUSSED!-data status -sb
git -C ../SUSSED!-data apply --stat $patch
git -C ../SUSSED!-data apply --check --whitespace=error $patch
```

If the target bank has moved, repeat inspection against the updated bank. Applying a patch, running the [publication checks](../../server/games/CONTENT.md#adding-questions), committing and pushing remain separate steps. The importer never stages work in your checkout, switches branches or pushes to GitHub.

Run `node --test studio/test/ingest.test.js` for the ZIP, approval and patch checks.
