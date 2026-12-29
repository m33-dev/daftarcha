-- «Дафтарча» (Daftarcha) — Initial Database Schema
-- Includes shops, customers, transactions, balance recalculation trigger, indexes, and RLS.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  telegram_id BIGINT UNIQUE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  phone TEXT,
  language TEXT NOT NULL DEFAULT 'tg' CHECK (language IN ('tg', 'ru')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  phone TEXT CHECK (phone IS NULL OR phone = '' OR phone ~ '^992[0-9]{9}$'),
  balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT customers_id_shop_id_unique UNIQUE (id, shop_id)
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('debt', 'payment')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transactions_customer_shop_fk
    FOREIGN KEY (customer_id, shop_id)
    REFERENCES public.customers(id, shop_id)
    ON DELETE CASCADE
);

-- ============================================================================
-- 2. Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_customers_shop_id
  ON public.customers(shop_id);

CREATE INDEX IF NOT EXISTS idx_customers_shop_updated
  ON public.customers(shop_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_customer_id
  ON public.transactions(customer_id);

CREATE INDEX IF NOT EXISTS idx_transactions_shop_id
  ON public.transactions(shop_id);

CREATE INDEX IF NOT EXISTS idx_transactions_customer_created
  ON public.transactions(customer_id, created_at DESC);

-- ============================================================================
-- 3. Atomic Customer Balance Recalculation Trigger
-- ============================================================================

CREATE OR REPLACE FUNCTION public.recalculate_customer_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID;
BEGIN
  -- If a transaction is moved between customers on UPDATE, recalculate the old customer too.
  IF TG_OP = 'UPDATE' AND OLD.customer_id IS DISTINCT FROM NEW.customer_id THEN
    UPDATE public.customers
    SET
      balance = COALESCE((
        SELECT SUM(CASE WHEN type = 'debt' THEN amount ELSE -amount END)
        FROM public.transactions
        WHERE customer_id = OLD.customer_id
      ), 0),
      updated_at = now()
    WHERE id = OLD.customer_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_customer_id := OLD.customer_id;
  ELSE
    v_customer_id := NEW.customer_id;
  END IF;

  UPDATE public.customers
  SET
    balance = COALESCE((
      SELECT SUM(CASE WHEN type = 'debt' THEN amount ELSE -amount END)
      FROM public.transactions
      WHERE customer_id = v_customer_id
    ), 0),
    updated_at = now()
  WHERE id = v_customer_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_recalculate_customer_balance ON public.transactions;

CREATE TRIGGER trg_recalculate_customer_balance
  AFTER INSERT OR UPDATE OR DELETE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.recalculate_customer_balance();

-- ============================================================================
-- 4. Row Level Security (RLS)
-- ============================================================================

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Helper: checks whether the authenticated caller owns the target shop.
-- Supports both Supabase Auth (auth_user_id = auth.uid(), including Anonymous Auth)
-- and custom JWT claims carrying telegram_id.
CREATE OR REPLACE FUNCTION public.user_owns_shop(p_shop_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.shops s
    WHERE s.id = p_shop_id
      AND (
        s.auth_user_id = auth.uid()
        OR (
          s.telegram_id IS NOT NULL
          AND (auth.jwt() ->> 'telegram_id') ~ '^[0-9]+$'
          AND s.telegram_id = (auth.jwt() ->> 'telegram_id')::BIGINT
        )
      )
  );
$$;

-- shops policies
DROP POLICY IF EXISTS "shops_select_own" ON public.shops;
CREATE POLICY "shops_select_own"
  ON public.shops
  FOR SELECT
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR (
      telegram_id IS NOT NULL
      AND (auth.jwt() ->> 'telegram_id') ~ '^[0-9]+$'
      AND telegram_id = (auth.jwt() ->> 'telegram_id')::BIGINT
    )
  );

DROP POLICY IF EXISTS "shops_insert_own" ON public.shops;
CREATE POLICY "shops_insert_own"
  ON public.shops
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth_user_id = auth.uid()
  );

DROP POLICY IF EXISTS "shops_update_own" ON public.shops;
CREATE POLICY "shops_update_own"
  ON public.shops
  FOR UPDATE
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR (
      telegram_id IS NOT NULL
      AND (auth.jwt() ->> 'telegram_id') ~ '^[0-9]+$'
      AND telegram_id = (auth.jwt() ->> 'telegram_id')::BIGINT
    )
  )
  WITH CHECK (
    auth_user_id = auth.uid()
    OR (
      telegram_id IS NOT NULL
      AND (auth.jwt() ->> 'telegram_id') ~ '^[0-9]+$'
      AND telegram_id = (auth.jwt() ->> 'telegram_id')::BIGINT
    )
  );

DROP POLICY IF EXISTS "shops_delete_own" ON public.shops;
CREATE POLICY "shops_delete_own"
  ON public.shops
  FOR DELETE
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR (
      telegram_id IS NOT NULL
      AND (auth.jwt() ->> 'telegram_id') ~ '^[0-9]+$'
      AND telegram_id = (auth.jwt() ->> 'telegram_id')::BIGINT
    )
  );

-- customers policies
DROP POLICY IF EXISTS "customers_select_own" ON public.customers;
CREATE POLICY "customers_select_own"
  ON public.customers
  FOR SELECT
  TO authenticated
  USING (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "customers_insert_own" ON public.customers;
CREATE POLICY "customers_insert_own"
  ON public.customers
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "customers_update_own" ON public.customers;
CREATE POLICY "customers_update_own"
  ON public.customers
  FOR UPDATE
  TO authenticated
  USING (public.user_owns_shop(shop_id))
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "customers_delete_own" ON public.customers;
CREATE POLICY "customers_delete_own"
  ON public.customers
  FOR DELETE
  TO authenticated
  USING (public.user_owns_shop(shop_id));

-- transactions policies
DROP POLICY IF EXISTS "transactions_select_own" ON public.transactions;
CREATE POLICY "transactions_select_own"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "transactions_insert_own" ON public.transactions;
CREATE POLICY "transactions_insert_own"
  ON public.transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "transactions_update_own" ON public.transactions;
CREATE POLICY "transactions_update_own"
  ON public.transactions
  FOR UPDATE
  TO authenticated
  USING (public.user_owns_shop(shop_id))
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "transactions_delete_own" ON public.transactions;
CREATE POLICY "transactions_delete_own"
  ON public.transactions
  FOR DELETE
  TO authenticated
  USING (public.user_owns_shop(shop_id));
