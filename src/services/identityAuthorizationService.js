/**
 * SOA Service #1: IdentityAuthorizationService (Pure Node.js)
 * ------------------------------------------------------------
 * Menggunakan src/core/security.js (node:crypto scrypt + HS256 JWT)
 * tanpa library bcryptjs atau jsonwebtoken.
 */

const pool = require("../db/pool");
const env = require("../config/env");
const { hashPassword, verifyPassword, signJwt, verifyJwt } = require("../core/security");
const notificationService = require("./notificationService");
const HttpError = require("../utils/httpError");

function createToken(user) {
  return signJwt(
    {
      sub: user.id,
      role: user.role,
      username: user.username,
    },
    env.jwtSecret,
    env.jwtExpiresInSeconds
  );
}

function formatUserResponse(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}

async function register({ fullName, username, email, password }) {
  const cleanName = String(fullName || "").trim();
  const cleanUsername = String(username || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const rawPassword = String(password || "");

  const errors = [];
  if (cleanName.length < 3) errors.push("Nama lengkap minimal 3 karakter.");
  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(cleanUsername)) {
    errors.push("Username minimal 3 karakter (huruf, angka, titik, atau garis bawah).");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    errors.push("Format email tidak valid.");
  }
  if (rawPassword.length < 6) {
    errors.push("Kata sandi minimal 6 karakter.");
  }

  if (errors.length > 0) {
    throw new HttpError(400, errors[0], { errors });
  }

  await pool.query("CREATE SEQUENCE IF NOT EXISTS user_id_seq START 2");

  const dupRes = await pool.query(
    `SELECT username, email
     FROM users
     WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2)
     LIMIT 1`,
    [cleanUsername, cleanEmail]
  );

  if (dupRes.rowCount > 0) {
    const existing = dupRes.rows[0];
    if (existing.email.toLowerCase() === cleanEmail) {
      throw new HttpError(409, "Email sudah terdaftar. Silakan masuk atau gunakan email lain.");
    }
    throw new HttpError(409, "Username sudah digunakan. Silakan pilih username lain.");
  }

  const seqRes = await pool.query("SELECT nextval('user_id_seq') AS num");
  const userId = `USR-${String(seqRes.rows[0].num).padStart(3, "0")}`;
  const passwordHash = hashPassword(rawPassword);

  const insertRes = await pool.query(
    `INSERT INTO users (id, full_name, username, email, password_hash, role, membership_status)
     VALUES ($1, $2, $3, $4, $5, 'USER', 'INACTIVE')
     RETURNING id, full_name, username, email, role`,
    [userId, cleanName, cleanUsername, cleanEmail, passwordHash]
  );

  const user = insertRes.rows[0];

  await notificationService.createNotification(
    user.id,
    "Selamat datang di Get The Book",
    "Akun Anda berhasil dibuat. Ajukan membership melalui menu Profil Saya untuk mulai meminjam buku."
  );

  return {
    accessToken: createToken(user),
    user: formatUserResponse(user),
  };
}

async function authenticateWithRole(identifier, password, expectedRole) {
  if (!identifier || !password) {
    throw new HttpError(400, "Username/email dan kata sandi wajib diisi.");
  }

  const normalized = String(identifier).trim().toLowerCase();
  const result = await pool.query(
    `SELECT id, full_name, username, email, password_hash, role, membership_status
     FROM users
     WHERE LOWER(username) = $1 OR LOWER(email) = $1
     LIMIT 1`,
    [normalized]
  );

  if (result.rowCount === 0) {
    throw new HttpError(401, "Username/email atau kata sandi salah.");
  }

  const user = result.rows[0];
  const passwordMatch = verifyPassword(String(password), user.password_hash);
  if (!passwordMatch) {
    throw new HttpError(401, "Username/email atau kata sandi salah.");
  }

  if (expectedRole === "ADMIN" && user.role !== "ADMIN") {
    throw new HttpError(
      403,
      "Akses ditolak. Akun ini bukan akun Admin — silakan masuk melalui halaman utama."
    );
  }

  if (expectedRole === "USER" && user.role === "ADMIN") {
    throw new HttpError(403, "Akun Admin harus masuk melalui portal khusus di /admin.");
  }

  return {
    accessToken: createToken(user),
    user: formatUserResponse(user),
  };
}

async function login(identifier, password) {
  return authenticateWithRole(identifier, password, "USER");
}

async function adminLogin(identifier, password) {
  return authenticateWithRole(identifier, password, "ADMIN");
}

async function verifySession(token) {
  if (!token) {
    throw new HttpError(401, "Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.");
  }

  let decoded;
  try {
    decoded = verifyJwt(token, env.jwtSecret);
  } catch (_) {
    throw new HttpError(401, "Sesi tidak valid atau token telah kedaluwarsa.");
  }

  const result = await pool.query(
    "SELECT id, full_name, username, email, role, membership_status FROM users WHERE id = $1 LIMIT 1",
    [decoded.sub]
  );

  if (result.rowCount === 0) {
    throw new HttpError(401, "Pengguna tidak ditemukan atau sesi tidak valid.");
  }

  const user = result.rows[0];
  return {
    authenticated: true,
    userId: user.id,
    role: user.role,
    username: user.username,
    fullName: user.full_name,
  };
}

function authorizeRole(session, allowedRoles = []) {
  if (!session || !session.authenticated) {
    throw new HttpError(401, "Pengguna belum terautentikasi.");
  }
  if (allowedRoles.length > 0 && !allowedRoles.includes(session.role)) {
    throw new HttpError(403, "Anda tidak memiliki hak akses untuk melakukan tindakan ini.");
  }
  return true;
}

module.exports = {
  register,
  login,
  adminLogin,
  verifySession,
  authorizeRole,
};
