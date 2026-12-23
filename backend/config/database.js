const path = require("node:path");
const fs = require("node:fs");
const dotenv = require("dotenv");
const { Pool } = require("pg");

dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

const requiredVariables = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);

if (missingVariables.length > 0) {
  throw new Error(`Missing required database environment variables: ${missingVariables.join(", ")}`);
}

const port = Number(process.env.DB_PORT || 5432);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("DB_PORT must be a valid TCP port number");
}

const projectRoot = path.resolve(__dirname, "../..");
const certificatePath = process.env.DB_SSL_CA_PATH
  ? path.resolve(projectRoot, process.env.DB_SSL_CA_PATH)
  : path.join(projectRoot, "certificates", "prod-ca-2021.crt");

let certificate;
try {
  if (!fs.statSync(certificatePath).isFile()) throw new Error("invalid certificate file");
  fs.accessSync(certificatePath, fs.constants.R_OK);
  certificate = fs.readFileSync(certificatePath, "utf8");
} catch {
  throw new Error("Supabase root certificate is missing or unreadable; configure DB_SSL_CA_PATH");
}

const ssl = { ca: certificate, rejectUnauthorized: true };

const pool = new Pool({
  host: process.env.DB_HOST,
  port,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  query_timeout: 10_000,
  keepAlive: true,
  application_name: "sgap-backend",
});

pool.on("error", (error) => {
  // Connection details can contain infrastructure data; only emit a code/name.
  console.error("Unexpected idle PostgreSQL client error", error.code || error.name || "unknown");
});

module.exports = pool;
