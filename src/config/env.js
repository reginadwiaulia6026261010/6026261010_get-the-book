/**
 * Pure Node.js .env Loader (tanpa package dotenv)
 */

const fs = require("fs");
const path = require("path");

function loadDotEnv() {
  const envPath = path.resolve(path.join(__dirname, "../../.env"));
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadDotEnv();

function parseDurationSeconds(input, fallbackSeconds = 86400) {
  if (!input) return fallbackSeconds;
  if (/^\d+$/.test(String(input))) return Number(input);
  const match = String(input).trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackSeconds;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const mult = { s: 1, m: 60, h: 3600, d: 86400 }[unit] || 1;
  return amount * mult;
}

module.exports = {
  port: Number(process.env.PORT || 3000),
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/get_the_book",
  dbSsl: process.env.DB_SSL === "true",
  jwtSecret: process.env.JWT_SECRET || "get-the-book-soa-secret-key-2026",
  jwtExpiresInSeconds: parseDurationSeconds(process.env.JWT_EXPIRES_IN, 86400),
  maxFileSizeBytes: 5 * 1024 * 1024, // 5 MB
};
