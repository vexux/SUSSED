const { AIError, createLocalAI } = require("./service");
const { createOllama } = require("./ollama");

// Share the inference slot across clients. Construction performs no I/O.
const localAI = createLocalAI(createOllama());

async function readModel(req) {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 1024) throw new AIError("invalid");
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
  } catch { throw new AIError("invalid"); }
  if (!body || Object.keys(body).length !== 1 || !Object.hasOwn(body, "model"))
    throw new AIError("invalid");
  return body.model;
}

async function aiApi(req, res, reply, ai = localAI) {
  const status = req.url === "/api/ai/status";
  if (!status && req.url !== "/api/ai/test") return reply(404, { error: "Unknown AI resource." });
  if (!status && !req.headers.origin) return reply(403, { error: "Local browser origin required." });
  if (!status && req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.writeHead(204);
    return res.end();
  }
  if (req.method !== (status ? "GET" : "POST")) return reply(405, { error: "Unsupported AI operation." });
  if (!status && req.headers["content-type"]?.split(";")[0] !== "application/json")
    return reply(415, { error: "JSON body required." });

  const caller = new AbortController();
  res.once("close", () => caller.abort());
  try {
    const result = status ? await ai.status(caller.signal) : await ai.test(await readModel(req), caller.signal);
    if (!res.destroyed) reply(200, result);
  } catch (error) {
    const safe = error instanceof AIError ? error : new AIError("unavailable");
    if (!res.destroyed) reply(safe.status, { code: safe.code, error: safe.message });
  }
}

module.exports = { aiApi, localAI };
