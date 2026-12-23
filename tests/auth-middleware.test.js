const test = require("node:test");
const assert = require("node:assert/strict");
const { createAuthMiddleware, readCookie } = require("../backend/middleware/require-auth");

function responseRecorder() {
  return {
    statusCode: null,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
  };
}

test("cookie parser returns only the named cookie", () => {
  assert.equal(readCookie({ headers: { cookie: "other=x; sgap_session=opaque-token; last=y" } }, "sgap_session"), "opaque-token");
  assert.equal(readCookie({ headers: {} }, "sgap_session"), null);
});

test("session guard rejects missing and invalid cookies", async () => {
  const auth = createAuthMiddleware({ async findSession() { return null; } });
  const missingResponse = responseRecorder();
  await auth.requireSession({ headers: {} }, missingResponse, () => assert.fail("next should not run"));
  assert.equal(missingResponse.statusCode, 401);
  assert.equal(missingResponse.payload.code, "AUTH_REQUIRED");

  const invalidResponse = responseRecorder();
  await auth.requireSession({ headers: { cookie: "sgap_session=expired" } }, invalidResponse, () => assert.fail("next should not run"));
  assert.equal(invalidResponse.statusCode, 401);
  assert.equal(invalidResponse.payload.code, "SESSION_INVALID");
});

test("session guard attaches the server-verified user and permission guard checks database permissions", async () => {
  const auth = createAuthMiddleware({ async findSession(token) {
    assert.equal(token, "valid-session");
    return { id: "session-id", user: { id: "12", nome: "Administrador", permissoes: ["TURMAS_GERIR"] } };
  } });
  const request = { headers: { cookie: "sgap_session=valid-session" } };
  let passed = false;
  await auth.requireSession(request, responseRecorder(), () => { passed = true; });
  assert.equal(passed, true);
  assert.equal(request.auth.sessionId, "session-id");
  assert.equal(request.user.permissoes[0], "TURMAS_GERIR");

  const permitted = responseRecorder();
  auth.requirePermission("TURMAS_GERIR")(request, permitted, () => { passed = true; });
  assert.equal(permitted.statusCode, null);

  const denied = responseRecorder();
  auth.requirePermission("UTILIZADORES_GERIR")({ user: request.user }, denied, () => assert.fail("next should not run"));
  assert.equal(denied.statusCode, 403);
});
