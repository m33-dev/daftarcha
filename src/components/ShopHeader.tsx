import { Settings } from 'lucide-react';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import { triggerHapticImpact } from '../lib/telegram';
import type { Language, Shop } from '../types';

interface ShopHeaderProps {
  shop: Shop;
  language: Language;
  subtitle?: string;
  onOpenSettings: () => void;
}

export function ShopHeader({ shop, language, subtitle, onOpenSettings }: ShopHeaderProps) {
  const t = translations[language];

  return (
    <header className="mb-4 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <img
          src="/icon.svg"
          alt=""
          width={36}
          height={36}
          className="h-9 w-9 shrink-0 rounded-xl shadow-sm"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold leading-tight tracking-tight text-[var(--text)]">
            {subtitle ?? shop.name}
          </h1>
          <div className="flex items-center gap-1.5">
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
      </div>

      <button
        type="button"
        onClick={() => {
          triggerHapticImpact('light');
          onOpenSettings();
        }}
        aria-label={t.openSettings}
        className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
      >
        <Settings className="h-5 w-5" aria-hidden="true" />
      </button>
    </header>
  );
}
