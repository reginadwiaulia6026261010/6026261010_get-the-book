/**
 * Get The Book — Application & Wizard State
 */

(function () {
  function createEmptyWizard() {
    return {
      step: 1, // 1 | 2 | 3 | 4
      nik: "",
      nikTouched: false,
      nikError: "",
      ktp: {
        status: "empty", // empty | error | valid
        documentId: null,
        fileName: "",
        sizeLabel: "",
        format: "",
        previewUrl: null,
        errorCode: "",
        errorTitle: "",
        errorMessage: "",
      },
      selfie: {
        status: "empty", // empty | error | valid
        documentId: null,
        fileName: "",
        sizeLabel: "",
        format: "",
        previewUrl: null,
        errorCode: "",
        errorTitle: "",
        errorMessage: "",
      },
      consentAgreed: false,
      consentTouched: false,
      submitting: false,
    };
  }

  window.GTB_STATE = {
    user: null,
    membership: {
      status: "INACTIVE", // INACTIVE | PENDING | ACTIVE | NEEDS_REVISION | REJECTED
      joinedAt: null,
      expiresAt: null,
    },
    latestApplication: null,
    notifications: [],
    adminApplications: [],
    currentView: "profil", // beranda | katalog | library | profil | wizard | success | status | admin | akun
    wizard: createEmptyWizard(),
    resetWizard() {
      this.wizard = createEmptyWizard();
    },
  };
})();
