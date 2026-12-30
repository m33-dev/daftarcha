-- ============================================================================
-- Daftarcha (Дафтарча) — v7.0 Migration: Role Tagging for Cash & Suppliers
-- Adds created_by_role ('owner' | 'seller') to cash_entries and supplier_transactions
-- so owners can audit all operations recorded during a seller's shift.
-- Do NOT modify 001..006 — apply this migration after 006.
-- ============================================================================

ALTER TABLE public.cash_entries
  ADD COLUMN IF NOT EXISTS created_by_role TEXT NOT NULL DEFAULT 'owner'
  CHECK (created_by_role IN ('owner', 'seller'));

ALTER TABLE public.supplier_transactions
  ADD COLUMN IF NOT EXISTS created_by_role TEXT NOT NULL DEFAULT 'owner'
  CHECK (created_by_role IN ('owner', 'seller'));
