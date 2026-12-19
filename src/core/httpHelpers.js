/**
 * Pure Node.js HTTP Helpers (CORS, JSON Body Parser, Response Senders)
 */

const fs = require("fs");
const HttpError = require("../utils/httpError");

const MAX_JSON_BODY_BYTES = 1 * 1024 * 1024; // 1 MB

function applyCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function sendJson(res, statusCode, payload) {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function sendFile(res, filePath, contentType) {
  if (!fs.existsSync(filePath)) {
    sendJson(res, 404, { success: false, message: "File tidak ditemukan." });
    return;
  }

  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    "Content-Type": contentType || "application/octet-stream",
    "Content-Length": stat.size,
  });
  fs.createReadStream(filePath).pipe(res);
}

function sendBuffer(res, buffer, contentType) {
  if (res.writableEnded) return;
  res.writeHead(200, {
    "Content-Type": contentType || "application/octet-stream",
    "Content-Length": buffer.length,
  });
  res.end(buffer);
}

function parseJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString("utf8").trim();
      if (!str) return Promise.resolve({});
      try {
        return Promise.resolve(JSON.parse(str));
      } catch (_) {
        return Promise.reject(new HttpError(400, "Format JSON request body tidak valid."));
      }
    }
    if (typeof req.body === "string") {
      const str = req.body.trim();
      if (!str) return Promise.resolve({});
      try {
        return Promise.resolve(JSON.parse(str));
      } catch (_) {
        return Promise.reject(new HttpError(400, "Format JSON request body tidak valid."));
      }
    }
    if (typeof req.body === "object") {
      return Promise.resolve(req.body);
    }
  }

  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_JSON_BODY_BYTES) {
        reject(new HttpError(413, "Payload JSON terlalu besar."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});

      const contentType = (req.headers["content-type"] || "").toLowerCase();
      if (contentType.includes("application/x-www-form-urlencoded")) {
        const params = new URLSearchParams(raw);
        const obj = {};
        for (const [k, v] of params.entries()) obj[k] = v;
        return resolve(obj);
      }

      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new HttpError(400, "Format JSON request body tidak valid."));
      }
    });

    req.on("error", (err) => reject(err));
  });
}

function extractBearerToken(req, query) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  if (query && typeof query.token === "string" && query.token.trim()) {
    return query.token.trim();
  }
  return "";
}

module.exports = {
  applyCorsHeaders,
  sendJson,
  sendFile,
  sendBuffer,
  parseJsonBody,
  extractBearerToken,
};