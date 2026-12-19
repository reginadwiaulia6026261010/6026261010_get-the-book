/**
 * Get The Book — REST API Client (Tugas 10 SOA Endpoints)
 * --------------------------------------------------------
 * Mendukung 2 mode otomatis:
 * 1. LIVE API  : memanggil backend Express.js (/api/v1/...) jika server aktif.
 * 2. MOCK MODE : simulasi lengkap di browser (localStorage) agar UI dapat
 *                diuji penuh sebelum backend PostgreSQL dijalankan.
 */

(function () {
  const STORAGE_KEY = "gtb_mock_db_v1";
  const USER_TOKEN_KEY = "gtb_user_token";
  const ADMIN_TOKEN_KEY = "gtb_admin_token";
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
  const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png"];
  const ALLOWED_EXTS = [".jpg", ".jpeg", ".png"];

  let isLiveBackend = false;

  function isAdminPortalPath() {
    return window.location.pathname.startsWith("/admin");
  }

  function getActiveTokenKey() {
    return isAdminPortalPath() ? ADMIN_TOKEN_KEY : USER_TOKEN_KEY;
  }

  // ================= MOCK DATABASE SEED =================
  function getDefaultMockDb() {
    return {
      users: [
        {
          id: "USR-001",
          fullName: "Regina Dwi Aulia",
          username: "regina22its",
          email: "reginadwiaulia22@gmail.com",
          password: "password123",
          role: "USER",
          membershipStatus: "INACTIVE", // INACTIVE | PENDING | ACTIVE | NEEDS_REVISION | REJECTED
          joinedAt: null,
          expiresAt: null,
        },
        {
          id: "ADM-001",
          fullName: "Admin Perpustakaan",
          username: "admin",
          email: "admin@getthebook.id",
          password: "admin123",
          role: "ADMIN",
          membershipStatus: "ACTIVE",
          joinedAt: "2026-01-01T00:00:00+07:00",
          expiresAt: "2027-01-01T00:00:00+07:00",
        },
      ],
      documents: [],
      applications: [],
      notifications: [
        {
          id: "NOTIF-001",
          userId: "USR-001",
          title: "Selamat datang di Get The Book",
          message: "Ajukan membership melalui menu Profil Saya untuk mulai meminjam buku.",
          createdAt: new Date().toISOString(),
          isRead: false,
        },
      ],
      seq: { doc: 1, app: 1, notif: 2 },
    };
  }

  function loadMockDb() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const db = getDefaultMockDb();
    saveMockDb(db);
    return db;
  }

  function saveMockDb(db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (_) {}
  }

  function getToken() {
    return localStorage.getItem(getActiveTokenKey()) || "";
  }

  function setToken(token) {
    const key = getActiveTokenKey();
    if (token) localStorage.setItem(key, token);
    else localStorage.removeItem(key);
  }

  function getMockCurrentUser(db) {
    const token = getToken();
    if (!token || !token.startsWith("mock-token:")) return null;
    const userId = token.split(":")[1];
    return db.users.find((u) => u.id === userId) || null;
  }

  function formatFileSizeID(bytes) {
    const mb = bytes / (1024 * 1024);
    if (mb >= 0.1) return mb.toFixed(1).replace(".", ",") + " MB";
    const kb = Math.max(1, Math.round(bytes / 1024));
    return kb + " KB";
  }

  function getFileExtension(filename) {
    const idx = filename.lastIndexOf(".");
    return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
      if (!file || !file.type.startsWith("image/")) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  // ================= LIVE BACKEND DETECTION =================
  async function initApiMode() {
    if (window.location.protocol === "file:") {
      isLiveBackend = false;
      return false;
    }
    try {
      const res = await fetch("/api/v1/health", { method: "GET" });
      if (res.ok) {
        const json = await res.json();
        isLiveBackend = Boolean(json && json.status === "ok");
        return isLiveBackend;
      }
    } catch (_) {}
    isLiveBackend = false;
    return false;
  }

  // ================= LIVE FETCH HELPER =================
  async function liveFetch(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(path, {
      method: options.method || "GET",
      headers,
      body: isFormData
        ? options.body
        : options.body
          ? JSON.stringify(options.body)
          : undefined,
    });

    let payload = null;
    try {
      payload = await res.json();
    } catch (_) {
      payload = { success: res.ok, message: res.statusText };
    }

    return { ok: res.ok, status: res.status, data: payload };
  }

  // ================= API ENDPOINTS (TUGAS 10) =================
  const Api = {
    init: initApiMode,
    isLive: () => isLiveBackend,
    isAdminPortal: isAdminPortalPath,
    getToken,
    setToken,
    formatFileSizeID,

    /**
     * POST /api/v1/auth/register — Sign Up pengguna baru
     */
    async register({ fullName, username, email, password }) {
      if (isLiveBackend) {
        const res = await liveFetch("/api/v1/auth/register", {
          method: "POST",
          body: { fullName, username, email, password },
        });
        if (res.ok && res.data?.data?.accessToken) {
          setToken(res.data.data.accessToken);
        }
        return res;
      }

      const cleanName = String(fullName || "").trim();
      const cleanUsername = String(username || "").trim();
      const cleanEmail = String(email || "").trim().toLowerCase();
      const rawPassword = String(password || "");

      if (cleanName.length < 3) {
        return { ok: false, status: 400, data: { success: false, message: "Nama lengkap minimal 3 karakter." } };
      }
      if (!/^[a-zA-Z0-9._-]{3,30}$/.test(cleanUsername)) {
        return { ok: false, status: 400, data: { success: false, message: "Username minimal 3 karakter (huruf, angka, titik, atau garis bawah)." } };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, status: 400, data: { success: false, message: "Format email tidak valid." } };
      }
      if (rawPassword.length < 6) {
        return { ok: false, status: 400, data: { success: false, message: "Kata sandi minimal 6 karakter." } };
      }

      const db = loadMockDb();
      const dup = db.users.find(
        (u) =>
          u.username.toLowerCase() === cleanUsername.toLowerCase() ||
          u.email.toLowerCase() === cleanEmail
      );
      if (dup) {
        return {
          ok: false,
          status: 409,
          data: { success: false, message: "Username atau email sudah terdaftar." },
        };
      }

      const userCount = db.users.filter((u) => u.role === "USER").length;
      const newId = `USR-${String(userCount + 1).padStart(3, "0")}`;
      const newUser = {
        id: newId,
        fullName: cleanName,
        username: cleanUsername,
        email: cleanEmail,
        password: rawPassword,
        role: "USER",
        membershipStatus: "INACTIVE",
        joinedAt: null,
        expiresAt: null,
      };
      db.users.push(newUser);
      db.notifications.unshift({
        id: `NOTIF-${String(db.seq.notif++).padStart(3, "0")}`,
        userId: newId,
        title: "Selamat datang di Get The Book",
        message: "Akun Anda berhasil dibuat. Ajukan membership melalui menu Profil Saya.",
        createdAt: new Date().toISOString(),
        isRead: false,
      });
      saveMockDb(db);

      const token = `mock-token:${newUser.id}`;
      setToken(token);
      return {
        ok: true,
        status: 201,
        data: {
          success: true,
          message: "Registrasi akun berhasil.",
          data: {
            accessToken: token,
            user: {
              id: newUser.id,
              fullName: newUser.fullName,
              username: newUser.username,
              email: newUser.email,
              role: newUser.role,
            },
          },
        },
      };
    },

    /**
     * POST /api/v1/auth/login — Sign In pengguna biasa
     */
    async login(identifier, password) {
      if (isLiveBackend) {
        const res = await liveFetch("/api/v1/auth/login", {
          method: "POST",
          body: { identifier, password },
        });
        if (res.ok && res.data?.data?.accessToken) {
          setToken(res.data.data.accessToken);
        }
        return res;
      }

      const db = loadMockDb();
      const user = db.users.find(
        (u) =>
          (u.username.toLowerCase() === identifier.trim().toLowerCase() ||
            u.email.toLowerCase() === identifier.trim().toLowerCase()) &&
          u.password === password
      );

      if (!user) {
        return {
          ok: false,
          status: 401,
          data: { success: false, message: "Username/email atau kata sandi salah." },
        };
      }

      if (user.role === "ADMIN") {
        return {
          ok: false,
          status: 403,
          data: { success: false, message: "Akun Admin harus masuk melalui portal khusus di /admin." },
        };
      }

      const token = `mock-token:${user.id}`;
      setToken(token);
      return {
        ok: true,
        status: 200,
        data: {
          success: true,
          message: "Login berhasil.",
          data: {
            accessToken: token,
            user: {
              id: user.id,
              fullName: user.fullName,
              username: user.username,
              email: user.email,
              role: user.role,
            },
          },
        },
      };
    },

    /**
     * POST /api/v1/auth/admin/login — Sign In khusus Admin (/admin)
     */
    async adminLogin(identifier, password) {
      if (isLiveBackend) {
        const res = await liveFetch("/api/v1/auth/admin/login", {
          method: "POST",
          body: { identifier, password },
        });
        if (res.ok && res.data?.data?.accessToken) {
          setToken(res.data.data.accessToken);
        }
        return res;
      }

      const db = loadMockDb();
      const user = db.users.find(
        (u) =>
          (u.username.toLowerCase() === identifier.trim().toLowerCase() ||
            u.email.toLowerCase() === identifier.trim().toLowerCase()) &&
          u.password === password
      );

      if (!user) {
        return {
          ok: false,
          status: 401,
          data: { success: false, message: "Username/email atau kata sandi salah." },
        };
      }

      if (user.role !== "ADMIN") {
        return {
          ok: false,
          status: 403,
          data: { success: false, message: "Akses ditolak. Akun ini bukan akun Admin." },
        };
      }

      const token = `mock-token:${user.id}`;
      setToken(token);
      return {
        ok: true,
        status: 200,
        data: {
          success: true,
          message: "Login Admin berhasil.",
          data: {
            accessToken: token,
            user: {
              id: user.id,
              fullName: user.fullName,
              username: user.username,
              email: user.email,
              role: user.role,
            },
          },
        },
      };
    },

    /**
     * Endpoint #1: GET /api/v1/auth/session (IdentityAuthorizationService)
     */
    async verifySession() {
      if (isLiveBackend) return liveFetch("/api/v1/auth/session");

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) {
        return {
          ok: false,
          status: 401,
          data: { success: false, message: "Sesi tidak valid atau telah berakhir." },
        };
      }
      return {
        ok: true,
        status: 200,
        data: {
          success: true,
          data: { authenticated: true, userId: user.id, role: user.role },
        },
      };
    },

    /**
     * Endpoint #2: GET /api/v1/me/profile (ProfileService)
     */
    async getProfile() {
      if (isLiveBackend) return liveFetch("/api/v1/me/profile");

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      return {
        ok: true,
        status: 200,
        data: {
          success: true,
          data: {
            id: user.id,
            fullName: user.fullName,
            username: user.username,
            email: user.email,
            role: user.role,
          },
        },
      };
    },

    /**
     * Endpoint #3: GET /api/v1/me/membership/status (ProfileService)
     */
    async getMembershipStatus() {
      if (isLiveBackend) return liveFetch("/api/v1/me/membership/status");

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      return {
        ok: true,
        status: 200,
        data: {
          success: true,
          data: {
            status: user.membershipStatus,
            joinedAt: user.joinedAt,
            expiresAt: user.expiresAt,
          },
        },
      };
    },

    /**
     * Endpoint #4: POST /api/v1/membership/validation/identity (MembershipValidationService)
     */
    async validateIdentity(fullName, nik) {
      if (isLiveBackend) {
        return liveFetch("/api/v1/membership/validation/identity", {
          method: "POST",
          body: { fullName, nik },
        });
      }

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      const errors = [];
      if (!fullName || !fullName.trim()) errors.push("Nama lengkap wajib diisi.");
      if (!/^\d{16}$/.test(nik || "")) {
        errors.push("NIK harus terdiri dari 16 digit angka.");
      }

      if (errors.length > 0) {
        return {
          ok: false,
          status: 400,
          data: { success: false, message: errors[0], errors },
        };
      }

      return {
        ok: true,
        status: 200,
        data: { success: true, message: "Data identitas valid.", data: { valid: true } },
      };
    },

    /**
     * Endpoint #5 & #6:
     * POST /api/v1/membership/documents/ktp
     * POST /api/v1/membership/documents/selfie-ktp
     * (MembershipDocumentService)
     */
    async uploadDocument(type, file) {
      const endpoint =
        type === "ktp"
          ? "/api/v1/membership/documents/ktp"
          : "/api/v1/membership/documents/selfie-ktp";

      if (isLiveBackend) {
        const fd = new FormData();
        fd.append("file", file);
        return liveFetch(endpoint, { method: "POST", body: fd });
      }

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      if (!file) {
        return {
          ok: false,
          status: 400,
          data: {
            success: false,
            code: "FILE_REQUIRED",
            message:
              type === "ktp"
                ? "Foto KTP wajib diunggah."
                : "Foto verifikasi wajib diunggah.",
          },
        };
      }

      const ext = getFileExtension(file.name);
      const mimeOk = ALLOWED_MIMES.includes(file.type) || ALLOWED_EXTS.includes(ext);
      if (!mimeOk) {
        return {
          ok: false,
          status: 415,
          data: {
            success: false,
            code: "UNSUPPORTED_MEDIA_TYPE",
            title: "Format file tidak didukung",
            message:
              type === "ktp"
                ? "Format file harus JPG, JPEG, atau PNG. Silakan unggah foto KTP dengan format yang sesuai."
                : "Format file harus JPG, JPEG, atau PNG. Silakan unggah file dengan format yang sesuai.",
            fileMeta: {
              fileName: file.name,
              sizeBytes: file.size,
              sizeLabel: formatFileSizeID(file.size),
            },
          },
        };
      }

      if (file.size > MAX_FILE_SIZE) {
        return {
          ok: false,
          status: 413,
          data: {
            success: false,
            code: "PAYLOAD_TOO_LARGE",
            title: "Ukuran file terlalu besar",
            message: "Ukuran file maksimal adalah 5 MB. Silakan pilih file dengan ukuran lebih kecil.",
            fileMeta: {
              fileName: file.name,
              sizeBytes: file.size,
              sizeLabel: formatFileSizeID(file.size),
            },
          },
        };
      }

      const docId = `DOC-${type === "ktp" ? "KTP" : "SELFIE"}-${String(db.seq.doc++).padStart(3, "0")}`;
      const previewUrl = await readFileAsDataUrl(file);
      const docRecord = {
        documentId: docId,
        userId: user.id,
        documentType: type === "ktp" ? "KTP" : "SELFIE_KTP",
        fileName: file.name,
        mimeType: file.type || "image/jpeg",
        format: ext.replace(".", "").toUpperCase() || "JPG",
        sizeBytes: file.size,
        sizeLabel: formatFileSizeID(file.size),
        status: "VALID",
        uploadedAt: new Date().toISOString(),
        previewUrl,
      };

      // Simpan metadata (tanpa dataUrl besar agar localStorage tidak penuh)
      db.documents.push(Object.assign({}, docRecord, { previewUrl: null }));
      saveMockDb(db);

      return {
        ok: true,
        status: 201,
        data: {
          success: true,
          message:
            type === "ktp"
              ? "Foto KTP berhasil diunggah."
              : "Foto verifikasi berhasil diunggah.",
          data: docRecord,
        },
      };
    },

    /**
     * Endpoint #7: POST /api/v1/membership/validation/submission (MembershipValidationService)
     */
    async validateSubmission(payload) {
      if (isLiveBackend) {
        return liveFetch("/api/v1/membership/validation/submission", {
          method: "POST",
          body: payload,
        });
      }

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      const hasActiveOrPending = db.applications.some(
        (a) => a.userId === user.id && (a.status === "PENDING" || a.status === "APPROVED")
      );
      if (hasActiveOrPending || user.membershipStatus === "ACTIVE") {
        return {
          ok: false,
          status: 409,
          data: {
            success: false,
            message: "Anda sudah memiliki pengajuan aktif atau membership yang sedang berjalan.",
          },
        };
      }

      if (!/^\d{16}$/.test(payload?.identity?.nik || "")) {
        return { ok: false, status: 400, data: { success: false, message: "NIK tidak valid (harus 16 digit)." } };
      }
      if (!payload?.documents?.ktpDocumentId || !payload?.documents?.selfieKtpDocumentId) {
        return { ok: false, status: 400, data: { success: false, message: "Dokumen KTP dan foto verifikasi wajib lengkap." } };
      }
      if (!payload?.consent?.isAgreed) {
        return { ok: false, status: 400, data: { success: false, message: "Persetujuan pernyataan kebenaran data wajib dicentang." } };
      }

      return {
        ok: true,
        status: 200,
        data: { success: true, message: "Seluruh persyaratan pengajuan terpenuhi.", data: { valid: true } },
      };
    },

    /**
     * Endpoint #8: POST /api/v1/membership/applications (MembershipApplicationService)
     */
    async createApplication(payload) {
      if (isLiveBackend) {
        return liveFetch("/api/v1/membership/applications", {
          method: "POST",
          body: payload,
        });
      }

      const validation = await this.validateSubmission(payload);
      if (!validation.ok) return validation;

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      const ktpDoc = db.documents.find((d) => d.documentId === payload.documents.ktpDocumentId);
      const selfieDoc = db.documents.find((d) => d.documentId === payload.documents.selfieKtpDocumentId);

      const appId = `MBR-2026-${String(db.seq.app++).padStart(3, "0")}`;
      const now = new Date().toISOString();

      const application = {
        applicationId: appId,
        userId: user.id,
        fullName: payload.identity.fullName,
        nik: payload.identity.nik,
        ktpDocumentId: payload.documents.ktpDocumentId,
        ktpFileName: ktpDoc ? ktpDoc.fileName : "ktp.jpg",
        selfieDocumentId: payload.documents.selfieKtpDocumentId,
        selfieFileName: selfieDoc ? selfieDoc.fileName : "selfie-ktp.jpg",
        consentAgreed: true,
        agreedAt: payload.consent.agreedAt || now,
        status: "PENDING",
        adminNote: null,
        submittedAt: now,
        verifiedAt: null,
      };

      db.applications.unshift(application);
      user.membershipStatus = "PENDING";

      db.notifications.unshift({
        id: `NOTIF-${String(db.seq.notif++).padStart(3, "0")}`,
        userId: user.id,
        title: "Pengajuan Membership Terkirim",
        message: `Pengajuan ${appId} berhasil diterima dengan status PENDING dan menunggu verifikasi Admin.`,
        createdAt: now,
        isRead: false,
      });

      saveMockDb(db);

      return {
        ok: true,
        status: 201,
        data: {
          success: true,
          message: "Pengajuan membership berhasil dikirim.",
          data: {
            applicationId: appId,
            status: "PENDING",
            submittedAt: now,
          },
        },
      };
    },

    /**
     * Endpoint #9: GET /api/v1/me/membership/applications/latest (MembershipApplicationService)
     */
    async getLatestApplication() {
      if (isLiveBackend) return liveFetch("/api/v1/me/membership/applications/latest");

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      const latest = db.applications.find((a) => a.userId === user.id);
      if (!latest) {
        return { ok: false, status: 404, data: { success: false, message: "Belum ada pengajuan membership." } };
      }
      return { ok: true, status: 200, data: { success: true, data: latest } };
    },

    /**
     * Endpoint #10: GET /api/v1/membership/applications/:applicationId
     */
    async getApplicationDetail(applicationId) {
      if (isLiveBackend) return liveFetch(`/api/v1/membership/applications/${applicationId}`);

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      const app = db.applications.find((a) => a.applicationId === applicationId);
      if (!app) return { ok: false, status: 404, data: { success: false, message: "Pengajuan tidak ditemukan." } };
      if (user.role !== "ADMIN" && app.userId !== user.id) {
        return { ok: false, status: 403, data: { success: false, message: "Akses ditolak." } };
      }
      return { ok: true, status: 200, data: { success: true, data: app } };
    },

    /**
     * DELETE /api/v1/me/membership — Batalkan pengajuan PENDING atau Hapus membership ACTIVE
     */
    async cancelOrDeleteMembership() {
      if (isLiveBackend) {
        return liveFetch("/api/v1/me/membership", { method: "DELETE" });
      }

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      const prevStatus = user.membershipStatus;
      db.applications.forEach((a) => {
        if (a.userId === user.id && (a.status === "PENDING" || a.status === "APPROVED")) {
          a.status = "CANCELLED";
        }
      });

      user.membershipStatus = "INACTIVE";
      user.joinedAt = null;
      user.expiresAt = null;

      db.notifications.unshift({
        id: `NOTIF-${String(db.seq.notif++).padStart(3, "0")}`,
        userId: user.id,
        title: prevStatus === "ACTIVE" ? "Membership Dinonaktifkan" : "Verifikasi Membership Dibatalkan",
        message:
          prevStatus === "ACTIVE"
            ? "Keanggotaan membership Anda telah dihapus."
            : "Pengajuan verifikasi membership Anda telah dibatalkan.",
        createdAt: new Date().toISOString(),
        isRead: false,
      });

      saveMockDb(db);
      return {
        ok: true,
        status: 200,
        data: { success: true, message: "Status membership berhasil diperbarui menjadi tidak aktif." },
      };
    },

    /**
     * Endpoint #11: GET /api/v1/admin/membership/applications?status=PENDING
     * (MembershipVerificationService)
     */
    async getAdminApplications(status = "PENDING") {
      if (isLiveBackend) {
        const q = status ? `?status=${encodeURIComponent(status)}` : "";
        return liveFetch(`/api/v1/admin/membership/applications${q}`);
      }

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };
      if (user.role !== "ADMIN") return { ok: false, status: 403, data: { success: false, message: "Khusus Admin." } };

      const list = status
        ? db.applications.filter((a) => a.status === status)
        : db.applications;

      return { ok: true, status: 200, data: { success: true, data: list } };
    },

    /**
     * Endpoint #12: PATCH /api/v1/admin/membership/applications/:applicationId/verification
     * (MembershipVerificationService)
     */
    async verifyApplication(applicationId, decision, note) {
      if (isLiveBackend) {
        return liveFetch(`/api/v1/admin/membership/applications/${applicationId}/verification`, {
          method: "PATCH",
          body: { decision, note },
        });
      }

      const db = loadMockDb();
      const admin = getMockCurrentUser(db);
      if (!admin) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };
      if (admin.role !== "ADMIN") return { ok: false, status: 403, data: { success: false, message: "Khusus Admin." } };

      const validDecisions = ["APPROVED", "NEEDS_REVISION", "REJECTED"];
      if (!validDecisions.includes(decision)) {
        return { ok: false, status: 400, data: { success: false, message: "Keputusan verifikasi tidak valid." } };
      }

      const app = db.applications.find((a) => a.applicationId === applicationId);
      if (!app) return { ok: false, status: 404, data: { success: false, message: "Pengajuan tidak ditemukan." } };
      if (app.status !== "PENDING") {
        return { ok: false, status: 409, data: { success: false, message: "Pengajuan ini sudah diproses sebelumnya." } };
      }

      const now = new Date();
      const nextYear = new Date(now);
      nextYear.setFullYear(now.getFullYear() + 1);

      app.status = decision;
      app.adminNote = note || null;
      app.verifiedAt = now.toISOString();

      const applicant = db.users.find((u) => u.id === app.userId);
      if (applicant) {
        if (decision === "APPROVED") {
          applicant.membershipStatus = "ACTIVE";
          applicant.joinedAt = now.toISOString();
          applicant.expiresAt = nextYear.toISOString();
        } else {
          applicant.membershipStatus = decision;
        }
      }

      const labelMap = {
        APPROVED: "Disetujui — Membership Anda sekarang Aktif!",
        NEEDS_REVISION: "Perlu Perbaikan — silakan ajukan ulang dengan dokumen yang sesuai.",
        REJECTED: "Ditolak oleh Admin Verifikator.",
      };

      db.notifications.unshift({
        id: `NOTIF-${String(db.seq.notif++).padStart(3, "0")}`,
        userId: app.userId,
        title: `Hasil Verifikasi ${app.applicationId}`,
        message: labelMap[decision] + (note ? ` Catatan: ${note}` : ""),
        createdAt: now.toISOString(),
        isRead: false,
      });

      saveMockDb(db);

      return {
        ok: true,
        status: 200,
        data: { success: true, message: "Hasil verifikasi berhasil disimpan.", data: app },
      };
    },

    /**
     * Endpoint #13: GET /api/v1/me/notifications (NotificationService)
     */
    async getNotifications() {
      if (isLiveBackend) return liveFetch("/api/v1/me/notifications");

      const db = loadMockDb();
      const user = getMockCurrentUser(db);
      if (!user) return { ok: false, status: 401, data: { success: false, message: "Unauthorized" } };

      const list = db.notifications.filter((n) => n.userId === user.id);
      return { ok: true, status: 200, data: { success: true, data: list } };
    },
  };

  window.GTB_API = Api;
})();
