const VALID_STATES = new Set(["ATIVO", "INATIVO"]);
const VALID_ENROLMENT_STATES = new Set(["ATIVA", "CONCLUIDA", "CANCELADA", "SUSPENSA"]);
const MAX_BIGINT = 9_223_372_036_854_775_807n;

function invalid(message) {
  const error = new Error(message);
  error.statusCode = 400;
  error.code = "VALIDATION_ERROR";
  return error;
}

function parseId(value, label = "id") {
  const candidate = String(value ?? "");
  if (!/^[1-9]\d{0,18}$/.test(candidate) || BigInt(candidate) > MAX_BIGINT) {
    throw invalid(`${label} must be a positive integer`);
  }
  return candidate;
}

function parseDate(value, field) {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw invalid(`${field} must use YYYY-MM-DD`);
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw invalid(`${field} is not a valid date`);
  return value;
}

function validateListQuery(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const pageSize = query.pageSize === undefined ? 10 : Number(query.pageSize);
  if (!Number.isInteger(page) || page < 1 || page > 1_000_000) throw invalid("page must be a positive integer");
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw invalid("pageSize must be between 1 and 100");

  const search = typeof query.q === "string" ? query.q.trim() : "";
  if (search.length > 100) throw invalid("q must not exceed 100 characters");

  let courseId;
  if (query.courseId !== undefined && query.courseId !== "") courseId = parseId(query.courseId, "courseId");
  let state;
  if (query.estado !== undefined && query.estado !== "") {
    state = String(query.estado).toUpperCase();
    if (!VALID_STATES.has(state)) throw invalid("estado must be ATIVO or INATIVO");
  }

  return { page, pageSize, search, courseId, state };
}

function validateTurmaInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid("A JSON object is required");
  const result = {};
  const has = (field) => Object.hasOwn(body, field);

  if (!partial || has("id_curso")) result.id_curso = parseId(body.id_curso, "id_curso");
  if (!partial || has("codigo")) {
    if (typeof body.codigo !== "string" || !body.codigo.trim() || body.codigo.trim().length > 50) throw invalid("codigo is required and must not exceed 50 characters");
    result.codigo = body.codigo.trim();
  }
  if (!partial || has("ano")) {
    const year = Number(body.ano);
    if (!Number.isInteger(year) || year < 2000 || year > 2200) throw invalid("ano must be between 2000 and 2200");
    result.ano = year;
  }
  if (has("turno") || !partial) {
    if (body.turno !== undefined && body.turno !== null && (typeof body.turno !== "string" || body.turno.trim().length > 60)) throw invalid("turno must be a string of at most 60 characters");
    result.turno = body.turno == null || body.turno === "" ? null : body.turno.trim();
  }
  if (has("data_inicio") || !partial) result.data_inicio = parseDate(body.data_inicio, "data_inicio");
  if (has("data_fim") || !partial) result.data_fim = parseDate(body.data_fim, "data_fim");
  if (has("estado") || !partial) {
    const state = String(body.estado ?? "ATIVO").toUpperCase();
    if (!VALID_STATES.has(state)) throw invalid("estado must be ATIVO or INATIVO");
    result.estado = state;
  }

  if (result.data_inicio && result.data_fim && result.data_fim < result.data_inicio) {
    throw invalid("data_fim must be on or after data_inicio");
  }
  if (partial && Object.keys(result).length === 0) throw invalid("At least one field must be supplied");
  return result;
}

function validateMatriculaInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid("A JSON object is required");
  const result = {};
  if (!partial || Object.hasOwn(body, "id_formando")) result.id_formando = parseId(body.id_formando, "id_formando");
  if (Object.hasOwn(body, "data_matricula")) result.data_matricula = parseDate(body.data_matricula, "data_matricula");
  if (!partial || Object.hasOwn(body, "estado")) {
    const state = String(body.estado ?? "ATIVA").toUpperCase();
    if (!VALID_ENROLMENT_STATES.has(state)) throw invalid("estado must be ATIVA, CONCLUIDA, CANCELADA or SUSPENSA");
    result.estado = state;
  }
  if (partial && Object.keys(result).length === 0) throw invalid("At least one field must be supplied");
  return result;
}

module.exports = { parseId, validateListQuery, validateMatriculaInput, validateTurmaInput };
