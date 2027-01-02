import { useId, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cloud,
  Coffee,
  Copy,
  Crown,
  Download,
  HelpCircle,
  Lock,
  LogOut,
  MessageCircle,
  Pencil,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import { ModalSheet } from '../components/ModalSheet';
import { DONATE_WALLETS, SUPPORT_TELEGRAM_URL } from '../constants/donate';
import { APP_VERSION } from '../constants/version';
import { useSecurity } from '../context/SecurityContext';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import { openExternalUrl } from '../lib/telegram';
import type { Language, Shop, ShopProfileUpdate } from '../types';
import { haptics } from '../utils/haptics';
import { formatTajikPhoneDisplay } from '../utils/phone';
import {
  checkVoiceQuota,
  getEffectivePlan,
  getPlanLimits,
  getTrialDaysRemaining,
} from '../utils/planLimits';

interface ProfilePageProps {
  shop: Shop;
  language: Language;
  productsCount: number;
  customersCount: number;
  pendingSyncCount: number;
  onBack: () => void;
  onOpenSettings: () => void;
  onOpenSubscription: () => void;
  onUpdateProfile: (input: ShopProfileUpdate) => Promise<boolean>;
  onSyncNow: () => Promise<void>;
  onExportCsv: () => void;
  onLogout: () => Promise<void>;
  onRequestUnlockOwner: (reason?: string) => void;
  onNotify: (message: string) => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function ProfilePage({
  shop,
  language,
  productsCount,
  customersCount,
  pendingSyncCount,
  onBack,
  onOpenSettings,
  onOpenSubscription,
  onUpdateProfile,
  onSyncNow,
  onExportCsv,
  onLogout,
  onRequestUnlockOwner,
  onNotify,
}: ProfilePageProps) {
  const t = translations[language];
  const editFormId = useId();
  const { isSeller } = useSecurity();
  const isOwner = !isSeller;

  // Edit profile modal state
  const [editOpen, setEditOpen] = useState(false);
  const [shopName, setShopName] = useState(shop.name);
  const [ownerName, setOwnerName] = useState(shop.owner_name ?? '');
  const [phone, setPhone] = useState(shop.phone ?? '');
  const [city, setCity] = useState(shop.city ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Sync & Update state
  const [syncing, setSyncing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<
    { state: 'idle' } | { state: 'latest'; version: string } | { state: 'available'; version: string }
  >({ state: 'idle' });

  // Sheets (all unified onto ModalSheet)
  const [faqOpen, setFaqOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [donateOpen, setDonateOpen] = useState(false);

  const effectivePlan = getEffectivePlan(shop);
  const planLimits = getPlanLimits(shop);
  const trialDaysLeft = getTrialDaysRemaining(shop);
  const voiceQuota = checkVoiceQuota(shop);

  const maxProducts = planLimits.maxProducts;
  const productsPct = Math.min(100, Math.round((productsCount / Math.max(1, maxProducts)) * 100));
  const customersPct =
    planLimits.maxCustomers !== null
      ? Math.min(100, Math.round((customersCount / Math.max(1, planLimits.maxCustomers)) * 100))
      : 0;
  const voicePct = Math.min(
    100,
    Math.round((voiceQuota.used / Math.max(1, voiceQuota.limit)) * 100),
  );

  const planExpiresFormatted = shop.plan_expires_at
    ? new Date(shop.plan_expires_at).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'tg-TJ')
    : null;
  const planBadgeText =
    effectivePlan === 'pro'
      ? t.planBadgePro(planExpiresFormatted)
      : effectivePlan === 'trial'
        ? t.planBadgeTrial(trialDaysLeft)
        : t.planBadgeFree;

  const openEditProfile = () => {
    haptics.light();
    setShopName(shop.name);
    setOwnerName(shop.owner_name ?? '');
    setPhone(shop.phone ?? '');
    setCity(shop.city ?? '');
    setEditOpen(true);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    setSavingProfile(true);
    try {
      const ok = await onUpdateProfile({
        name: shopName.trim(),
        owner_name: ownerName.trim() || null,
        phone: phone.trim() || null,
        city: city.trim() || null,
      });
      if (ok) {
        haptics.success();
        onNotify(t.profileUpdatedToast);
        setEditOpen(false);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSync = async () => {
    if (syncing) return;
    haptics.light();
    setSyncing(true);
    try {
      await onSyncNow();
      haptics.success();
      onNotify(t.profileSyncOk);
    } finally {
      setSyncing(false);
    }
  };

  const handleCheckUpdates = async () => {
    if (checkingUpdate) return;
    haptics.light();
    setCheckingUpdate(true);
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { version?: string };
        const latest = data.version || APP_VERSION;
        if (latest !== APP_VERSION) {
          setUpdateStatus({ state: 'available', version: latest });
        } else {
          setUpdateStatus({ state: 'latest', version: APP_VERSION });
          onNotify(t.profileUpdatesUpToDate(APP_VERSION));
        }
      } else {
        setUpdateStatus({ state: 'latest', version: APP_VERSION });
        onNotify(t.profileUpdatesUpToDate(APP_VERSION));
      }
    } catch {
      setUpdateStatus({ state: 'latest', version: APP_VERSION });
      onNotify(t.profileUpdatesUpToDate(APP_VERSION));
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleShare = async () => {
    haptics.light();
    const url = window.location.origin;
    const text = `${t.profileShareText} ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: t.appName, text, url });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    const ok = await copyText(text);
    if (ok) onNotify(t.profileShareCopied);
  };

  const handleCopyDonate = async (value: string) => {
    const ok = await copyText(value);
    if (ok) {
      haptics.success();
      onNotify(t.donateCopiedToast);
    }
  };

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-16 safe-top">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-20 -mx-4 mb-4 flex items-center gap-3 px-4 py-3 backdrop-blur-md bg-[var(--bg)]/85">
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onBack();
          }}
          aria-label={t.back}
          className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
          {t.profileTitle}
        </h1>
      </header>

      <div className="flex flex-col gap-4">
        {/* 1. Owner & Shop Profile Card */}
        <section className="app-card rounded-3xl p-4">
          <div className="flex items-start gap-3.5">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
              style={{ backgroundColor: 'var(--color-accent)' }}
            >
              <Store className="h-7 w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold truncate text-[var(--text)]">
                  {shop.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isOwner
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {isOwner ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : (
                    <Lock className="h-3 w-3" />
                  )}
                  {isOwner ? t.roleOwner : t.roleSellerTag}
                </span>
              </div>
              {shop.owner_name && (
                <p className="mt-0.5 text-sm font-medium text-[var(--text-muted)]">
                  {shop.owner_name}
                </p>
              )}
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                {shop.city && <span>{shop.city}</span>}
                {shop.city && shop.phone && <span>•</span>}
                {shop.phone ? (
                  <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-[var(--text)]">
                    <span>{formatTajikPhoneDisplay(shop.phone)}</span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <MessageCircle className="h-2.5 w-2.5" aria-hidden="true" />
                      {t.authWhatsappBadge}
                    </span>
                  </span>
                ) : (
                  !shop.city && <span>{t.appSubtitleV8}</span>
                )}
              </div>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={openEditProfile}
                aria-label={t.profileEditBtn}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-muted)] hover:text-[var(--text)] active:scale-95"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
          </div>

          {isSeller && (
            <button
              type="button"
              onClick={() => {
                haptics.medium();
                onRequestUnlockOwner();
              }}
              className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] py-3 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
            >
              <Lock className="h-4 w-4" />
              <span>{t.profileEnterOwnerBtn}</span>
            </button>
          )}
        </section>

        {/* 2. Plan & Limits Card (Owner only) */}
        {isOwner && (
          <section className="app-card rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                {t.planSectionTitle}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  effectivePlan === 'free'
                    ? 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {effectivePlan === 'free' ? (
                  <Sparkles className="h-3 w-3" />
                ) : (
                  <Crown className="h-3 w-3" />
                )}
                {planBadgeText}
              </span>
            </div>

            {/* Progress bars */}
            <div className="space-y-2.5">
              {/* Products */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span className="text-[var(--text)]">{t.planProgressProducts}</span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {productsCount} / {maxProducts}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${productsPct}%`,
                      backgroundColor: productsPct >= 90 ? '#f59e0b' : 'var(--color-accent)',
                    }}
                  />
                </div>
              </div>

              {/* Customers */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span className="text-[var(--text)]">{t.planProgressCustomers}</span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {planLimits.maxCustomers !== null
                      ? `${customersCount} / ${planLimits.maxCustomers}`
                      : `${customersCount} • ${t.planUnlimited}`}
                  </span>
                </div>
                {planLimits.maxCustomers !== null && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${customersPct}%`,
                        backgroundColor: customersPct >= 90 ? '#f59e0b' : 'var(--color-accent)',
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Voice AI */}
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1">
                  <span className="text-[var(--text)]">
                    {voiceQuota.period === 'day'
                      ? t.planProgressVoiceToday
                      : t.planProgressVoiceMonth}
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {voiceQuota.used} / {voiceQuota.limit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${voicePct}%`,
                      backgroundColor: voicePct >= 90 ? '#f59e0b' : 'var(--color-accent)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  onOpenSubscription();
                }}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 text-xs font-extrabold text-white shadow-sm active:scale-[0.98]"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.planOpenBtn}</span>
              </button>

              {IS_DEMO_MODE && (
                <div className="inline-flex items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-1 text-[11px] font-bold">
                  <span className="px-1.5 text-[var(--text-muted)]">{t.planDemoSwitchLabel}:</span>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      void onUpdateProfile({ plan: 'free', plan_expires_at: null });
                    }}
                    className={`rounded-xl px-2 py-1 transition-colors ${
                      effectivePlan === 'free'
                        ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Free
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      void onUpdateProfile({ plan: 'pro', plan_expires_at: null });
                    }}
                    className={`rounded-xl px-2 py-1 transition-colors ${
                      effectivePlan !== 'free'
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Pro
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 3. Main Menu List */}
        <section className="app-card overflow-hidden rounded-3xl divide-y divide-[var(--border)]">
          {/* App Settings */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenSettings();
            }}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-subtle)]/60 active:scale-[0.99]"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Settings className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[var(--text)]">{t.profileMenuSettings}</p>
              <p className="text-xs text-[var(--text-muted)] truncate">
                {t.profileMenuSettingsDesc}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </button>

          {/* Sync & Backup (Owner only) */}
          {isOwner && (
            <div className="px-4 py-3.5">
              <div className="flex items-center gap-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Cloud className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[var(--text)]">{t.profileMenuSync}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {pendingSyncCount > 0
                      ? t.profileSyncQueued(pendingSyncCount)
                      : t.profileSyncOk}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleSync}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] py-2 text-xs font-bold text-[var(--text)] active:scale-[0.98]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin keep-motion' : ''}`} />
                  <span>{t.profileSyncNowBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    onExportCsv();
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] py-2 text-xs font-bold text-[var(--text)] active:scale-[0.98]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.profileExportCsvBtn}</span>
                </button>
              </div>
            </div>
          )}

          {/* Check Updates */}
          <button
            type="button"
            onClick={handleCheckUpdates}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-subtle)]/60 active:scale-[0.99]"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <RefreshCw
                className={`h-5 w-5 ${checkingUpdate ? 'animate-spin keep-motion' : ''}`}
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[var(--text)]">{t.profileMenuUpdates}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {checkingUpdate
                  ? t.profileUpdatesChecking
                  : updateStatus.state === 'available'
                    ? t.profileUpdatesAvailable(updateStatus.version)
                    : updateStatus.state === 'latest'
                      ? t.profileUpdatesUpToDate(updateStatus.version)
                      : `v${APP_VERSION}`}
              </p>
            </div>
            {updateStatus.state === 'available' ? (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  window.location.reload();
                }}
                className="rounded-xl bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white"
              >
                {t.profileUpdatesNowBtn}
              </span>
            ) : (
              <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>

          {/* FAQ */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setFaqOpen(true);
            }}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-subtle)]/60 active:scale-[0.99]"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
              <HelpCircle className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-bold text-[var(--text)]">
              {t.profileMenuFaq}
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </button>

          {/* Choypuli / Donate */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setDonateOpen(true);
            }}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-subtle)]/60 active:scale-[0.99]"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Coffee className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-bold text-[var(--text)]">
              {t.profileMenuDonate}
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </button>

          {/* Support Telegram */}
          <button
            type="button"
            onClick={() => {
              haptics.light();
              openExternalUrl(SUPPORT_TELEGRAM_URL);
            }}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-subtle)]/60 active:scale-[0.99]"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-bold text-[var(--text)]">
              {t.profileMenuSupport}
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </button>

          {/* Share with colleague */}
          <button
            type="button"
            onClick={handleShare}
            className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-subtle)]/60 active:scale-[0.99]"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <Share2 className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-bold text-[var(--text)]">
              {t.profileMenuShare}
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </button>
        </section>

        {/* Logout Button (Owner only) */}
        {isOwner && (
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setLogoutConfirmOpen(true);
            }}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-3xl border border-rose-500/25 bg-rose-500/10 px-4 text-sm font-bold text-rose-600 transition-colors hover:bg-rose-500/15 active:scale-[0.98] dark:text-rose-400"
          >
            <LogOut className="h-4.5 w-4.5" aria-hidden="true" />
            <span>{IS_DEMO_MODE ? t.profileLogoutDemoBtn : t.profileLogoutBtn}</span>
          </button>
        )}

        {/* Footer */}
        <footer className="py-4 text-center space-y-1">
          <p className="text-xs font-bold text-[var(--text-muted)]">
            {t.appName} • v{APP_VERSION}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]/80">{t.profileFooterMadeIn}</p>
        </footer>
      </div>

      {/* Edit Profile Sheet (Unified ModalSheet) */}
      <ModalSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t.profileEditBtn}
        closeLabel={t.close}
        footer={
          <button
            type="submit"
            form={editFormId}
            disabled={savingProfile || !shopName.trim()}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-40"
            style={{ backgroundColor: 'var(--color-accent)' }}
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            <span>{savingProfile ? t.saving : t.profileSaveBtn}</span>
          </button>
        }
      >
        <form id={editFormId} onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
              {t.settingsShopNameLabel}
            </label>
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              required
              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
              {t.profileOwnerNameLabel}
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder={t.profileOwnerNamePlaceholder}
              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {t.profilePhoneLabel}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+992 ..."
                className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {t.profileCityLabel}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t.profileCityPlaceholder}
                className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          </div>
        </form>
      </ModalSheet>

      {/* FAQ Sheet (Unified ModalSheet) */}
      <ModalSheet
        open={faqOpen}
        onClose={() => setFaqOpen(false)}
        title={t.profileMenuFaq}
        closeLabel={t.close}
      >
        <div className="space-y-2">
          {t.profileFaqItems.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setOpenFaqIdx(isOpen ? null : idx);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-bold text-[var(--text)]"
                >
                  <span>{item.q}</span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  )}
                </button>
                {isOpen && (
                  <p className="px-4 pb-3.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </ModalSheet>

      {/* Choypuli / Donate Sheet (Unified ModalSheet) */}
      <ModalSheet
        open={donateOpen}
        onClose={() => setDonateOpen(false)}
        title={t.donateTitle}
        closeLabel={t.close}
      >
        <div className="space-y-3.5">
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">{t.donateMessage}</p>
          <p className="text-xs font-semibold text-[var(--text-muted)]">{t.donateQrHint}</p>

          <div className="space-y-2">
            {DONATE_WALLETS.map((wallet) => (
              <button
                key={wallet.id}
                type="button"
                onClick={() => handleCopyDonate(wallet.phone)}
                className="flex w-full items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-left active:scale-[0.98]"
              >
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {wallet.label}
                  </p>
                  <p className="text-sm font-extrabold tabular-nums text-[var(--text)]">
                    {wallet.phone}
                  </p>
                </div>
                <Copy className="h-4 w-4 text-[var(--color-accent)]" />
              </button>
            ))}
          </div>
        </div>
      </ModalSheet>

      {/* Logout Confirmation Sheet (Unified ModalSheet) */}
      <ModalSheet
        open={logoutConfirmOpen}
        onClose={() => !loggingOut && setLogoutConfirmOpen(false)}
        title={t.profileLogoutConfirmTitle}
        closeLabel={t.close}
        variant="centered"
        footer={
          <div className="flex flex-col gap-2">
            {pendingSyncCount > 0 && (
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSync()}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-4 text-sm font-bold text-white active:scale-[0.98] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin keep-motion' : ''}`} />
                <span>{t.profileLogoutSyncFirstBtn}</span>
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setLogoutConfirmOpen(false)}
                className="min-h-12 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-sm font-bold text-[var(--text)] active:scale-[0.98]"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={async () => {
                  setLoggingOut(true);
                  try {
                    await onLogout();
                    setLogoutConfirmOpen(false);
                  } finally {
                    setLoggingOut(false);
                  }
                }}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-rose-600 px-4 text-sm font-bold text-white active:scale-[0.98] disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t.profileLogoutActionBtn}</span>
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          {pendingSyncCount > 0 && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.profileLogoutPendingWarning(pendingSyncCount)}</span>
            </div>
          )}
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            {t.profileLogoutConfirmBody}
          </p>
        </div>
      </ModalSheet>
    </div>
  );
}
