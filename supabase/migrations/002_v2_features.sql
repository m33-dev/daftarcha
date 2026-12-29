-- «Дафтарча» (Daftarcha) v2.0 Migration
-- Adds customer credit_limit, cash_entries, suppliers, supplier_transactions (with balance trigger),
-- shopping_list, indexes, and RLS policies isolated by shop_id.
-- Does NOT modify 001_init.sql.

-- ============================================================================
-- 1. Customers enhancement: optional credit_limit
-- ============================================================================

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS credit_limit NUMERIC(12, 2) DEFAULT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'customers_credit_limit_positive'
  ) THEN
    ALTER TABLE public.customers
      ADD CONSTRAINT customers_credit_limit_positive
      CHECK (credit_limit IS NULL OR credit_limit > 0);
  END IF;
END
$$;

-- ============================================================================
-- 2. Cashbox: cash_entries
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.cash_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'qr_card')),
  category TEXT NOT NULL DEFAULT 'other' CHECK (char_length(trim(category)) > 0),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cash_entries_shop_id
  ON public.cash_entries(shop_id);

CREATE INDEX IF NOT EXISTS idx_cash_entries_shop_created
  ON public.cash_entries(shop_id, created_at DESC);

-- ============================================================================
-- 3. Suppliers & Supplier Transactions
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  phone TEXT CHECK (phone IS NULL OR phone = '' OR phone ~ '^992[0-9]{9}$'),
  balance NUMERIC(12, 2) NOT NULL DEFAULT 0,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT suppliers_id_shop_id_unique UNIQUE (id, shop_id)
);

