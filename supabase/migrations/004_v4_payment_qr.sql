-- Daftarcha v4.0 Migration: Payment QR Code & Bank Transfer Details
-- Adds bank/wallet transfer details and compressed QR code image storage to shops.
-- Safe to run after 001_init.sql, 002_v2_features.sql, and 003_v3_control_and_receipts.sql.

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS payment_bank TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS payment_phone TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS payment_card TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS payment_qr_image TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS include_payment_in_receipt BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'shops_payment_bank_check'
  ) THEN
    ALTER TABLE public.shops
      ADD CONSTRAINT shops_payment_bank_check
      CHECK (
        payment_bank IS NULL
        OR payment_bank IN ('alif', 'dc', 'eskhata', 'korti_milli', 'other')
      );
  END IF;
END $$;

COMMENT ON COLUMN public.shops.payment_bank IS 'Selected bank/wallet preset: alif, dc, eskhata, korti_milli, other';
COMMENT ON COLUMN public.shops.payment_phone IS 'Transfer phone/wallet number in +992 format';
COMMENT ON COLUMN public.shops.payment_card IS 'Optional bank card number for transfers';
COMMENT ON COLUMN public.shops.payment_qr_image IS 'Client-compressed QR image data URL (max 400x400, <=50KB)';
COMMENT ON COLUMN public.shops.include_payment_in_receipt IS 'Whether to append payment details and QR to receipts and reminders';
