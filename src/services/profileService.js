/**
 * SOA Service #2: ProfileService
 * ------------------------------------------------------------
 * Tanggung jawab (Tugas 10):
 * - Get Profile (GET /api/v1/me/profile)
 * - Get Membership Status (GET /api/v1/me/membership/status)
 */

const pool = require("../db/pool");
const HttpError = require("../utils/httpError");

async function getProfile(userId) {
  const result = await pool.query(
    `SELECT id, full_name, username, email, role
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );

  if (result.rowCount === 0) {
    throw new HttpError(404, "Profil pengguna tidak ditemukan.");
  }

  const row = result.rows[0];
  return {
    id: row.id,
    fullName: row.full_name,
    username: row.username,
    email: row.email,
    role: row.role,
  };
}

async function getMembershipStatus(userId) {
  const result = await pool.query(
    `SELECT membership_status, joined_at, expires_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  );

  if (result.rowCount === 0) {
    throw new HttpError(404, "Data keanggotaan pengguna tidak ditemukan.");
  }

  const row = result.rows[0];
  return {
    status: row.membership_status,
    joinedAt: row.joined_at,
    expiresAt: row.expires_at,
  };
}

module.exports = {
  getProfile,
  getMembershipStatus,
};
