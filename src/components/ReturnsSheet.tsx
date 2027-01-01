import { Lock } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import type { Customer, Language, ProductReturn } from '../types';
import { haptics } from '../utils/haptics';
import { ModalSheet } from './ModalSheet';

interface ReturnsSheetProps {
  open?: boolean;
  language: Language;
  returns: ProductReturn[];
  customers: Customer[];
  onCreateNew: () => void;
  onClose: () => void;
}

export function ReturnsSheet({
  open = true,
  language,
  returns,
  customers,
  onCreateNew,
  onClose,
}: ReturnsSheetProps) {
  const t = translations[language];
  const { canCreateReturn, isSeller } = useSecurity();

  const customerMap = new Map(customers.map((c) => [c.id, c.name]));

  const handleNewClick = () => {
    haptics.light();
    onCreateNew();
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.returnsTitle}
      closeLabel={t.close}
      footer={
        <button
          type="button"
          onClick={handleNewClick}
          className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--danger)] px-5 text-base font-bold text-white shadow-sm transition-all hover:bg-[var(--danger-hover)] active:scale-[0.98]"
        >
          {!canCreateReturn && <Lock className="h-4 w-4" aria-hidden="true" />}
          <span>{t.returnsNewBtn}</span>
        </button>
      }
    >
      <div className="space-y-2.5">
        {returns.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">
            {t.returnsEmpty}
          </div>
        ) : (
          returns.map((ret) => {
            const customerName = ret.customer_id ? customerMap.get(ret.customer_id) : null;
            const isDefect = ret.items.some((i) => i.condition === 'defect');
            return (
              <div
                key={ret.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/65 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          isDefect
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isDefect ? t.returnConditionDefect : t.returnConditionRestock}
                      </span>
                      {customerName && (
                        <span className="truncate text-xs font-bold text-[var(--text)]">
                          {customerName}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-medium text-[var(--text)]">
                      {ret.items
                        .map((i) => `${i.name} × ${i.qty} ${t.productUnits[i.unit]}`)
                        .join(', ')}
                    </p>
                    {ret.reason && (
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{ret.reason}</p>
                    )}
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]/80">
                      {formatDateTime(ret.created_at, language)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-extrabold tabular-nums text-[var(--danger-ink)]">
                      {isSeller ? t.maskedAmount : `−${formatSomoni(ret.total_amount, language)}`}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </ModalSheet>
  );
}
