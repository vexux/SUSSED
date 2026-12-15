const os = require("node:os");

const GiB = 1024 ** 3;
const errors = {
  invalid: [400, "Choose Automatic or an installed local model."],
  missing: [409, "The selected model is no longer installed. Refresh the model list."],
  unsuitable: [422, "Choose a local text model within the memory limits."],
  empty: [422, "No suitable model found. Install a small quantized text model manually, then refresh."],
  memory: [503, "Available RAM is low. Close other applications and retry."],
  busy: [409, "Studio is already running a local model. Wait for it to finish."],
  unavailable: [503, "Local AI is unavailable. Start the local runtime and check again."],
  timeout: [504, "The local runtime timed out. Retry or choose a smaller model."],
  cancelled: [409, "Local AI request cancelled."],
  response: [502, "The local runtime returned an invalid or incomplete response."],
  output: [502, "The model failed the structured output check. Retry or choose another model."],
};

class AIError extends Error {
  constructor(code) {
    super(errors[code][1]);
    this.status = errors[code][0];
    this.code = code;
  }
}

const validName = value => typeof value === "string" && value.length <= 160 &&
  /^[a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*)*(?::[a-z0-9][a-z0-9._-]*)?$/iu.test(value);

function inventory(result, totalRam) {
  if (!result || typeof result.version !== "string" || !/^[\w.+-]{1,64}$/u.test(result.version) ||
      !Array.isArray(result.models) || result.models.length > 256) throw new AIError("response");
  // Target 16 GiB RAM / 4 GiB VRAM. Leave at least 1 GiB of VRAM for
  // context and runtime overhead. File size is an estimate, not GPU telemetry.
  const maxBytes = Math.floor(Math.min(3 * GiB, totalRam / 4));
  const seen = new Set();
  const models = result.models.map(model => {
    if (!validName(model?.id) || seen.has(model.id) || !Number.isSafeInteger(model.bytes) ||
        model.bytes < 0 || !Number.isSafeInteger(model.parameters) || model.parameters < 0)
      throw new AIError("response");
    seen.add(model.id);
    const { id, bytes, parameters } = model;
    let reason = null;
    if (model.local !== true) reason = "Local weights could not be verified";
    else if (model.completion !== true) reason = "Text generation unavailable";
    else if (!bytes || !parameters) reason = "Unknown model size";
    else if (bytes > maxBytes || parameters > 4_500_000_000) reason = "Exceeds the laptop memory budget";
    return { id, bytes, parameters, reason };
  });
  const eligible = models.filter(m => !m.reason);
  eligible.sort((a, b) => b.parameters - a.parameters || a.bytes - b.bytes || a.id.localeCompare(b.id, "en"));
  return { version: result.version, maxBytes, models, automatic: eligible[0]?.id ?? null };
}

const diagnostic = {
  prompt: 'Read the list "lime, apple, pear". Return JSON with the first and last words in lowercase, using keys "first" and "last".',
  schema: {
    type: "object", additionalProperties: false, required: ["first", "last"],
    properties: { first: { type: "string" }, last: { type: "string" } },
  },
  validate: value => value?.first === "lime" && value.last === "pear" && Object.keys(value).length === 2,
};

// Providers implement discover(signal) -> {version, models} and
// generate({model, prompt, schema, signal}) -> JSON text. Tasks and validators
// are supplied by Studio code only. Providers must abort transport on signal.
function createLocalAI(provider, { discoveryMs = 15000, inferenceMs = 150000, memory = os } = {}) {
  let busy = false;

  async function bounded(ms, caller, run) {
    const timeout = AbortSignal.timeout(ms);
    const signal = caller ? AbortSignal.any([caller, timeout]) : timeout;
    try {
      signal.throwIfAborted();
      const result = await run(signal);
      signal.throwIfAborted();
      return result;
    } catch (error) {
      if (caller?.aborted) throw new AIError("cancelled");
      if (timeout.aborted) throw new AIError("timeout");
      if (error instanceof AIError) throw error;
      throw new AIError("unavailable");
    }
  }

  async function status(caller) {
    const result = await bounded(discoveryMs, caller, signal => provider.discover(signal));
    return { provider: provider.name, busy, ...inventory(result, memory.totalmem()) };
  }

  async function infer(task, override = null, caller, onSelected) {
    if (override !== null && !validName(override)) throw new AIError("invalid");
    if (busy) throw new AIError("busy");
    busy = true;
    try {
      // Always rediscover. Never pass a browser-supplied name directly to a runtime.
      const { models, automatic } = await status(caller);
      const model = models.find(m => m.id === (override ?? automatic));
      if (!model) throw new AIError(override ? "missing" : "empty");
      if (model.reason) throw new AIError("unsuitable");
      if (memory.freemem() < 2 * GiB) throw new AIError("memory");
      onSelected?.(model.id);
      const output = await bounded(inferenceMs, caller, signal => provider.generate({
        model: model.id, prompt: task.prompt, schema: task.schema, signal, outputTokens: task.outputTokens,
      }));
      if (typeof output !== "string" || Buffer.byteLength(output) > 16384) throw new AIError("output");
      let value;
      try {
        value = JSON.parse(output);
        if (task.validate(value) !== true) throw new AIError("output");
      } catch { throw new AIError("output"); }
      return { model: model.id, value };
    } finally { busy = false; }
  }

  async function test(model, caller) {
    const start = Date.now();
    const result = await infer(diagnostic, model, caller);
    return { model: result.model, elapsedMs: Date.now() - start, verified: true };
  }
  return { provider: provider.name, status, infer, test };
}

module.exports = { createLocalAI, AIError, validName };
