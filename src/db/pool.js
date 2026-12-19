const { Pool } = require("pg");
const env = require("../config/env");

const useSsl =
  env.dbSsl ||
  env.databaseUrl.includes("sslmode=require") ||
  env.databaseUrl.includes("neon.tech") ||
  env.databaseUrl.includes("supabase.co");

const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
});

pool.on("error", (err) => {
  console.error("[PostgreSQL Pool Error]", err.message);
});

module.exports = pool;
