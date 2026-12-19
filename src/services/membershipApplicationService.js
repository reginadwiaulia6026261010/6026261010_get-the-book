/**
 * SOA Service #5: MembershipApplicationService (Main Orchestrator)
 * ------------------------------------------------------------
 * Tanggung jawab (Tugas 10):
 * - Create Membership Application (POST /api/v1/membership/applications)
 *   -> Mengorkestrasi: MembershipValidationService + PostgreSQL Transaction + NotificationService
 * - Get My Latest Application (GET /api/v1/me/membership/applications/latest)
 * - Get Application Detail (GET /api/v1/membership/applications/:applicationId)
 * - Cancel Pending Verification / Delete Active Membership (DELETE /api/v1/me/membership)
 */

const pool = require("../db/pool");
const membershipValidationService = require("./membershipValidationService");
const notificationService = require("./notificationService");
const HttpError = require("../utils/httpError");

function mapApplicationRow(row) {
  return {
    applicationId: row.application_id,
    userId: row.user_id,
    fullName: row.full_name,
    nik: row.nik,
    ktpDocumentId: row.ktp_document_id,
    ktpFileName: row.ktp_file_name || null,
    ktpPreviewUrl: row.ktp_document_id
      ? `/api/v1/membership/documents/${row.ktp_document_id}/file`
      : null,
    selfieDocumentId: row.selfie_document_id,
    selfieFileName: row.selfie_file_name || null,
    selfiePreviewUrl: row.selfie_document_id
      ? `/api/v1/membership/documents/${row.selfie_document_id}/file`
      : null,
    consentAgreed: row.consent_agreed,
    agreedAt: row.agreed_at,
    status: row.status,
    adminNote: row.admin_note,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    submittedAt: row.submitted_at,
  };
}

/**
 * Orkestrasi utama Create Membership Application
 */
async function createApplication(userId, payload) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Step 1 (Underlying Service): Validasi akhir identitas, dokumen, persetujuan, & duplikasi
    const validated = await membershipValidationService.validateSubmission(
      userId,
      payload,
      client
    );

    // Step 2: Generate Application ID (MBR-2026-001)
    const seqRes = await client.query("SELECT nextval('membership_app_seq') AS num");
    const year = new Date().getFullYear();
    const applicationId = `MBR-${year}-${String(seqRes.rows[0].num).padStart(3, "0")}`;

    // Step 3: Simpan pengajuan dengan status awal PENDING
    const insertRes = await client.query(
      `INSERT INTO membership_applications
        (application_id, user_id, full_name, nik, ktp_document_id, selfie_document_id, consent_agreed, agreed_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, 'PENDING')
       RETURNING application_id, status, submitted_at`,
      [
        applicationId,
        userId,
        validated.identity.fullName,
        validated.identity.nik,
        validated.documents.ktpDoc.documentId,
        validated.documents.selfieDoc.documentId,
        validated.agreedAt,
      ]
    );

    // Step 4: Perbarui status keanggotaan pengguna menjadi PENDING
    await client.query(
      `UPDATE users
       SET membership_status = 'PENDING', updated_at = NOW()
       WHERE id = $1`,
      [userId]
    );

    // Step 5 (Underlying Service): Kirim notifikasi konfirmasi pengajuan
    await notificationService.sendSubmissionConfirmation(userId, applicationId, client);

    await client.query("COMMIT");

    const row = insertRes.rows[0];
    return {
      applicationId: row.application_id,
      status: row.status,
      submittedAt: row.submitted_at,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function getLatestApplication(userId) {
  const result = await pool.query(
    `SELECT
       a.*,
       kd.original_file_name AS ktp_file_name,
       sd.original_file_name AS selfie_file_name
     FROM membership_applications a
     LEFT JOIN membership_documents kd ON kd.document_id = a.ktp_document_id
     LEFT JOIN membership_documents sd ON sd.document_id = a.selfie_document_id
     WHERE a.user_id = $1
     ORDER BY a.submitted_at DESC
     LIMIT 1`,
    [userId]
  );

  if (result.rowCount === 0) {
    throw new HttpError(404, "Belum ada data pengajuan membership.");
  }

  return mapApplicationRow(result.rows[0]);
}

async function getApplicationDetail(applicationId, session) {
  const result = await pool.query(
    `SELECT
       a.*,
       kd.original_file_name AS ktp_file_name,
       sd.original_file_name AS selfie_file_name
     FROM membership_applications a
     LEFT JOIN membership_documents kd ON kd.document_id = a.ktp_document_id
     LEFT JOIN membership_documents sd ON sd.document_id = a.selfie_document_id
     WHERE a.application_id = $1
     LIMIT 1`,
    [applicationId]
  );

  if (result.rowCount === 0) {
    throw new HttpError(404, "Pengajuan membership tidak ditemukan.");
  }

  const row = result.rows[0];
  if (session.role !== "ADMIN" && row.user_id !== session.userId) {
    throw new HttpError(403, "Anda tidak memiliki izin mengakses detail pengajuan ini.");
  }

  return mapApplicationRow(row);
}

async function cancelOrDeleteMembership(userId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRes = await client.query(
      "SELECT membership_status FROM users WHERE id = $1 LIMIT 1",
      [userId]
    );
    if (userRes.rowCount === 0) {
      throw new HttpError(404, "Pengguna tidak ditemukan.");
    }

    const prevStatus = userRes.rows[0].membership_status;

    await client.query(
      `UPDATE membership_applications
       SET status = 'CANCELLED', updated_at = NOW()
       WHERE user_id = $1 AND status IN ('PENDING', 'APPROVED')`,
      [userId]
    );

    await client.query(
      `UPDATE users
       SET membership_status = 'INACTIVE', joined_at = NULL, expires_at = NULL, updated_at = NOW()
       WHERE id = $1`,
      [userId]
    );

    await notificationService.sendStatusUpdate(
      userId,
      null,
      prevStatus === "ACTIVE" ? "INACTIVE" : "CANCELLED",
      null,
      client
    );

    await client.query("COMMIT");
    return { status: "INACTIVE" };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  createApplication,
  getLatestApplication,
  getApplicationDetail,
  cancelOrDeleteMembership,
  mapApplicationRow,
};
