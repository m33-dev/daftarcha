-- «Дафтарча» (Daftarcha) v3.0 Migration
-- Control, Trust & Speed at the Counter:
--   1. Owner PIN hash & default privacy mode on shops
--   2. Promised return date (due_date) on customers + index
--   3. Role attribution (owner / seller) on transactions
--   4. Automatically clear customers.due_date when balance settles to <= 0
-- Does NOT modify 001_init.sql or 002_v2_features.sql.

-- ============================================================================
-- 1. Shops: owner_pin_hash & privacy_mode_default
-- ============================================================================

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS owner_pin_hash TEXT DEFAULT NULL;

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS privacy_mode_default BOOLEAN NOT NULL DEFAULT FALSE;

-- ============================================================================
-- 2. Customers: due_date & index
-- ============================================================================

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS due_date DATE DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_customers_shop_due_date
  ON public.customers(shop_id, due_date);

-- ============================================================================
-- 3. Transactions: created_by_role ('owner' | 'seller')
-- ============================================================================

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS created_by_role TEXT NOT NULL DEFAULT 'owner';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'transactions_created_by_role_check'
  ) THEN
    ALTER TABLE public.transactions
      ADD CONSTRAINT transactions_created_by_role_check
      CHECK (created_by_role IN ('owner', 'seller'));
  END IF;
END
$$;

-- ============================================================================
-- 4. Update balance recalculation trigger to clear due_date when debt is paid off
-- ============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_customer_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID;
  v_old_balance NUMERIC(12, 2);
  v_new_balance NUMERIC(12, 2);
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.customer_id IS DISTINCT FROM NEW.customer_id THEN
    SELECT COALESCE(SUM(CASE WHEN type = 'debt' THEN amount ELSE -amount END), 0)
    INTO v_old_balance
    FROM public.transactions
    WHERE customer_id = OLD.customer_id;

    UPDATE public.customers
    SET
      balance = v_old_balance,
      due_date = CASE WHEN v_old_balance <= 0 THEN NULL ELSE due_date END,
      updated_at = now()
    WHERE id = OLD.customer_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_customer_id := OLD.customer_id;
  ELSE
    v_customer_id := NEW.customer_id;
  END IF;

  SELECT COALESCE(SUM(CASE WHEN type = 'debt' THEN amount ELSE -amount END), 0)
  INTO v_new_balance
  FROM public.transactions
  WHERE customer_id = v_customer_id;

  UPDATE public.customers
  SET
    balance = v_new_balance,
    due_date = CASE WHEN v_new_balance <= 0 THEN NULL ELSE due_date END,
    updated_at = now()
  WHERE id = v_customer_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;
