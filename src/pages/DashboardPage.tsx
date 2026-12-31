import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Mic,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { AnimatedAmount } from '../components/AnimatedAmount';
import { FloatingOrbs } from '../components/FloatingOrbs';
import { KpiCarousel } from '../components/KpiCarousel';
import { ShopHeader } from '../components/ShopHeader';
import { useSecurity } from '../context/SecurityContext';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { formatShortDate, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact } from '../lib/telegram';
import type { Customer, CustomerFilter, Language, Shop, Transaction } from '../types';
import { computeDebt30DayStats } from '../utils/analytics';
import {
  formatDueDateLabel,
  isCustomerDueTodayOrPast,
  isCustomerOverdue,
  isOverCreditLimit,
  toLocalDateString,
} from '../utils/finance';
import { formatTajikPhone } from '../utils/whatsapp';

interface DashboardPageProps {
  shop: Shop;
  customers: Customer[];
  allTransactions: Transaction[];
  language: Language;
  onSelectCustomer: (customerId: string) => void;
  onOpenAllCustomers: (initialFilter?: CustomerFilter) => void;
  onOpenAddCustomer: () => void;
  onOpenVoiceInput?: () => void;
  onOpenQuickQr?: () => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
  embedded?: boolean;
}

const DASHBOARD_RECENT_LIMIT = 5;

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

