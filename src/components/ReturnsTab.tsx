import { useMemo, useState } from 'react';
import { Lock, RotateCcw, Search, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import type { Customer, Language, ProductReturn } from '../types';
import { haptics } from '../utils/haptics';

interface ReturnsTabProps {
  language: Language;
  returns: ProductReturn[];
  customers: Customer[];
  onCreateNew: () => void;
}

type ReturnFilter = 'all' | 'restock' | 'defect';

export function ReturnsTab({
  language,
  returns,
  customers,
  onCreateNew,
}: ReturnsTabProps) {
  const t = translations[language];
  const { canCreateReturn, isSeller, hideSummaryAmounts } = useSecurity();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ReturnFilter>('all');

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c.name])),
    [customers],
  );

  const summary = useMemo(() => {
    let restockCount = 0;
    let defectCount = 0;
    let totalSum = 0;
    for (const r of returns) {
      const isDefect = r.items.some((i) => i.condition === 'defect');
      if (isDefect) defectCount += 1;
      else restockCount += 1;
      totalSum += r.total_amount;
    }
    return {
      restockCount,
      defectCount,
      totalSum: Math.round(totalSum * 100) / 100,
    };
  }, [returns]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return returns.filter((r) => {
      const isDefect = r.items.some((i) => i.condition === 'defect');
      if (filter === 'restock' && isDefect) return false;
      if (filter === 'defect' && !isDefect) return false;
      if (!q) return true;
      const custName = r.customer_id ? (customerMap.get(r.customer_id) ?? '').toLowerCase() : '';
      if (custName.includes(q)) return true;
      if ((r.reason ?? '').toLowerCase().includes(q)) return true;
      if (r.items.some((it) => it.name.toLowerCase().includes(q))) return true;
      if (String(r.total_amount).includes(q.replace(',', '.'))) return true;
      return false;
    });
  }, [returns, filter, query, customerMap]);

  return (
    <div className="flex flex-col gap-3.5 pb-28">
      {/* Compact Summary Row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="app-card rounded-2xl p-3 text-center">
          <p className="text-[11px] font-semibold text-[var(--text-muted)]">
            {t.returnsSummaryRestock}
          </p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-[var(--success-ink)]">
            {summary.restockCount}
          </p>
        </div>
        <div className="app-card rounded-2xl p-3 text-center">
          <p className="text-[11px] font-semibold text-[var(--text-muted)]">
            {t.returnsSummaryDefect}
          </p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-[var(--danger-ink)]">
            {summary.defectCount}
          </p>
        </div>
        <div className="app-card rounded-2xl p-3 text-center">
          <p className="text-[11px] font-semibold text-[var(--text-muted)]">
            {t.returnsSummaryTotal}
          </p>
          <p className="mt-1 truncate text-sm font-extrabold tabular-nums text-[var(--text)]">
            {hideSummaryAmounts ? t.maskedAmount : formatSomoni(summary.totalSum, language)}
          </p>
        </div>
      </div>

      {/* Header Row with "+ Оформить возврат" */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-sm font-bold text-[var(--text)]">
          {t.returnsTitle} ({filtered.length})
        </h2>
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onCreateNew();
          }}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--danger)] px-3 text-xs font-bold text-white shadow-sm transition-transform active:scale-[0.97]"
        >
          {!canCreateReturn && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
          <span>{t.returnsNewBtn}</span>
        </button>
      </div>

      {/* Search + Filter Chips */}
      <div className="flex flex-col gap-2">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            inputMode="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.returnsSearchPlaceholder}
            className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 text-xs text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/75"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t.searchClear}
              className="absolute right-0 inline-flex h-10 w-10 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: t.returnsFilterAll },
              { id: 'restock', label: t.returnsFilterRestock },
              { id: 'defect', label: t.returnsFilterDefect },
            ] as const
          ).map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  haptics.selection();
                  setFilter(chip.id);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors active:scale-95 ${
                  active
                    ? 'bg-[var(--color-accent)] text-[var(--accent-text)]'
                    : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Returns List */}
      {filtered.length === 0 ? (
        <div className="app-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
          <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
            <RotateCcw className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="text-sm font-bold text-[var(--text)]">
            {query.trim() || filter !== 'all' ? t.emptyFilteredTitle : t.returnsEmpty}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((ret) => {
            const customerName = ret.customer_id ? customerMap.get(ret.customer_id) : null;
            const isDefect = ret.items.some((i) => i.condition === 'defect');
            return (
              <li
                key={ret.id}
                className="app-card rounded-2xl p-3.5"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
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
                    <p className="mt-1 text-xs font-semibold text-[var(--text)]">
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
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
