import { Eye, EyeOff, Lock, QrCode, User } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import {
  triggerHapticImpact,
  triggerHapticNotification,
  triggerHapticSelection,
} from '../lib/telegram';
import type { Language, Shop } from '../types';
import { hasShopPaymentInfo } from '../utils/paymentQr';

interface ShopHeaderProps {
  shop: Shop;
  language: Language;
  subtitle?: string;
  showPrivacyToggle?: boolean;
  onOpenQuickQr?: () => void;
  onOpenProfile?: () => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
}

export function ShopHeader({
  shop,
  language,
  subtitle,
  showPrivacyToggle = true,
  onOpenQuickQr,
  onOpenProfile,
  onOpenSettings,
  onRequestUnlockOwner,
}: ShopHeaderProps) {
  const t = translations[language];
  const { privacyMode, isPrivacyLocked, togglePrivacyMode, isSeller } = useSecurity();
  const canShowQuickQr = Boolean(onOpenQuickQr && hasShopPaymentInfo(shop));
  const handleProfileClick = onOpenProfile ?? onOpenSettings;

  return (
    <header className="mb-4 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('light');
            handleProfileClick();
          }}
          aria-label={t.profileOpenAria}
          className="flex min-w-0 items-center gap-2.5 rounded-2xl py-0.5 pr-1 text-left transition-opacity hover:opacity-85 active:scale-[0.98]"
        >
          <img
            src="/icon.svg"
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold leading-tight tracking-tight text-[var(--text)]">
              {subtitle ?? shop.name}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-xs font-medium text-[var(--text-muted)]">
                {subtitle ? shop.name : t.appName}
              </span>
              <span
                className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  IS_DEMO_MODE
                    ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                    : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                }`}
              >
                {IS_DEMO_MODE ? t.demoBadge : t.onlineBadge}
              </span>
            </div>
          </div>
        </button>

        {isSeller && (
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('light');
              onRequestUnlockOwner?.(t.ownerOnlyHint);
            }}
            aria-label={t.enterOwnerPinBtn}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-700 transition-transform active:scale-95 dark:bg-amber-400/20 dark:text-amber-300"
          >
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            {t.roleSeller}
          </button>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {canShowQuickQr && (
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('light');
              onOpenQuickQr?.();
            }}
            aria-label={t.quickQrButtonAria}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] text-[var(--color-accent)] shadow-sm transition-all hover:brightness-95 active:scale-95"
          >
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        {showPrivacyToggle &&
          (isPrivacyLocked ? (
            <button
              type="button"
              onClick={() => {
                triggerHapticNotification('warning');
                onRequestUnlockOwner?.(t.ownerOnlyHint);
              }}
              aria-label={t.privacyLockedAria}
              title={t.ownerOnlyHint}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15 text-amber-700 shadow-sm transition-all active:scale-95 dark:bg-amber-400/20 dark:text-amber-300"
            >
              <Lock className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerHapticSelection();
                togglePrivacyMode();
              }}
              aria-label={privacyMode ? t.privacyShowAria : t.privacyHideAria}
              aria-pressed={privacyMode}
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-sm transition-all active:scale-95 ${
                privacyMode
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              {privacyMode ? (
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Eye className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          ))}

        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('light');
            handleProfileClick();
          }}
          aria-label={t.profileOpenAria}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <User className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
