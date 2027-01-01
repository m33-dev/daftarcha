import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Search, Truck, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { formatSomoni, translations } from '../i18n/translations';
import type { Language, Supplier } from '../types';
import { haptics } from '../utils/haptics';
import { formatTajikPhone } from '../utils/whatsapp';

interface SupplierPickerProps {
  language: Language;
  suppliers: Supplier[];
  value: string;
  onChange: (supplierId: string) => void;
  label?: string;
  emptyLabel?: string;
  required?: boolean;
}

export function SupplierPicker({
  language,
  suppliers,
  value,
  onChange,
  label,
  emptyLabel,
  required = false,
}: SupplierPickerProps) {
  const t = translations[language];
  const { hideSupplierAmounts } = useSecurity();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selectedSupplier = useMemo(
    () => (value ? suppliers.find((s) => s.id === value) ?? null : null),
    [suppliers, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...suppliers].sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
    );
    if (!q) return sorted;
    const qDigits = q.replace(/\D/g, '');
    return sorted.filter((s) => {
      if (s.name.toLowerCase().includes(q)) return true;
      if (qDigits && s.phone.replace(/\D/g, '').includes(qDigits)) return true;
      return false;
    });
  }, [suppliers, query]);

  const resolvedEmptyLabel = emptyLabel ?? t.supplierPickerNone;

  if (suppliers.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
          {required && <span className="text-[var(--danger-ink)]">*</span>}
        </span>
      )}

      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] transition-colors">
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
                  selectedSupplier
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                }`}
              >
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span
                className={`truncate text-sm font-semibold ${
                  selectedSupplier ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {selectedSupplier ? selectedSupplier.name : resolvedEmptyLabel}
              </span>
            </div>
            {open ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            )}
          </button>

          {selectedSupplier && !required && (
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

        {open && (
          <div className="space-y-2 border-t border-[var(--border)] bg-[var(--surface-subtle)]/50 p-2.5">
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
                placeholder={t.supplierPickerSearchPlaceholder}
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

            <div className="max-h-48 space-y-1 overflow-y-auto pr-0.5">
              {!required && !query.trim() && (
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
                  {t.supplierPickerEmptySearch}
                </p>
              ) : (
                filtered.map((s) => {
                  const isSelected = s.id === value;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        haptics.selection();
                        onChange(s.id);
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
                        <p className="truncate text-xs font-bold">{s.name}</p>
                        {s.phone && (
                          <p className="truncate text-[10px] text-[var(--text-muted)] tabular-nums">
                            {formatTajikPhone(s.phone)}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {s.balance > 0 && (
                          <span className="text-[11px] font-bold text-[var(--danger-ink)] tabular-nums">
                            {hideSupplierAmounts ? t.maskedAmount : formatSomoni(s.balance, language)}
                          </span>
                        )}
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
