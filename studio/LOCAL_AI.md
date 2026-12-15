# Local AI Quality Lab

## Proofread a batch

1. Open **Review → Import batch**. Import a native General, Anime or Bruh WTF pack and assign its game. Save any edits before running a check.
2. Open **AI Quality Lab** and choose the batch, or use **Proofread batch** from a batch in Review. Opening the Lab or Overview does not start inference. **Run proofreading** checks every saved question in that batch, regardless of the queue filters. **Choose model** opens the optional runtime check below.
3. Open a question in the report to compare the original and proposed text. Check the highlighted change, names, answer meaning and model explanation yourself. Models can miss errors or give inaccurate explanations. Studio does no factual verification and displays no uncalibrated confidence scores.
4. **Accept correction** saves one new revision. Any previous approval and approved selection become outdated. **Reject suggestion** only records your decision. Use **Open question review** for manual editing, editorial approval and reselection.

Each run processes one question at a time. **Cancel run** stops further requests and preserves completed checks. After interruption or reload, select the batch and saved run. **Resume remaining** checks pending questions. **Retry failed** revisits only failures and uses the original model once selected. A new run can use another model. Questions with stale evidence need a new run. Skipped questions may need manual repair or shorter text first.

Only the question text and completion or the party prompt go to the local model. Studio keeps source URLs, editorial metadata, review history and the original upload out of the prompt. A clean response must quote one unchanged, unique word in its field. Studio discards this quote after validation. Repeated, missing, malformed and conflicting results are never presented as corrections.

## Local runtime check

Start Ollama on this machine, then open **AI Quality Lab → Local AI · Runtime check** in Studio.
Click **Check local models** to see installed models. Leave **Automatic** selected or choose an eligible model for this view, then click **Test inference**.
The test asks for the first and last words of a fixed three-word list as JSON. It uses no uploads, drafts or question text. A pass confirms this one structured response. It does not measure proofreading quality.

Studio never installs models. If needed, install a small quantized text model yourself through Ollama, then check again. You can also disable Ollama's cloud features by setting `OLLAMA_NO_CLOUD=1` and restarting Ollama, as described in the [Ollama FAQ](https://docs.ollama.com/faq). Studio uses a direct connection to `127.0.0.1:11434` and refuses redirects, cloud aliases and models without local GGUF metadata. Use a trusted local runtime.

## Model selection and limits

- Both modes require text generation support, at most 4.5 billion parameters and a model file no larger than the smaller of 3 GiB and one quarter of system RAM. These estimates target a laptop with 16 GB RAM and 4 GB VRAM. Studio does not measure free GPU memory.
- Automatic prefers the highest parameter count, then the smaller file, then the model name. Studio checks the inventory again before every test and requires at least 2 GiB of free RAM. An unavailable manual choice fails the test.
- One inference runs at a time per Studio server process. Discovery has a 15-second timeout and generation has a 150-second timeout. Cancel the check or close the panel to abort. The diagnostic uses a 2,048-token context, limits generation to 128 tokens and requests unloading after the response. Cold starts can take over a minute.

## Integration notes

The UI calls `GET /api/ai/status` and `POST /api/ai/test`. The latter accepts only `{"model":null}` for automatic selection or a single installed model name in the same field. Only the verified model name, elapsed time and success flag return on success.

Providers supply `name`, `discover(signal)` and `generate({ model, prompt, schema, signal })`. Discovery returns a runtime version and models with an ID, byte size, parameter count, locality and text completion support. Generation returns JSON text. Both operations must honor cancellation. The service checks output size, parses JSON and runs the server-defined task validator before returning a value. Run `node --test studio/test/localAI.test.js` from the repository root without Ollama.

Proofreading uses the same provider and limits, with up to 384 output tokens and four nonoverlapping suggestions per question. A request over 1,200 bytes of native input is skipped. On short inputs, explicit retry adds a list of unique source words to the prompt without including the failed reply.

The workspace migrates to SQLite schema v6 on the next successful write. `proofRuns` stores batch and model identity, `proofItems` tracks the source revision, review token and attempts, and `proofSuggestions` records comparisons, decisions and pre-edit snapshots. Runs and attempts use stable IDs and counters to handle replay. Inference runs outside transactions. The server rechecks evidence before saving results and before applying changes through the normal draft validator. After acceptance, independent suggestions are rechecked against the saved revision and receive fresh IDs. No previous suggestion ID can edit that revision.

Run `npm --prefix studio test` and `npm run test:browser -- e2e/studio-batches.spec.ts` for the automated workflow tests. They use disposable workspaces and mocked providers.

## Local verification sample

On 15 December 2026, Studio checked three synthetic packs in a disposable SQLite workspace with Ollama 0.40.22 and `qwen3:4b`. The temporary runtime had cloud features disabled, and the Node test process restricted outgoing sockets to that runtime on loopback. The host stayed connected. No uploaded bytes or draft revisions changed.

| Pack | Clean questions | Spelling errors | Grammar errors | First pass validated | After explicit retry |
| --- | ---: | ---: | ---: | ---: | ---: |
| General | 4 | 2 | 2 | 6/8 | 8/8 |
| Anime | 2 | 2 | 2 | 5/6 | 6/6 |
| Bruh WTF | 2 | 2 | 2 | 6/6 | 6/6 |

The first pass blocked a repeated word quoted as clean, a proposed blank fill and a misspelled quote of the source typo. All three retries matched the expected text. Replaying the same retry requests invoked no additional inference. All eight clean items had zero suggestions, and the twelve edits matched their seeded fixes. Some model explanations misidentified letters or grammar rules. Studio derives simple spelling explanations from the actual difference.

The measured run took 243 seconds including SQLite work and retries. Median inference time including discovery was 7.66 seconds across 23 calls. Ollama reported up to 2.18 GiB of model VRAM in one-second samples. Other tests were running concurrently. These figures describe this small sample and do not predict accuracy or throughput on other batches.

**Model choice matters.** On a six-question subset, the manual `phi3:latest` override produced one valid correction in 101 seconds including retries. Studio rejected the other five results, including attempts to fill blanks and quote an entire prompt as a clean word. A separate single-word prompt experiment missed two seeded errors and failed validation on the third, so it was not adopted. Prefer `qwen3:4b` on this installation.
