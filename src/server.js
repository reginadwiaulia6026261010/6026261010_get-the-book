/**
 * Get The Book — Pure Node.js HTTP API Gateway (tanpa Express)
 * ------------------------------------------------------------
 * Menggunakan modul bawaan Node.js:
 * - node:http   : HTTP server & request/response lifecycle
 * - node:url    : parsing pathname & query string
 * - node:fs     : static file streaming & penyimpanan upload
 * - node:crypto : hashing password (scrypt) & JWT HS256 (HMAC-SHA256)
 */

const http = require("http");
const path = require("path");
const env = require("./config/env");
const Router = require("./core/router");
const registerRoutes = require("./routes/registerRoutes");
const { applyCorsHeaders, sendJson } = require("./core/httpHelpers");
const { serveStaticFile } = require("./core/staticServer");
const HttpError = require("./utils/httpError");

const router = new Router();
registerRoutes(router);

const publicDir = path.join(__dirname, "../public");

const server = http.createServer(async (req, res) => {
  applyCorsHeaders(res);

  // Tangani CORS preflight OPTIONS
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;
  const query = Object.fromEntries(parsedUrl.searchParams.entries());

  try {
    // 1. Cek apakah cocok dengan route REST API
    const matched = router.match(req.method || "GET", pathname);
    if (matched) {
      const ctx = {
        req,
        res,
        pathname,
        query,
        params: matched.params,
        session: null,
      };

      for (const handler of matched.handlers) {
        await handler(ctx);
        if (res.writableEnded) return;
      }
      return;
    }

    // 2. Jika path diawali /api namun tidak ditemukan -> 404 JSON
    if (pathname.startsWith("/api")) {
      sendJson(res, 404, {
        success: false,
        message: "Endpoint API tidak ditemukan.",
      });
      return;
    }

    // 3. Sajikan file statis Web Client (public/) + fallback SPA (/admin)
    if (req.method === "GET" || req.method === "HEAD") {
      serveStaticFile(publicDir, pathname, res);
      return;
    }

    sendJson(res, 405, { success: false, message: "Method tidak diizinkan." });
  } catch (err) {
    if (err instanceof HttpError) {
      sendJson(
        res,
        err.status,
        Object.assign({ success: false, message: err.message }, err.extra || {})
      );
      return;
    }

    console.error("[Unhandled Pure Node.js Server Error]", err);
    sendJson(res, 500, {
      success: false,
      message: "Terjadi kegagalan internal server atau database.",
    });
  }
});

server.listen(env.port, () => {
  console.log("=========================================================");
  console.log(`Get The Book (Pure Node.js) aktif di http://localhost:${env.port}`);
  console.log(`Halaman Pengguna : http://localhost:${env.port}/`);
  console.log(`Portal Admin     : http://localhost:${env.port}/admin`);
  console.log(`API Base URL     : http://localhost:${env.port}/api/v1`);
  console.log("=========================================================");
});
