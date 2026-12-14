# Local AI runtime check

Start Ollama on this machine, then open **Batch review → Local AI · Runtime check** in Studio.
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

Future proofreading should capture the exact draft revision and review token before inference, then recheck both before storing or applying suggestions. Keep inference outside database transactions. Apply accepted changes through the existing draft save and validation path so approval and selection are invalidated. Keep editorial approval separate.
