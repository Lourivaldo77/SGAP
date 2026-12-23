const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");
const turmasRoutes = require("./routes/turmas.routes");
const { notFoundHandler, errorHandler } = require("./middleware/error-handler");

const app = express();

app.disable("x-powered-by");
app.use(helmet());
const configuredOrigins = (process.env.CORS_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean);
const developmentOrigins = ["http://localhost:5500", "http://127.0.0.1:5500"];
const allowedOrigins = new Set(configuredOrigins.length ? configuredOrigins : process.env.NODE_ENV === "production" ? [] : developmentOrigins);
if (allowedOrigins.size > 0) {
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  }));
}
app.use(express.json({ limit: "1mb" }));

app.use("/api", healthRoutes);
app.use("/api", authRoutes);
app.use("/api", turmasRoutes);
app.use("/api", notFoundHandler);
app.use(errorHandler);

module.exports = app;
