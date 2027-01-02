import type { Shop, ShopPlan } from '../types';

export type EffectivePlan = ShopPlan;

export interface PlanLimits {
  maxCustomers: number | null; // null = unlimited
  maxProducts: number;
  maxSuppliers: number | null; // null = unlimited
  voiceDailyLimit: number | null; // null = no daily cap (uses monthly)
  voiceMonthlyLimit: number | null; // null = no monthly cap (uses daily)
  allowSellerMode: boolean;
  allowFullReports: boolean;
  allowCsvExport: boolean;
  receiptWatermark: boolean;
}

export const FREE_LIMITS: PlanLimits = {
  maxCustomers: 30,
  maxProducts: 50,
  maxSuppliers: 3,
  voiceDailyLimit: 10,
  voiceMonthlyLimit: null,
  allowSellerMode: false,
  allowFullReports: false,
  allowCsvExport: false,
  receiptWatermark: true,
};

export const PRO_LIMITS: PlanLimits = {
  maxCustomers: null,
  maxProducts: 500,
  maxSuppliers: null,
  voiceDailyLimit: null,
  voiceMonthlyLimit: 500,
  allowSellerMode: true,
  allowFullReports: true,
  allowCsvExport: true,
  receiptWatermark: false,
};

export function getEffectivePlan(shop: Shop | null | undefined, nowMs = Date.now()): EffectivePlan {
  if (!shop) return 'trial';
  const rawPlan = shop.plan ?? 'trial';

  if (rawPlan === 'pro') {
    if (!shop.plan_expires_at) return 'pro';
    const exp = Date.parse(shop.plan_expires_at);
    if (Number.isFinite(exp) && exp > nowMs) return 'pro';
    return 'free';
  }

  if (rawPlan === 'trial') {
    if (!shop.trial_ends_at) return 'trial';
    const trialEnd = Date.parse(shop.trial_ends_at);
    if (Number.isFinite(trialEnd) && trialEnd > nowMs) return 'trial';
    return 'free';
  }

  return 'free';
}

export function isProOrTrial(shop: Shop | null | undefined): boolean {
  const effective = getEffectivePlan(shop);
  return effective === 'pro' || effective === 'trial';
}

export function getPlanLimits(shop: Shop | null | undefined): PlanLimits {
  if (isProOrTrial(shop)) {
    const customMax = shop?.max_products && shop.max_products > 0 ? shop.max_products : 500;
    return { ...PRO_LIMITS, maxProducts: customMax };
  }
  return FREE_LIMITS;
}

export function getTrialDaysRemaining(shop: Shop | null | undefined, nowMs = Date.now()): number {
  if (!shop || getEffectivePlan(shop, nowMs) !== 'trial') return 0;
  if (!shop.trial_ends_at) return 14;
  const diff = Date.parse(shop.trial_ends_at) - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getEffectiveDailyVoiceCount(shop: Shop | null | undefined): number {
  if (!shop) return 0;
  const today = getTodayDateKey();
  if (shop.ai_voice_reset_date && shop.ai_voice_reset_date.slice(0, 10) !== today) {
    return 0;
  }
  return Math.max(0, Number(shop.ai_voice_daily_count ?? 0));
}

export function getEffectiveMonthlyVoiceCount(shop: Shop | null | undefined): number {
  if (!shop) return 0;
  const month = getCurrentMonthKey();
  if (shop.ai_voice_month && shop.ai_voice_month !== month) {
    return 0;
  }
  return Math.max(0, Number(shop.ai_voice_monthly_count ?? 0));
}

export function checkVoiceQuota(shop: Shop | null | undefined): {
  allowed: boolean;
  used: number;
  limit: number;
  period: 'day' | 'month';
} {
  const limits = getPlanLimits(shop);
  if (limits.voiceDailyLimit !== null) {
    const used = getEffectiveDailyVoiceCount(shop);
    return {
      allowed: used < limits.voiceDailyLimit,
      used,
      limit: limits.voiceDailyLimit,
      period: 'day',
    };
  }
  const used = getEffectiveMonthlyVoiceCount(shop);
  const limit = limits.voiceMonthlyLimit ?? 500;
  return {
    allowed: used < limit,
    used,
    limit,
    period: 'month',
  };
}

export type PaywallFeatureReason =
  | 'customers_limit'
  | 'products_limit'
  | 'suppliers_limit'
  | 'voice_limit'
  | 'seller_mode'
  | 'reports_full'
  | 'csv_export'
  | 'general';
