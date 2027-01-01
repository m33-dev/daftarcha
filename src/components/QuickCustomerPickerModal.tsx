import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Search, Users, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { formatSomoni, translations } from '../i18n/translations';
import type { Customer, Language, TransactionType } from '../types';
import { haptics } from '../utils/haptics';
import { formatTajikPhone } from '../utils/whatsapp';
import { ModalSheet } from './ModalSheet';

interface QuickCustomerPickerModalProps {
  open: boolean;
  type: TransactionType;
  customers: Customer[];
  language: Language;
  onSelect: (customer: Customer) => void;
  onClose: () => void;
}

const DEFAULT_RECENT_LIMIT = 8;

export function QuickCustomerPickerModal({
  open,
  type,
  customers,
  language,
  onSelect,
  onClose,
}: QuickCustomerPickerModalProps) {
  const t = translations[language];
  const { hideCustomerAmounts } = useSecurity();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open, type]);

  const isPayment = type === 'payment';

  // For "Оплата долга" strictly show only active debtors (balance > 0).
  // Sort by most recent activity (updated_at DESC), breaking ties by balance DESC.
  const baseList = useMemo(() => {
    const eligible = isPayment ? customers.filter((c) => c.balance > 0) : customers;
    return [...eligible].sort((a, b) => {
      const timeDiff = new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      if (Math.abs(timeDiff) > 60_000) return timeDiff;
      return b.balance - a.balance;
    });
  }, [customers, isPayment]);

  const trimmed = query.trim();
  const isSearching = trimmed.length > 0;

  const displayed = useMemo(() => {
    if (!isSearching) {
      return baseList.slice(0, DEFAULT_RECENT_LIMIT);
    }
    const q = trimmed.toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return baseList.filter((c) => {
      if (c.name.toLowerCase().includes(q)) return true;
      if (qDigits && c.phone.replace(/\D/g, '').includes(qDigits)) return true;
      return false;
    });
  }, [baseList, isSearching, trimmed]);

  const title = isPayment ? t.homeQuickPayPickCustomer : t.homeQuickDebtPickCustomer;

  return (
    <ModalSheet open={open} onClose={onClose} title={title} closeLabel={t.close}>
      {baseList.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
            {isPayment ? (
              <CheckCircle2 className="h-6 w-6 text-[var(--success-ink)]" aria-hidden="true" />
            ) : (
              <Users className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <p className="text-sm font-bold text-[var(--text)]">
            {isPayment ? t.homeQuickPayNoDebtors : t.emptyCustomersTitle}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Sticky Search Input */}
          <div className="sticky top-0 z-10 -mx-1 bg-[var(--surface)] px-1 pb-1">
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                inputMode="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.customerPickerSearchPlaceholder}
                className="min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-10 pr-10 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/75 focus:border-[var(--color-accent)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={t.searchClear}
                  className="absolute right-1 inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {displayed.length === 0 ? (
            <p className="py-8 text-center text-sm font-medium text-[var(--text-muted)]">
              {t.customerPickerEmptySearch}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {displayed.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    haptics.light();
                    onSelect(c);
                  }}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 px-4 py-3 text-left transition-colors hover:border-[var(--color-accent)]/40 active:scale-[0.98]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[var(--text)]">{c.name}</p>
                    {c.phone && (
                      <p className="mt-0.5 truncate text-xs text-[var(--text-muted)] tabular-nums">
                        {formatTajikPhone(c.phone)}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 text-sm font-extrabold tabular-nums ${
                      c.balance > 0 ? 'text-[var(--danger-ink)]' : 'text-[var(--success-ink)]'
                    }`}
                  >
                    {hideCustomerAmounts ? t.maskedAmount : formatSomoni(c.balance, language)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {!isSearching && baseList.length > displayed.length && (
            <p className="pt-1 text-center text-xs font-medium text-[var(--text-muted)]">
              {t.customerPickerShowingRecent(displayed.length, baseList.length)}
            </p>
          )}
        </div>
      )}
    </ModalSheet>
  );
}
