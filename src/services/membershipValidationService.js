/**
 * SOA Service #3: MembershipValidationService
 * ------------------------------------------------------------
 * Tanggung jawab (Tugas 10):
 * - Validate Identity Data & Validate NIK (16 digit angka)
 * - Validate Documents (memastikan dokumen KTP & Selfie valid & milik user)
 * - Validate Submission & Check Duplicate Application (409 Conflict)
 */

const pool = require("../db/pool");
const membershipDocumentService = require("./membershipDocumentService");
const HttpError = require("../utils/httpError");

function validateIdentityData(payload) {
  const fullName = payload?.fullName ?? payload?.name ?? "";
  const nik = String(payload?.nik ?? "").trim();
  const errors = [];

  if (!String(fullName).trim()) {
    errors.push("Nama lengkap wajib diisi.");
  }

  if (!/^\d{16}$/.test(nik)) {
    errors.push("NIK harus terdiri dari 16 digit angka.");
  }

  if (errors.length > 0) {
    throw new HttpError(400, errors[0], { errors });
  }

  return {
    valid: true,
    identity: {
      fullName: String(fullName).trim(),
      nik,
    },
  };
}

async function checkDuplicateApplication(userId, client = pool) {
  const userRes = await client.query(
    "SELECT membership_status FROM users WHERE id = $1 LIMIT 1",
    [userId]
  );

  if (userRes.rowCount === 0) {
    throw new HttpError(404, "Pengguna tidak ditemukan.");
  }

  if (userRes.rows[0].membership_status === "ACTIVE") {
    throw new HttpError(409, "Anda sudah memiliki membership yang aktif.");
  }

  const dupRes = await client.query(
    `SELECT application_id, status
     FROM membership_applications
     WHERE user_id = $1 AND status IN ('PENDING', 'APPROVED')
     LIMIT 1`,
    [userId]
  );

  if (dupRes.rowCount > 0) {
    throw new HttpError(
      409,
      `Anda sudah memiliki pengajuan aktif (${dupRes.rows[0].application_id}) dengan status ${dupRes.rows[0].status}.`
    );
  }

  return true;
}

async function validateSubmission(userId, payload, client = pool) {
  // 1. Cek duplikasi pengajuan aktif / membership aktif (409 Conflict)
  await checkDuplicateApplication(userId, client);

  // 2. Validasi data identitas & NIK 16 digit (400 Bad Request)
  const { identity } = validateIdentityData(payload?.identity || {});

  // 3. Validasi kelengkapan & kepemilikan dokumen (Underlying Service: MembershipDocumentService)
  const ktpDocumentId = payload?.documents?.ktpDocumentId;
  const selfieKtpDocumentId = payload?.documents?.selfieKtpDocumentId;

  if (!ktpDocumentId || !selfieKtpDocumentId) {
    throw new HttpError(400, "Dokumen KTP dan foto diri dengan KTP wajib diunggah.");
  }

  const [ktpDoc, selfieDoc] = await Promise.all([
    membershipDocumentService.getDocumentById(ktpDocumentId),
    membershipDocumentService.getDocumentById(selfieKtpDocumentId),
  ]);

  if (!ktpDoc || ktpDoc.documentType !== "KTP" || ktpDoc.userId !== userId) {
    throw new HttpError(400, "Referensi dokumen KTP tidak valid atau bukan milik pengguna.");
  }

  if (!selfieDoc || selfieDoc.documentType !== "SELFIE_KTP" || selfieDoc.userId !== userId) {
    throw new HttpError(400, "Referensi foto diri dengan KTP tidak valid atau bukan milik pengguna.");
  }

  // 4. Validasi persetujuan pernyataan kebenaran data (400 Bad Request)
  const isAgreed = Boolean(payload?.consent?.isAgreed);
  if (!isAgreed) {
    throw new HttpError(400, "Persetujuan pernyataan kebenaran data wajib dicentang.");
  }

  return {
    valid: true,
    identity,
    documents: { ktpDoc, selfieDoc },
    agreedAt: payload?.consent?.agreedAt || new Date().toISOString(),
  };
}

module.exports = {
  validateIdentityData,
  checkDuplicateApplication,
  validateSubmission,
};
