-- ============================================================================
-- Daftarcha (Дафтарча) — v6.0 Migration: Supplier Payment Due Dates
-- Adds due_date to suppliers, composite index, and automatic clear when paid.
-- Do NOT modify 001..005 — apply this migration after 005.
-- ============================================================================

ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS due_date DATE DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_suppliers_shop_due_date
  ON public.suppliers(shop_id, due_date);

-- Update supplier balance trigger so due_date is automatically cleared
-- whenever the shop's balance owed to the supplier drops to <= 0.
CREATE OR REPLACE FUNCTION public.recalculate_supplier_balance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier_id UUID;
  v_old_balance NUMERIC(12, 2);
  v_new_balance NUMERIC(12, 2);
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.supplier_id IS DISTINCT FROM NEW.supplier_id THEN
    SELECT COALESCE(
      SUM(CASE WHEN type = 'goods_received' THEN amount ELSE -amount END),
      0
    )
    INTO v_old_balance
    FROM public.supplier_transactions
    WHERE supplier_id = OLD.supplier_id;

    UPDATE public.suppliers
    SET
      balance = v_old_balance,
      due_date = CASE WHEN v_old_balance <= 0 THEN NULL ELSE due_date END,
      updated_at = now()
    WHERE id = OLD.supplier_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_supplier_id := OLD.supplier_id;
  ELSE
    v_supplier_id := NEW.supplier_id;
  END IF;

  SELECT COALESCE(
    SUM(CASE WHEN type = 'goods_received' THEN amount ELSE -amount END),
    0
  )
  INTO v_new_balance
  FROM public.supplier_transactions
  WHERE supplier_id = v_supplier_id;

  UPDATE public.suppliers
  SET
    balance = v_new_balance,
    due_date = CASE WHEN v_new_balance <= 0 THEN NULL ELSE due_date END,
    updated_at = now()
  WHERE id = v_supplier_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;
