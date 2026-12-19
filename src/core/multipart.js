/**
 * Pure Node.js Multipart/Form-Data Upload Parser (tanpa Multer)
 * ------------------------------------------------------------
 * - Membaca stream binary Buffer secara langsung dari IncomingMessage
 * - Menolak ukuran > 5 MB dengan 413 Payload Too Large
 * - Menolak format non-JPG/JPEG/PNG dengan 415 Unsupported Media Type
 * - Menyimpan file biner ke folder uploads/<subFolder>/ via node:fs
 */

const fs = require("fs");
const path = require("path");
const env = require("../config/env");
const HttpError = require("../utils/httpError");

const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png"];
const ALLOWED_EXTS = [".jpg", ".jpeg", ".png"];
const MULTIPART_OVERHEAD_BYTES = 256 * 1024; // Buffer overhead untuk header & boundary

function readRawRequestBuffer(req, maxAllowedBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let aborted = false;

    req.on("data", (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > maxAllowedBytes) {
        aborted = true;
        reject(
          new HttpError(
            413,
            "Ukuran file maksimal adalah 5 MB. Silakan pilih file dengan ukuran lebih kecil.",
            {
              code: "PAYLOAD_TOO_LARGE",
              title: "Ukuran file terlalu besar",
            }
          )
        );
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });

    req.on("error", (err) => {
      if (!aborted) reject(err);
    });
  });
}

function splitBufferByBoundary(buffer, boundaryBuf) {
  const parts = [];
  let start = buffer.indexOf(boundaryBuf);
  if (start === -1) return parts;

  while (start !== -1) {
    const partStart = start + boundaryBuf.length;
    const next = buffer.indexOf(boundaryBuf, partStart);
    if (next === -1) break;

    // Potong CRLF awal & akhir part
    let sliceStart = partStart;
    if (buffer[sliceStart] === 13 && buffer[sliceStart + 1] === 10) sliceStart += 2;
    let sliceEnd = next;
    if (buffer[sliceEnd - 2] === 13 && buffer[sliceEnd - 1] === 10) sliceEnd -= 2;

    if (sliceEnd > sliceStart) {
      parts.push(buffer.subarray(sliceStart, sliceEnd));
    }
    start = next;
  }

  return parts;
}

function parseSingleFileFromMultipart(rawBuffer, boundary, targetField = "file") {
  const boundaryBuf = Buffer.from(`--${boundary}`, "utf8");
  const headerSep = Buffer.from("\r\n\r\n", "utf8");
  const parts = splitBufferByBoundary(rawBuffer, boundaryBuf);

  for (const part of parts) {
    const sepIndex = part.indexOf(headerSep);
    if (sepIndex === -1) continue;

    const headerText = part.subarray(0, sepIndex).toString("utf8");
    const contentBuf = part.subarray(sepIndex + 4);

    const nameMatch = headerText.match(/name="([^"]+)"/i);
    if (!nameMatch || nameMatch[1] !== targetField) continue;

    const filenameMatch = headerText.match(/filename="([^"]*)"/i);
    const contentTypeMatch = headerText.match(/Content-Type:\s*([^\r\n;]+)/i);

    const originalname = filenameMatch ? path.basename(filenameMatch[1]) : "";
    const mimetype = contentTypeMatch
      ? contentTypeMatch[1].trim().toLowerCase()
      : "application/octet-stream";

    if (!originalname) return null;

    return {
      fieldname: targetField,
      originalname,
      mimetype,
      size: contentBuf.length,
      buffer: contentBuf,
    };
  }

  return null;
}

async function handleImageUpload(req, subFolder, docLabel) {
  const contentType = req.headers["content-type"] || "";
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);

  if (!contentType.toLowerCase().includes("multipart/form-data") || !boundaryMatch) {
    throw new HttpError(
      400,
      "Request harus menggunakan Content-Type multipart/form-data dengan field 'file'."
    );
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const rawBuffer = Buffer.isBuffer(req.body)
    ? req.body
    : await readRawRequestBuffer(req, env.maxFileSizeBytes + MULTIPART_OVERHEAD_BYTES);

  const file = parseSingleFileFromMultipart(rawBuffer, boundary, "file");
  if (!file) {
    throw new HttpError(
      400,
      docLabel === "KTP"
        ? "Foto KTP wajib diunggah."
        : "Foto verifikasi wajib diunggah.",
      {
        code: "FILE_REQUIRED",
        title:
          docLabel === "KTP"
            ? "Foto KTP wajib diunggah"
            : "Foto verifikasi wajib diunggah",
      }
    );
  }

  // Validasi ukuran file maks 5 MB (413 Payload Too Large)
  if (file.size > env.maxFileSizeBytes) {
    throw new HttpError(
      413,
      "Ukuran file maksimal adalah 5 MB. Silakan pilih file dengan ukuran lebih kecil.",
      {
        code: "PAYLOAD_TOO_LARGE",
        title: "Ukuran file terlalu besar",
        fileMeta: { fileName: file.originalname, sizeBytes: file.size },
      }
    );
  }

  // Validasi format file JPG/JPEG/PNG (415 Unsupported Media Type)
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeValid = ALLOWED_MIMES.includes(file.mimetype);
  const extValid = ALLOWED_EXTS.includes(ext);

  if (!mimeValid || !extValid) {
    throw new HttpError(
      415,
      docLabel === "KTP"
        ? "Format file harus JPG, JPEG, atau PNG. Silakan unggah foto KTP dengan format yang sesuai."
        : "Format file harus JPG, JPEG, atau PNG. Silakan unggah file dengan format yang sesuai.",
      {
        code: "UNSUPPORTED_MEDIA_TYPE",
        title: "Format file tidak didukung",
        fileMeta: { fileName: file.originalname, sizeBytes: file.size },
      }
    );
  }

  // Simpan file biner ke disk (di Vercel Serverless pakai /tmp agar tidak EROFS)
  const baseUploadRoot = process.env.VERCEL
    ? path.join("/tmp", "uploads")
    : path.resolve(path.join(__dirname, "../../uploads"));
  const uploadDir = path.join(baseUploadRoot, subFolder);
  fs.mkdirSync(uploadDir, { recursive: true });

  const safeUser = (req.session?.userId || "anon").replace(/[^a-zA-Z0-9_-]/g, "");
  const storedFileName = `${safeUser}-${subFolder}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
  const fullPath = path.join(uploadDir, storedFileName);

  fs.writeFileSync(fullPath, file.buffer);

  return {
    originalname: file.originalname,
    filename: storedFileName,
    path: fullPath,
    mimetype: file.mimetype,
    size: file.size,
    buffer: file.buffer,
  };
}

module.exports = {
  handleImageUpload,
};