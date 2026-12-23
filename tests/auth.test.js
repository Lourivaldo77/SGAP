const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const { createAuthService, hashToken } = require("../backend/services/auth.service");

test("login verifies bcrypt and stores only a token hash in a mocked session insert", async () => {
  const passwordHash = await bcrypt.hash("test-only-password", 4);
  const calls = [];
  const pool = { async query(sql, values) {
    calls.push({ sql, values });
    if (calls.length === 1) return { rows: [{ id_utilizador: "5", nome: "Teste Local", email: "teste@example.invalid", password_hash: passwordHash, perfil: "ADMINISTRADOR", permissoes: ["TURMAS_GERIR"] }] };
    return { rows: [] };
  } };
  const service = createAuthService(pool);
  const result = await service.login("teste@example.invalid", "test-only-password", { ip: "127.0.0.1", userAgent: "node test" });

  assert.ok(result.token);
  assert.equal(result.user.id, "5");
  assert.deepEqual(result.user.permissoes, ["TURMAS_GERIR"]);
  assert.equal(Object.hasOwn(result.user, "password_hash"), false);
  assert.match(calls[1].sql, /INSERT INTO public\.sessoes/);
  assert.equal(calls[1].values[1], hashToken(result.token));
  assert.equal(calls[1].values[1].length, 64);
});

test("invalid credentials create no session", async () => {
  let sessionInsertCalled = false;
  const pool = { async query(sql) {
    if (/INSERT INTO public\.sessoes/.test(sql)) sessionInsertCalled = true;
    return { rows: [{ id_utilizador: "5", password_hash: await bcrypt.hash("other-password", 4), perfil: "ADMINISTRADOR", permissoes: [] }] };
  } };
  const service = createAuthService(pool);
  assert.equal(await service.login("x@example.invalid", "wrong-password", {}), null);
  assert.equal(sessionInsertCalled, false);
});

test("session lookup and revocation use parameterized token hashes", async () => {
  const calls = [];
  const pool = { async query(sql, values) {
    calls.push({ sql, values });
    return calls.length === 1
      ? { rows: [{ id_sessao: "00000000-0000-4000-8000-000000000001", id_utilizador: "5", nome: "Teste Local", email: "teste@example.invalid", perfil: "ADMINISTRADOR", permissoes: ["TURMAS_GERIR"] }] }
      : { rows: [] };
  } };
  const service = createAuthService(pool);
  const session = await service.findSession("opaque-token");
  await service.revokeSession("opaque-token");
  assert.equal(session.user.perfil, "ADMINISTRADOR");
  assert.equal(calls[0].values[0], hashToken("opaque-token"));
  assert.match(calls[1].sql, /UPDATE public\.sessoes SET revogada_em = NOW\(\)/);
  assert.equal(calls[1].values[0], hashToken("opaque-token"));
});
