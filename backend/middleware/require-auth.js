const pool = require("../config/database");
const { COOKIE_NAME, createAuthService } = require("../services/auth.service");

const authService = createAuthService(pool);

function readCookie(request, name) {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return null;

  for (const item of cookieHeader.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    if (item.slice(0, separator).trim() === name) return item.slice(separator + 1).trim();
  }

  return null;
}

function createAuthMiddleware(service) {
  async function requireSession(request, response, next) {
    const token = readCookie(request, COOKIE_NAME);
    if (!token) return response.status(401).json({ error: "Authentication required", code: "AUTH_REQUIRED" });

    try {
      const session = await service.findSession(token);
      if (!session) return response.status(401).json({ error: "Session is invalid or expired", code: "SESSION_INVALID" });
      request.auth = { sessionId: session.id, token };
      request.user = session.user;
      return next();
    } catch (error) {
      return next(error);
    }
  }

  function requirePermission(permissionCode) {
    return (request, response, next) => {
      if (!request.user?.permissoes?.includes(permissionCode)) {
        return response.status(403).json({ error: "Permission denied", code: "PERMISSION_DENIED" });
      }
      return next();
    };
  }

  return { requireSession, requirePermission };
}

const middleware = createAuthMiddleware(authService);
module.exports = { createAuthMiddleware, readCookie, requireSession: middleware.requireSession, requirePermission: middleware.requirePermission };
