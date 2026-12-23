require("dotenv").config({ quiet: true });

const app = require("./app");
const pool = require("./config/database");

const port = Number(process.env.PORT || 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port number");
}

const server = app.listen(port, () => {
  console.log(`SGAP API listening on port ${port}`);
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; closing HTTP server and PostgreSQL pool`);

  const forceCloseTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out");
    process.exit(1);
  }, 10_000);
  forceCloseTimer.unref();

  server.close(async (error) => {
    try {
      await pool.end();
    } catch {
      console.error("Error while closing PostgreSQL pool");
      process.exitCode = 1;
    }

    clearTimeout(forceCloseTimer);
    if (error) {
      console.error("Error while closing HTTP server", error.code || error.name || "unknown");
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

module.exports = server;
