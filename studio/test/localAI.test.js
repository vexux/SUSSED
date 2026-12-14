const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { setTimeout: delay } = require("node:timers/promises");
const { createServer } = require("../server/index");
const { createLocalAI } = require("../server/ai/service");
const { createOllama } = require("../server/ai/ollama");

const GiB = 1024 ** 3;
const memory = { totalmem: () => 16 * GiB, freemem: () => 6 * GiB };
const small = { id: "small:3b", bytes: 2 * GiB, parameters: 3e9, local: true, completion: true };
const large = { ...small, id: "local/large:4b", bytes: 2.5 * GiB, parameters: 4e9 };
const answer = '{"first":"lime","last":"pear"}';
function fake(properties = {}, options = {}) {
  const calls = [];
  const provider = {
    name: "Fixture", discover: async () => ({ version: "1.0", models: [small, large] }),
    generate: async args => { calls.push(args); return answer; }, ...properties,
  };
  const ai = createLocalAI(provider, { memory, ...options });
  return { ai, provider, calls };
}

test("automatic and manual selection enforce the same resource and locality limits", async () => {
  const blocked = [
    { ...large, id: "too-big", bytes: 3 * GiB + 1 },
    { ...large, id: "too-many", parameters: 7e9 },
    { ...large, id: "unknown", parameters: 0 },
    { ...large, id: "remote", local: false },
    { ...large, id: "embed", completion: false },
  ];
  const models = [large, ...blocked, small];
  const { ai, calls } = fake({ discover: async () => ({ version: "2", models }) });
  const status = await ai.status();
  assert.equal(status.automatic, large.id);
  assert.equal(status.maxBytes, 3 * GiB);
  assert.equal(status.models.filter(m => m.reason).length, 5);
  assert.equal((await ai.test()).model, large.id);
  assert.equal((await ai.test(small.id)).model, small.id);
  for (const model of blocked) await assert.rejects(ai.test(model.id), { code: "unsuitable" });
  models.shift();
  await assert.rejects(ai.test(large.id), { code: "missing" });
  assert.equal((await ai.status()).automatic, small.id);
  assert.deepEqual(calls.map(c => c.model), [large.id, small.id]);
  assert.equal(calls[0].schema.additionalProperties, false);
});

test("low RAM, empty catalogs and ambiguous identities fail closed", async () => {
  const { ai, calls } = fake({}, { memory: { totalmem: () => 8 * GiB, freemem: () => GiB } });
  assert.equal((await ai.status()).automatic, small.id);
  await assert.rejects(ai.test(), { code: "memory" });
  assert.equal(calls.length, 0);
  for (const [models, code] of [[[], "empty"], [[small, small], "response"], [[null], "response"],
    [[{ ...small, id: "../bad" }], "response"], [[{ ...small, bytes: Infinity }], "response"]]) {
    const service = fake({ discover: async () => ({ version: "2", models }) });
    await assert.rejects(service.ai.test(), { code });
    assert.equal(service.calls.length, 0);
  }
});

test("the server validates task results independently of model JSON constraints", async () => {
  for (const output of [null, {}, "null", "[]", "prefix" + answer, "broken",
    '{"first":"lime","last":"pear","command":"never run"}', '{"first":"LIME","last":"pear"}',
    " ".repeat(16384) + answer]) {
    const { ai } = fake({ generate: async () => output });
    await assert.rejects(ai.test(), { code: "output" });
  }
});

test("one inference slot covers discovery and generation and releases on abort, timeout and provider failure", async () => {
  const { ai, provider } = fake({}, { inferenceMs: 50 });
  const generate = provider.generate;
  const caller = new AbortController();
  let started;
  const running = new Promise(resolve => { started = resolve; });
  provider.generate = async ({ signal }) => { started(); return delay(1000, answer, { signal }); };
  const first = ai.test(null, caller.signal);
  await assert.rejects(ai.test(), { code: "busy" });
  await running;
  assert.equal((await ai.status()).busy, true);
  await assert.rejects(ai.test(small.id), { code: "busy" });
  caller.abort();
  await assert.rejects(first, { code: "cancelled" });
  await assert.rejects(ai.test(), { code: "timeout" });
  provider.generate = async () => { throw Error("private details"); };
  await assert.rejects(ai.test(), { code: "unavailable" });
  provider.generate = generate;
  assert.equal((await ai.test()).verified, true);
});

async function listen(t, server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  return "http://127.0.0.1:" + server.address().port;
}

test("Studio routes enforce origin, exact contracts and safe errors independently of manual review", async t => {
  const { ai, calls, provider } = fake();
  const workspace = require("./batchFixture.cjs").fixture();
  t.after(workspace.close);
  const url = await listen(t, createServer(workspace.root, { ai }));
  const post = (body, origin = url, type = "application/json") => fetch(url + "/api/ai/test", {
    method: "POST", headers: { ...(origin && { origin }), "Content-Type": type }, body: JSON.stringify(body),
  });
  assert.equal((await fetch(url + "/api/ai/status?url=https://invalid.test")).status, 404);
  assert.equal((await fetch(url + "/api/ai/test", { headers: { origin: url } })).status, 405);
  assert.equal((await post({ model: null }, "")).status, 403);
  assert.equal((await post({ model: null }, "https://other.test")).status, 403);
  assert.equal((await post({ model: null }, url, "text/plain")).status, 415);
  for (const body of [{}, null, { model: 42 }, { model: "../name" }, { model: "x".repeat(1100) },
    { model: null, prompt: "private" }, { model: null, url: "https://invalid.test" }, { model: null, format: {} }])
    assert.equal((await post(body)).status, 400);
  assert.equal(calls.length, 0);
  const status = await fetch(url + "/api/ai/status");
  assert.equal(status.headers.get("cache-control"), "no-store");
  assert.equal((await status.json()).provider, "Fixture");
  const success = await (await post({ model: small.id })).json();
  assert.equal(success.model, small.id);
  assert.deepEqual(Object.keys(success).sort(), ["elapsedMs", "model", "verified"]);
  provider.discover = async () => { throw Error("private error"); };
  const failure = await post({ model: null });
  assert.equal(failure.status, 503);
  assert.doesNotMatch(await failure.text(), /private/);
  assert.equal((await fetch(url + "/api/health")).status, 200);
  assert.equal((await fetch(url + "/api/import-batches")).status, 200);
});