export function DashboardPage({
  shop,
  customers,
  allTransactions,
  language,
  onSelectCustomer,
  onOpenAllCustomers,
  onOpenAddCustomer,
  onOpenVoiceInput,
  onOpenQuickQr,
  onOpenSettings,
  onRequestUnlockOwner,
  embedded = false,
}: DashboardPageProps) {
  const t = translations[language];
  const { hideSummaryAmounts, hideDetailAmounts } = useSecurity();
  const { isVisible: fabVisible } = useScrollDirection();
  const searchInputId = useId();
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyDueToday, setOnlyDueToday] = useState(false);

  const stats = useMemo(() => {
    let totalDebt = 0;
    let activeDebtors = 0;
    let dueTodayCount = 0;
    let dueTodaySum = 0;
    let overdueCount = 0;
    let overdueSum = 0;
    const todayStr = toLocalDateString();

    for (const c of customers) {
      if (c.balance > 0) {
        totalDebt += c.balance;
        activeDebtors += 1;
        if (isCustomerDueTodayOrPast(c)) {
          dueTodayCount += 1;
          dueTodaySum += c.balance;
        }
        const isPastDueDate = Boolean(c.due_date && c.due_date < todayStr);
        if (isPastDueDate || isCustomerOverdue(c)) {
          overdueCount += 1;
          overdueSum += c.balance;
        }
      }
    }
    return {
      totalDebt: Math.round(totalDebt * 100) / 100,
      activeDebtors,
      dueTodayCount,
      dueTodaySum: Math.round(dueTodaySum * 100) / 100,
      overdueCount,
      overdueSum: Math.round(overdueSum * 100) / 100,
      totalCount: customers.length,
    };
  }, [customers]);

  const debt30d = useMemo(() => computeDebt30DayStats(allTransactions), [allTransactions]);

  const isSearching = searchQuery.trim().length > 0;
  const isDueTodayActive = onlyDueToday && stats.dueTodayCount > 0;

  const displayedCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digitsQuery = q.replace(/\D/g, '');

    if (q) {
      // Instant search across the entire customer database
      return customers.filter((c) => {
        if (isDueTodayActive && !isCustomerDueTodayOrPast(c)) return false;
        const nameMatch = c.name.toLowerCase().includes(q);
        const notesMatch = c.notes.toLowerCase().includes(q);
        const phoneMatch = digitsQuery.length > 0 && c.phone.includes(digitsQuery);
        return nameMatch || notesMatch || phoneMatch;
      });
    }

    if (isDueTodayActive) {
      return customers.filter((c) => isCustomerDueTodayOrPast(c));
    }

    // Compact dashboard: show up to 5 most recently active customers
    return customers.slice(0, DASHBOARD_RECENT_LIMIT);
  }, [customers, searchQuery, isDueTodayActive]);

  const kpiSlides = useMemo(
    () => [
      {
        id: 'total-debt',
        content: (
          <div className="hero-kpi relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl p-5">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="text-sm font-medium text-white/85">{t.kpiTotalDebtLabel}</p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={stats.totalDebt}
                  language={language}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1.5 text-xs font-semibold text-white">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {t.kpiActiveDebtors(stats.activeDebtors)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/18 px-3 py-1.5 text-xs font-medium text-white/90">
                {t.kpiTotalCustomers(stats.totalCount)}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: 'overdue-risk',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-rose-600 via-red-700 to-rose-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-100">
                <Flame className="h-4 w-4" aria-hidden="true" />
                {t.kpiRiskTitle}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={stats.overdueSum}
                  language={language}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-3 py-1.5 text-xs font-semibold text-white">
                {t.kpiOverdueCount(stats.overdueCount)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/20 px-3 py-1.5 text-xs font-medium text-rose-50 tabular-nums">
                {t.kpiDueTodaySum(
                  hideSummaryAmounts
                    ? t.maskedAmount
                    : formatSomoni(stats.dueTodaySum, language),
                )}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: 'debt-30d',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-100">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {t.kpiDebtFlow30Title}
              </p>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <p className="text-3xl font-extrabold tracking-tight">
                  <AnimatedAmount
                    value={debt30d.returned}
                    language={language}
                    masked={hideSummaryAmounts}
                  />
                </p>
                <span className="text-xs font-semibold text-emerald-100/90">
                  {t.kpiReturnedLabel}
                </span>
              </div>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1.5 text-xs font-semibold text-white tabular-nums">
                {t.kpiIssuedLabel}:{' '}
                {hideSummaryAmounts ? t.maskedAmount : formatSomoni(debt30d.issued, language)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/20 px-3 py-1.5 text-xs font-semibold text-emerald-50 tabular-nums">
                {hideSummaryAmounts ? '••%' : t.kpiReturnRate(debt30d.returnRatePct)}
              </span>
            </div>
          </div>
        ),
      },
    ],
    [t, hideSummaryAmounts, stats, debt30d, language],
  );

  return (
    <div
      className={
        embedded
          ? 'flex flex-col pb-28'
          : 'screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-36 safe-top'
      }
    >
      {!embedded && (
        <ShopHeader
          shop={shop}
          language={language}
          onOpenQuickQr={onOpenQuickQr}
          onOpenSettings={onOpenSettings}
          onRequestUnlockOwner={onRequestUnlockOwner}
        />
      )}

      {/* Swipeable 3-Card KPI Carousel */}
      <KpiCarousel slides={kpiSlides} language={language} ariaLabel={t.kpiTotalDebtLabel} />

      {/* Due Today Reminder Banner ("Сегодня должны вернуть") */}
      {stats.dueTodayCount > 0 && (
        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('light');
            setOnlyDueToday((prev) => !prev);
          }}
          aria-pressed={isDueTodayActive}
          className={`mb-3.5 flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.99] ${
            isDueTodayActive
              ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-sm'
              : 'border-amber-500/35 bg-[var(--warning-soft)] shadow-sm hover:border-amber-500/60'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isDueTodayActive
                ? 'bg-[var(--color-accent)] text-[var(--accent-text)]'
                : 'bg-amber-500/20 text-[var(--warning-ink)]'
            }`}
          >
            <CalendarClock className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-extrabold leading-snug tabular-nums ${
                isDueTodayActive ? 'text-[var(--color-accent)]' : 'text-[var(--warning-ink)]'
              }`}
            >
              {t.dueTodayBannerTitle(
                hideSummaryAmounts ? t.maskedAmount : formatSomoni(stats.dueTodaySum, language),
                stats.dueTodayCount,
              )}
            </p>
            <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
              {isDueTodayActive ? t.dueTodayFilterActive : t.dueTodayBannerHint}
            </p>
          </div>
          {isDueTodayActive ? (
            <X className="h-4.5 w-4.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[var(--warning-ink)]" aria-hidden="true" />
          )}
        </button>
      )}

      {/* Instant Search across full database + inline "+ Клиент" */}
      <search className="mb-3.5 flex items-center gap-2">
        <label htmlFor={searchInputId} className="sr-only">
          {t.searchLabel}
        </label>
        <div className="relative flex flex-1 items-center">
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
        {embedded && (
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('medium');
              onOpenAddCustomer();
            }}
            className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-[var(--color-accent)] px-3.5 text-xs font-bold text-[var(--accent-text)] shadow-sm transition-transform active:scale-[0.97]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.addCustomerFab}</span>
          </button>
        )}
      </search>

      {/* Compact Recent Customers Section Header */}
      {customers.length > 0 && !isSearching && !isDueTodayActive && (
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            {t.dashboardRecentTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('light');
              onOpenAllCustomers('all');
            }}
            className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-bold text-[var(--color-accent)] transition-opacity hover:opacity-80"
          >
            <span>{t.allCustomersBtn(stats.totalCount)}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Customer List (Recent 5 or full Search/Due-Today results) */}
      <main className="flex flex-1 flex-col gap-2.5">
        {displayedCustomers.length === 0 ? (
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
            {displayedCustomers.map((customer) => {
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
                  className="app-card flex min-h-[72px] w-full items-center gap-3 rounded-2xl p-3 text-left transition-all hover:border-[var(--border-strong)] active:scale-[0.99]"
                >
                  <div
                    aria-hidden="true"
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold ${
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
                    <div className="truncate font-bold leading-snug text-[var(--text)]">
                      {customer.name}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                      {subtitle}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-[var(--text-muted)]/85">
                        {formatShortDate(customer.updated_at, language)}
                      </span>
                      {hasDebt && customer.due_date && (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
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
                        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500/20 to-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {t.limitExceededBadge}
                        </span>
                      )}
                      {overdue && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--warning-ink)]">
                          <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          {t.overdueHintBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <div className="text-right">
                      <div
                        className={`text-base font-extrabold tabular-nums ${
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
                      <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-semibold">
                        {hasDebt ? (
                          <span className="text-[var(--danger-ink)]/85">{t.debtLabelShort}</span>
                        ) : isCredit ? (
                          <span className="text-[var(--color-accent)]">{t.statusCredit}</span>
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
            })}

            {/* "Все клиенты (N) →" Button */}
            {!isSearching && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticImpact('light');
                  onOpenAllCustomers(isDueTodayActive ? 'due_today' : 'all');
                }}
                className="app-card mt-1 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-[var(--color-accent)] transition-all hover:border-[var(--color-accent)]/40 hover:bg-[var(--color-accent-soft)] active:scale-[0.98]"
              >
                <Users className="h-4.5 w-4.5" aria-hidden="true" />
                <span>{t.allCustomersBtn(stats.totalCount)}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </>
        )}
      </main>

      {/* Scroll-Aware Floating Action Buttons positioned clear of BottomNav */}
      {!embedded && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
          style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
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
      )}
    </div>
  );
}
