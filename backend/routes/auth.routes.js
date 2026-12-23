const express = require("express");
const { rateLimit } = require("express-rate-limit");
const pool = require("../config/database");
const { COOKIE_NAME, SESSION_LIFETIME_MS, createAuthService } = require("../services/auth.service");
const { readCookie, requireSession } = require("../middleware/require-auth");

const router = express.Router();
const authService = createAuthService(pool);
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many login attempts", code: "LOGIN_RATE_LIMITED" },
});

function cookieOptions(request) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || request.secure,
    sameSite: "strict",
    path: "/",
  };
}

router.post("/auth/session", loginLimiter, async (request, response) => {
  const email = typeof request.body?.email === "string" ? request.body.email.trim() : "";
  const password = typeof request.body?.password === "string" ? request.body.password : "";
  if (!email || email.length > 254 || !password || password.length > 256) {
    return response.status(400).json({ error: "Email and password are required", code: "INVALID_CREDENTIALS_INPUT" });
  }

  try {
    const session = await authService.login(email, password, {
      ip: request.ip,
      userAgent: String(request.get("user-agent") || "").slice(0, 500) || null,
    });
    if (!session) return response.status(401).json({ error: "Invalid email or password", code: "INVALID_CREDENTIALS" });

    response.cookie(COOKIE_NAME, session.token, { ...cookieOptions(request), maxAge: SESSION_LIFETIME_MS });
    return response.status(200).json({ user: session.user, expiresAt: session.expiresAt.toISOString() });
  } catch (error) {
    return response.status(500).json({ error: "Unable to create session", code: "SESSION_CREATE_FAILED" });
  }
});

router.get("/auth/session", requireSession, (request, response) => {
  response.status(200).json({ user: request.user });
});

router.delete("/auth/session", async (request, response, next) => {
  const token = readCookie(request, COOKIE_NAME);
  if (token) {
    try {
      await authService.revokeSession(token);
    } catch (error) {
      return next(error);
    }
  }
  response.clearCookie(COOKIE_NAME, cookieOptions(request));
  return response.status(204).end();
});

module.exports = router;
