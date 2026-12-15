const http = require("node:http");
const { AIError, validName } = require("./service");

// Use a literal loopback address and a direct socket. No environment proxy,
// redirect handling, download route or caller-controlled destination.
async function call(request, path, body, signal) {
  const response = await new Promise((resolve, reject) => {
    const req = request({
      hostname: "127.0.0.1", port: 11434, path: "/api/" + path,
      agent: false, method: body ? "POST" : "GET", signal,
      headers: { "Content-Type": "application/json", Accept: "application/json" },
    }, resolve);
    req.on("error", reject);
    req.end(body && JSON.stringify(body));
  });
  const limit = path === "generate" ? 64 * 1024 : 2 * 1024 * 1024;
  try {
    if (response.statusCode === 404 && body) throw new AIError("missing");
    if (response.statusCode === 503) throw new AIError("busy");
    if (response.statusCode !== 200 || !/^application\/json(?:;|$)/iu.test(response.headers["content-type"] ?? "") ||
        Number(response.headers["content-length"]) > limit) throw new AIError("response");
    const chunks = [];
    let length = 0;
    for await (const chunk of response) {
      length += chunk.length;
      if (length > limit) throw new AIError("response");
      chunks.push(chunk);
    }
    if (!response.complete) throw new AIError("response");
    const result = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
    if (!result || typeof result !== "object" || Array.isArray(result) || Object.hasOwn(result, "error"))
      throw new AIError("response");
    return result;
  } catch (error) {
    if (error instanceof AIError) throw error;
    throw new AIError("response");
  } finally { response.destroy(); }
}

function remote(info) {
  return ["remote_host", "remote_model", "remote", "cloud"].some(key => Object.hasOwn(info, key));
}

function createOllama(request = http.request) {
  const api = (path, body, signal) => call(request, path, body, signal);

  async function discover(signal) {
    const { version } = await api("version", null, signal);
    const tags = await api("tags", null, signal);
    if (!Array.isArray(tags.models) || tags.models.length > 256) throw new AIError("response");
    const models = [];
    for (const tag of tags.models) {
      if (!validName(tag?.name) || tag.model !== tag.name || !Number.isSafeInteger(tag.size) || tag.size < 0)
        throw new AIError("response");
      const entry = { id: tag.name, bytes: tag.size, local: false, completion: false, parameters: 0 };
      models.push(entry);
      if (remote(tag) || /(?:^|[./:_-])cloud(?:$|[./:_-])/iu.test(tag.name) ||
          !tag.size || tag.details?.format !== "gguf" || !/^[a-f0-9]{64}$/u.test(tag.digest)) continue;
      const info = await api("show", { model: tag.name }, signal);
      if (remote(info) || info.details?.format !== "gguf") continue;
      const parameters = info.model_info?.["general.parameter_count"];
      if (!Number.isSafeInteger(parameters) || parameters < 1) continue;
      entry.parameters = parameters;
      entry.local = true;
      entry.completion = Array.isArray(info.capabilities) && info.capabilities.includes("completion");
    }
    return { version, models };
  }

  async function generate({ model, prompt, schema, signal, outputTokens = 128 }) {
    const result = await api("generate", {
      model, prompt, format: schema, stream: false, think: false, keep_alive: 0,
      options: { temperature: 0, num_ctx: 2048, num_predict: Math.min(384, outputTokens) },
    }, signal);
    if (remote(result) || result.model !== model || result.done !== true ||
        result.done_reason !== "stop" || typeof result.response !== "string")
      throw new AIError("response");
    return result.response;
  }
  return { name: "Ollama", discover, generate };
}

module.exports = { createOllama };
