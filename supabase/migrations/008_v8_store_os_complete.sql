-- ============================================================================
-- Daftarcha v8.0 — Store OS Complete Migration
-- Adds shop profile/module settings, lightweight inventory (products),
-- line-item & discount metadata on sales/debts/restocks, and product_returns.
-- Safe & additive: preserves all existing balance triggers and RLS policies.
-- ============================================================================

-- 1. Extend shops table
ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS owner_name TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS city TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS inventory_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS max_products INTEGER NOT NULL DEFAULT 500,
  ADD COLUMN IF NOT EXISTS seller_allow_returns BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Create products table (lightweight inventory up to 500 items, no barcodes)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('groceries', 'drinks', 'bakery_dairy', 'household', 'sweets', 'other')),
  unit TEXT NOT NULL DEFAULT 'pcs'
    CHECK (unit IN ('pcs', 'kg', 'l', 'pack')),
  stock NUMERIC(12, 3) NOT NULL DEFAULT 0,
  min_stock NUMERIC(12, 3) NOT NULL DEFAULT 5,
  buy_price NUMERIC(12, 2) DEFAULT NULL,
  sell_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_shop_name
  ON public.products (shop_id, name);

CREATE INDEX IF NOT EXISTS idx_products_shop_low_stock
  ON public.products (shop_id, stock);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_owner_all'
  ) THEN
    CREATE POLICY products_owner_all ON public.products
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.shops s
          WHERE s.id = products.shop_id
            AND s.auth_user_id = auth.uid()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.shops s
          WHERE s.id = products.shop_id
            AND s.auth_user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- 3. Link sales, debts, and supplier restocks with products & discounts
ALTER TABLE public.cash_entries
  ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS items JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(5, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS cost_total NUMERIC(12, 2) DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_cash_entries_customer_id
  ON public.cash_entries (shop_id, customer_id)
  WHERE customer_id IS NOT NULL;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS items JSONB DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(5, 2) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS cost_total NUMERIC(12, 2) DEFAULT NULL;

ALTER TABLE public.supplier_transactions
  ADD COLUMN IF NOT EXISTS items JSONB DEFAULT NULL;

-- 4. Product returns table (restock or defect; cash/qr refund or debt reduction)
CREATE TABLE IF NOT EXISTS public.product_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  source_type TEXT NOT NULL DEFAULT 'manual'
    CHECK (source_type IN ('cash_sale', 'debt', 'manual')),
  source_id UUID DEFAULT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount NUMERIC(12, 2) NOT NULL,
  refund_method TEXT NOT NULL
    CHECK (refund_method IN ('cash', 'qr_card', 'reduce_debt')),
  reason TEXT DEFAULT NULL,
  created_by_role TEXT NOT NULL DEFAULT 'owner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_returns_shop_date
  ON public.product_returns (shop_id, created_at DESC);

ALTER TABLE public.product_returns ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'product_returns' AND policyname = 'product_returns_owner_all'
  ) THEN
    CREATE POLICY product_returns_owner_all ON public.product_returns
      FOR ALL
      USING (
        EXISTS (
          SELECT 1 FROM public.shops s
          WHERE s.id = product_returns.shop_id
            AND s.auth_user_id = auth.uid()
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.shops s
          WHERE s.id = product_returns.shop_id
            AND s.auth_user_id = auth.uid()
        )
      );
  END IF;
END $$;
