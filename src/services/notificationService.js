/**
 * SOA Service #7: NotificationService
 * ------------------------------------------------------------
 * Tanggung jawab (Tugas 10):
 * - Send Submission Confirmation & Send Status Update
 * - Get Membership Notifications (GET /api/v1/me/notifications)
 */

const pool = require("../db/pool");

async function createNotification(userId, title, message, client = pool) {
  const seqRes = await client.query("SELECT nextval('notification_seq') AS num");
  const id = `NOTIF-${String(seqRes.rows[0].num).padStart(3, "0")}`;

  const result = await client.query(
    `INSERT INTO notifications (id, user_id, title, message)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, title, message, is_read, created_at`,
    [id, userId, title, message]
  );

  const row = result.rows[0];
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    message: row.message,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

async function sendSubmissionConfirmation(userId, applicationId, client = pool) {
  return createNotification(
    userId,
    "Pengajuan Membership Terkirim",
    `Pengajuan ${applicationId} berhasil diterima dengan status PENDING dan sedang menunggu verifikasi Admin.`,
    client
  );
}

async function sendStatusUpdate(userId, applicationId, decision, note, client = pool) {
  const labelMap = {
    APPROVED: "Disetujui — Membership Anda sekarang Aktif!",
    NEEDS_REVISION: "Perlu Perbaikan — silakan ajukan ulang dengan dokumen yang sesuai.",
    REJECTED: "Ditolak oleh Admin Verifikator.",
    CANCELLED: "Pengajuan verifikasi membership Anda telah dibatalkan.",
    INACTIVE: "Keanggotaan membership Anda telah dinonaktifkan.",
  };

  const baseMessage = labelMap[decision] || `Status pengajuan berubah menjadi ${decision}.`;
  const finalMessage = note ? `${baseMessage} Catatan: ${note}` : baseMessage;

  return createNotification(
    userId,
    applicationId ? `Hasil Verifikasi ${applicationId}` : "Pembaruan Status Membership",
    finalMessage,
    client
  );
}

async function getUserNotifications(userId) {
  const result = await pool.query(
    `SELECT id, user_id, title, message, is_read, created_at
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 30`,
    [userId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    message: row.message,
    isRead: row.is_read,
    createdAt: row.created_at,
  }));
}

module.exports = {
  createNotification,
  sendSubmissionConfirmation,
  sendStatusUpdate,
  getUserNotifications,
};
