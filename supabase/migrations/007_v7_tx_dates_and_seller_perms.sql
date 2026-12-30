-- ============================================================================
-- Daftarcha (Дафтарча) — v7.0 Migration: Transaction Due Dates & Seller Perms
-- 1) Adds due_date to transactions & supplier_transactions for per-row FIFO tracking
-- 2) Adds seller_edit_policy and seller_strict_privacy to shops
-- Safe to run alongside 001..006 and 007_v7_rbac_cash_role.sql (idempotent).
-- ============================================================================

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS due_date DATE DEFAULT NULL;

ALTER TABLE public.supplier_transactions
  ADD COLUMN IF NOT EXISTS due_date DATE DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_customer_due_date
  ON public.transactions(customer_id, due_date);

CREATE INDEX IF NOT EXISTS idx_supplier_transactions_supplier_due_date
  ON public.supplier_transactions(supplier_id, due_date);

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS seller_edit_policy TEXT NOT NULL DEFAULT 'own_15m'
  CHECK (seller_edit_policy IN ('none', 'own_15m', 'all'));

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS seller_strict_privacy BOOLEAN NOT NULL DEFAULT FALSE;
