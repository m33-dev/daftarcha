import type { ReactNode } from 'react';
import { Eye, EyeOff, Lock, QrCode } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import type { Language, Shop } from '../types';
import { haptics } from '../utils/haptics';
import { hasShopPaymentInfo } from '../utils/paymentQr';

interface AppHeaderProps {
  shop: Shop;
  language: Language;
  /** Tab title shown on Finance, Goods, Reports. Omit on Home to show greeting mode. */
  title?: string;
  /** Optional top greeting line (used on HomePage) */
  greetingLine?: ReactNode;
  /** Optional bottom subtitle line (used on HomePage) */
  subtitleLine?: string;
  /** Optional static CSS backgroundImage gradient (used on HomePage) */
  backgroundImage?: string;
  onOpenProfile: () => void;
  onOpenQuickQr?: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
}

/**
 * Unified Floating iOS Card Header ("Парящая iOS-карточка") across all 4 main tabs:
 * - Left clickable area (icon + title/shop) always opens ProfilePage.
 * - Right side always has ONLY QR (if configured) and Privacy Eye/Lock — zero duplicate User icons.
 */
export function AppHeader({
  shop,
  language,
  title,
  greetingLine,
  subtitleLine,
  backgroundImage,
  onOpenProfile,
  onOpenQuickQr,
  onRequestUnlockOwner,
}: AppHeaderProps) {
  const t = translations[language];
  const { isSeller, privacyMode, isPrivacyLocked, togglePrivacyMode } = useSecurity();
  const canShowQuickQr = Boolean(onOpenQuickQr && hasShopPaymentInfo(shop));
  const isHomeVariant = !title;

  return (
    <header
      className="mb-3.5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 shadow-sm"
      style={backgroundImage ? { backgroundImage } : undefined}
    >
      <div className="flex items-center justify-between gap-2.5">
        {/* Left clickable block: single clear entry point to ProfilePage */}
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onOpenProfile();
          }}
          aria-label={t.profileOpenAria}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-all hover:opacity-90 active:scale-[0.99]"
        >
          <img
            src="/icon.svg"
            alt=""
            width={40}
            height={40}
            className="h-10 w-10 shrink-0 rounded-2xl shadow-sm"
            aria-hidden="true"
          />

          <div className="min-w-0 flex-1">
            {isHomeVariant ? (
              <>
                {greetingLine && (
                  <div className="flex items-center gap-1.5">{greetingLine}</div>
                )}
                <div className="mt-0.5 flex items-center gap-1.5">
                  <h1 className="truncate text-base font-extrabold tracking-tight text-[var(--text)]">
                    {shop.name}
                  </h1>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                      IS_DEMO_MODE
                        ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                        : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                    }`}
                  >
                    {IS_DEMO_MODE ? t.demoBadge : t.onlineBadge}
                  </span>
                </div>
                {subtitleLine && (
                  <p className="truncate text-[11px] font-medium text-[var(--text-muted)]">
                    {subtitleLine}
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate text-base font-extrabold tracking-tight text-[var(--text)]">
                    {title}
                  </h1>
                  {isSeller && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      {t.roleSellerTag}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="truncate text-xs font-medium text-[var(--text-muted)]">
                    {shop.name}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                      IS_DEMO_MODE
                        ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                        : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                    }`}
                  >
                    {IS_DEMO_MODE ? t.demoBadge : t.onlineBadge}
                  </span>
                </div>
              </>
            )}
          </div>
        </button>

        {/* Right actions: strictly QR + Privacy Eye/Lock */}
        <div className="flex shrink-0 items-center gap-1.5">
          {canShowQuickQr && onOpenQuickQr && (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onOpenQuickQr();
              }}
              aria-label={t.quickQrButtonAria}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] text-[var(--color-accent)] transition-transform active:scale-95"
            >
              <QrCode className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          )}

          {isPrivacyLocked ? (
            <button
              type="button"
              onClick={() => {
                haptics.warning();
                onRequestUnlockOwner?.(t.ownerOnlyHint);
              }}
              aria-label={t.privacyLockedAria}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15 text-amber-700 transition-transform active:scale-95 dark:text-amber-300"
            >
              <Lock className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                togglePrivacyMode();
              }}
              aria-label={privacyMode ? t.privacyShowAria : t.privacyHideAria}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition-transform active:scale-95 ${
                privacyMode
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
              }`}
            >
              {privacyMode ? (
                <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <Eye className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
