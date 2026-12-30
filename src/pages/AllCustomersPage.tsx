import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Mic,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { formatShortDate, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact } from '../lib/telegram';
import type { Customer, CustomerFilter, CustomerSort, Language } from '../types';
import {
  formatDueDateLabel,
  isCustomerDueTodayOrPast,
  isCustomerOverdue,
  isOverCreditLimit,
} from '../utils/finance';
import { formatTajikPhone } from '../utils/whatsapp';

interface AllCustomersPageProps {
  customers: Customer[];
  language: Language;
  initialFilter?: CustomerFilter;
  onBack: () => void;
  onSelectCustomer: (customerId: string) => void;
  onOpenAddCustomer: () => void;
  onOpenVoiceInput?: () => void;
}

const PAGE_SIZE = 20;

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

export function AllCustomersPage({
  customers,
  language,
  initialFilter = 'all',
  onBack,
  onSelectCustomer,
  onOpenAddCustomer,
  onOpenVoiceInput,
}: AllCustomersPageProps) {
  const t = translations[language];
  const { hideDetailAmounts } = useSecurity();
  const { isVisible: fabVisible } = useScrollDirection();

  const searchInputId = useId();
  const sortSelectId = useId();

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>(initialFilter);
  const [sortBy, setSortBy] = useState<CustomerSort>('updated_desc');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const counts = useMemo(() => {
    let debt = 0;
    let dueToday = 0;
    let overdue = 0;
    let paid = 0;

    for (const c of customers) {
      if (c.balance > 0) {
        debt += 1;
        if (isCustomerDueTodayOrPast(c)) dueToday += 1;
        if (isCustomerOverdue(c)) overdue += 1;
      } else {
        paid += 1;
      }
    }

    return {
      all: customers.length,
      debt,
      dueToday,
      overdue,
      paid,
    };
  }, [customers]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digitsQuery = q.replace(/\D/g, '');

    const filtered = customers.filter((c) => {
      if (filter === 'debt' && c.balance <= 0) return false;
      if (filter === 'due_today' && !isCustomerDueTodayOrPast(c)) return false;
      if (filter === 'overdue' && !isCustomerOverdue(c)) return false;
      if (filter === 'paid' && c.balance > 0) return false;

      if (!q) return true;
      const nameMatch = c.name.toLowerCase().includes(q);
      const notesMatch = c.notes.toLowerCase().includes(q);
      const phoneMatch = digitsQuery.length > 0 && c.phone.includes(digitsQuery);
      return nameMatch || notesMatch || phoneMatch;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'debt_desc') {
        if (b.balance !== a.balance) return b.balance - a.balance;
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name, language === 'ru' ? 'ru' : 'tg', {
          sensitivity: 'base',
        });
      }
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [customers, filter, searchQuery, sortBy, language]);

  const visibleCustomers = useMemo(
    () => filteredAndSorted.slice(0, visibleLimit),
    [filteredAndSorted, visibleLimit],
  );

  const remainingCount = Math.max(0, filteredAndSorted.length - visibleCustomers.length);

  const filterTabs: Array<{ id: CustomerFilter; label: string; count: number; warn?: boolean }> = [
    { id: 'all', label: t.filterAll, count: counts.all },
    { id: 'debt', label: t.filterDebt, count: counts.debt },
    { id: 'due_today', label: t.filterDueToday, count: counts.dueToday, warn: counts.dueToday > 0 },
    { id: 'overdue', label: t.filterOverdue, count: counts.overdue, warn: counts.overdue > 0 },
    { id: 'paid', label: t.filterPaid, count: counts.paid },
  ];

  const handleFilterChange = (next: CustomerFilter) => {
    if (filter === next) return;
    triggerHapticImpact('light');
    setFilter(next);
    setVisibleLimit(PAGE_SIZE);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setVisibleLimit(PAGE_SIZE);
  };

  const handleSortChange = (next: CustomerSort) => {
    triggerHapticImpact('light');
    setSortBy(next);
    setVisibleLimit(PAGE_SIZE);
  };

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-28 safe-top">
      {/* Header with Back Button */}
      <header className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('light');
            onBack();
          }}
          aria-label={t.back}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-xl font-extrabold tracking-tight text-[var(--text)]">
              {t.allCustomersTitle}
            </h1>
            <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--color-accent-soft)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--color-accent)] tabular-nums">
              {customers.length}
            </span>
          </div>
          {filteredAndSorted.length > 0 && (
            <p className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
              {t.allCustomersShowingCount(visibleCustomers.length, filteredAndSorted.length)}
            </p>
          )}
        </div>
      </header>

      {/* Instant Search */}
      <search className="mb-2.5">
        <label htmlFor={searchInputId} className="sr-only">
          {t.searchLabel}
        </label>
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-5 w-5 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            id={searchInputId}
            name="all_customers_q"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] pl-11 pr-12 text-[var(--text)] shadow-sm placeholder:text-[var(--text-muted)]/80"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => handleSearchChange('')}
              aria-label={t.searchClear}
              className="absolute right-0 inline-flex h-12 w-12 items-center justify-center rounded-2xl text-[var(--text-muted)] hover:text-[var(--text)] active:scale-95"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </search>

      {/* Filter Chips */}
      <div
        role="tablist"
        aria-label={t.filterAll}
        className="no-scrollbar mb-2.5 flex gap-1.5 overflow-x-auto rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleFilterChange(tab.id)}
              className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-bold transition-all active:scale-[0.98] ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  tab.warn && !active
                    ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                    : active
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'bg-[var(--border)]/60 text-[var(--text-muted)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sort Dropdown */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <label
          htmlFor={sortSelectId}
          className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]"
        >
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.allCustomersSortLabel}:</span>
        </label>
        <div className="relative min-w-0 flex-1 max-w-[260px]">
          <select
            id={sortSelectId}
            value={sortBy}
            onChange={(e) => handleSortChange(e.target.value as CustomerSort)}
            className="min-h-10 w-full appearance-none rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-3 pr-8 text-xs font-bold text-[var(--text)] shadow-sm"
          >
            <option value="debt_desc">{t.allCustomersSortDebt}</option>
            <option value="updated_desc">{t.allCustomersSortUpdated}</option>
            <option value="name_asc">{t.allCustomersSortName}</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Compact Customer List */}
      <main className="flex flex-1 flex-col gap-2">
        {visibleCustomers.length === 0 ? (
          <div className="app-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
            <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
              <Users className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-[var(--text)]">
              {customers.length === 0 ? t.emptyCustomersTitle : t.emptyFilteredTitle}
            </h2>
            <p className="mt-1 max-w-[30ch] text-sm text-[var(--text-muted)]">
              {customers.length === 0 ? t.emptyCustomersHint : t.emptyFilteredHint}
            </p>
          </div>
        ) : (
          <>
            {visibleCustomers.map((customer) => {
              const hasDebt = customer.balance > 0;
              const isCredit = customer.balance < 0;
              const overLimit = isOverCreditLimit(customer);
              const overdue = isCustomerOverdue(customer);
              const dueNow = isCustomerDueTodayOrPast(customer);
              const subtitle = customer.phone
                ? formatTajikPhone(customer.phone)
                : customer.notes || t.noPhone;

              return (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => {
                    triggerHapticImpact('light');
                    onSelectCustomer(customer.id);
                  }}
                  className="app-card flex min-h-[62px] w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left transition-all hover:border-[var(--border-strong)] active:scale-[0.99]"
                >
                  <div
                    aria-hidden="true"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                      overLimit
                        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                        : hasDebt
                          ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                          : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                    }`}
                  >
                    {getInitials(customer.name)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold leading-snug text-[var(--text)]">
                      {customer.name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                      <span className="truncate">{subtitle}</span>
                      <span className="text-[var(--text-muted)]/75">
                        · {formatShortDate(customer.updated_at, language)}
                      </span>
                    </div>
                    {(hasDebt && (customer.due_date || overLimit || overdue)) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {customer.due_date && (
                          <span
                            className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              dueNow
                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            <Calendar className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            {t.dueDateChipPrefix(formatDueDateLabel(customer.due_date, language))}
                          </span>
                        )}
                        {overLimit && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-amber-500/20 to-red-500/20 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:text-amber-300">
                            <AlertTriangle className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            {t.limitExceededBadge}
                          </span>
                        )}
                        {overdue && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--warning-ink)]">
                            <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            {t.overdueHintBadge}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <div className="text-right">
                      <div
                        className={`text-sm font-extrabold tabular-nums ${
                          hasDebt
                            ? 'text-[var(--danger-ink)]'
                            : isCredit
                              ? 'text-[var(--color-accent)]'
                              : 'text-[var(--success-ink)]'
                        }`}
                      >
                        {hideDetailAmounts
                          ? t.maskedAmount
                          : formatSomoni(Math.abs(customer.balance), language)}
                      </div>
                      <div className="text-[10px] font-semibold">
                        {hasDebt ? (
                          <span className="text-[var(--danger-ink)]/80">{t.debtLabelShort}</span>
                        ) : isCredit ? (
                          <span className="text-[var(--color-accent)]">{t.statusCredit}</span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-[var(--success-ink)]">
                            <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                            {t.statusPaid}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--text-muted)]/60" aria-hidden="true" />
                  </div>
                </button>
              );
            })}

            {/* Lazy Load More (+20) */}
            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticImpact('light');
                  setVisibleLimit((prev) => prev + PAGE_SIZE);
                }}
                className="mt-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--color-accent)] shadow-sm transition-all hover:bg-[var(--color-accent-soft)] active:scale-[0.98]"
              >
                <span>{t.allCustomersLoadMore(remainingCount)}</span>
              </button>
            )}
          </>
        )}
      </main>

      {/* Scroll-Aware Floating Action Buttons */}
      <div
        className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
        style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div
          className={`flex w-full max-w-lg items-center justify-end gap-2.5 transition-all duration-300 ease-out ${
            fabVisible ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
          }`}
        >
          {onOpenVoiceInput && (
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('medium');
                onOpenVoiceInput();
              }}
              aria-label={t.voiceButtonAria}
              aria-hidden={!fabVisible}
              tabIndex={fabVisible ? 0 : -1}
              title={t.voiceButtonAria}
              className={`inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--color-accent)] shadow-lg transition-all hover:bg-[var(--color-accent-soft)] active:scale-95 ${
                fabVisible ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('medium');
              onOpenAddCustomer();
            }}
            aria-hidden={!fabVisible}
            tabIndex={fabVisible ? 0 : -1}
            className={`fab-shadow inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[var(--color-accent)] px-5 text-sm font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-95 ${
              fabVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>{t.addCustomerFab}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
