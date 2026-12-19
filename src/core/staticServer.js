/**
 * Pure Node.js Static File & SPA Server (tanpa express.static)
 */

const fs = require("fs");
const path = require("path");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
};

function serveStaticFile(publicDir, pathname, res) {
  const resolvedRoot = path.resolve(publicDir);
  const safeSubPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  let targetPath = path.resolve(resolvedRoot, safeSubPath);

  // Lindungi dari path traversal (../)
  if (!targetPath.startsWith(resolvedRoot)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  // Jika file tidak ada (misalnya route SPA seperti /admin), fallback ke index.html
  if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
    targetPath = path.join(resolvedRoot, "index.html");
  }

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const stat = fs.statSync(targetPath);

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
  });
  fs.createReadStream(targetPath).pipe(res);
}

module.exports = {
  serveStaticFile,
};