test("disconnecting the browser cancels the in-flight provider call", { timeout: 5000 }, async t => {
  let start, finish;
  const running = new Promise(resolve => { start = resolve; });
  const cancelled = new Promise(resolve => { finish = resolve; });
  const { ai } = fake({ generate: async ({ signal }) => {
    start();
    try { return await delay(3000, answer, { signal }); }
    finally { finish(signal.aborted); }
  } });
  const url = await listen(t, createServer("unused", { ai }));
  const caller = new AbortController();
  const result = fetch(url + "/api/ai/test", { method: "POST", signal: caller.signal,
    headers: { origin: url, "Content-Type": "application/json" }, body: '{"model":null}' });
  await running;
  caller.abort();
  await assert.rejects(result, { name: "AbortError" });
  assert.equal(await cancelled, true);
});

// Redirect the fixed transport into a disposable loopback fixture only in tests.
async function runtime(t) {
  const calls = [];
  const tag = name => ({ name, model: name, digest: "a".repeat(64), size: small.bytes, details: { format: "gguf" } });
  const info = { details: { format: "gguf" }, capabilities: ["completion"], model_info: { "general.parameter_count": 3e9 } };
  const replies = {
    "/api/version": { version: "1.0" },
    "/api/tags": { models: [tag(small.id)] },
    "/api/show": info,
    "/api/generate": { done: true, done_reason: "stop", response: answer, model: small.id },
  };
  const server = http.createServer(async (req, res) => {
    let data = "";
    for await (const chunk of req) data += chunk;
    const body = data ? JSON.parse(data) : null;
    calls.push({ path: req.url, body });
    const result = replies[req.url];
    res.setHeader("Content-Type", "application/json");
    if (typeof result === "function") result(res, body);
    else res.end(JSON.stringify(result));
  });
  await listen(t, server);
  const provider = createOllama((options, callback) => {
    assert.equal(options.hostname, "127.0.0.1");
    assert.equal(options.port, 11434);
    assert.equal(options.agent, false);
    return http.request({ ...options, port: server.address().port }, callback);
  });
  return { calls, replies, info, tag, provider, ai: createLocalAI(provider, { memory }) };
}

test("Ollama discovery excludes cloud aliases, unverified weights and embedding models, and never pulls", async t => {
  const { ai, calls, replies, info, tag } = await runtime(t);
  replies["/api/tags"].models.push(tag("big:cloud"), tag("big:7b-cloud"), { ...tag("alias"), remote_host: "remote" },
    tag("hidden"), tag("embed"), tag("unverified"));
  replies["/api/show"] = (res, { model }) => res.end(JSON.stringify({
    hidden: { ...info, remote_model: "hidden" }, embed: { ...info, capabilities: ["embedding"] }, unverified: {},
  }[model] ?? info));
  const status = await ai.status();
  assert.equal(status.automatic, small.id);
  assert.equal(status.models.filter(m => m.reason).length, 6);
  assert.deepEqual(calls.filter(c => c.path === "/api/show").map(c => c.body.model), [small.id, "hidden", "embed", "unverified"]);
  await assert.rejects(ai.test("hidden"), { code: "unsuitable" });
  await assert.rejects(ai.test("missing"), { code: "missing" });
  assert.equal((await ai.test()).verified, true);
  const generated = calls.filter(c => c.path === "/api/generate");
  assert.equal(generated.length, 1);
  const body = generated[0].body;
  assert.equal(body.stream, false);
  assert.equal(body.keep_alive, 0);
  assert.equal(body.model, small.id);
  assert.equal(body.format.additionalProperties, false);
  assert.deepEqual(body.options, { temperature: 0, num_ctx: 2048, num_predict: 128 });
  assert.ok(calls.every(c => Object.hasOwn(replies, c.path)));
});

test("Ollama rejects redirects, oversized responses, malformed data and incomplete or mismatched generations", async t => {
  const { ai, replies, calls } = await runtime(t);
  const complete = replies["/api/generate"];
  for (const invalid of [
    { ...complete, done: false }, { ...complete, done_reason: "length" }, { ...complete, model: "other" },
    { ...complete, remote_host: "remote" }, { ...complete, error: "private prompt" },
    res => res.writeHead(302, { Location: "/other" }).end(), res => res.end("{"),
    res => res.end(Buffer.from([255])), res => { res.write(" ".repeat(65537)); res.end(); },
  ]) {
    replies["/api/generate"] = invalid;
    await assert.rejects(ai.test(), { code: "response" });
  }
  assert.ok(calls.every(c => c.path !== "/other"));
  replies["/api/generate"] = res => res.writeHead(404).end();
  await assert.rejects(ai.test(), { code: "missing" });
});

test("a stalled response body times out and frees the inference slot", { timeout: 5000 }, async t => {
  const { provider, replies } = await runtime(t);
  const ai = createLocalAI(provider, { memory, inferenceMs: 100 });
  replies["/api/generate"] = res => res.write("{");
  await assert.rejects(ai.test(), { code: "timeout" });
  assert.equal((await ai.status()).busy, false);
});
