import { BarChart3, ShoppingBag, Users, Wallet } from 'lucide-react';
import { translations } from '../i18n/translations';
import { triggerHapticImpact } from '../lib/telegram';
import type { Language, MainTab } from '../types';

interface BottomNavProps {
  activeTab: MainTab;
  language: Language;
  onSelectTab: (tab: MainTab) => void;
}

export function BottomNav({ activeTab, language, onSelectTab }: BottomNavProps) {
  const t = translations[language];

  const items: Array<{ id: MainTab; label: string; Icon: typeof Users }> = [
    { id: 'debts', label: t.navDebts, Icon: Users },
    { id: 'cashbox', label: t.navCashbox, Icon: Wallet },
    { id: 'procurement', label: t.navProcurement, Icon: ShoppingBag },
    { id: 'reports', label: t.navReports, Icon: BarChart3 },
  ];

  return (
    <nav
      aria-label={t.navAriaLabel}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md"
      style={{
        paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right, 0px))',
      }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 gap-1 pt-1">
        {items.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                if (!active) {
                  triggerHapticImpact('light');
                  onSelectTab(id);
                }
              }}
              className={`inline-flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 transition-colors active:scale-95 ${
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
                aria-hidden="true"
              />
              <span className={`text-[11px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
