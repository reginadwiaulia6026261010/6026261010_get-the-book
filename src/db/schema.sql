-- ============================================================
-- Get The Book — PostgreSQL Schema (Pure Node.js SOA)
-- ============================================================

CREATE SEQUENCE IF NOT EXISTS user_id_seq START 2;
CREATE SEQUENCE IF NOT EXISTS membership_doc_seq START 1;
CREATE SEQUENCE IF NOT EXISTS membership_app_seq START 1;
CREATE SEQUENCE IF NOT EXISTS notification_seq START 1;

-- 1. Tabel Pengguna (Users)
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(32) PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'USER'
    CHECK (role IN ('USER', 'ADMIN')),
  membership_status VARCHAR(30) NOT NULL DEFAULT 'INACTIVE'
    CHECK (membership_status IN ('INACTIVE', 'PENDING', 'ACTIVE', 'NEEDS_REVISION', 'REJECTED')),
  joined_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Metadata Dokumen Membership
CREATE TABLE IF NOT EXISTS membership_documents (
  document_id VARCHAR(40) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type VARCHAR(20) NOT NULL
    CHECK (document_type IN ('KTP', 'SELFIE_KTP')),
  original_file_name VARCHAR(255) NOT NULL,
  stored_file_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  format VARCHAR(20) NOT NULL,
  size_bytes BIGINT NOT NULL,
  file_data BYTEA,
  status VARCHAR(20) NOT NULL DEFAULT 'VALID',
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE membership_documents
  ADD COLUMN IF NOT EXISTS file_data BYTEA;

CREATE INDEX IF NOT EXISTS idx_membership_documents_user
  ON membership_documents(user_id);

-- 3. Tabel Pengajuan Membership
CREATE TABLE IF NOT EXISTS membership_applications (
  application_id VARCHAR(40) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  nik CHAR(16) NOT NULL,
  ktp_document_id VARCHAR(40) NOT NULL REFERENCES membership_documents(document_id),
  selfie_document_id VARCHAR(40) NOT NULL REFERENCES membership_documents(document_id),
  consent_agreed BOOLEAN NOT NULL DEFAULT FALSE,
  agreed_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'NEEDS_REVISION', 'REJECTED', 'CANCELLED')),
  admin_note TEXT,
  verified_by VARCHAR(32) REFERENCES users(id),
  verified_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_membership_applications_user_status
  ON membership_applications(user_id, status);

-- 4. Tabel Notifikasi
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(40) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications(user_id, created_at DESC);