const test = require("node:test");
const assert = require("node:assert/strict");
const { createTurmasService } = require("../backend/services/turmas.service");
const { parseId, validateListQuery, validateMatriculaInput, validateTurmaInput } = require("../backend/validators/turmas.validator");

test("turma list parameters are validated and normalized", () => {
  assert.deepEqual(validateListQuery({ q: " TI-26 ", courseId: "17", estado: "ativo", page: "2", pageSize: "25" }), {
    page: 2, pageSize: 25, search: "TI-26", courseId: "17", state: "ATIVO",
  });
  assert.throws(() => validateListQuery({ pageSize: "101" }), { statusCode: 400 });
  assert.throws(() => validateListQuery({ estado: "PLANEADA" }), { statusCode: 400 });
});

test("turma create/update validation follows schema states and date rules", () => {
  const create = validateTurmaInput({ id_curso: "2", codigo: "TI-26A", ano: 2026, turno: "Manhã", data_inicio: "2026-02-01", data_fim: "2026-12-01" });
  assert.deepEqual(create, { id_curso: "2", codigo: "TI-26A", ano: 2026, turno: "Manhã", data_inicio: "2026-02-01", data_fim: "2026-12-01", estado: "ATIVO" });
  assert.deepEqual(validateTurmaInput({ estado: "INATIVO" }, { partial: true }), { estado: "INATIVO" });
  assert.throws(() => validateTurmaInput({ id_curso: "2", codigo: "TI", ano: 2026, data_inicio: "2026-12-01", data_fim: "2026-01-01" }), { statusCode: 400 });
  assert.throws(() => validateTurmaInput({ id_curso: "2", codigo: "TI", ano: 2026, estado: "PLANEADA" }), { statusCode: 400 });
});

test("IDs are constrained to positive PostgreSQL bigint values", () => {
  assert.equal(parseId("9223372036854775807"), "9223372036854775807");
  assert.throws(() => parseId("9223372036854775808"), { statusCode: 400 });
  assert.throws(() => parseId("0"), { statusCode: 400 });
});

test("matricula input accepts only existing enum values", () => {
  assert.deepEqual(validateMatriculaInput({ id_formando: "9" }), { id_formando: "9", estado: "ATIVA" });
  assert.deepEqual(validateMatriculaInput({ estado: "SUSPENSA" }, { partial: true }), { estado: "SUSPENSA" });
  assert.throws(() => validateMatriculaInput({ id_formando: "9", estado: "ATIVO" }), { statusCode: 400 });
});

test("turma listing uses parameters for search and pagination", async () => {
  const calls = [];
  const pool = { async query(sql, values) {
    calls.push({ sql, values });
    return calls.length === 1 ? { rows: [{ total: 12 }] } : { rows: [{ id_turma: "8", codigo: "TI-26A" }] };
  } };
  const service = createTurmasService(pool);
  const result = await service.list({ page: 2, pageSize: 5, search: "TI", courseId: "4", state: "ATIVO" });

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].values, ["%TI%", "4", "ATIVO"]);
  assert.match(calls[1].sql, /LIMIT \$4 OFFSET \$5/);
  assert.deepEqual(calls[1].values, ["%TI%", "4", "ATIVO", 5, 5]);
  assert.deepEqual(result.pagination, { page: 2, pageSize: 5, total: 12, totalPages: 3 });
});

test("turma create uses identity-generated primary key and parameterized values", async () => {
  let call;
  const service = createTurmasService({ async query(sql, values) { call = { sql, values }; return { rows: [{ id_turma: "11", codigo: "TI-26A" }] }; } });
  const input = { id_curso: "4", codigo: "TI-26A", ano: 2026, turno: null, data_inicio: null, data_fim: null, estado: "ATIVO" };
  const result = await service.create(input);

  assert.equal(result.id_turma, "11");
  assert.match(call.sql, /INSERT INTO public\.turmas/);
  const insertedColumns = call.sql.match(/INSERT INTO public\.turmas \(([^)]+)\)/)?.[1] || "";
  assert.doesNotMatch(insertedColumns, /\bid_turma\b/);
  assert.deepEqual(call.values, ["4", "TI-26A", 2026, null, null, null, "ATIVO"]);
});
