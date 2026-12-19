/**
 * Pure Node.js Cryptography Module (node:crypto)
 * - Password Hashing: crypto.scryptSync + salt acak + timingSafeEqual
 * - JWT (HS256): base64url + crypto.createHmac('sha256') + verifikasi exp
 */

const crypto = require("crypto");

// ================= PASSWORD HASHING (SCRYPT) =================

function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(String(plainPassword), salt, 64).toString("hex");
  return `scrypt:${salt}:${derivedKey}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!storedHash || !String(storedHash).startsWith("scrypt:")) {
    return false;
  }
  const parts = String(storedHash).split(":");
  if (parts.length !== 3) return false;

  const [, salt, keyHex] = parts;
  const expectedBuf = Buffer.from(keyHex, "hex");
  const actualBuf = crypto.scryptSync(String(plainPassword), salt, expectedBuf.length);

  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

// ================= JWT HS256 (PURE NODE CRYPTO) =================

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecodeToString(str) {
  const normalized = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64").toString("utf8");
}

function signJwt(payload, secret, expiresInSeconds = 86400) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const fullPayload = Object.assign({}, payload, {
    iat: now,
    exp: now + Number(expiresInSeconds),
  });

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac("sha256", secret)
    .update(signingInput)
    .digest();

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

function verifyJwt(token, secret) {
  if (!token || typeof token !== "string") {
    throw new Error("Token kosong");
  }

  const segments = token.split(".");
  if (segments.length !== 3) {
    throw new Error("Format JWT tidak valid");
  }

  const [encodedHeader, encodedPayload, encodedSignature] = segments;
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", secret).update(signingInput).digest()
  );

  const actualBuf = Buffer.from(encodedSignature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    throw new Error("Signature JWT tidak valid");
  }

  const payload = JSON.parse(base64UrlDecodeToString(encodedPayload));
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && now >= payload.exp) {
    throw new Error("Token JWT telah kedaluwarsa");
  }

  return payload;
}

module.exports = {
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
};
