import { Lock, RotateCcw, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { useTheme } from '../context/ThemeContext';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import type { Customer, Language, ProductReturn } from '../types';
import { haptics } from '../utils/haptics';

interface ReturnsSheetProps {
  language: Language;
  returns: ProductReturn[];
  customers: Customer[];
  onCreateNew: () => void;
  onClose: () => void;
}

export function ReturnsSheet({
  language,
  returns,
  customers,
  onCreateNew,
  onClose,
}: ReturnsSheetProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { canCreateReturn, isSeller } = useSecurity();

  const customerMap = new Map(customers.map((c) => [c.id, c.name]));

  const handleNewClick = () => {
    haptics.light();
    onCreateNew();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sheet-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.returnsTitle}
        className={`w-full max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl sheet-content ${
          isDark ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between px-5 py-4 border-b shrink-0 ${
            isDark ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
              <RotateCcw className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold">{t.returnsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className={`p-2 rounded-full ${isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-zinc-100 text-zinc-500'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5">
          {returns.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t.returnsEmpty}
            </div>
          ) : (
            returns.map((ret) => {
              const customerName = ret.customer_id ? customerMap.get(ret.customer_id) : null;
              const isDefect = ret.items.some((i) => i.condition === 'defect');
              return (
                <div
                  key={ret.id}
                  className={`p-3.5 rounded-2xl border ${
                    isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            isDefect
                              ? 'bg-rose-500/15 text-rose-500'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isDefect ? t.returnConditionDefect : t.returnConditionRestock}
                        </span>
                        {customerName && (
                          <span className="text-xs font-bold truncate">{customerName}</span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">
                        {ret.items
                          .map((i) => `${i.name} × ${i.qty} ${t.productUnits[i.unit]}`)
                          .join(', ')}
                      </p>
                      {ret.reason && (
                        <p className="text-[11px] text-zinc-400 mt-0.5">{ret.reason}</p>
                      )}
                      <p className="text-[11px] text-zinc-400 mt-1">
                        {formatDateTime(ret.created_at, language)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold tabular-nums text-rose-500">
                        {isSeller ? '•••• с.' : `−${formatSomoni(ret.total_amount, language)}`}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div
          className={`sticky bottom-0 px-5 py-3.5 border-t shrink-0 ${
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-100'
          }`}
        >
          <button
            type="button"
            onClick={handleNewClick}
            className="w-full py-3.5 rounded-2xl text-sm font-bold text-white bg-rose-600 flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform"
          >
            {!canCreateReturn && <Lock className="w-4 h-4" />}
            <span>{t.returnsNewBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
