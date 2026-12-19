/**
 * Registrasi Seluruh Endpoint REST API SOA (Tugas 10 + Sign Up + Admin Login)
 * Menggunakan Pure Node.js Router (tanpa Express)
 */

const pool = require("../db/pool");
const { parseJsonBody, sendJson, sendFile, sendBuffer } = require("../core/httpHelpers");
const { handleImageUpload } = require("../core/multipart");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");

const identityAuthorizationService = require("../services/identityAuthorizationService");
const profileService = require("../services/profileService");
const membershipValidationService = require("../services/membershipValidationService");
const membershipDocumentService = require("../services/membershipDocumentService");
const membershipApplicationService = require("../services/membershipApplicationService");
const membershipVerificationService = require("../services/membershipVerificationService");
const notificationService = require("../services/notificationService");

function registerRoutes(router) {
  // ================= HEALTH CHECK =================
  router.get("/api/v1/health", async (ctx) => {
    try {
      await pool.query("SELECT 1");
      sendJson(ctx.res, 200, {
        status: "ok",
        runtime: "pure-nodejs",
        database: "connected",
      });
    } catch (err) {
      sendJson(ctx.res, 500, {
        status: "error",
        database: "disconnected",
        message: err.message,
      });
    }
  });

  // ================= AUTH & SESSION =================
  // POST /api/v1/auth/register — Sign Up pengguna baru
  router.post("/api/v1/auth/register", async (ctx) => {
    const body = await parseJsonBody(ctx.req);
    const data = await identityAuthorizationService.register({
      fullName: body?.fullName ?? body?.name,
      username: body?.username,
      email: body?.email,
      password: body?.password,
    });
    sendJson(ctx.res, 201, {
      success: true,
      message: "Registrasi akun berhasil.",
      data,
    });
  });

  // POST /api/v1/auth/login — Sign In pengguna biasa
  router.post("/api/v1/auth/login", async (ctx) => {
    const body = await parseJsonBody(ctx.req);
    const identifier = body?.identifier ?? body?.username ?? body?.email;
    const data = await identityAuthorizationService.login(identifier, body?.password);
    sendJson(ctx.res, 200, {
      success: true,
      message: "Login berhasil.",
      data,
    });
  });

  // POST /api/v1/auth/admin/login — Sign In khusus Admin (/admin)
  router.post("/api/v1/auth/admin/login", async (ctx) => {
    const body = await parseJsonBody(ctx.req);
    const identifier = body?.identifier ?? body?.username ?? body?.email;
    const data = await identityAuthorizationService.adminLogin(identifier, body?.password);
    sendJson(ctx.res, 200, {
      success: true,
      message: "Login Admin berhasil.",
      data,
    });
  });

  // Endpoint #1: GET /api/v1/auth/session
  router.get("/api/v1/auth/session", requireAuth, async (ctx) => {
    sendJson(ctx.res, 200, {
      success: true,
      data: {
        authenticated: ctx.session.authenticated,
        userId: ctx.session.userId,
        role: ctx.session.role,
      },
    });
  });

  // ================= PROFILE & NOTIFICATIONS =================
  // Endpoint #2: GET /api/v1/me/profile
  router.get("/api/v1/me/profile", requireAuth, async (ctx) => {
    const data = await profileService.getProfile(ctx.session.userId);
    sendJson(ctx.res, 200, { success: true, data });
  });

  // Endpoint #3: GET /api/v1/me/membership/status
  router.get("/api/v1/me/membership/status", requireAuth, async (ctx) => {
    const data = await profileService.getMembershipStatus(ctx.session.userId);
    sendJson(ctx.res, 200, { success: true, data });
  });

  // Endpoint #9: GET /api/v1/me/membership/applications/latest
  router.get("/api/v1/me/membership/applications/latest", requireAuth, async (ctx) => {
    const data = await membershipApplicationService.getLatestApplication(ctx.session.userId);
    sendJson(ctx.res, 200, { success: true, data });
  });

  // DELETE /api/v1/me/membership — Batalkan verifikasi / Hapus membership
  router.delete("/api/v1/me/membership", requireAuth, async (ctx) => {
    const data = await membershipApplicationService.cancelOrDeleteMembership(ctx.session.userId);
    sendJson(ctx.res, 200, {
      success: true,
      message: "Status membership berhasil diperbarui menjadi tidak aktif.",
      data,
    });
  });

  // Endpoint #13: GET /api/v1/me/notifications
  router.get("/api/v1/me/notifications", requireAuth, async (ctx) => {
    const data = await notificationService.getUserNotifications(ctx.session.userId);
    sendJson(ctx.res, 200, { success: true, data });
  });

  // ================= MEMBERSHIP VALIDATION, DOCUMENTS, APPLICATIONS =================
  // Endpoint #4: POST /api/v1/membership/validation/identity
  router.post("/api/v1/membership/validation/identity", requireAuth, async (ctx) => {
    const body = await parseJsonBody(ctx.req);
    const result = membershipValidationService.validateIdentityData(body);
    sendJson(ctx.res, 200, {
      success: true,
      message: "Data identitas valid.",
      data: result,
    });
  });

  // Endpoint #5: POST /api/v1/membership/documents/ktp (Pure Node.js Multipart Upload)
  router.post("/api/v1/membership/documents/ktp", requireAuth, async (ctx) => {
    const file = await handleImageUpload(ctx.req, "ktp", "KTP");
    const data = await membershipDocumentService.saveDocumentMetadata(
      ctx.session.userId,
      "KTP",
      file
    );
    sendJson(ctx.res, 201, {
      success: true,
      message: "Foto KTP berhasil diunggah.",
      data,
    });
  });

  // Endpoint #6: POST /api/v1/membership/documents/selfie-ktp (Pure Node.js Multipart Upload)
  router.post("/api/v1/membership/documents/selfie-ktp", requireAuth, async (ctx) => {
    const file = await handleImageUpload(ctx.req, "selfie-ktp", "SELFIE_KTP");
    const data = await membershipDocumentService.saveDocumentMetadata(
      ctx.session.userId,
      "SELFIE_KTP",
      file
    );
    sendJson(ctx.res, 201, {
      success: true,
      message: "Foto verifikasi berhasil diunggah.",
      data,
    });
  });

  // GET /api/v1/membership/documents/:documentId/file — streaming gambar aman
  router.get("/api/v1/membership/documents/:documentId/file", requireAuth, async (ctx) => {
    const fileInfo = await membershipDocumentService.getAuthorizedDocumentFile(
      ctx.params.documentId,
      ctx.session
    );
    if (fileInfo.absolutePath) {
      sendFile(ctx.res, fileInfo.absolutePath, fileInfo.mimeType);
    } else {
      sendBuffer(ctx.res, fileInfo.buffer, fileInfo.mimeType);
    }
  });

  // Endpoint #7: POST /api/v1/membership/validation/submission
  router.post("/api/v1/membership/validation/submission", requireAuth, async (ctx) => {
    const body = await parseJsonBody(ctx.req);
    const result = await membershipValidationService.validateSubmission(
      ctx.session.userId,
      body
    );
    sendJson(ctx.res, 200, {
      success: true,
      message: "Seluruh persyaratan pengajuan terpenuhi.",
      data: { valid: result.valid },
    });
  });

  // Endpoint #8: POST /api/v1/membership/applications (Orchestrator)
  router.post("/api/v1/membership/applications", requireAuth, async (ctx) => {
    const body = await parseJsonBody(ctx.req);
    const data = await membershipApplicationService.createApplication(
      ctx.session.userId,
      body
    );
    sendJson(ctx.res, 201, {
      success: true,
      message: "Pengajuan membership berhasil dikirim.",
      data,
    });
  });

  // Endpoint #10: GET /api/v1/membership/applications/:applicationId
  router.get("/api/v1/membership/applications/:applicationId", requireAuth, async (ctx) => {
    const data = await membershipApplicationService.getApplicationDetail(
      ctx.params.applicationId,
      ctx.session
    );
    sendJson(ctx.res, 200, { success: true, data });
  });

  // ================= ADMIN VERIFICATION =================
  // Endpoint #11: GET /api/v1/admin/membership/applications
  router.get(
    "/api/v1/admin/membership/applications",
    requireAuth,
    requireRole("ADMIN"),
    async (ctx) => {
      const data = await membershipVerificationService.getApplications({
        status: ctx.query.status,
        page: ctx.query.page,
        limit: ctx.query.limit,
      });
      sendJson(ctx.res, 200, { success: true, data });
    }
  );

  // Endpoint #12: PATCH /api/v1/admin/membership/applications/:applicationId/verification
  router.patch(
    "/api/v1/admin/membership/applications/:applicationId/verification",
    requireAuth,
    requireRole("ADMIN"),
    async (ctx) => {
      const body = await parseJsonBody(ctx.req);
      const data = await membershipVerificationService.verifyApplication(
        ctx.params.applicationId,
        ctx.session.userId,
        body?.decision,
        body?.note
      );
      sendJson(ctx.res, 200, {
        success: true,
        message: "Hasil verifikasi berhasil disimpan.",
        data,
      });
    }
  );
}

module.exports = registerRoutes;