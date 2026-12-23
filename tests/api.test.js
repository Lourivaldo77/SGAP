const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const clientSource = fs.readFileSync(path.resolve(__dirname, "../src/services/api.js"), "utf8");

function createClient(fetchImplementation, options = {}) {
  const window = {
    location: {
      hostname: options.hostname || "localhost",
      origin: options.origin || "http://localhost:5500",
      href: options.href || "http://localhost:5500/pages/gestao-turmas.html",
    },
    document: {
      querySelector: () => options.meta ? { content: options.meta } : null,
    },
    SGAP_API_BASE_URL: options.configuredBase,
    fetch: fetchImplementation,
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(clientSource, {
    window,
    URL,
    Headers,
    AbortController,
  });
  return window.SGAPApi;
}

test("GET serializes search and pagination parameters and decodes JSON", async () => {
  let requestUrl;
  const api = createClient(async (url) => {
    requestUrl = new URL(url);
    return new Response(JSON.stringify({ data: [{ id_turma: 3 }] }), {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  });

  const result = await api.get("turmas", { params: { q: "TI 26", page: 2, ignored: "" } });
  assert.equal(requestUrl.pathname, "/api/turmas");
  assert.equal(requestUrl.searchParams.get("q"), "TI 26");
  assert.equal(requestUrl.searchParams.get("page"), "2");
  assert.equal(requestUrl.searchParams.has("ignored"), false);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), { data: [{ id_turma: 3 }] });
});

test("write methods send JSON and include same-site session cookies", async () => {
  const requests = [];
  const api = createClient(async (_url, options) => {
    requests.push(options);
    return new Response(null, { status: 204 });
  });
  const body = { codigo: "TI-26A", ano: 2026 };

  assert.equal(await api.post("turmas", body), null);
  assert.equal(await api.put("turmas/5", body), null);
  assert.equal(await api.patch("turmas/5", { estado: "INATIVO" }), null);
  assert.equal(await api.delete("turmas/5"), null);
  assert.deepEqual(requests.map((request) => request.method), ["POST", "PUT", "PATCH", "DELETE"]);
  assert.equal(requests[0].headers.get("content-type"), "application/json");
  assert.equal(requests[0].body, JSON.stringify(body));
  assert.ok(requests.every((request) => request.credentials === "include"));
});

test("HTTP error response is represented as ApiError", async () => {
  const api = createClient(async () => new Response(JSON.stringify({ error: "Forbidden", code: "FORBIDDEN" }), {
    status: 403,
    headers: { "content-type": "application/json" },
  }));

  await assert.rejects(api.get("turmas"), (error) => error.status === 403 && error.code === "FORBIDDEN" && error.message === "Forbidden");
});

test("invalid JSON and non-JSON success responses are rejected", async () => {
  const invalidJsonApi = createClient(async () => new Response("{", {
    status: 200,
    headers: { "content-type": "application/json" },
  }));
  const htmlApi = createClient(async () => new Response("<html></html>", { status: 200 }));

  await assert.rejects(invalidJsonApi.get("turmas"), (error) => error.code === "INVALID_JSON");
  await assert.rejects(htmlApi.get("turmas"), (error) => error.code === "INVALID_RESPONSE");
});

test("network errors and timeouts have distinct error codes", async () => {
  const networkApi = createClient(async () => { throw new Error("socket details omitted"); });
  const timeoutApi = createClient((_url, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true });
  }));

  await assert.rejects(networkApi.get("turmas"), (error) => error.code === "NETWORK_ERROR");
  await assert.rejects(timeoutApi.get("turmas", { timeoutMs: 1 }), (error) => error.code === "TIMEOUT");
});

test("runtime and meta configuration override the API base URL", () => {
  const runtimeApi = createClient(async () => new Response(null, { status: 204 }), { configuredBase: "https://api.example.test/v1/" });
  const metaApi = createClient(async () => new Response(null, { status: 204 }), { meta: "https://meta.example.test/api" });

  assert.equal(runtimeApi.baseUrl, "https://api.example.test/v1");
  assert.equal(metaApi.baseUrl, "https://meta.example.test/api");
});

test("development API base preserves the local frontend host and production defaults to same origin", () => {
  const localApi = createClient(async () => new Response(null, { status: 204 }), {
    hostname: "127.0.0.1",
    origin: "http://127.0.0.1:5500",
  });
  const productionApi = createClient(async () => new Response(null, { status: 204 }), {
    hostname: "sgap.example.test",
    origin: "https://sgap.example.test",
    href: "https://sgap.example.test/pages/gestao-turmas.html",
  });

  assert.equal(localApi.baseUrl, "http://127.0.0.1:3000/api");
  assert.equal(productionApi.baseUrl, "https://sgap.example.test/api");
});
