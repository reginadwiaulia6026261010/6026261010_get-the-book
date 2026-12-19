/**
 * SOA Service #4: MembershipDocumentService
 * ------------------------------------------------------------
 * Tanggung jawab (Tugas 10):
 * - Upload KTP (POST /api/v1/membership/documents/ktp)
 * - Upload Selfie with KTP (POST /api/v1/membership/documents/selfie-ktp)
 * - Get Document Metadata & akses file untuk pratinjau aman
 *
 * Catatan desain Tugas 10:
 * File biner disimpan pada disk/storage (folder uploads/),
 * sedangkan PostgreSQL menyimpan metadata & referensi file.
 */

const path = require("path");
const fs = require("fs");
const pool = require("../db/pool");
const HttpError = require("../utils/httpError");

function formatFileSizeID(bytes) {
  const mb = Number(bytes) / (1024 * 1024);
  if (mb >= 0.1) return `${mb.toFixed(1).replace(".", ",")} MB`;
  const kb = Math.max(1, Math.round(Number(bytes) / 1024));
  return `${kb} KB`;
}

async function saveDocumentMetadata(userId, documentType, file) {
  if (!file) {
    throw new HttpError(
      400,
      documentType === "KTP"
        ? "Foto KTP wajib diunggah."
        : "Foto verifikasi wajib diunggah.",
      {
        code: "FILE_REQUIRED",
        title:
          documentType === "KTP"
            ? "Foto KTP wajib diunggah"
            : "Foto verifikasi wajib diunggah",
      }
    );
  }

  const seqRes = await pool.query("SELECT nextval('membership_doc_seq') AS num");
  const prefix = documentType === "KTP" ? "DOC-KTP" : "DOC-SELFIE";
  const documentId = `${prefix}-${String(seqRes.rows[0].num).padStart(3, "0")}`;

  const ext = path.extname(file.originalname).replace(".", "").toUpperCase() || "JPG";
  const relativePath = path.relative(path.join(__dirname, "../.."), file.path);

  const result = await pool.query(
    `INSERT INTO membership_documents
      (document_id, user_id, document_type, original_file_name, stored_file_name, stored_path, mime_type, format, size_bytes, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'VALID')
     RETURNING document_id, user_id, document_type, original_file_name, mime_type, format, size_bytes, status, uploaded_at`,
    [
      documentId,
      userId,
      documentType,
      file.originalname,
      file.filename,
      relativePath,
      file.mimetype,
      ext,
      file.size,
    ]
  );

  const row = result.rows[0];
  return {
    documentId: row.document_id,
    userId: row.user_id,
    documentType: row.document_type,
    fileName: row.original_file_name,
    mimeType: row.mime_type,
    format: row.format,
    sizeBytes: Number(row.size_bytes),
    sizeLabel: formatFileSizeID(row.size_bytes),
    status: row.status,
    uploadedAt: row.uploaded_at,
    previewUrl: `/api/v1/membership/documents/${row.document_id}/file`,
  };
}

async function getDocumentById(documentId) {
  const result = await pool.query(
    `SELECT document_id, user_id, document_type, original_file_name, stored_path, mime_type, format, size_bytes, status, uploaded_at
     FROM membership_documents
     WHERE document_id = $1
     LIMIT 1`,
    [documentId]
  );

  if (result.rowCount === 0) return null;
  const row = result.rows[0];
  return {
    documentId: row.document_id,
    userId: row.user_id,
    documentType: row.document_type,
    fileName: row.original_file_name,
    storedPath: row.stored_path,
    mimeType: row.mime_type,
    format: row.format,
    sizeBytes: Number(row.size_bytes),
    status: row.status,
    uploadedAt: row.uploaded_at,
  };
}

async function getAuthorizedDocumentFile(documentId, session) {
  const doc = await getDocumentById(documentId);
  if (!doc) {
    throw new HttpError(404, "Dokumen tidak ditemukan.");
  }
  if (session.role !== "ADMIN" && doc.userId !== session.userId) {
    throw new HttpError(403, "Anda tidak berhak mengakses dokumen ini.");
  }

  const absolutePath = path.resolve(path.join(__dirname, "../.."), doc.storedPath);
  if (!fs.existsSync(absolutePath)) {
    throw new HttpError(404, "File fisik dokumen tidak ditemukan di storage.");
  }

  return { absolutePath, mimeType: doc.mimeType, fileName: doc.fileName };
}

module.exports = {
  saveDocumentMetadata,
  getDocumentById,
  getAuthorizedDocumentFile,
  formatFileSizeID,
};
