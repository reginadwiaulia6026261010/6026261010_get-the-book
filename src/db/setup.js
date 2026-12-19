/**
 * Setup & Seed PostgreSQL (Pure Node.js — hashing pakai crypto.scrypt)
 */

const pool = require("./pool");
const { runDatabaseSetup } = require("./ensureInit");

runDatabaseSetup()
  .then(() => {
    console.log("[DB Setup] Seluruh tabel & akun seed siap digunakan:");
    console.log("  - Pengguna : regina22its / password123");
    console.log("  - Admin    : admin / admin123");
    return pool.end();
  })
  .catch((err) => {
    console.error("[DB Setup Error]", err.message);
    pool.end().finally(() => process.exit(1));
  });