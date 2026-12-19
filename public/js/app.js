/**
 * Get The Book — Interactive UI Controller (Vanilla JS)
 * Implements all 15 UI designs, Tugas 9 UX fixes, and Tugas 10 SOA flows.
 */

(function () {
  const API = window.GTB_API;
  const STATE = window.GTB_STATE;

  // ================= DOM REFERENCES =================
  const loginScreen = document.getElementById("login-screen");
  const adminLoginScreen = document.getElementById("admin-login-screen");
  const appShell = document.getElementById("app-shell");

  // User Sign In & Sign Up controls
  const tabSignin = document.getElementById("tab-signin");
  const tabSignup = document.getElementById("tab-signup");
  const panelSignin = document.getElementById("panel-signin");
  const panelSignup = document.getElementById("panel-signup");
  const loginForm = document.getElementById("login-form");
  const loginUsername = document.getElementById("login-username");
  const loginPassword = document.getElementById("login-password");
  const signupForm = document.getElementById("signup-form");
  const signupFullname = document.getElementById("signup-fullname");
  const signupUsername = document.getElementById("signup-username");
  const signupEmail = document.getElementById("signup-email");
  const signupPassword = document.getElementById("signup-password");
  const signupConfirm = document.getElementById("signup-confirm");
  const loginError = document.getElementById("login-error");
  const loginErrorTitle = document.getElementById("login-error-title");
  const loginErrorText = document.getElementById("login-error-text");

  // Admin Login controls (/admin)
  const adminLoginForm = document.getElementById("admin-login-form");
  const adminUsername = document.getElementById("admin-username");
  const adminPassword = document.getElementById("admin-password");
  const adminLoginError = document.getElementById("admin-login-error");
  const adminLoginErrorText = document.getElementById("admin-login-error-text");

  const pageContent = document.getElementById("page-content");
  const breadcrumbEl = document.getElementById("breadcrumb");
  const topbarUserName = document.getElementById("topbar-user-name");
  const topbarUserAvatar = document.getElementById("topbar-user-avatar");
  const navAdminItem = document.getElementById("nav-admin-item");
  const adminPendingBadge = document.getElementById("admin-pending-badge");
  const apiModeIndicator = document.getElementById("api-mode-indicator");
  const apiModeText = document.getElementById("api-mode-text");

  const notifToggleBtn = document.getElementById("notif-toggle-btn");
  const notifDropdown = document.getElementById("notif-dropdown");
  const notifDot = document.getElementById("notif-dot");
  const notifCount = document.getElementById("notif-count");
  const notifList = document.getElementById("notif-list");

  const sidebar = document.getElementById("sidebar");
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");

  const confirmModal = document.getElementById("confirm-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalSubtitle = document.getElementById("modal-subtitle");
  const modalDesc = document.getElementById("modal-desc");
  const modalConfirmBtn = document.getElementById("modal-confirm-btn");
  const modalCancelBtn = document.getElementById("modal-cancel-btn");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const toastContainer = document.getElementById("toast-container");

  let modalConfirmHandler = null;

  // ================= HELPERS =================
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const parts = (name || "U").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function maskNik(nik) {
    const clean = String(nik || "");
    if (clean.length < 4) return "•••• •••• •••• ••••";
    return `•••• •••• •••• ${clean.slice(-4)}`;
  }

  function formatDateID(iso) {
    if (!iso) return "-";
    try {
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(iso));
    } catch (_) {
      return iso;
    }
  }

  function showToast(message, type = "default") {
    const el = document.createElement("div");
    el.className = `toast ${type === "success" ? "is-success" : type === "error" ? "is-error" : ""}`;
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function withAuthTokenUrl(url) {
    if (!url) return null;
    if (url.startsWith("data:")) return url;
    const token = API.getToken();
    if (!token) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}token=${encodeURIComponent(token)}`;
  }

  // ================= MODAL =================
  function openConfirmModal({ title, subtitle, desc, confirmLabel, onConfirm }) {
    modalTitle.textContent = title;
    modalSubtitle.textContent = subtitle;
    modalDesc.textContent = desc;
    modalConfirmBtn.textContent = confirmLabel;
    modalConfirmHandler = onConfirm;
    confirmModal.classList.remove("hidden");
  }

  function closeConfirmModal() {
    confirmModal.classList.add("hidden");
    modalConfirmHandler = null;
  }

  modalCancelBtn.addEventListener("click", closeConfirmModal);
  modalCloseBtn.addEventListener("click", closeConfirmModal);
  confirmModal.addEventListener("click", (e) => {
    if (e.target === confirmModal) closeConfirmModal();
  });
  modalConfirmBtn.addEventListener("click", async () => {
    if (typeof modalConfirmHandler === "function") {
      modalConfirmBtn.disabled = true;
      try {
        await modalConfirmHandler();
      } finally {
        modalConfirmBtn.disabled = false;
        closeConfirmModal();
      }
    }
  });

  // ================= ICONS (SVG) =================
  const ICONS = {
    checkCircle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm-1.2 14.3-3.6-3.6 1.4-1.4 2.2 2.2 4.8-4.8 1.4 1.4z"/></svg>`,
    xCircle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm3.7 12.3-1.4 1.4L12 13.4l-2.3 2.3-1.4-1.4L10.6 12 8.3 9.7l1.4-1.4L12 10.6l2.3-2.3 1.4 1.4L13.4 12z"/></svg>`,
    alertCircle: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-2h2zm0-4h-2V7h2z"/></svg>`,
    alertOutline: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
    warningTriangle: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    clock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    calendar: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
    crown: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M5 16 3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/></svg>`,
    trash: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    idCard: `<svg width="56" height="44" viewBox="0 0 56 44" fill="none"><rect x="2" y="4" width="52" height="36" rx="5" fill="#9ca9b4"/><circle cx="17" cy="19" r="5" fill="#eef2f5"/><path d="M10 31c0-3.5 3.1-6 7-6s7 2.5 7 6" fill="#eef2f5"/><rect x="29" y="16" width="17" height="3.5" rx="1.75" fill="#eef2f5"/><rect x="29" y="24" width="12" height="3.5" rx="1.75" fill="#eef2f5"/></svg>`,
    docNeutral: `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
    docCheck: `<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>`,
    imageUpload: `<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>`,
    checkBig: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  };

  // ================= AUTH & DATA LOADING =================
  async function loadUserData() {
    const [profileRes, statusRes, latestRes, notifRes] = await Promise.all([
      API.getProfile(),
      API.getMembershipStatus(),
      API.getLatestApplication(),
      API.getNotifications(),
    ]);

    if (!profileRes.ok) {
      logout(false);
      return false;
    }

    STATE.user = profileRes.data.data;
    STATE.membership = statusRes.ok
      ? statusRes.data.data
      : { status: "INACTIVE", joinedAt: null, expiresAt: null };
    STATE.latestApplication = latestRes.ok ? latestRes.data.data : null;
    STATE.notifications = notifRes.ok ? notifRes.data.data || [] : [];

    if (STATE.user.role === "ADMIN") {
      navAdminItem.classList.remove("hidden");
      const adminRes = await API.getAdminApplications("PENDING");
      STATE.adminApplications = adminRes.ok ? adminRes.data.data || [] : [];
      if (STATE.adminApplications.length > 0) {
        adminPendingBadge.textContent = STATE.adminApplications.length;
        adminPendingBadge.classList.remove("hidden");
      } else {
        adminPendingBadge.classList.add("hidden");
      }
    } else {
      navAdminItem.classList.add("hidden");
    }

    topbarUserName.textContent = STATE.user.fullName;
    topbarUserAvatar.textContent = getInitials(STATE.user.fullName);
    renderNotifications();
    return true;
  }

  function renderNotifications() {
    const list = STATE.notifications || [];
    notifCount.textContent = list.length;
    if (list.length > 0) {
      notifDot.classList.remove("hidden");
      notifList.innerHTML = list
        .map(
          (n) => `
          <div class="notif-item">
            <div class="notif-item-title">${escapeHtml(n.title)}</div>
            <div class="notif-item-msg">${escapeHtml(n.message)}</div>
            <div class="notif-item-time">${formatDateID(n.createdAt)}</div>
          </div>`
        )
        .join("");
    } else {
      notifDot.classList.add("hidden");
      notifList.innerHTML = `<p class="notif-empty">Belum ada notifikasi.</p>`;
    }
  }

  function switchAuthTab(mode) {
    loginError.classList.add("hidden");
    const isSignup = mode === "signup";
    tabSignin.classList.toggle("active", !isSignup);
    tabSignup.classList.toggle("active", isSignup);
    tabSignin.setAttribute("aria-selected", String(!isSignup));
    tabSignup.setAttribute("aria-selected", String(isSignup));
    panelSignin.classList.toggle("hidden", isSignup);
    panelSignup.classList.toggle("hidden", !isSignup);
  }

  function showAuthScreen() {
    appShell.classList.add("hidden");
    if (API.isAdminPortal()) {
      loginScreen.classList.add("hidden");
      adminLoginScreen.classList.remove("hidden");
      document.title = "Portal Admin — Get The Book";
    } else {
      adminLoginScreen.classList.add("hidden");
      loginScreen.classList.remove("hidden");
      document.title = "Get The Book — Pengajuan Membership";
    }
  }

  function showAppShell() {
    loginScreen.classList.add("hidden");
    adminLoginScreen.classList.add("hidden");
    appShell.classList.remove("hidden");
  }

  function logout(showMsg = true) {
    API.setToken("");
    STATE.user = null;
    STATE.resetWizard();
    showAuthScreen();
    if (showMsg) showToast("Anda telah keluar dari akun.");
  }

  async function handleUserLogin(identifier, password) {
    loginError.classList.add("hidden");
    const res = await API.login(identifier, password);
    if (!res.ok) {
      loginErrorTitle.textContent = "Sign In gagal";
      loginErrorText.textContent = res.data?.message || "Username atau kata sandi tidak valid.";
      loginError.classList.remove("hidden");
      return;
    }

    const ok = await loadUserData();
    if (ok) {
      showAppShell();
      STATE.currentView = "profil";
      renderCurrentView();
      showToast(`Selamat datang, ${STATE.user.fullName}!`, "success");
    }
  }

  async function handleUserSignup() {
    loginError.classList.add("hidden");
    const fullName = signupFullname.value.trim();
    const username = signupUsername.value.trim();
    const email = signupEmail.value.trim();
    const password = signupPassword.value;
    const confirm = signupConfirm.value;

    if (password !== confirm) {
      loginErrorTitle.textContent = "Sign Up gagal";
      loginErrorText.textContent = "Konfirmasi kata sandi tidak cocok.";
      loginError.classList.remove("hidden");
      return;
    }

    const res = await API.register({ fullName, username, email, password });
    if (!res.ok) {
      loginErrorTitle.textContent = "Sign Up gagal";
      loginErrorText.textContent = res.data?.message || "Gagal mendaftarkan akun baru.";
      loginError.classList.remove("hidden");
      return;
    }

    signupForm.reset();
    const ok = await loadUserData();
    if (ok) {
      showAppShell();
      STATE.currentView = "profil";
      renderCurrentView();
      showToast(`Akun berhasil dibuat! Selamat datang, ${STATE.user.fullName}.`, "success");
    }
  }

  async function handleAdminLogin(identifier, password) {
    adminLoginError.classList.add("hidden");
    const res = await API.adminLogin(identifier, password);
    if (!res.ok) {
      adminLoginErrorText.textContent = res.data?.message || "Login Admin gagal.";
      adminLoginError.classList.remove("hidden");
      return;
    }

    const ok = await loadUserData();
    if (ok) {
      showAppShell();
      STATE.currentView = "admin";
      renderCurrentView();
      showToast(`Masuk ke Portal Admin (${STATE.user.fullName})`, "success");
    }
  }

  tabSignin.addEventListener("click", () => switchAuthTab("signin"));
  tabSignup.addEventListener("click", () => switchAuthTab("signup"));
  document.getElementById("goto-signup").addEventListener("click", () => switchAuthTab("signup"));
  document.getElementById("goto-signin").addEventListener("click", () => switchAuthTab("signin"));

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleUserLogin(loginUsername.value, loginPassword.value);
  });

  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleUserSignup();
  });

  adminLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleAdminLogin(adminUsername.value, adminPassword.value);
  });

  document.getElementById("btn-logout").addEventListener("click", () => logout(true));

  // Sidebar & topbar controls
  document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = btn.getAttribute("data-nav");
      sidebar.classList.remove("is-open");
      STATE.currentView = target;
      await loadUserData();
      renderCurrentView();
    });
  });

  mobileMenuBtn.addEventListener("click", () => {
    sidebar.classList.toggle("is-open");
  });

  notifToggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    notifDropdown.classList.toggle("hidden");
  });

  document.addEventListener("click", (e) => {
    if (!notifDropdown.contains(e.target) && e.target !== notifToggleBtn) {
      notifDropdown.classList.add("hidden");
    }
  });

  function updateSidebarActive(navKey) {
    document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-nav") === navKey);
    });
  }

  // ================= ROUTER / VIEW DISPATCHER =================
  function renderCurrentView() {
    window.scrollTo(0, 0);
    const view = STATE.currentView;
    if (view === "profil") {
      updateSidebarActive("profil");
      breadcrumbEl.textContent = "Beranda / Profil Saya / Profil Saya";
      renderProfilView();
    } else if (view === "wizard") {
      updateSidebarActive("profil");
      renderWizardView();
    } else if (view === "success") {
      updateSidebarActive("profil");
      breadcrumbEl.textContent = "Beranda / Profil Saya / Pengajuan Berhasil";
      renderSuccessView();
    } else if (view === "status") {
      updateSidebarActive("profil");
      breadcrumbEl.textContent = "Beranda / Profil Saya / Menunggu Verifikasi";
      renderStatusView();
    } else if (view === "admin") {
      updateSidebarActive("admin");
      breadcrumbEl.textContent = "Beranda / Verifikasi Admin / Daftar Pengajuan";
      renderAdminView();
    } else if (view === "beranda") {
      updateSidebarActive("beranda");
      breadcrumbEl.textContent = "Beranda";
      renderSimpleInfoView("Beranda", "Selamat datang di sistem perpustakaan digital Get The Book.");
    } else if (view === "katalog") {
      updateSidebarActive("katalog");
      breadcrumbEl.textContent = "Beranda / Katalog Buku";
      renderCatalogView();
    } else if (view === "library") {
      updateSidebarActive("library");
      breadcrumbEl.textContent = "Beranda / Library";
      renderSimpleInfoView(
        "Library Saya",
        STATE.membership.status === "ACTIVE"
          ? "Membership Anda aktif. Anda dapat meminjam dan mereservasi koleksi buku perpustakaan."
          : "Ajukan membership melalui menu Profil Saya untuk mengakses peminjaman buku."
      );
    } else if (view === "akun") {
      updateSidebarActive("akun");
      breadcrumbEl.textContent = "Beranda / Pengaturan / Akun";
      renderSimpleInfoView("Pengaturan Akun", `Terlogin sebagai ${STATE.user.fullName} (${STATE.user.email}) — Role: ${STATE.user.role}.`);
    }
  }

  // ================= VIEW 1: PROFIL SAYA (Images 13, 14, 15) =================
  function renderProfilView() {
    const user = STATE.user;
    const status = STATE.membership.status;
    const app = STATE.latestApplication;

    let leftStatusHtml = "";
    let rightCardHtml = "";
    let bottomDangerHtml = "";

    if (status === "ACTIVE") {
      leftStatusHtml = `
        <div class="status-pill status-pill-active">${ICONS.checkCircle} Member aktif</div>
        <p class="status-note">Membership Anda saat ini aktif dan dapat digunakan untuk mengakses layanan peminjaman buku.</p>
      `;

      rightCardHtml = `
        <div class="card card-outline-dark">
          <h2 class="card-title">Informasi Membership</h2>
          <div class="membership-status-bar">${ICONS.checkCircle} Status: Aktif</div>
          <div class="membership-meta-list">
            <div class="membership-meta-item">
              <span class="membership-meta-label">${ICONS.calendar} Bergabung sejak:</span>
              <span class="membership-meta-value">${formatDateID(STATE.membership.joinedAt)}</span>
            </div>
            <div class="membership-meta-item">
              <span class="membership-meta-label">${ICONS.calendar} Masa berlaku:</span>
              <span class="membership-meta-value">${formatDateID(STATE.membership.expiresAt)}</span>
            </div>
          </div>
          <div class="benefits-header">Keuntungan Member</div>
          <ul class="benefits-list">
            <li><span class="benefits-check">✓</span><span>Meminjam buku dari koleksi perpustakaan</span></li>
            <li><span class="benefits-check">✓</span><span>Melakukan reservasi (pemesanan) buku</span></li>
            <li><span class="benefits-check">✓</span><span>Melihat riwayat peminjaman buku</span></li>
          </ul>
        </div>
      `;

      bottomDangerHtml = `
        <div class="danger-card">
          <div class="danger-card-title">${ICONS.warningTriangle} Hapus Membership</div>
          <p class="danger-card-desc">Hapus membership akan menonaktifkan keanggotaan Anda dan Anda tidak dapat lagi mengakses layanan member.</p>
          <button type="button" class="btn btn-danger" id="btn-delete-membership">
            ${ICONS.trash} Hapus Membership
          </button>
        </div>
      `;
    } else if (status === "PENDING") {
      leftStatusHtml = `
        <div class="status-pill status-pill-pending">${ICONS.clock} Menunggu Verifikasi Admin</div>
        <p class="status-note">Pengajuan membership Anda sedang diperiksa oleh Admin. Pengguna belum dapat meminjam buku sampai disetujui.</p>
      `;

      rightCardHtml = `
        <div class="card card-outline-dark">
          <h2 class="card-title">Informasi Membership</h2>
          <div class="side-status-row">
            <span class="info-label">ID</span>
            <span class="info-value">${escapeHtml(app?.applicationId || "MBR-2026-001")}</span>
          </div>
          <div class="side-status-row">
            <span class="info-label">Status</span>
            <span class="info-value">Pending</span>
          </div>
          <p class="side-status-note">Admin sedang meninjau kelengkapan identitas dan dokumen yang Anda kirimkan.</p>
          <div class="side-status-actions">
            <button type="button" class="btn btn-primary btn-block" id="btn-view-pending-status">Lihat Status Pengajuan →</button>
            <button type="button" class="btn btn-ghost-danger btn-block" id="btn-cancel-verification">Batalkan Verifikasi</button>
          </div>
        </div>
      `;
    } else {
      const isRevision = status === "NEEDS_REVISION";
      const isRejected = status === "REJECTED";

      if (isRevision) {
        leftStatusHtml = `
          <div class="status-pill status-pill-revision">${ICONS.alertOutline} Perlu Perbaikan</div>
          <p class="status-note">Pengajuan sebelumnya memerlukan perbaikan.${app?.adminNote ? ` Catatan Admin: <strong>${escapeHtml(app.adminNote)}</strong>` : ""}</p>
        `;
      } else if (isRejected) {
        leftStatusHtml = `
          <div class="status-pill status-pill-rejected">${ICONS.xCircle} Pengajuan Ditolak</div>
          <p class="status-note">Pengajuan membership sebelumnya ditolak.${app?.adminNote ? ` Catatan Admin: <strong>${escapeHtml(app.adminNote)}</strong>` : ""}</p>
        `;
      } else {
        leftStatusHtml = `
          <div class="status-pill status-pill-inactive">${ICONS.xCircle} Member tidak aktif</div>
          <p class="status-note">Anda tidak terdaftar sebagai member. Ajukan membership untuk mengakses layanan peminjaman buku.</p>
        `;
      }

      rightCardHtml = `
        <div class="card card-outline-dark">
          <h2 class="card-title">Informasi Membership</h2>
          <div class="membership-empty-body">
            <div class="membership-id-icon">${ICONS.idCard}</div>
            <p class="membership-empty-text">Anda belum memiliki membership aktif.</p>
            <button type="button" class="btn btn-primary" id="btn-start-membership">
              ${ICONS.crown} ${isRevision || isRejected ? "Ajukan Ulang Membership →" : "Ajukan Membership →"}
            </button>
          </div>
        </div>
      `;
    }

    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">PROFIL PEMINJAM</div>
        <h1 class="page-title">Profil Saya</h1>
        <p class="page-subtitle">Kelola data pribadi dan status keanggotaan perpustakaan.</p>
      </div>

      <div class="profile-grid">
        <div class="card card-outline-dark">
          <h2 class="card-title">Informasi Akun</h2>
          <div class="info-table">
            <div class="info-row">
              <span class="info-label">Nama</span>
              <span class="info-value">${escapeHtml(user.fullName)}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Username</span>
              <span class="info-value">${escapeHtml(user.username)}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Email</span>
              <span class="info-value">${escapeHtml(user.email)}</span>
            </div>
          </div>

          <div class="divider"></div>

          <h3 class="status-section-title">Status Keanggotaan</h3>
          ${leftStatusHtml}
        </div>

        ${rightCardHtml}
      </div>

      ${bottomDangerHtml}
    `;

    // Bindings
    const startBtn = document.getElementById("btn-start-membership");
    if (startBtn) {
      startBtn.addEventListener("click", () => {
        STATE.resetWizard();
        STATE.currentView = "wizard";
        renderCurrentView();
      });
    }

    const viewStatusBtn = document.getElementById("btn-view-pending-status");
    if (viewStatusBtn) {
      viewStatusBtn.addEventListener("click", () => {
        STATE.currentView = "status";
        renderCurrentView();
      });
    }

    const cancelVerifBtn = document.getElementById("btn-cancel-verification");
    if (cancelVerifBtn) {
      cancelVerifBtn.addEventListener("click", () => {
        openConfirmModal({
          title: "Batalkan Verifikasi Membership",
          subtitle: "Yakin ingin membatalkan verifikasi membership?",
          desc: "Proses verifikasi yang sedang berjalan akan dibatalkan dan Anda tidak akan terdaftar sebagai member.",
          confirmLabel: "Ya, Batalkan Verifikasi",
          onConfirm: async () => {
            const res = await API.cancelOrDeleteMembership();
            if (res.ok) {
              await loadUserData();
              renderCurrentView();
              showToast("Verifikasi membership berhasil dibatalkan.");
            } else {
              showToast(res.data?.message || "Gagal membatalkan verifikasi.", "error");
            }
          },
        });
      });
    }

    const deleteMemBtn = document.getElementById("btn-delete-membership");
    if (deleteMemBtn) {
      deleteMemBtn.addEventListener("click", () => {
        openConfirmModal({
          title: "Hapus Membership",
          subtitle: "Yakin ingin menonaktifkan membership Anda?",
          desc: "Keanggotaan Anda akan dinonaktifkan dan Anda tidak dapat lagi mengakses layanan peminjaman buku sebagai member.",
          confirmLabel: "Ya, Hapus Membership",
          onConfirm: async () => {
            const res = await API.cancelOrDeleteMembership();
            if (res.ok) {
              await loadUserData();
              renderCurrentView();
              showToast("Membership Anda telah dinonaktifkan.");
            } else {
              showToast(res.data?.message || "Gagal menghapus membership.", "error");
            }
          },
        });
      });
    }
  }

  // ================= STEPPER COMPONENT =================
  function renderStepper(activeStep, bordered = false) {
    const steps = [
      { num: 1, label: "Data diri" },
      { num: 2, label: "Dokumen KTP" },
      { num: 3, label: "Foto verifikasi" },
      { num: 4, label: "Periksa & kirim" },
    ];

    return `
      <div class="stepper ${bordered ? "stepper-bordered" : ""}">
        ${steps
          .map((s) => {
            const isDone = s.num < activeStep;
            const isActive = s.num === activeStep;
            const cls = isDone ? "is-done" : isActive ? "is-active" : "";
            const circleContent = isDone ? "✓" : s.num;
            return `
              <div class="step-item ${cls}">
                <span class="step-circle">${circleContent}</span>
                <span>${s.label}</span>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  // ================= VIEW 2: 4-STEP WIZARD =================
  function renderWizardView() {
    window.scrollTo(0, 0);
    const step = STATE.wizard.step;
    if (step === 1) renderStep1();
    else if (step === 2) renderStep2();
    else if (step === 3) renderStep3();
    else renderStep4();
  }

  // ---- STEP 1: DATA DIRI (Images 8 & 9) ----
  function renderStep1() {
    breadcrumbEl.textContent = "Beranda / Profil Saya / Form Membership";
    const w = STATE.wizard;
    const nikVal = w.nik;
    const digitsCount = nikVal.length;
    const isNumeric16 = /^\d{16}$/.test(nikVal);
    const showError = w.nikTouched && !isNumeric16;
    const showValid = isNumeric16;

    const inputClass = showError ? "is-error" : showValid ? "is-valid" : "";
    const counterClass = showError ? "is-error" : showValid ? "is-valid" : "";

    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">PENGAJUAN MEMBERSHIP</div>
        <h1 class="page-title">Form Pengajuan Membership</h1>
        <p class="page-subtitle">Tahap 1 dari 4 - isi data identitas sesuai dokumen.</p>
      </div>

      <div class="card card-outline-dark">
        ${renderStepper(1, true)}

        <h2 class="section-heading">Lengkapi data identitas</h2>

        <div class="form-group">
          <label for="input-fullname" class="form-label">Nama lengkap</label>
          <input type="text" id="input-fullname" class="form-input" value="${escapeHtml(STATE.user.fullName)}" readonly />
          <span class="form-helper">Nama diambil dari profil pengguna.</span>
        </div>

        <div class="form-group">
          <label for="input-nik" class="form-label">Nomor Induk Kependudukan (NIK) *</label>
          <div class="form-input-wrap">
            <input
              type="text"
              id="input-nik"
              class="form-input has-counter ${inputClass}"
              placeholder="Masukkan 16 digit NIK"
              maxlength="16"
              inputmode="numeric"
              value="${escapeHtml(nikVal)}"
            />
            <span class="input-counter ${counterClass}" id="nik-counter">${digitsCount}/16</span>
          </div>
          <div id="nik-feedback">
            ${
              showError
                ? `<div class="form-feedback is-error">▲ ${escapeHtml(w.nikError || "NIK harus terdiri dari 16 digit")}</div>`
                : showValid
                  ? `<div class="form-feedback is-valid">NIK Valid</div>`
                  : `<span class="form-helper">Masukkan 16 digit angka sesuai KTP.</span>`
            }
          </div>
        </div>

        <div class="card-actions">
          <button type="button" class="btn btn-outline" id="step1-cancel">Batal</button>
          <button type="button" class="btn btn-dark" id="step1-next" ${isNumeric16 ? "" : "disabled"}>Lanjutkan →</button>
        </div>
      </div>
    `;

    const nikInput = document.getElementById("input-nik");
    const nikCounter = document.getElementById("nik-counter");
    const nikFeedback = document.getElementById("nik-feedback");
    const nextBtn = document.getElementById("step1-next");

    function updateNikUI(val, touched) {
      STATE.wizard.nik = val;
      STATE.wizard.nikTouched = touched;
      const valid = /^\d{16}$/.test(val);
      const hasNonDigit = /[^\d]/.test(val);

      nikCounter.textContent = `${val.length}/16`;
      nikInput.classList.remove("is-error", "is-valid");
      nikCounter.classList.remove("is-error", "is-valid");

      if (valid) {
        STATE.wizard.nikError = "";
        nikInput.classList.add("is-valid");
        nikCounter.classList.add("is-valid");
        nikFeedback.innerHTML = `<div class="form-feedback is-valid">NIK Valid</div>`;
        nextBtn.disabled = false;
      } else if (touched) {
        const msg = hasNonDigit
          ? "NIK hanya boleh berisi angka (16 digit)"
          : "NIK harus terdiri dari 16 digit";
        STATE.wizard.nikError = msg;
        nikInput.classList.add("is-error");
        nikCounter.classList.add("is-error");
        nikFeedback.innerHTML = `<div class="form-feedback is-error">▲ ${msg}</div>`;
        nextBtn.disabled = true;
      } else {
        nikFeedback.innerHTML = `<span class="form-helper">Masukkan 16 digit angka sesuai KTP.</span>`;
        nextBtn.disabled = true;
      }
    }

    nikInput.addEventListener("input", (e) => {
      updateNikUI(e.target.value.trim(), true);
    });

    nikInput.addEventListener("blur", (e) => {
      if (e.target.value.length > 0) updateNikUI(e.target.value.trim(), true);
    });

    document.getElementById("step1-cancel").addEventListener("click", () => {
      STATE.resetWizard();
      STATE.currentView = "profil";
      renderCurrentView();
    });

    nextBtn.addEventListener("click", async () => {
      nextBtn.disabled = true;
      nextBtn.textContent = "Memvalidasi...";
      const res = await API.validateIdentity(STATE.user.fullName, STATE.wizard.nik);
      if (res.ok) {
        STATE.wizard.step = 2;
        renderWizardView();
      } else {
        STATE.wizard.nikTouched = true;
        STATE.wizard.nikError = res.data?.message || "NIK tidak valid.";
        renderStep1();
      }
    });
  }

  // ---- SHARED UPLOAD DROPZONE BUILDER (Steps 2 & 3) ----
  function buildDropzoneHtml(docState, type) {
    const isKtp = type === "ktp";
    const exampleName = isKtp ? "ktp-contoh.jpg" : "selfie-contoh.jpg";

    if (docState.status === "valid") {
      return `
        <div class="dropzone is-valid" id="dropzone-${type}" role="button" tabindex="0">
          <div class="dropzone-icon">${ICONS.docCheck}</div>
          ${docState.previewUrl ? `<img src="${escapeHtml(withAuthTokenUrl(docState.previewUrl))}" alt="Pratinjau dokumen" class="dropzone-preview-img" />` : ""}
          <div class="dropzone-title">${escapeHtml(docState.fileName)}</div>
          <div class="dropzone-pill is-valid">${ICONS.checkCircle} File berhasil diunggah</div>
          <div class="dropzone-subtitle">Ukuran file: ${escapeHtml(docState.sizeLabel)} &nbsp;|&nbsp; Format file: ${escapeHtml(docState.format)}</div>
          <span class="dropzone-btn">Pilih File</span>
        </div>
      `;
    }

    if (docState.status === "error") {
      const subline =
        docState.errorCode === "PAYLOAD_TOO_LARGE"
          ? `Ukuran file: ${escapeHtml(docState.sizeLabel)} (melebihi batas 5 MB)`
          : docState.errorCode === "UNSUPPORTED_MEDIA_TYPE"
            ? isKtp
              ? `Ukuran file: ${escapeHtml(docState.sizeLabel)}`
              : "Format file tidak didukung"
            : docState.errorMessage;

      return `
        <div class="dropzone is-error" id="dropzone-${type}" role="button" tabindex="0">
          <div class="dropzone-icon">${isKtp ? ICONS.docNeutral : ICONS.imageUpload}</div>
          <div class="dropzone-title">${escapeHtml(docState.fileName || (isKtp ? "Unggah dokumen KTP" : "Unggah foto verifikasi"))}</div>
          <div class="dropzone-pill is-error">${ICONS.alertOutline} File tidak valid</div>
          <div class="dropzone-subtitle">${subline}</div>
          <span class="dropzone-btn">Pilih File</span>
          <div class="dropzone-hint">Format file: JPG / PNG • Ukuran maksimal: 5 MB</div>
        </div>
      `;
    }

    // Empty / Required state (matching image 3)
    return `
      <div class="dropzone is-error" id="dropzone-${type}" role="button" tabindex="0">
        <div class="dropzone-icon">${isKtp ? ICONS.docNeutral : ICONS.imageUpload}</div>
        <div class="dropzone-title">${isKtp ? "Unggah dokumen KTP" : "Unggah foto verifikasi"}</div>
        <div class="dropzone-subtitle">${isKtp ? "Format: JPG / JPEG / PNG • Maksimal 5 MB" : "Wajah dan KTP terlihat jelas"}</div>
        <span class="dropzone-btn">Pilih File</span>
        <div class="dropzone-hint">Contoh: ${exampleName} • Klik atau tarik file ke area ini</div>
      </div>
    `;
  }

  function buildUploadAlertHtml(docState, type) {
    const isKtp = type === "ktp";

    if (docState.status === "valid") {
      return `
        <div class="alert-banner alert-success">
          <span class="alert-icon">${ICONS.checkCircle}</span>
          <div>
            <strong class="alert-title">${isKtp ? "Foto KTP berhasil diunggah" : "Foto verifikasi berhasil diunggah"}</strong>
            <p class="alert-desc">${
              isKtp
                ? "Dokumen telah sesuai. Silakan lanjutkan ke tahap berikutnya."
                : "Dokumen telah berhasil diunggah. Silakan lanjutkan ke tahap berikutnya."
            }</p>
          </div>
        </div>
      `;
    }

    if (docState.status === "error") {
      return `
        <div class="alert-banner alert-error">
          <span class="alert-icon">${ICONS.alertCircle}</span>
          <div>
            <strong class="alert-title">${escapeHtml(docState.errorTitle || "Gagal mengunggah dokumen")}</strong>
            <p class="alert-desc">${escapeHtml(docState.errorMessage)}</p>
          </div>
        </div>
      `;
    }

    return `
      <div class="alert-banner alert-error">
        <span class="alert-icon">${ICONS.alertCircle}</span>
        <div>
          <strong class="alert-title">${isKtp ? "Foto KTP wajib diunggah" : "Foto verifikasi wajib diunggah"}</strong>
          <p class="alert-desc">${
            isKtp
              ? "Silakan unggah foto KTP terlebih dahulu sebelum melanjutkan pengajuan membership."
              : "Silakan unggah foto diri dengan KTP terlebih dahulu sebelum melanjutkan pengajuan."
          }</p>
        </div>
      </div>
    `;
  }

  function bindDropzone(type, onUploaded) {
    const dropzone = document.getElementById(`dropzone-${type}`);
    const fileInput = document.getElementById(`file-input-${type}`);
    if (!dropzone || !fileInput) return;

    async function processFile(file) {
      if (!file) return;
      const targetState = type === "ktp" ? STATE.wizard.ktp : STATE.wizard.selfie;

      const res = await API.uploadDocument(type, file);
      if (res.ok) {
        const d = res.data.data;
        targetState.status = "valid";
        targetState.documentId = d.documentId;
        targetState.fileName = d.fileName;
        targetState.sizeLabel = d.sizeLabel || API.formatFileSizeID(file.size);
        targetState.format = d.format || "JPG";
        targetState.previewUrl = d.previewUrl || null;
        targetState.errorCode = "";
        targetState.errorTitle = "";
        targetState.errorMessage = "";
      } else {
        targetState.status = "error";
        targetState.documentId = null;
        targetState.fileName = res.data?.fileMeta?.fileName || file.name;
        targetState.sizeLabel = res.data?.fileMeta?.sizeLabel || API.formatFileSizeID(file.size);
        targetState.format = "";
        targetState.previewUrl = null;
        targetState.errorCode =
          res.data?.code ||
          (res.status === 413
            ? "PAYLOAD_TOO_LARGE"
            : res.status === 415
              ? "UNSUPPORTED_MEDIA_TYPE"
              : "UPLOAD_ERROR");
        targetState.errorTitle =
          res.data?.title ||
          (res.status === 413
            ? "Ukuran file terlalu besar"
            : res.status === 415
              ? "Format file tidak didukung"
              : "Gagal mengunggah dokumen");
        targetState.errorMessage = res.data?.message || "Silakan unggah file yang sesuai.";
      }
      onUploaded();
    }

    dropzone.addEventListener("click", () => fileInput.click());
    dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
      }
    });

    fileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) processFile(file);
      fileInput.value = "";
    });

    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("is-dragover");
    });
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) processFile(file);
    });
  }

  // ---- STEP 2: UNGGAH FOTO KTP (Images 1 & 2) ----
  function renderStep2() {
    breadcrumbEl.textContent = "Beranda / Profil Saya / Unggah KTP";
    const ktp = STATE.wizard.ktp;
    const isValid = ktp.status === "valid";

    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">PENGAJUAN MEMBERSHIP</div>
        <h1 class="page-title">Unggah Foto KTP</h1>
        <p class="page-subtitle">Tahap 2 dari 4 - gunakan foto KTP yang jelas dan mudah dibaca.</p>
      </div>

      <div class="card">
        ${renderStepper(2, false)}

        <h2 class="section-heading">Unggah Foto KTP</h2>

        <input type="file" id="file-input-ktp" class="hidden" />
        ${buildDropzoneHtml(ktp, "ktp")}
        ${buildUploadAlertHtml(ktp, "ktp")}

        <div class="card-actions">
          <button type="button" class="btn btn-outline" id="step2-back">← Kembali</button>
          <button type="button" class="btn btn-primary" id="step2-next" ${isValid ? "" : "disabled"}>Lanjutkan →</button>
        </div>
      </div>
    `;

    bindDropzone("ktp", renderStep2);

    document.getElementById("step2-back").addEventListener("click", () => {
      STATE.wizard.step = 1;
      renderWizardView();
    });

    document.getElementById("step2-next").addEventListener("click", () => {
      if (STATE.wizard.ktp.status === "valid") {
        STATE.wizard.step = 3;
        renderWizardView();
      }
    });
  }

  // ---- STEP 3: FOTO DIRI DENGAN KTP (Images 3, 4, 5, 6) ----
  function renderStep3() {
    breadcrumbEl.textContent = "Beranda / Profil Saya / Foto Diri + KTP";
    const selfie = STATE.wizard.selfie;
    const isValid = selfie.status === "valid";

    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">PENGAJUAN MEMBERSHIP</div>
        <h1 class="page-title">Foto Diri dengan KTP</h1>
        <p class="page-subtitle">Tahap 3 dari 4 — siapkan bukti foto untuk validasi pengajuan.</p>
      </div>

      <div class="card">
        ${renderStepper(3, false)}

        <h2 class="section-heading">Unggah Foto Diri dengan KTP</h2>

        <input type="file" id="file-input-selfie" class="hidden" />

        <div class="step3-grid">
          <div>
            ${buildDropzoneHtml(selfie, "selfie")}
          </div>

          <aside class="guide-card">
            <h3 class="guide-title">Panduan Foto</h3>
            <ol class="guide-list">
              <li>1. Pegang KTP di dekat wajah.</li>
              <li>2. Pastikan informasi pada KTP terbaca.</li>
              <li>3. Hindari foto buram atau pencahayaan gelap.</li>
              <li>4. Gunakan latar belakang polos (berwarna terang) tanpa objek lain.</li>
            </ol>
          </aside>
        </div>

        ${buildUploadAlertHtml(selfie, "selfie")}

        <div class="card-actions">
          <button type="button" class="btn btn-outline" id="step3-back">← Kembali</button>
          <button type="button" class="btn btn-primary" id="step3-next" ${isValid ? "" : "disabled"}>Periksa Kelengkapan →</button>
        </div>
      </div>
    `;

    bindDropzone("selfie", renderStep3);

    document.getElementById("step3-back").addEventListener("click", () => {
      STATE.wizard.step = 2;
      renderWizardView();
    });

    document.getElementById("step3-next").addEventListener("click", () => {
      if (STATE.wizard.selfie.status === "valid") {
        STATE.wizard.step = 4;
        renderWizardView();
      }
    });
  }

  // ---- STEP 4: PRATINJAU DATA (Images 11 & 12) ----
  function renderStep4() {
    breadcrumbEl.textContent = "Beranda / Profil Saya / Pratinjau Data";
    const w = STATE.wizard;
    const agreed = w.consentAgreed;

    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">PENGAJUAN MEMBERSHIP</div>
        <h1 class="page-title">Pratinjau Data</h1>
        <p class="page-subtitle">Tahap 4 dari 4 — tinjau kembali seluruh data pengajuan.</p>
      </div>

      <div class="card">
        ${renderStepper(4, false)}

        <h2 class="section-heading">Pratinjau Pengajuan</h2>
        <p class="section-subtext">Pastikan informasi sudah sesuai sebelum diajukan ke Admin.</p>

        <div class="preview-grid">
          <div class="preview-fields">
            <div>
              <div class="preview-field-label">NAMA LENGKAP</div>
              <div class="preview-field-value">${escapeHtml(STATE.user.fullName)}</div>
            </div>
            <div>
              <div class="preview-field-label">NIK</div>
              <div class="preview-field-value">${maskNik(w.nik)}</div>
            </div>
            <div>
              <div class="preview-field-label">FOTO KTP</div>
              <div class="preview-field-value">
                <span>${escapeHtml(w.ktp.fileName)}</span>
                <span class="saved-badge">✓ Tersimpan</span>
              </div>
            </div>
            <div>
              <div class="preview-field-label">FOTO DIRI DENGAN KTP</div>
              <div class="preview-field-value">
                <span>${escapeHtml(w.selfie.fileName)}</span>
                <span class="saved-badge">✓ Tersimpan</span>
              </div>
            </div>
          </div>

          <aside class="summary-box">
            <h3 class="summary-box-title">Ringkasan</h3>
            <div class="summary-pill">Siap diajukan</div>
            <p class="summary-box-desc">Setelah dikirim, data akan memasuki tahap verifikasi oleh Admin.</p>
          </aside>
        </div>

        <label class="consent-box ${agreed ? "is-checked" : ""}" id="consent-box">
          <input type="checkbox" class="consent-checkbox" id="consent-checkbox" ${agreed ? "checked" : ""} />
          <span class="consent-text">
            Saya menyatakan bahwa seluruh data dan dokumen yang saya berikan adalah benar, asli, dan dapat dipertanggungjawabkan.
          </span>
        </label>

        ${
          !agreed
            ? `<div class="consent-warning" id="consent-warning">
                ${ICONS.alertCircle}
                <span>Harap setujui pernyataan kebenaran data untuk melanjutkan pengajuan.</span>
              </div>`
            : ""
        }

        <div id="submit-error-box"></div>

        <div class="card-actions card-actions-between">
          <button type="button" class="btn btn-outline" id="step4-edit">← Edit Pengajuan</button>
          <button type="button" class="btn btn-success" id="step4-submit" ${agreed && !w.submitting ? "" : "disabled"}>
            ${w.submitting ? "Mengirim..." : "Ajukan Membership →"}
          </button>
        </div>
      </div>
    `;

    document.getElementById("consent-checkbox").addEventListener("change", (e) => {
      STATE.wizard.consentAgreed = e.target.checked;
      renderStep4();
    });

    document.getElementById("step4-edit").addEventListener("click", () => {
      STATE.wizard.step = 1;
      renderWizardView();
    });

    document.getElementById("step4-submit").addEventListener("click", async () => {
      if (!STATE.wizard.consentAgreed || STATE.wizard.submitting) return;
      STATE.wizard.submitting = true;
      renderStep4();

      const payload = {
        identity: {
          fullName: STATE.user.fullName,
          nik: STATE.wizard.nik,
        },
        documents: {
          ktpDocumentId: STATE.wizard.ktp.documentId,
          selfieKtpDocumentId: STATE.wizard.selfie.documentId,
        },
        consent: {
          isAgreed: true,
          agreedAt: new Date().toISOString(),
        },
      };

      const valRes = await API.validateSubmission(payload);
      if (!valRes.ok) {
        STATE.wizard.submitting = false;
        renderStep4();
        const errBox = document.getElementById("submit-error-box");
        errBox.innerHTML = `
          <div class="alert-banner alert-error">
            <span class="alert-icon">${ICONS.alertCircle}</span>
            <div>
              <strong class="alert-title">Validasi akhir gagal (${valRes.status})</strong>
              <p class="alert-desc">${escapeHtml(valRes.data?.message || "Pengajuan tidak dapat diproses.")}</p>
            </div>
          </div>
        `;
        return;
      }

      const createRes = await API.createApplication(payload);
      STATE.wizard.submitting = false;

      if (!createRes.ok) {
        renderStep4();
        const errBox = document.getElementById("submit-error-box");
        errBox.innerHTML = `
          <div class="alert-banner alert-error">
            <span class="alert-icon">${ICONS.alertCircle}</span>
            <div>
              <strong class="alert-title">Gagal menyimpan pengajuan (${createRes.status})</strong>
              <p class="alert-desc">${escapeHtml(createRes.data?.message || "Terjadi kesalahan saat menyimpan data.")}</p>
            </div>
          </div>
        `;
        return;
      }

      await loadUserData();
      STATE.currentView = "success";
      renderCurrentView();
    });
  }

  // ================= VIEW 3: PENGAJUAN TERKIRIM (Image 10) =================
  function renderSuccessView() {
    const app = STATE.latestApplication;
    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">PENGAJUAN MEMBERSHIP</div>
        <h1 class="page-title">Pengajuan Terkirim</h1>
        <p class="page-subtitle">Sistem memberi konfirmasi bahwa data berhasil dikirim.</p>
      </div>

      <div class="card success-card">
        <div class="success-check-circle">${ICONS.checkBig}</div>
        <h2 class="success-title">Pengajuan Berhasil Dikirim!</h2>
        <p class="success-subtitle">Pengajuan membership kamu telah diterima dan sedang menunggu pemeriksaan Admin.</p>

        <div class="receipt-box">
          <div class="receipt-row">
            <span class="receipt-label">ID Pengajuan</span>
            <span class="receipt-value">${escapeHtml(app?.applicationId || "MBR-2026-001")}</span>
          </div>
          <div class="receipt-row">
            <span class="receipt-label">Status</span>
            <span class="receipt-value">Menunggu verifikasi</span>
          </div>
        </div>

        <button type="button" class="btn btn-primary" id="btn-go-status">Lihat Status Pengajuan →</button>
      </div>
    `;

    document.getElementById("btn-go-status").addEventListener("click", () => {
      STATE.currentView = "status";
      renderCurrentView();
    });
  }

  // ================= VIEW 4: STATUS MEMBERSHIP (Image 7) =================
  function renderStatusView() {
    const app = STATE.latestApplication;
    if (!app) {
      STATE.currentView = "profil";
      renderCurrentView();
      return;
    }

    const st = app.status; // PENDING | APPROVED | NEEDS_REVISION | REJECTED | CANCELLED
    const isPending = st === "PENDING";
    const isApproved = st === "APPROVED";

    let pillHtml = `<div class="status-pill status-pill-pending">${ICONS.clock} Menunggu Verifikasi Admin</div>`;
    let heroTitle = "Pengajuan sedang diperiksa";
    let heroDesc = "Admin akan meninjau kelengkapan identitas dan dokumen yang kamu kirimkan.";
    let step3Circle = `<span class="tracker-circle is-waiting">3</span>`;
    let step3Sub = "Menunggu";
    let statusLabel = "Pending";

    if (isApproved) {
      pillHtml = `<div class="status-pill status-pill-active">${ICONS.checkCircle} Disetujui Admin</div>`;
      heroTitle = "Membership Anda telah aktif!";
      heroDesc = "Selamat, pengajuan membership Anda telah disetujui dan keanggotaan sudah aktif.";
      step3Circle = `<span class="tracker-circle is-done">✓</span>`;
      step3Sub = "Disetujui";
      statusLabel = "Approved";
    } else if (st === "NEEDS_REVISION") {
      pillHtml = `<div class="status-pill status-pill-revision">${ICONS.alertOutline} Perlu Perbaikan</div>`;
      heroTitle = "Pengajuan memerlukan perbaikan";
      heroDesc = app.adminNote || "Silakan periksa catatan Admin dan ajukan ulang dengan dokumen yang sesuai.";
      step3Circle = `<span class="tracker-circle is-rejected">!</span>`;
      step3Sub = "Perlu Revisi";
      statusLabel = "Needs Revision";
    } else if (st === "REJECTED") {
      pillHtml = `<div class="status-pill status-pill-rejected">${ICONS.xCircle} Pengajuan Ditolak</div>`;
      heroTitle = "Pengajuan ditolak";
      heroDesc = app.adminNote || "Maaf, pengajuan membership Anda belum dapat disetujui.";
      step3Circle = `<span class="tracker-circle is-rejected">×</span>`;
      step3Sub = "Ditolak";
      statusLabel = "Rejected";
    }

    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">PENGAJUAN MEMBERSHIP</div>
        <h1 class="page-title">Status Membership</h1>
        <p class="page-subtitle">Pantau status pengajuan keanggotaan dari halaman profil.</p>
      </div>

      <div class="status-page-grid">
        <div class="card">
          ${pillHtml}
          <h2 class="status-hero-title">${heroTitle}</h2>
          <p class="status-hero-desc">${escapeHtml(heroDesc)}</p>

          <div class="progress-tracker">
            <div class="tracker-step">
              <span class="tracker-circle is-done">✓</span>
              <span class="tracker-title">Diajukan</span>
              <span class="tracker-sub">Lengkap</span>
            </div>
            <div class="tracker-step">
              <span class="tracker-circle is-done">✓</span>
              <span class="tracker-title">Diterima sistem</span>
              <span class="tracker-sub">Tersimpan</span>
            </div>
            <div class="tracker-step">
              ${step3Circle}
              <span class="tracker-title">Verifikasi Admin</span>
              <span class="tracker-sub">${step3Sub}</span>
            </div>
          </div>

          <h3 class="section-heading">Detail Permohonan</h3>
          <div class="preview-fields">
            <div>
              <div class="preview-field-label">NAMA LENGKAP</div>
              <div class="preview-field-value">${escapeHtml(app.fullName)}</div>
            </div>
            <div>
              <div class="preview-field-label">NIK</div>
              <div class="preview-field-value">${maskNik(app.nik)}</div>
            </div>
            <div>
              <div class="preview-field-label">FOTO KTP</div>
              <div class="preview-field-value">
                <span>${escapeHtml(app.ktpFileName)}</span>
                <span class="saved-badge">✓ Tersimpan</span>
              </div>
            </div>
            <div>
              <div class="preview-field-label">FOTO DIRI DENGAN KTP</div>
              <div class="preview-field-value">
                <span>${escapeHtml(app.selfieFileName)}</span>
                <span class="saved-badge">✓ Tersimpan</span>
              </div>
            </div>
          </div>
        </div>

        <aside class="side-status-card">
          <h2 class="card-title">Informasi Status</h2>
          <div class="side-status-row">
            <span class="info-label">ID</span>
            <span class="info-value">${escapeHtml(app.applicationId)}</span>
          </div>
          <div class="side-status-row">
            <span class="info-label">Status</span>
            <span class="info-value">${statusLabel}</span>
          </div>
          <p class="side-status-note">
            ${
              isApproved
                ? "Membership Anda aktif dan siap digunakan untuk meminjam buku."
                : "Pengguna belum dapat meminjam buku sampai membership disetujui."
            }
          </p>
          <div class="side-status-actions">
            <button type="button" class="btn btn-primary btn-block" id="btn-check-result">Lihat Hasil →</button>
            ${
              isPending
                ? `<button type="button" class="btn btn-ghost-danger btn-block" id="btn-status-cancel">Batalkan Verifikasi</button>`
                : ""
            }
          </div>
        </aside>
      </div>
    `;

    document.getElementById("btn-check-result").addEventListener("click", async () => {
      await loadUserData();
      if (STATE.membership.status === "ACTIVE") {
        STATE.currentView = "profil";
        renderCurrentView();
        showToast("Status diperbarui: Membership Aktif!", "success");
      } else {
        renderStatusView();
        showToast("Status terbaru telah dimuat.");
      }
    });

    const cancelBtn = document.getElementById("btn-status-cancel");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        openConfirmModal({
          title: "Batalkan Verifikasi Membership",
          subtitle: "Yakin ingin membatalkan verifikasi membership?",
          desc: "Proses verifikasi yang sedang berjalan akan dibatalkan dan Anda tidak akan terdaftar sebagai member.",
          confirmLabel: "Ya, Batalkan Verifikasi",
          onConfirm: async () => {
            const res = await API.cancelOrDeleteMembership();
            if (res.ok) {
              await loadUserData();
              STATE.currentView = "profil";
              renderCurrentView();
              showToast("Verifikasi membership telah dibatalkan.");
            } else {
              showToast(res.data?.message || "Gagal membatalkan verifikasi.", "error");
            }
          },
        });
      });
    }
  }

  // ================= VIEW 5: ADMIN VERIFICATION PANEL (Endpoints #11 & #12) =================
  function renderAdminView() {
    const apps = STATE.adminApplications || [];

    pageContent.innerHTML = `
      <div class="page-header" style="display:flex; align-items:flex-end; justify-content:space-between; gap:16px; flex-wrap:wrap;">
        <div>
          <div class="page-eyebrow">VERIFIKASI ADMIN (USULAN TUGAS 10)</div>
          <h1 class="page-title">Verifikasi Pengajuan Membership</h1>
          <p class="page-subtitle">Tinjau pengajuan berstatus PENDING dan tetapkan hasil verifikasi.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="btn-admin-refresh">↻ Muat Ulang</button>
      </div>

      ${
        apps.length === 0
          ? `<div class="card">
              <p class="status-note" style="margin-top:0;">Tidak ada pengajuan berstatus <strong>PENDING</strong> saat ini. Login sebagai <strong>regina22its</strong> dan kirim pengajuan membership terlebih dahulu untuk menguji alur verifikasi Admin.</p>
            </div>`
          : `<div class="admin-app-list">
              ${apps
                .map(
                  (a) => `
                <div class="admin-app-card" data-app-id="${escapeHtml(a.applicationId)}">
                  <div class="admin-app-header">
                    <div>
                      <div class="preview-field-label">ID PENGAJUAN</div>
                      <strong>${escapeHtml(a.applicationId)}</strong>
                    </div>
                    <div class="status-pill status-pill-pending">${ICONS.clock} ${escapeHtml(a.status)}</div>
                  </div>
                  <div class="admin-app-meta">
                    <div>
                      <div class="preview-field-label">NAMA LENGKAP</div>
                      <div class="info-value">${escapeHtml(a.fullName)}</div>
                    </div>
                    <div>
                      <div class="preview-field-label">NIK</div>
                      <div class="info-value">${escapeHtml(a.nik)}</div>
                    </div>
                    <div>
                      <div class="preview-field-label">DOKUMEN KTP</div>
                      <div class="info-value">${escapeHtml(a.ktpFileName)}</div>
                      ${a.ktpPreviewUrl ? `<a href="${escapeHtml(withAuthTokenUrl(a.ktpPreviewUrl))}" target="_blank" rel="noopener"><img src="${escapeHtml(withAuthTokenUrl(a.ktpPreviewUrl))}" alt="Foto KTP" class="dropzone-preview-img" style="margin-top:8px;" /></a>` : ""}
                    </div>
                    <div>
                      <div class="preview-field-label">FOTO DIRI + KTP</div>
                      <div class="info-value">${escapeHtml(a.selfieFileName)}</div>
                      ${a.selfiePreviewUrl ? `<a href="${escapeHtml(withAuthTokenUrl(a.selfiePreviewUrl))}" target="_blank" rel="noopener"><img src="${escapeHtml(withAuthTokenUrl(a.selfiePreviewUrl))}" alt="Foto Selfie dengan KTP" class="dropzone-preview-img" style="margin-top:8px;" /></a>` : ""}
                    </div>
                  </div>
                  <div class="admin-verify-form">
                    <label class="form-label">Catatan Verifikasi (opsional)</label>
                    <textarea class="admin-note-input" placeholder="Tulis catatan hasil pemeriksaan dokumen..."></textarea>
                    <div class="admin-action-btns">
                      <button type="button" class="btn btn-success btn-sm" data-decision="APPROVED">✓ Setujui (Approve)</button>
                      <button type="button" class="btn btn-outline btn-sm" data-decision="NEEDS_REVISION">Minta Perbaikan</button>
                      <button type="button" class="btn btn-danger btn-sm" data-decision="REJECTED">× Tolak (Reject)</button>
                    </div>
                  </div>
                </div>`
                )
                .join("")}
            </div>`
      }
    `;

    const refreshBtn = document.getElementById("btn-admin-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", async () => {
        await loadUserData();
        renderAdminView();
        showToast("Daftar pengajuan terbaru telah dimuat.");
      });
    }

    pageContent.querySelectorAll(".admin-app-card").forEach((card) => {
      const appId = card.getAttribute("data-app-id");
      const noteEl = card.querySelector(".admin-note-input");

      card.querySelectorAll("button[data-decision]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const decision = btn.getAttribute("data-decision");
          btn.disabled = true;
          const res = await API.verifyApplication(appId, decision, noteEl.value.trim());
          if (res.ok) {
            showToast(`Pengajuan ${appId} diperbarui menjadi ${decision}.`, "success");
            await loadUserData();
            renderAdminView();
          } else {
            btn.disabled = false;
            showToast(res.data?.message || "Gagal memperbarui verifikasi.", "error");
          }
        });
      });
    });
  }

  // ================= SIMPLE SIDEBAR PLACEHOLDER VIEWS =================
  function renderSimpleInfoView(title, subtitle) {
    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">GET THE BOOK</div>
        <h1 class="page-title">${escapeHtml(title)}</h1>
        <p class="page-subtitle">${escapeHtml(subtitle)}</p>
      </div>
      <div class="card">
        <p class="status-note" style="margin-top:0; margin-bottom:16px;">
          Fokus modul ini adalah <strong>Use Case UC-01 — Pengajuan Membership</strong> pada menu <strong>Profil Saya</strong>.
        </p>
        <button type="button" class="btn btn-primary" id="btn-back-profil">Buka Profil Saya →</button>
      </div>
    `;
    document.getElementById("btn-back-profil").addEventListener("click", () => {
      STATE.currentView = "profil";
      renderCurrentView();
    });
  }

  function renderCatalogView() {
    const canBorrow = STATE.membership.status === "ACTIVE";
    const books = [
      { title: "Service-Oriented Architecture", author: "Thomas Erl" },
      { title: "Designing Data-Intensive Apps", author: "Martin Kleppmann" },
      { title: "Clean Architecture", author: "Robert C. Martin" },
      { title: "Don't Make Me Think", author: "Steve Krug" },
    ];

    pageContent.innerHTML = `
      <div class="page-header">
        <div class="page-eyebrow">KOLEKSI PERPUSTAKAAN</div>
        <h1 class="page-title">Katalog Buku</h1>
        <p class="page-subtitle">${
          canBorrow
            ? "Membership Anda aktif — silakan pinjam koleksi buku di bawah ini."
            : "Ajukan membership di Profil Saya agar dapat meminjam buku."
        }</p>
      </div>
      <div class="book-grid">
        ${books
          .map(
            (b) => `
          <div class="book-card">
            <div class="book-cover">GET THE BOOK</div>
            <div class="book-title">${escapeHtml(b.title)}</div>
            <div class="book-author">${escapeHtml(b.author)}</div>
            <button type="button" class="btn ${canBorrow ? "btn-primary" : "btn-outline"} btn-sm" style="margin-top:8px;" ${canBorrow ? "" : "disabled"}>
              ${canBorrow ? "Pinjam Buku" : "Khusus Member Aktif"}
            </button>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  // ================= BOOTSTRAP =================
  async function bootstrap() {
    const live = await API.init();
    if (live) {
      apiModeIndicator.classList.add("is-live");
      apiModeText.textContent = "Terhubung: Live API";
    } else {
      apiModeIndicator.classList.remove("is-live");
      apiModeText.textContent = "Mode Preview (Mock)";
    }

    if (API.getToken()) {
      const sessionRes = await API.verifySession();
      if (sessionRes.ok) {
        const role = sessionRes.data?.data?.role;
        const portalMatchesRole = API.isAdminPortal() ? role === "ADMIN" : role === "USER";
        if (portalMatchesRole) {
          const ok = await loadUserData();
          if (ok) {
            showAppShell();
            STATE.currentView = API.isAdminPortal() ? "admin" : "profil";
            renderCurrentView();
            return;
          }
        }
      }
      API.setToken("");
    }

    showAuthScreen();
  }

  bootstrap();
})();
