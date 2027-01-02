-- ============================================================================
-- Daftarcha (Дафтарча) v8.2 Migration:
--   1. Configurable return window (shops.return_window_days)
--   2. Subscription plans & limits (Free / 14-day Trial / Pro) + AI voice counters
-- ============================================================================

ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS return_window_days INTEGER DEFAULT 7,
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'trial'
    CHECK (plan IN ('free', 'trial', 'pro')),
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (now() + interval '14 days'),
  ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS ai_voice_daily_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_voice_reset_date DATE NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS ai_voice_monthly_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_voice_month TEXT NOT NULL DEFAULT to_char(now(), 'YYYY-MM');

-- Ensure positive return window when not NULL
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'shops_return_window_days_positive'
  ) THEN
    ALTER TABLE shops
      ADD CONSTRAINT shops_return_window_days_positive
      CHECK (return_window_days IS NULL OR (return_window_days >= 1 AND return_window_days <= 365));
  END IF;
END $$;

-- Backfill trial_ends_at for any existing shops that have plan = 'trial' and NULL trial_ends_at
UPDATE shops
SET trial_ends_at = COALESCE(trial_ends_at, now() + interval '14 days')
WHERE plan = 'trial' AND trial_ends_at IS NULL;

-- Ensure RLS stays enabled on shops and owners can read/update only their own shop row
ALTER TABLE shops ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'shops' AND policyname = 'shops_owner_select'
  ) THEN
    CREATE POLICY shops_owner_select ON shops
      FOR SELECT USING (auth.uid() = auth_user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'shops' AND policyname = 'shops_owner_update'
  ) THEN
    CREATE POLICY shops_owner_update ON shops
      FOR UPDATE USING (auth.uid() = auth_user_id)
      WITH CHECK (auth.uid() = auth_user_id);
  END IF;
END $$;
