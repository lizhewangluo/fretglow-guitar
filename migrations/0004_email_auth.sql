-- Real Verified Email (QQ/163/Gmail via Resend) + PBKDF2 Password Auth Migration (0004)

ALTER TABLE unified_users ADD COLUMN email TEXT DEFAULT '';
ALTER TABLE unified_users ADD COLUMN email_verified INTEGER DEFAULT 0;
ALTER TABLE unified_users ADD COLUMN password_hash TEXT DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_unified_users_email ON unified_users(email);

CREATE TABLE IF NOT EXISTS email_verification_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'register',
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER DEFAULT 0,
  used INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_email_codes_lookup ON email_verification_codes(email, purpose, created_at DESC);
