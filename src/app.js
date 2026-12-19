/**
 * Pure Node.js HTTP Request Handler (dipakai bersama oleh server lokal & Vercel Serverless)
 */

const path = require("path");
const Router = require("./core/router");
const registerRoutes = require("./routes/registerRoutes");
const { applyCorsHeaders, sendJson } = require("./core/httpHelpers");
const { serveStaticFile } = require("./core/staticServer");
const { ensureDatabaseInitialized } = require("./db/ensureInit");
const HttpError = require("./utils/httpError");

const router = new Router();
registerRoutes(router);

const publicDir = path.join(__dirname, "../public");

async function handleRequest(req, res) {
  applyCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  let pathname = parsedUrl.pathname;
  if (parsedUrl.searchParams.has("__path")) {
    pathname = parsedUrl.searchParams.get("__path") || pathname;
    parsedUrl.searchParams.delete("__path");
  }
  const query = Object.fromEntries(parsedUrl.searchParams.entries());

  try {
    // 1. Cek apakah cocok dengan route REST API
    const matched = router.match(req.method || "GET", pathname);
    if (matched) {
      await ensureDatabaseInitialized();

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

    // 2. Path /api yang tidak cocok -> 404 JSON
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
}

module.exports = handleRequest;