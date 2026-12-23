const { createTurmasService } = require("../services/turmas.service");
const { parseId, validateListQuery, validateMatriculaInput, validateTurmaInput } = require("../validators/turmas.validator");

const service = createTurmasService();

function mapDatabaseError(error) {
  if (error.code === "23505") {
    error.statusCode = 409;
    error.message = error.constraint === "matriculas_id_formando_id_turma_key"
      ? "Este formando já tem uma matrícula registada nesta turma."
      : "Uma turma com este código já existe.";
  } else if (error.code === "23503") {
    error.statusCode = 409;
    error.message = error.constraint === "matriculas_id_formando_fkey"
      ? "O formando indicado não existe."
      : error.constraint === "matriculas_id_turma_fkey"
        ? "A turma indicada não existe."
        : "O curso indicado não existe ou está protegido por relações existentes.";
  } else if (error.code === "23514" || error.code === "22P02") {
    error.statusCode = 400;
    error.message = "Os dados da turma não respeitam as regras do esquema.";
  }
  return error;
}

function handleDatabaseError(error, next) {
  return next(mapDatabaseError(error));
}

const controller = {
  async list(request, response, next) {
    try {
      const filters = validateListQuery(request.query);
      response.status(200).json(await service.list(filters));
    } catch (error) { handleDatabaseError(error, next); }
  },

  async get(request, response, next) {
    try {
      const id = parseId(request.params.id, "id_turma");
      const turma = await service.getById(id);
      if (!turma) return response.status(404).json({ error: "Turma not found", code: "TURMA_NOT_FOUND" });
      return response.status(200).json({ data: turma });
    } catch (error) { return handleDatabaseError(error, next); }
  },

  async options(_request, response, next) {
    try { return response.status(200).json(await service.options()); }
    catch (error) { return handleDatabaseError(error, next); }
  },

  async indicators(_request, response, next) {
    try { return response.status(200).json(await service.indicators()); }
    catch (error) { return handleDatabaseError(error, next); }
  },

  async students(request, response, next) {
    try {
      const id = parseId(request.params.id, "id_turma");
      if (!await service.getById(id)) return response.status(404).json({ error: "Turma not found", code: "TURMA_NOT_FOUND" });
      return response.status(200).json({ data: await service.students(id) });
    } catch (error) { return handleDatabaseError(error, next); }
  },

  async availableStudents(request, response, next) {
    try {
      const id = parseId(request.params.id, "id_turma");
      if (!await service.getById(id)) return response.status(404).json({ error: "Turma not found", code: "TURMA_NOT_FOUND" });
      return response.status(200).json({ data: await service.availableStudents(id) });
    } catch (error) { return handleDatabaseError(error, next); }
  },

  async enrolStudent(request, response, next) {
    try {
      const id = parseId(request.params.id, "id_turma");
      if (!await service.getById(id)) return response.status(404).json({ error: "Turma not found", code: "TURMA_NOT_FOUND" });
      const input = validateMatriculaInput(request.body);
      return response.status(201).json({ data: await service.enrol(id, input) });
    } catch (error) { return handleDatabaseError(error, next); }
  },

  async updateEnrolment(request, response, next) {
    try {
      const id = parseId(request.params.id, "id_turma");
      const formingId = parseId(request.params.id_formando, "id_formando");
      const input = validateMatriculaInput(request.body, { partial: true });
      if (input.id_formando) throw Object.assign(new Error("id_formando cannot be changed"), { statusCode: 400 });
      if (input.data_matricula) throw Object.assign(new Error("data_matricula cannot be changed"), { statusCode: 400 });
      if (!input.estado) throw Object.assign(new Error("estado is required"), { statusCode: 400 });
      const enrolment = await service.updateEnrolment(id, formingId, input.estado);
      if (!enrolment) return response.status(404).json({ error: "Enrolment not found", code: "MATRICULA_NOT_FOUND" });
      return response.status(200).json({ data: enrolment });
    } catch (error) { return handleDatabaseError(error, next); }
  },

  async create(request, response, next) {
    try {
      const input = validateTurmaInput(request.body);
      const turma = await service.create(input);
      return response.status(201).json({ data: turma });
    } catch (error) { return handleDatabaseError(error, next); }
  },

  async replace(request, response, next) {
    try {
      const id = parseId(request.params.id, "id_turma");
      const input = validateTurmaInput(request.body);
      const turma = await service.update(id, input);
      if (!turma) return response.status(404).json({ error: "Turma not found", code: "TURMA_NOT_FOUND" });
      return response.status(200).json({ data: turma });
    } catch (error) { return handleDatabaseError(error, next); }
  },

  async patch(request, response, next) {
    try {
      const id = parseId(request.params.id, "id_turma");
      const input = validateTurmaInput(request.body, { partial: true });
      const turma = await service.update(id, input);
      if (!turma) return response.status(404).json({ error: "Turma not found", code: "TURMA_NOT_FOUND" });
      return response.status(200).json({ data: turma });
    } catch (error) { return handleDatabaseError(error, next); }
  },
};

module.exports = controller;
