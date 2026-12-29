import { BarChart3, ShoppingBag, Users, Wallet } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../i18n/translations';
import { triggerHapticSelection } from '../lib/telegram';
import type { Language, MainTab } from '../types';

interface BottomNavProps {
  activeTab: MainTab;
  language: Language;
  onSelectTab: (tab: MainTab) => void;
}

export function BottomNav({ activeTab, language, onSelectTab }: BottomNavProps) {
  const t = translations[language];
  const { navStyle } = useTheme();

  const items: Array<{ id: MainTab; label: string; Icon: typeof Users }> = [
    { id: 'debts', label: t.navDebts, Icon: Users },
    { id: 'cashbox', label: t.navCashbox, Icon: Wallet },
    { id: 'procurement', label: t.navProcurement, Icon: ShoppingBag },
    { id: 'reports', label: t.navReports, Icon: BarChart3 },
  ];

  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeTab),
  );

  const handleTabPress = (id: MainTab) => {
    if (id === activeTab) return;
    triggerHapticSelection();
    onSelectTab(id);
  };

  if (navStyle === 'docked') {
    return (
      <nav
        aria-label={t.navAriaLabel}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/88 backdrop-blur-2xl backdrop-saturate-150 dark:border-white/12 dark:bg-zinc-950/88"
        style={{
          paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(0.5rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.5rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="relative mx-auto grid max-w-lg grid-cols-4 pt-1">
          {/* Sliding Pill Indicator */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-0.5 left-0 w-1/4 px-1 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          >
            <div className="h-full w-full rounded-2xl bg-[var(--color-accent-soft)] ring-1 ring-black/5 dark:ring-white/10" />
          </div>

          {items.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleTabPress(id)}
                className={`relative z-10 inline-flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 transition-all duration-200 active:scale-95 ${
                  isActive
                    ? 'text-[var(--color-accent)]'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.4 : 1.8}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] leading-tight ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  // Default: Modern iOS Floating Liquid Glass Dock
  return (
    <nav
      aria-label={t.navAriaLabel}
      className="pointer-events-none fixed inset-x-0 z-40 px-4"
      style={{
        bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="pointer-events-auto mx-auto max-w-md rounded-full border border-black/10 bg-white/75 p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-2xl backdrop-saturate-150 transition-colors dark:border-white/15 dark:bg-zinc-900/70 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]">
        <div className="relative grid grid-cols-4">
          {/* Sliding Liquid Glass Pill */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/4 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          >
            <div className="h-full w-full rounded-full bg-[var(--color-accent-soft)] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/5 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_10px_rgba(0,0,0,0.3)] dark:ring-white/12" />
          </div>

          {items.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleTabPress(id)}
                className={`relative z-10 inline-flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1.5 transition-all duration-200 active:scale-95 ${
                  isActive
                    ? 'text-[var(--color-accent)]'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon
                  size={22}
                  strokeWidth={isActive ? 2.4 : 1.8}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] leading-tight tracking-[-0.01em] ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
