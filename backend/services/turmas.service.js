const pool = require("../config/database");

const SELECT_TURMA = `
  SELECT t.id_turma, t.id_curso, t.codigo, t.ano, t.turno, t.data_inicio, t.data_fim, t.estado,
         c.nome AS curso,
         (SELECT COUNT(*)::int FROM public.matriculas m
          WHERE m.id_turma = t.id_turma AND m.estado = 'ATIVA') AS matriculas_ativas,
         COALESCE((
           SELECT ARRAY_AGG(DISTINCT u.nome ORDER BY u.nome)
           FROM public.horarios h
           JOIN public.formadores f ON f.id_formador = h.id_formador
           JOIN public.utilizadores u ON u.id_utilizador = f.id_utilizador
           WHERE h.id_turma = t.id_turma AND h.estado = 'ATIVO'
         ), ARRAY[]::varchar[]) AS formadores
  FROM public.turmas t
  JOIN public.cursos c ON c.id_curso = t.id_curso`;

function createTurmasService(database = pool) {
  return {
    async list({ page, pageSize, search, courseId, state }) {
      const filters = [];
      const values = [];
      if (search) {
        values.push(`%${search}%`);
        filters.push(`(t.codigo ILIKE $${values.length} OR c.nome ILIKE $${values.length})`);
      }
      if (courseId) {
        values.push(courseId);
        filters.push(`t.id_curso = $${values.length}`);
      }
      if (state) {
        values.push(state);
        filters.push(`t.estado = $${values.length}`);
      }
      const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
      const count = await database.query(
        `SELECT COUNT(*)::int AS total FROM public.turmas t JOIN public.cursos c ON c.id_curso = t.id_curso ${where}`,
        values,
      );
      const total = count.rows[0].total;
      const limitIndex = values.length + 1;
      const offsetIndex = values.length + 2;
      const offset = (page - 1) * pageSize;
      const rows = await database.query(
        `${SELECT_TURMA} ${where} ORDER BY t.ano DESC, t.codigo ASC LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
        [...values, pageSize, offset],
      );
      return { data: rows.rows, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
    },

    async getById(id) {
      const result = await database.query(`${SELECT_TURMA} WHERE t.id_turma = $1 LIMIT 1`, [id]);
      return result.rows[0] || null;
    },

    async options() {
      const [courses, states] = await Promise.all([
        database.query(`SELECT id_curso, nome, estado FROM public.cursos ORDER BY nome ASC`),
        database.query(`SELECT unnest(enum_range(NULL::public.estado_registo))::text AS estado`),
      ]);
      return { cursos: courses.rows, estados: states.rows.map((row) => row.estado) };
    },

    async indicators() {
      const result = await database.query(`
        SELECT
          (SELECT COUNT(*)::int FROM public.turmas WHERE estado = 'ATIVO') AS turmas_ativas,
          (SELECT COUNT(*)::int FROM public.matriculas WHERE estado = 'ATIVA') AS matriculas_ativas`);
      return { ...result.rows[0], capacidade_registada: false, vagas_disponiveis: null };
    },

    async students(turmaId) {
      const result = await database.query(
        `SELECT m.id_matricula, m.id_formando, m.data_matricula, m.estado,
                f.numero_processo, u.nome
         FROM public.matriculas m
         JOIN public.formandos f ON f.id_formando = m.id_formando
         JOIN public.utilizadores u ON u.id_utilizador = f.id_utilizador
         WHERE m.id_turma = $1
         ORDER BY CASE WHEN m.estado = 'ATIVA' THEN 0 ELSE 1 END, u.nome ASC`,
        [turmaId],
      );
      return result.rows;
    },

    async availableStudents(turmaId) {
      const result = await database.query(
        `SELECT f.id_formando, f.numero_processo, u.nome
         FROM public.formandos f
         JOIN public.utilizadores u ON u.id_utilizador = f.id_utilizador
         WHERE u.estado = 'ATIVO' AND NOT EXISTS (
           SELECT 1 FROM public.matriculas m
           WHERE m.id_turma = $1 AND m.id_formando = f.id_formando
         )
         ORDER BY u.nome ASC`,
        [turmaId],
      );
      return result.rows;
    },

    async enrol(turmaId, input) {
      const result = await database.query(
        `INSERT INTO public.matriculas (id_formando, id_turma, data_matricula, estado)
         VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4)
         RETURNING id_matricula, id_formando, id_turma, data_matricula, estado`,
        [input.id_formando, turmaId, input.data_matricula ?? null, input.estado],
      );
      return result.rows[0];
    },

    async updateEnrolment(turmaId, formandoId, state) {
      const result = await database.query(
        `UPDATE public.matriculas SET estado = $1, updated_at = NOW()
         WHERE id_turma = $2 AND id_formando = $3
         RETURNING id_matricula, id_formando, id_turma, data_matricula, estado`,
        [state, turmaId, formandoId],
      );
      return result.rows[0] || null;
    },

    async create(input) {
      const result = await database.query(
        `INSERT INTO public.turmas (id_curso, codigo, ano, turno, data_inicio, data_fim, estado)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id_turma, id_curso, codigo, ano, turno, data_inicio, data_fim, estado`,
        [input.id_curso, input.codigo, input.ano, input.turno, input.data_inicio, input.data_fim, input.estado],
      );
      return result.rows[0];
    },

    async update(id, input) {
      const columns = {
        id_curso: "id_curso",
        codigo: "codigo",
        ano: "ano",
        turno: "turno",
        data_inicio: "data_inicio",
        data_fim: "data_fim",
        estado: "estado",
      };
      const values = [];
      const assignments = [];
      for (const [field, column] of Object.entries(columns)) {
        if (!Object.hasOwn(input, field)) continue;
        values.push(input[field]);
        assignments.push(`${column} = $${values.length}`);
      }
      assignments.push("updated_at = NOW()");
      values.push(id);
      const result = await database.query(
        `UPDATE public.turmas SET ${assignments.join(", ")} WHERE id_turma = $${values.length}
         RETURNING id_turma, id_curso, codigo, ano, turno, data_inicio, data_fim, estado`,
        values,
      );
      return result.rows[0] || null;
    },
  };
}

module.exports = { createTurmasService };