CREATE TABLE IF NOT EXISTS public.supplier_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('goods_received', 'paid')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT supplier_transactions_supplier_shop_fk
    FOREIGN KEY (supplier_id, shop_id)
    REFERENCES public.suppliers(id, shop_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_suppliers_shop_id
  ON public.suppliers(shop_id);

CREATE INDEX IF NOT EXISTS idx_suppliers_shop_updated
  ON public.suppliers(shop_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_supplier_transactions_supplier_id
  ON public.supplier_transactions(supplier_id);

CREATE INDEX IF NOT EXISTS idx_supplier_transactions_shop_id
  ON public.supplier_transactions(shop_id);

CREATE INDEX IF NOT EXISTS idx_supplier_transactions_supplier_created
  ON public.supplier_transactions(supplier_id, created_at DESC);

-- Atomic supplier balance recalculation trigger: SUM(goods_received) - SUM(paid)
CREATE OR REPLACE FUNCTION public.recalculate_supplier_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier_id UUID;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.supplier_id IS DISTINCT FROM NEW.supplier_id THEN
    UPDATE public.suppliers
    SET
      balance = COALESCE((
        SELECT SUM(CASE WHEN type = 'goods_received' THEN amount ELSE -amount END)
        FROM public.supplier_transactions
        WHERE supplier_id = OLD.supplier_id
      ), 0),
      updated_at = now()
    WHERE id = OLD.supplier_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_supplier_id := OLD.supplier_id;
  ELSE
    v_supplier_id := NEW.supplier_id;
  END IF;

  UPDATE public.suppliers
  SET
    balance = COALESCE((
      SELECT SUM(CASE WHEN type = 'goods_received' THEN amount ELSE -amount END)
      FROM public.supplier_transactions
      WHERE supplier_id = v_supplier_id
    ), 0),
    updated_at = now()
  WHERE id = v_supplier_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_recalculate_supplier_balance ON public.supplier_transactions;

CREATE TRIGGER trg_recalculate_supplier_balance
  AFTER INSERT OR UPDATE OR DELETE ON public.supplier_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.recalculate_supplier_balance();

-- ============================================================================
-- 4. Shopping List (Wholesale / Market Checklist)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.shopping_list (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL CHECK (char_length(trim(item_name)) > 0),
  quantity TEXT,
  is_bought BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shopping_list_shop_id
  ON public.shopping_list(shop_id);

CREATE INDEX IF NOT EXISTS idx_shopping_list_shop_bought_created
  ON public.shopping_list(shop_id, is_bought, created_at DESC);

-- ============================================================================
-- 5. Row Level Security (RLS)
-- ============================================================================

ALTER TABLE public.cash_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list ENABLE ROW LEVEL SECURITY;

-- cash_entries policies
DROP POLICY IF EXISTS "cash_entries_select_own" ON public.cash_entries;
CREATE POLICY "cash_entries_select_own"
  ON public.cash_entries
  FOR SELECT
  TO authenticated
  USING (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "cash_entries_insert_own" ON public.cash_entries;
CREATE POLICY "cash_entries_insert_own"
  ON public.cash_entries
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "cash_entries_update_own" ON public.cash_entries;
CREATE POLICY "cash_entries_update_own"
  ON public.cash_entries
  FOR UPDATE
  TO authenticated
  USING (public.user_owns_shop(shop_id))
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "cash_entries_delete_own" ON public.cash_entries;
CREATE POLICY "cash_entries_delete_own"
  ON public.cash_entries
  FOR DELETE
  TO authenticated
  USING (public.user_owns_shop(shop_id));

-- suppliers policies
DROP POLICY IF EXISTS "suppliers_select_own" ON public.suppliers;
CREATE POLICY "suppliers_select_own"
  ON public.suppliers
  FOR SELECT
  TO authenticated
  USING (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "suppliers_insert_own" ON public.suppliers;
CREATE POLICY "suppliers_insert_own"
  ON public.suppliers
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "suppliers_update_own" ON public.suppliers;
CREATE POLICY "suppliers_update_own"
  ON public.suppliers
  FOR UPDATE
  TO authenticated
  USING (public.user_owns_shop(shop_id))
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "suppliers_delete_own" ON public.suppliers;
CREATE POLICY "suppliers_delete_own"
  ON public.suppliers
  FOR DELETE
  TO authenticated
  USING (public.user_owns_shop(shop_id));

-- supplier_transactions policies
DROP POLICY IF EXISTS "supplier_transactions_select_own" ON public.supplier_transactions;
CREATE POLICY "supplier_transactions_select_own"
  ON public.supplier_transactions
  FOR SELECT
  TO authenticated
  USING (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "supplier_transactions_insert_own" ON public.supplier_transactions;
CREATE POLICY "supplier_transactions_insert_own"
  ON public.supplier_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "supplier_transactions_update_own" ON public.supplier_transactions;
CREATE POLICY "supplier_transactions_update_own"
  ON public.supplier_transactions
  FOR UPDATE
  TO authenticated
  USING (public.user_owns_shop(shop_id))
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "supplier_transactions_delete_own" ON public.supplier_transactions;
CREATE POLICY "supplier_transactions_delete_own"
  ON public.supplier_transactions
  FOR DELETE
  TO authenticated
  USING (public.user_owns_shop(shop_id));

-- shopping_list policies
DROP POLICY IF EXISTS "shopping_list_select_own" ON public.shopping_list;
CREATE POLICY "shopping_list_select_own"
  ON public.shopping_list
  FOR SELECT
  TO authenticated
  USING (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "shopping_list_insert_own" ON public.shopping_list;
CREATE POLICY "shopping_list_insert_own"
  ON public.shopping_list
  FOR INSERT
  TO authenticated
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "shopping_list_update_own" ON public.shopping_list;
CREATE POLICY "shopping_list_update_own"
  ON public.shopping_list
  FOR UPDATE
  TO authenticated
  USING (public.user_owns_shop(shop_id))
  WITH CHECK (public.user_owns_shop(shop_id));

DROP POLICY IF EXISTS "shopping_list_delete_own" ON public.shopping_list;
CREATE POLICY "shopping_list_delete_own"
  ON public.shopping_list
  FOR DELETE
  TO authenticated
  USING (public.user_owns_shop(shop_id));
