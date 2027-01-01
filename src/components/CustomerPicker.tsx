import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Search, User, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { formatSomoni, translations } from '../i18n/translations';
import type { Customer, Language } from '../types';
import { haptics } from '../utils/haptics';
import { formatTajikPhone } from '../utils/whatsapp';

interface CustomerPickerProps {
  language: Language;
  customers: Customer[];
  value: string;
  onChange: (customerId: string) => void;
  label?: string;
  emptyLabel?: string;
  recentLimit?: number;
}

export function CustomerPicker({
  language,
  customers,
  value,
  onChange,
  label,
  emptyLabel,
  recentLimit = 8,
}: CustomerPickerProps) {
  const t = translations[language];
  const { hideCustomerAmounts } = useSecurity();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedCustomer = useMemo(
    () => (value ? customers.find((c) => c.id === value) ?? null : null),
    [customers, value],
  );

  const sortedCustomers = useMemo(() => {
    return [...customers].sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
    );
  }, [customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return sortedCustomers.slice(0, recentLimit);
    }
    const qDigits = q.replace(/\D/g, '');
    return sortedCustomers.filter((c) => {
      if (c.name.toLowerCase().includes(q)) return true;
      if (qDigits && c.phone.replace(/\D/g, '').includes(qDigits)) return true;
      return false;
    });
  }, [sortedCustomers, query, recentLimit]);

  const isSearching = query.trim().length > 0;
  const resolvedEmptyLabel = emptyLabel ?? t.saleCustomerNone;

  if (customers.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          <User className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </span>
      )}

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors">
        {/* Trigger Row */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setOpen((v) => !v);
            }}
            aria-expanded={open}
            className="flex min-h-11 flex-1 items-center justify-between gap-2 px-3.5 py-2 text-left active:opacity-80"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                  selectedCustomer
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                }`}
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span
                className={`truncate text-sm font-semibold ${
                  selectedCustomer ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {selectedCustomer ? selectedCustomer.name : resolvedEmptyLabel}
              </span>
            </div>
            {open ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>

          {selectedCustomer && (
            <button
              type="button"
              onClick={() => {
                haptics.light();
                onChange('');
              }}
              aria-label={t.searchClear}
              className="mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] active:scale-95"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Collapsible Searchable List */}
        {open && (
          <div className="border-t border-[var(--border)] bg-[var(--surface-subtle)]/50 p-2.5 space-y-2">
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
                placeholder={t.customerPickerSearchPlaceholder}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 text-xs font-medium text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/75"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={t.searchClear}
                  className="absolute right-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="max-h-52 space-y-1 overflow-y-auto pr-0.5">
              {/* Reset / No customer option */}
              {!isSearching && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    onChange('');
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    !value
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface)]'
                  }`}
                >
                  <span>{resolvedEmptyLabel}</span>
                  {!value && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                </button>
              )}

              {filtered.length === 0 ? (
                <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                  {t.customerPickerEmptySearch}
                </p>
              ) : (
                filtered.map((c) => {
                  const isSelected = c.id === value;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        onChange(c.id);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors active:scale-[0.99] ${
                        isSelected
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                          : 'bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold">{c.name}</p>
                        {c.phone && (
                          <p className="truncate text-[10px] text-[var(--text-muted)] tabular-nums">
                            {formatTajikPhone(c.phone)}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {c.balance > 0 && (
                          <span className="text-[11px] font-bold text-[var(--danger-ink)] tabular-nums">
                            {hideCustomerAmounts ? t.maskedAmount : formatSomoni(c.balance, language)}
                          </span>
                        )}
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {!isSearching && customers.length > filtered.length && (
              <p className="px-1 pt-0.5 text-center text-[10px] font-medium text-[var(--text-muted)]">
                {t.customerPickerShowingRecent(filtered.length, customers.length)}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
