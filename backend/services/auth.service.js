const { createHash, randomBytes } = require("node:crypto");
const bcrypt = require("bcryptjs");

const SESSION_LIFETIME_MS = 8 * 60 * 60 * 1000;
const COOKIE_NAME = "sgap_session";

function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function publicUser(row) {
  return {
    id: String(row.id_utilizador),
    nome: row.nome,
    email: row.email,
    perfil: row.perfil,
    permissoes: row.permissoes || [],
  };
}

function createAuthService(pool) {
  return {
    async login(email, password, requestMeta) {
      const result = await pool.query(
        `SELECT u.id_utilizador, u.nome, u.email, u.password_hash, p.nome AS perfil,
                ARRAY(
                  SELECT pe.codigo
                  FROM public.perfil_permissoes pp
                  JOIN public.permissoes pe ON pe.id_permissao = pp.id_permissao
                  WHERE pp.id_perfil = u.id_perfil
                  ORDER BY pe.codigo
                ) AS permissoes
         FROM public.utilizadores u
         JOIN public.perfis p ON p.id_perfil = u.id_perfil
         WHERE LOWER(u.email) = LOWER($1) AND u.estado = 'ATIVO'
         LIMIT 1`,
        [email],
      );

      const user = result.rows[0];
      let passwordMatches = false;
      if (user && !bcrypt.truncates(password)) {
        try {
          passwordMatches = await bcrypt.compare(password, user.password_hash);
        } catch {
          passwordMatches = false;
        }
      }

      if (!passwordMatches) return null;

      const token = randomBytes(32).toString("base64url");
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
      await pool.query(
        `INSERT INTO public.sessoes
          (id_utilizador, refresh_token_hash, ip_address, user_agent, expira_em)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id_utilizador, tokenHash, requestMeta.ip || null, requestMeta.userAgent || null, expiresAt],
      );

      return { token, expiresAt, user: publicUser(user) };
    },

    async findSession(token) {
      const result = await pool.query(
        `SELECT s.id_sessao, s.id_utilizador, u.nome, u.email, p.nome AS perfil,
                ARRAY(
                  SELECT pe.codigo
                  FROM public.perfil_permissoes pp
                  JOIN public.permissoes pe ON pe.id_permissao = pp.id_permissao
                  WHERE pp.id_perfil = u.id_perfil
                  ORDER BY pe.codigo
                ) AS permissoes
         FROM public.sessoes s
         JOIN public.utilizadores u ON u.id_utilizador = s.id_utilizador
         JOIN public.perfis p ON p.id_perfil = u.id_perfil
         WHERE s.refresh_token_hash = $1
           AND s.revogada_em IS NULL
           AND s.expira_em > NOW()
           AND u.estado = 'ATIVO'
         LIMIT 1`,
        [hashToken(token)],
      );

      const row = result.rows[0];
      return row ? { id: String(row.id_sessao), user: publicUser(row) } : null;
    },

    async revokeSession(token) {
      await pool.query(
        `UPDATE public.sessoes SET revogada_em = NOW()
         WHERE refresh_token_hash = $1 AND revogada_em IS NULL`,
        [hashToken(token)],
      );
    },
  };
}

module.exports = { COOKIE_NAME, SESSION_LIFETIME_MS, createAuthService, hashToken };
