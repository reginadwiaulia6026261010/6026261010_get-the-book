/**
 * Setup & Seed PostgreSQL (Pure Node.js — hashing pakai crypto.scrypt)
 */

const fs = require("fs");
const path = require("path");
const pool = require("./pool");
const { hashPassword } = require("../core/security");

async function setupDatabase() {
  const schemaPath = path.join(__dirname, "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");

  console.log("[DB Setup] Menjalankan schema.sql ke PostgreSQL...");
  await pool.query(schemaSql);
  console.log("[DB Setup] Seluruh tabel & sequence berhasil dibuat.");

  const userPasswordHash = hashPassword("password123");
  const adminPasswordHash = hashPassword("admin123");

  // Insert atau upgrade hash ke format scrypt jika sebelumnya memakai bcrypt
  await pool.query(
    `INSERT INTO users (id, full_name, username, email, password_hash, role, membership_status)
     VALUES ($1, $2, $3, $4, $5, 'USER', 'INACTIVE')
     ON CONFLICT (id) DO UPDATE
       SET password_hash = EXCLUDED.password_hash
       WHERE users.password_hash NOT LIKE 'scrypt:%'`,
    [
      "USR-001",
      "Regina Dwi Aulia",
      "regina22its",
      "reginadwiaulia22@gmail.com",
      userPasswordHash,
    ]
  );

  await pool.query(
    `INSERT INTO users (id, full_name, username, email, password_hash, role, membership_status, joined_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, 'ADMIN', 'ACTIVE', NOW(), NOW() + INTERVAL '1 year')
     ON CONFLICT (id) DO UPDATE
       SET password_hash = EXCLUDED.password_hash
       WHERE users.password_hash NOT LIKE 'scrypt:%'`,
    [
      "ADM-001",
      "Admin Perpustakaan",
      "admin",
      "admin@getthebook.id",
      adminPasswordHash,
    ]
  );

  const notifCount = await pool.query(
    "SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = $1",
    ["USR-001"]
  );

  if (notifCount.rows[0].total === 0) {
    const seqRes = await pool.query("SELECT nextval('notification_seq') AS num");
    const notifId = `NOTIF-${String(seqRes.rows[0].num).padStart(3, "0")}`;
    await pool.query(
      `INSERT INTO notifications (id, user_id, title, message)
       VALUES ($1, $2, $3, $4)`,
      [
        notifId,
        "USR-001",
        "Selamat datang di Get The Book",
        "Ajukan membership melalui menu Profil Saya untuk mulai meminjam buku.",
      ]
    );
  }

  console.log("[DB Setup] Seed selesai (hash: Pure Node.js crypto.scrypt):");
  console.log("  - Pengguna : regina22its / password123");
  console.log("  - Admin    : admin / admin123");
}

setupDatabase()
  .then(() => pool.end())
  .catch((err) => {
    console.error("[DB Setup Error]", err.message);
    pool.end().finally(() => process.exit(1));
  });
