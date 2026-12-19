/**
 * SOA Service #4: MembershipDocumentService
 * ------------------------------------------------------------
 * - Lokal : file biner disimpan di folder uploads/ + metadata di PostgreSQL
 * - Vercel Serverless : file ditulis di /tmp/uploads/ + cadangan BYTEA di PostgreSQL
 *   agar pratinjau gambar tetap tampil meskipun container serverless berganti.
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
  const storedPath = process.env.VERCEL
    ? file.path
    : path.relative(path.join(__dirname, "../.."), file.path);

  const fileDataBuffer =
    file.buffer || (file.path && fs.existsSync(file.path) ? fs.readFileSync(file.path) : null);

  const result = await pool.query(
    `INSERT INTO membership_documents
      (document_id, user_id, document_type, original_file_name, stored_file_name, stored_path, mime_type, format, size_bytes, file_data, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'VALID')
     RETURNING document_id, user_id, document_type, original_file_name, mime_type, format, size_bytes, status, uploaded_at`,
    [
      documentId,
      userId,
      documentType,
      file.originalname,
      file.filename,
      storedPath,
      file.mimetype,
      ext,
      file.size,
      fileDataBuffer,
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

async function getDocumentById(documentId, includeData = false) {
  const result = await pool.query(
    `SELECT document_id, user_id, document_type, original_file_name, stored_path, mime_type, format, size_bytes, status, uploaded_at${
      includeData ? ", file_data" : ""
    }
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
    fileData: row.file_data || null,
  };
}

async function getAuthorizedDocumentFile(documentId, session) {
  const doc = await getDocumentById(documentId, true);
  if (!doc) {
    throw new HttpError(404, "Dokumen tidak ditemukan.");
  }
  if (session.role !== "ADMIN" && doc.userId !== session.userId) {
    throw new HttpError(403, "Anda tidak berhak mengakses dokumen ini.");
  }

  const absolutePath = path.isAbsolute(doc.storedPath)
    ? doc.storedPath
    : path.resolve(path.join(__dirname, "../.."), doc.storedPath);

  if (fs.existsSync(absolutePath)) {
    return { absolutePath, buffer: null, mimeType: doc.mimeType, fileName: doc.fileName };
  }

  if (doc.fileData) {
    return { absolutePath: null, buffer: doc.fileData, mimeType: doc.mimeType, fileName: doc.fileName };
  }

  throw new HttpError(404, "File fisik dokumen tidak ditemukan di storage.");
}

module.exports = {
  saveDocumentMetadata,
  getDocumentById,
  getAuthorizedDocumentFile,
  formatFileSizeID,
};