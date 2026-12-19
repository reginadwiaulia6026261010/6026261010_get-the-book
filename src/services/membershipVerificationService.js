/**
 * SOA Service #6: MembershipVerificationService (Usulan Tugas 10)
 * ------------------------------------------------------------
 * Tanggung jawab (Tugas 10):
 * - Get Pending Applications (GET /api/v1/admin/membership/applications?status=PENDING)
 * - Verify Application & Update Verification Status
 *   (PATCH /api/v1/admin/membership/applications/:applicationId/verification)
 */

const pool = require("../db/pool");
const { mapApplicationRow } = require("./membershipApplicationService");
const notificationService = require("./notificationService");
const HttpError = require("../utils/httpError");

const ALLOWED_DECISIONS = ["APPROVED", "NEEDS_REVISION", "REJECTED"];

async function getApplications({ status = "PENDING", page = 1, limit = 20 }) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const offset = (safePage - 1) * safeLimit;

  const params = [];
  let whereClause = "";

  if (status) {
    params.push(String(status).toUpperCase());
    whereClause = `WHERE a.status = $${params.length}`;
  }

  params.push(safeLimit, offset);

  const result = await pool.query(
    `SELECT
       a.*,
       kd.original_file_name AS ktp_file_name,
       sd.original_file_name AS selfie_file_name
     FROM membership_applications a
     LEFT JOIN membership_documents kd ON kd.document_id = a.ktp_document_id
     LEFT JOIN membership_documents sd ON sd.document_id = a.selfie_document_id
     ${whereClause}
     ORDER BY a.submitted_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return result.rows.map(mapApplicationRow);
}

async function verifyApplication(applicationId, adminUserId, decision, note = null) {
  const normalizedDecision = String(decision || "").trim().toUpperCase();
  if (!ALLOWED_DECISIONS.includes(normalizedDecision)) {
    throw new HttpError(
      400,
      `Keputusan verifikasi tidak valid. Gunakan salah satu: ${ALLOWED_DECISIONS.join(", ")}.`
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const appRes = await client.query(
      `SELECT * FROM membership_applications WHERE application_id = $1 FOR UPDATE`,
      [applicationId]
    );

    if (appRes.rowCount === 0) {
      throw new HttpError(404, "Pengajuan membership tidak ditemukan.");
    }

    const existing = appRes.rows[0];
    if (existing.status !== "PENDING") {
      throw new HttpError(
        409,
        `Pengajuan ${applicationId} sudah diproses sebelumnya (status saat ini: ${existing.status}).`
      );
    }

    const updatedAppRes = await client.query(
      `UPDATE membership_applications
       SET status = $1,
           admin_note = $2,
           verified_by = $3,
           verified_at = NOW(),
           updated_at = NOW()
       WHERE application_id = $4
       RETURNING *`,
      [normalizedDecision, note ? String(note).trim() : null, adminUserId, applicationId]
    );

    if (normalizedDecision === "APPROVED") {
      await client.query(
        `UPDATE users
         SET membership_status = 'ACTIVE',
             joined_at = NOW(),
             expires_at = NOW() + INTERVAL '1 year',
             updated_at = NOW()
         WHERE id = $1`,
        [existing.user_id]
      );
    } else {
      await client.query(
        `UPDATE users
         SET membership_status = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [normalizedDecision, existing.user_id]
      );
    }

    await notificationService.sendStatusUpdate(
      existing.user_id,
      applicationId,
      normalizedDecision,
      note ? String(note).trim() : null,
      client
    );

    await client.query("COMMIT");
    return mapApplicationRow(updatedAppRes.rows[0]);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  getApplications,
  verifyApplication,
};
