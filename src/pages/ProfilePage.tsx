import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cloud,
  Coffee,
  Copy,
  Download,
  HelpCircle,
  Lock,
  MessageCircle,
  Pencil,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { acquireModalScrollLock } from '../components/ModalSheet';
import { DONATE_WALLETS, SUPPORT_TELEGRAM_URL } from '../constants/donate';
import { APP_VERSION } from '../constants/version';
import { useSecurity } from '../context/SecurityContext';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../i18n/translations';
import { openExternalUrl } from '../lib/telegram';
import type { Language, Shop, ShopProfileUpdate } from '../types';
import { haptics } from '../utils/haptics';

interface ProfilePageProps {
  shop: Shop;
  language: Language;
  productsCount: number;
  customersCount: number;
  pendingSyncCount: number;
  onBack: () => void;
  onOpenSettings: () => void;
  onUpdateProfile: (input: ShopProfileUpdate) => Promise<boolean>;
  onSyncNow: () => Promise<void>;
  onExportCsv: () => void;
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
  onUpdateProfile,
  onSyncNow,
  onExportCsv,
  onRequestUnlockOwner,
  onNotify,
}: ProfilePageProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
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
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<
    { state: 'idle' } | { state: 'latest'; version: string } | { state: 'available'; version: string }
  >({ state: 'idle' });

  // Sheets
  const [faqOpen, setFaqOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [donateOpen, setDonateOpen] = useState(false);

  const anySheetOpen = editOpen || faqOpen || donateOpen;
  useEffect(() => {
    if (!anySheetOpen) return;
    return acquireModalScrollLock();
  }, [anySheetOpen]);

  const maxProducts = shop.max_products ?? 500;
  const usagePct = Math.min(100, Math.round((productsCount / Math.max(1, maxProducts)) * 100));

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
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {[shop.city, shop.phone].filter(Boolean).join(' • ') || t.appSubtitleV8}
              </p>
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
          <section className="app-card rounded-3xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                {t.profilePlanTitle}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" />
                {t.profilePlanFreeBadge}
              </span>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <span className="text-[var(--text)]">
                  {t.profileProductsUsage(productsCount, maxProducts)}
                </span>
                <span className="text-[var(--text-muted)] tabular-nums">
                  {t.profileCustomersCount(customersCount)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${usagePct}%`,
                    backgroundColor: usagePct > 85 ? '#f59e0b' : 'var(--color-accent)',
                  }}
                />
              </div>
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

        {/* Footer */}
        <footer className="py-4 text-center space-y-1">
          <p className="text-xs font-bold text-[var(--text-muted)]">
            {t.appName} • v{APP_VERSION}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]/80">{t.profileFooterMadeIn}</p>
        </footer>
      </div>

      {/* Edit Profile Sheet */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sheet-backdrop"
          onClick={() => setEditOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl sheet-content ${
              isDark ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
              <h3 className="text-base font-bold">{t.profileEditBtn}</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-2 rounded-full bg-[var(--surface-subtle)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {t.settingsShopNameLabel}
                </label>
                <input
                  type="text"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm outline-none"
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
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm outline-none"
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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm outline-none"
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
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingProfile || !shopName.trim()}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold text-white shadow-lg disabled:opacity-40 active:scale-[0.98]"
                style={{ backgroundColor: 'var(--color-accent)' }}
              >
                <Check className="h-4 w-4" />
                <span>{savingProfile ? t.saving : t.profileSaveBtn}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FAQ Sheet */}
      {faqOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sheet-backdrop"
          onClick={() => setFaqOpen(false)}
        >
          <div
            className={`w-full max-w-md max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl sheet-content ${
              isDark ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] shrink-0">
              <h3 className="text-base font-bold">{t.profileMenuFaq}</h3>
              <button
                type="button"
                onClick={() => setFaqOpen(false)}
                className="p-2 rounded-full bg-[var(--surface-subtle)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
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
                      className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-bold"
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
          </div>
        </div>
      )}

      {/* Choypuli / Donate Sheet */}
      {donateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sheet-backdrop"
          onClick={() => setDonateOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl sheet-content ${
              isDark ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
              <h3 className="text-base font-bold">{t.donateTitle}</h3>
              <button
                type="button"
                onClick={() => setDonateOpen(false)}
                className="p-2 rounded-full bg-[var(--surface-subtle)] text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">
                {t.donateMessage}
              </p>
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
                      <p className="text-sm font-extrabold tabular-nums">{wallet.phone}</p>
                    </div>
                    <Copy className="h-4 w-4 text-[var(--color-accent)]" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
