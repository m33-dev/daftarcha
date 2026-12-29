import { useId, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Plus,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { formatShortDate, formatSomoni, translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import { triggerHapticImpact } from '../lib/telegram';
import type { Customer, CustomerFilter, Language, Shop } from '../types';
import { formatTajikPhone } from '../utils/whatsapp';

interface DashboardPageProps {
  shop: Shop;
  customers: Customer[];
  language: Language;
  onSelectCustomer: (customerId: string) => void;
  onOpenAddCustomer: () => void;
  onOpenSettings: () => void;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

export function DashboardPage({
  shop,
  customers,
  language,
  onSelectCustomer,
  onOpenAddCustomer,
  onOpenSettings,
}: DashboardPageProps) {
  const t = translations[language];
  const searchInputId = useId();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>('all');

  const stats = useMemo(() => {
    let totalDebt = 0;
    let activeDebtors = 0;
    let paidCount = 0;

    for (const c of customers) {
      if (c.balance > 0) {
        totalDebt += c.balance;
        activeDebtors += 1;
      } else {
        paidCount += 1;
      }
    }
    return {
      totalDebt: Math.round(totalDebt * 100) / 100,
      activeDebtors,
      paidCount,
      totalCount: customers.length,
    };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digitsQuery = q.replace(/\D/g, '');

    return customers.filter((c) => {
      if (filter === 'debt' && c.balance <= 0) return false;
      if (filter === 'paid' && c.balance > 0) return false;

      if (!q) return true;
      const nameMatch = c.name.toLowerCase().includes(q);
      const notesMatch = c.notes.toLowerCase().includes(q);
      const phoneMatch = digitsQuery.length > 0 && c.phone.includes(digitsQuery);
      return nameMatch || notesMatch || phoneMatch;
    });
  }, [customers, filter, searchQuery]);

  const filterTabs: Array<{ id: CustomerFilter; label: string; count: number }> = [
    { id: 'all', label: t.filterAll, count: stats.totalCount },
    { id: 'debt', label: t.filterDebt, count: stats.activeDebtors },
    { id: 'paid', label: t.filterPaid, count: stats.paidCount },
  ];

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-28 safe-top">
      {/* Top Bar */}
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
              {shop.name}
            </h1>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[var(--text-muted)]">{t.appName}</span>
              <span
                className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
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

      {/* Hero KPI Card */}
      <section aria-label={t.kpiTotalDebtLabel} className="hero-kpi mb-4 rounded-3xl p-5">
        <p className="text-sm font-medium text-teal-100">{t.kpiTotalDebtLabel}</p>
        <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">
          {formatSomoni(stats.totalDebt, language)}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-3 py-1.5 text-xs font-semibold text-white">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {t.kpiActiveDebtors(stats.activeDebtors)}
          </span>
          <span className="inline-flex items-center rounded-full bg-black/15 px-3 py-1.5 text-xs font-medium text-teal-50">
            {t.kpiTotalCustomers(stats.totalCount)}
          </span>
        </div>
      </section>

      {/* Instant Search */}
      <search className="mb-3">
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
            name="q"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={t.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] pl-11 pr-12 text-[var(--text)] shadow-sm placeholder:text-[var(--text-muted)]/80"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t.searchClear}
              className="absolute right-0 inline-flex h-12 w-12 items-center justify-center rounded-2xl text-[var(--text-muted)] hover:text-[var(--text)] active:scale-95"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </search>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label={t.filterAll}
        className="mb-4 flex gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (!active) {
                  triggerHapticImpact('light');
                  setFilter(tab.id);
                }
              }}
              className={`inline-flex min-h-11 flex-auto items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'bg-[var(--border)]/60 text-[var(--text-muted)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Customer List */}
      <main className="flex flex-1 flex-col gap-2.5">
        {filteredCustomers.length === 0 ? (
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
          filteredCustomers.map((customer) => {
            const hasDebt = customer.balance > 0;
            const isCredit = customer.balance < 0;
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
                className="app-card flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl p-3.5 text-left transition-all hover:border-[var(--border-strong)] active:scale-[0.99]"
              >
                <div
                  aria-hidden="true"
                  className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold ${
                    hasDebt
                      ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                      : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                  }`}
                >
                  {getInitials(customer.name)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="font-bold leading-snug text-[var(--text)]">
                    {customer.name}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                    <span>{subtitle}</span>
                    {customer.notes && customer.phone && (
                      <span className="hidden sm:inline"> · {customer.notes}</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]/85">
                    {formatShortDate(customer.updated_at, language)}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="text-right">
                    <div
                      className={`text-base font-extrabold tabular-nums ${
                        hasDebt
                          ? 'text-[var(--danger-ink)]'
                          : isCredit
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--success-ink)]'
                      }`}
                    >
                      {formatSomoni(Math.abs(customer.balance), language)}
                    </div>
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-semibold">
                      {hasDebt ? (
                        <span className="text-[var(--danger-ink)]/85">{t.debtLabelShort}</span>
                      ) : isCredit ? (
                        <span className="text-[var(--accent)]">{t.statusCredit}</span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-[var(--success-ink)]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          {t.statusPaid}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]/60" aria-hidden="true" />
                </div>
              </button>
            );
          })
        )}
      </main>

      {/* Floating Action Button */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center safe-bottom-bar">
        <div className="flex w-full max-w-lg justify-end">
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('medium');
              onOpenAddCustomer();
            }}
            className="fab-shadow pointer-events-auto inline-flex min-h-[54px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-95"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>{t.addCustomerFab}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
