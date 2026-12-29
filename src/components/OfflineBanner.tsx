import { RefreshCw, WifiOff } from 'lucide-react';
import { translations } from '../i18n/translations';
import type { Language } from '../types';

interface OfflineBannerProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  language: Language;
}

export function OfflineBanner({
  isOnline,
  pendingCount,
  isSyncing,
  language,
}: OfflineBannerProps) {
  if (isOnline && pendingCount === 0 && !isSyncing) return null;

  const t = translations[language];

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-40 w-full px-3 pt-2"
    >
      <div
        className={`mx-auto flex max-w-lg items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold shadow-sm backdrop-blur-md ${
          !isOnline
            ? 'border border-amber-500/30 bg-[var(--warning-soft)] text-[var(--warning-ink)]'
            : 'border border-[var(--border)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {!isOnline ? (
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          )}
          <span className="truncate">
            {!isOnline ? t.offlineBannerText : t.offlineSyncingText}
          </span>
        </div>

        {pendingCount > 0 && (
          <span className="shrink-0 rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-bold tabular-nums dark:bg-white/15">
            {t.offlinePendingCount(pendingCount)}
          </span>
        )}
      </div>
    </div>
  );
}
