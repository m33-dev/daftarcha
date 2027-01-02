-- ============================================================================
-- Daftarcha (Дафтарча) v8.3 Migration:
--   WhatsApp OTP Authentication (Registration & Password Reset via +992 phone)
-- ============================================================================

CREATE TABLE IF NOT EXISTS whatsapp_otp_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register', 'reset')),
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '5 minutes'),
  consumed_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_otp_phone_purpose
  ON whatsapp_otp_codes(phone, purpose, created_at DESC);

-- Strictly lock table: zero public policies; accessible only via Edge Function (SERVICE_ROLE_KEY)
ALTER TABLE whatsapp_otp_codes ENABLE ROW LEVEL SECURITY;

-- Ensure shops.phone exists and is indexed for fast phone lookup
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_shops_phone
  ON shops(phone);
