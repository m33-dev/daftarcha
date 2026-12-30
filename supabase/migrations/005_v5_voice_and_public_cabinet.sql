-- Daftarcha v5.0 Migration: Public Read-Only Customer Cabinet (/c/:token)
-- Adds per-customer share tokens and a SECURITY DEFINER RPC without weakening table RLS.
-- Safe to run after 001_init.sql, 002_v2_features.sql, 003_v3_control_and_receipts.sql, and 004_v4_payment_qr.sql.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Share token & toggle columns on customers
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS share_token TEXT DEFAULT encode(gen_random_bytes(8), 'hex'),
  ADD COLUMN IF NOT EXISTS is_share_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- Backfill existing customers that have NULL or empty share_token
UPDATE public.customers
SET share_token = encode(gen_random_bytes(8), 'hex')
WHERE share_token IS NULL OR btrim(share_token) = '';

-- Ensure uniqueness on share_token
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'customers_share_token_key'
  ) THEN
    ALTER TABLE public.customers
      ADD CONSTRAINT customers_share_token_key UNIQUE (share_token);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_customers_share_token
  ON public.customers (share_token);

COMMENT ON COLUMN public.customers.share_token IS 'Opaque hex token for read-only public cabinet link (/c/:token)';
COMMENT ON COLUMN public.customers.is_share_enabled IS 'Owner toggle to enable or revoke public cabinet access for this customer';

-- 2. Secure read-only public cabinet RPC (NO anonymous table access; RLS stays strictly enforced)
CREATE OR REPLACE FUNCTION public.get_public_customer_cabinet(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token TEXT;
  v_customer RECORD;
  v_shop RECORD;
  v_transactions JSONB;
BEGIN
  v_token := btrim(COALESCE(p_token, ''));
  IF v_token = '' OR length(v_token) > 128 THEN
    RETURN NULL;
  END IF;

  SELECT
    c.id,
    c.shop_id,
    c.name,
    c.balance,
    c.due_date,
    c.updated_at
  INTO v_customer
  FROM public.customers c
  WHERE c.share_token = v_token
    AND c.is_share_enabled = TRUE
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT
    s.name,
    s.phone,
    s.language,
    s.payment_bank,
    s.payment_phone,
    s.payment_card,
    s.payment_qr_image
  INTO v_shop
  FROM public.shops s
  WHERE s.id = v_customer.shop_id
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', tx.id,
        'type', tx.type,
        'amount', tx.amount,
        'comment', COALESCE(tx.comment, ''),
        'created_at', tx.created_at
      )
      ORDER BY tx.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_transactions
  FROM (
    SELECT t.id, t.type, t.amount, t.comment, t.created_at
    FROM public.transactions t
    WHERE t.customer_id = v_customer.id
      AND t.shop_id = v_customer.shop_id
    ORDER BY t.created_at DESC
    LIMIT 50
  ) tx;

  RETURN jsonb_build_object(
    'shop', jsonb_build_object(
      'name', v_shop.name,
      'phone', v_shop.phone,
      'language', v_shop.language,
      'payment_bank', v_shop.payment_bank,
      'payment_phone', v_shop.payment_phone,
      'payment_card', v_shop.payment_card,
      'payment_qr_image', v_shop.payment_qr_image
    ),
    'customer', jsonb_build_object(
      'name', v_customer.name,
      'balance', v_customer.balance,
      'due_date', v_customer.due_date,
      'updated_at', v_customer.updated_at
    ),
    'transactions', v_transactions
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_customer_cabinet(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_customer_cabinet(TEXT) TO anon, authenticated;
