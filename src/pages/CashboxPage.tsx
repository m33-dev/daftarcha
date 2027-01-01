import { useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  ChevronDown,
  Loader2,
  Mic,
  QrCode,
  RotateCcw,
  Search,
  TrendingUp,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { AnimatedAmount } from '../components/AnimatedAmount';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FloatingOrbs } from '../components/FloatingOrbs';
import { KpiCarousel } from '../components/KpiCarousel';
import { ShopHeader } from '../components/ShopHeader';
import { ListRowsSkeleton } from '../components/Skeletons';
import { SwipeableRow } from '../components/SwipeableRow';
import { useSecurity } from '../context/SecurityContext';
import { CASH_PAGE_SIZE, type CashFeedMeta } from '../hooks/useDaftarcha';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { CashEntry, CashEntryType, CashPeriod, Customer, Language, Shop } from '../types';
import { computeTodayVsYesterdayPace } from '../utils/analytics';
import {
  filterCashEntriesByPeriod,
  formatDateGroupLabel,
  isoToLocalDateString,
  summarizeCashEntries,
} from '../utils/finance';

interface CashboxPageProps {
  shop: Shop;
  customers?: Customer[];
  cashEntries: CashEntry[];
  cashFeed: CashEntry[];
  cashFeedMeta: CashFeedMeta;
  language: Language;
  isSaving: boolean;
  onLoadCashFeed: (opts?: { period?: CashPeriod; search?: string }) => void | Promise<void>;
  onLoadMoreCashFeed: () => void | Promise<void>;
  onOpenAddEntry: (type: CashEntryType) => void;
  onEditEntry: (entry: CashEntry) => void;
  onDeleteEntry: (entryId: string) => Promise<boolean>;
  onOpenVoiceInput?: () => void;
  onOpenQuickQr?: () => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
  embedded?: boolean;
  returnsCount?: number;
  onOpenReturns?: () => void;
  onReturnSale?: (entry: CashEntry) => void;
}

export function CashboxPage({
  shop,
  customers = [],
  cashEntries,
  cashFeed,
  cashFeedMeta,
  language,
  isSaving,
  onLoadCashFeed,
  onLoadMoreCashFeed,
  onOpenAddEntry,
  onEditEntry,
  onDeleteEntry,
  onOpenVoiceInput,
  onOpenQuickQr,
  onOpenSettings,
  onRequestUnlockOwner,
  embedded = false,
  returnsCount = 0,
  onOpenReturns,
  onReturnSale,
}: CashboxPageProps) {
  const t = translations[language];
  const { hideSummaryAmounts, hideCashAmounts, canModifyRecord } = useSecurity();
  const { isVisible: fabVisible } = useScrollDirection();
  const searchInputId = useId();
  const [period, setPeriod] = useState<CashPeriod>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [entryToDelete, setEntryToDelete] = useState<CashEntry | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void onLoadCashFeed({ period, search: searchQuery });
    }, searchQuery ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [period, searchQuery, onLoadCashFeed]);

  // Period KPIs aggregate over full period entries (not truncated by feed pagination)
  const periodEntries = useMemo(
    () => filterCashEntriesByPeriod(cashEntries, period),
    [cashEntries, period],
  );
  const summary = useMemo(() => summarizeCashEntries(periodEntries), [periodEntries]);
  const dayPace = useMemo(() => computeTodayVsYesterdayPace(cashEntries), [cashEntries]);

  const cashPct =
    summary.income > 0 ? Math.round((summary.cashIncome / summary.income) * 100) : 0;
  const qrPct = summary.income > 0 ? Math.max(0, 100 - cashPct) : 0;

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c.name])),
    [customers],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearchingFeed = normalizedQuery.length > 0;

  const displayedFeed = useMemo(() => {
    if (!isSearchingFeed) return cashFeed;
    const qDot = normalizedQuery.replace(',', '.');
    return periodEntries.filter((entry) => {
      if (entry.comment.toLowerCase().includes(normalizedQuery)) return true;
      const custName = entry.customer_id ? customerMap.get(entry.customer_id) : undefined;
      if (custName && custName.toLowerCase().includes(normalizedQuery)) return true;
      if (entry.items?.some((it) => it.name.toLowerCase().includes(normalizedQuery))) return true;
      const catLabel = (t.cashCategories[entry.category] ?? entry.category).toLowerCase();
      if (catLabel.includes(normalizedQuery) || entry.category.toLowerCase().includes(normalizedQuery)) {
        return true;
      }
      const pmLabel = (
        entry.payment_method === 'qr_card' ? t.cashMethodQr : t.cashMethodCash
      ).toLowerCase();
      if (
        pmLabel.includes(normalizedQuery) ||
        (entry.payment_method === 'qr_card' && normalizedQuery.includes('qr'))
      ) {
        return true;
      }
      const amtStr = String(entry.amount);
      const amtComma = entry.amount.toFixed(2).replace('.', ',');
      if (amtStr.includes(qDot) || amtComma.includes(normalizedQuery)) return true;
      return false;
    });
  }, [isSearchingFeed, cashFeed, periodEntries, normalizedQuery, customerMap, t]);

  // Group feed entries visually by local calendar day (Сегодня / Вчера / 29 дек)
  const groupedFeed = useMemo(() => {
    const groups: Array<{ dateKey: string; label: string; items: CashEntry[] }> = [];
    const map = new Map<string, CashEntry[]>();
    for (const entry of displayedFeed) {
      const dateKey = isoToLocalDateString(entry.created_at) || 'unknown';
      const bucket = map.get(dateKey);
      if (bucket) {
        bucket.push(entry);
      } else {
        const list = [entry];
        map.set(dateKey, list);
        groups.push({
          dateKey,
          label: formatDateGroupLabel(dateKey, language),
          items: list,
        });
      }
    }
    return groups;
  }, [displayedFeed, language]);

  const totalCount = isSearchingFeed ? displayedFeed.length : cashFeedMeta.total;
  const remainingCount = isSearchingFeed ? 0 : Math.max(0, totalCount - cashFeed.length);
  const showFeedSearch = periodEntries.length > 0 || cashFeedMeta.total > 0 || isSearchingFeed;

  const periods: Array<{ id: CashPeriod; label: string }> = [
    { id: 'today', label: t.cashPeriodToday },
    { id: 'week', label: t.cashPeriodWeek },
    { id: 'month', label: t.cashPeriodMonth },
  ];

  const kpiSlides = useMemo(
    () => [
      {
        id: 'cash-profit',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-green-700 to-emerald-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-100">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                {t.kpiCashProfitTitle}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={summary.profit}
                  language={language}
                  showSign={summary.profit !== 0}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-3 py-1.5 text-xs font-semibold text-white tabular-nums">
                {t.cashIncomeLabel}:{' '}
                {hideSummaryAmounts ? t.maskedAmount : `+${formatSomoni(summary.income, language)}`}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-black/22 px-3 py-1.5 text-xs font-semibold text-emerald-50 tabular-nums">
                {t.cashExpenseLabel}:{' '}
                {hideSummaryAmounts
                  ? t.maskedAmount
                  : `−${formatSomoni(summary.expense, language)}`}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: 'cash-vs-qr',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-sky-600 via-blue-700 to-indigo-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-100">
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {t.kpiCashVsQrTitle}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 tabular-nums">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-100/90">
                    <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.cashMethodCash} · {hideSummaryAmounts ? '••%' : `${cashPct}%`}
                  </span>
                  <p className="mt-0.5 text-lg font-extrabold">
                    <AnimatedAmount
                      value={summary.cashIncome}
                      language={language}
                      masked={hideSummaryAmounts}
                    />
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-100/90">
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.cashMethodQr} · {hideSummaryAmounts ? '••%' : `${qrPct}%`}
                  </span>
                  <p className="mt-0.5 text-lg font-extrabold">
                    <AnimatedAmount
                      value={summary.qrIncome}
                      language={language}
                      masked={hideSummaryAmounts}
                    />
                  </p>
                </div>
              </div>
            </div>
            <div className="relative z-10 mt-3 h-2 w-full overflow-hidden rounded-full bg-black/25">
              <div
                className="h-full rounded-full bg-emerald-300 transition-all duration-300"
                style={{ width: `${hideSummaryAmounts ? 50 : cashPct}%` }}
              />
            </div>
          </div>
        ),
      },
      {
        id: 'day-pace',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-purple-700 to-indigo-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-100">
                <Activity className="h-4 w-4" aria-hidden="true" />
                {t.kpiDayPaceTitle}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={dayPace.todayIncome}
                  language={language}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1.5 text-xs font-semibold text-white tabular-nums">
                {t.kpiTodayOpsCount(dayPace.todayOpsCount)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/22 px-3 py-1.5 text-xs font-semibold text-violet-50 tabular-nums">
                {hideSummaryAmounts
                  ? '••%'
                  : dayPace.deltaPct === null
                    ? t.kpiNoYesterdayData
                    : t.kpiVsYesterday(
                        `${dayPace.deltaPct >= 0 ? '+' : '−'}${Math.abs(dayPace.deltaPct)}%`,
                      )}
              </span>
            </div>
          </div>
        ),
      },
    ],
    [t, hideSummaryAmounts, summary, cashPct, qrPct, dayPace, language],
  );

  return (
    <div
      className={
        embedded
          ? 'flex flex-col pb-28'
          : 'screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-40 safe-top'
      }
    >
      {!embedded && (
        <ShopHeader
          shop={shop}
          language={language}
          subtitle={t.cashTitle}
          onOpenQuickQr={onOpenQuickQr}
          onOpenSettings={onOpenSettings}
          onRequestUnlockOwner={onRequestUnlockOwner}
        />
      )}

      {/* Period Toggle */}
      <div
        role="tablist"
        aria-label={t.cashTitle}
        className="mb-3.5 grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        {periods.map((p) => {
          const active = period === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (!active) {
                  triggerHapticImpact('light');
                  setPeriod(p.id);
                }
              }}
              className={`min-h-11 rounded-xl px-2 text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Swipeable 3-Card KPI Carousel (always masked for seller — Blind Cashbox) */}
      <KpiCarousel slides={kpiSlides} language={language} ariaLabel={t.cashTitle} />

      {/* Action Buttons: + Income / - Expense */}
      <div className="mb-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('medium');
            onOpenAddEntry('income');
          }}
          className="inline-flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl bg-[var(--success)] px-3 text-base font-extrabold text-white shadow-sm transition-all hover:bg-[var(--success-hover)] active:scale-[0.97]"
        >
          <ArrowDownLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>+ {t.btnAddIncome}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('medium');
            onOpenAddEntry('expense');
          }}
          className="inline-flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl bg-[var(--danger)] px-3 text-base font-extrabold text-white shadow-sm transition-all hover:bg-[var(--danger-hover)] active:scale-[0.97]"
        >
          <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>− {t.btnAddExpense}</span>
        </button>
      </div>

      {/* Cash Entries Feed (Grouped by Date + Paginated + Swipeable) */}
      <main className="flex flex-1 flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">{t.cashEntriesTitle}</h2>
            {cashFeed.length > 0 && (
              <p className="text-[11px] text-[var(--text-muted)]">{t.swipeLeftHint}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onOpenReturns && (
              <button
                type="button"
                onClick={() => {
                  triggerHapticImpact('light');
                  onOpenReturns();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400 active:scale-95"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{t.inventoryReturnsBtn(returnsCount)}</span>
              </button>
            )}
            <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
              {cashFeedMeta.hasMore
                ? t.showingItemsCount(cashFeed.length, totalCount)
                : t.historyCount(totalCount)}
            </span>
          </div>
        </div>

        {showFeedSearch && (
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              id={searchInputId}
              type="search"
              inputMode="search"
              placeholder={t.cashSearchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]/75"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.searchClear}
                className="absolute right-0 inline-flex h-10 w-10 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {cashFeedMeta.isLoading && displayedFeed.length === 0 ? (
          <ListRowsSkeleton count={4} />
        ) : displayedFeed.length === 0 ? (
          <div className="app-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
            <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
              <Wallet className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="text-sm font-bold text-[var(--text)]">
              {searchQuery.trim() ? t.emptyFilteredTitle : t.cashEmptyTitle}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {searchQuery.trim() ? t.emptyFilteredHint : t.cashEmptyHint}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {groupedFeed.map((group) => (
              <div key={group.dateKey} className="flex flex-col gap-2">
                <div className="flex items-center gap-2 px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {group.label}
                  </span>
                  <span className="h-px flex-1 bg-[var(--border)]/70" aria-hidden="true" />
                </div>

                <ul className="flex flex-col gap-2">
                  {group.items.map((entry) => {
                    const isIncome = entry.type === 'income';
                    const categoryLabel = t.cashCategories[entry.category] ?? entry.category;
                    const canModify = canModifyRecord(entry);
                    const customerName = entry.customer_id
                      ? customerMap.get(entry.customer_id)
                      : undefined;
                    const hasItems = Boolean(entry.items && entry.items.length > 0);
                    const isDuplicateAutoComment =
                      hasItems &&
                      Boolean(entry.comment) &&
                      Boolean(
                        entry.items?.every((it) =>
                          entry.comment.toLowerCase().includes(it.name.toLowerCase()),
                        ),
                      );

                    return (
                      <li key={entry.id} className="overflow-hidden rounded-2xl">
                        <SwipeableRow
                          canEdit={canModify}
                          canDelete={canModify}
                          editLabel={t.swipeEditShort}
                          deleteLabel={t.swipeDeleteShort}
                          onEdit={() => onEditEntry(entry)}
                          onDelete={() => setEntryToDelete(entry)}
                          onLockedAction={() => {
                            triggerHapticNotification('warning');
                            onRequestUnlockOwner?.(t.ownerOnlyHint);
                          }}
                        >
                          <div className="app-card flex items-center gap-3 rounded-2xl p-3.5">
                            <div
                              aria-hidden="true"
                              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                                isIncome
                                  ? 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                                  : 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                              }`}
                            >
                              {isIncome ? (
                                <ArrowDownLeft className="h-5 w-5" />
                              ) : (
                                <ArrowUpRight className="h-5 w-5" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-bold text-[var(--text)]">
                                  {categoryLabel}
                                </span>
                                {customerName && (
                                  <span className="inline-flex max-w-[160px] items-center gap-1 rounded-full bg-[var(--color-accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-accent)]">
                                    <User className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{customerName}</span>
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                                  {entry.payment_method === 'qr_card' ? (
                                    <QrCode className="h-2.5 w-2.5" aria-hidden="true" />
                                  ) : (
                                    <Banknote className="h-2.5 w-2.5" aria-hidden="true" />
                                  )}
                                  {entry.payment_method === 'qr_card'
                                    ? t.cashMethodQr
                                    : t.cashMethodCash}
                                </span>
                                {entry.created_by_role === 'seller' && (
                                  <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
                                    {t.roleSellerTag}
                                  </span>
                                )}
                                {entry.pending_sync && (
                                  <span className="inline-flex items-center rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--warning-ink)]">
                                    {t.pendingSyncTag}
                                  </span>
                                )}
                              </div>
                              {hasItems && entry.items && (
                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  {entry.items.slice(0, 3).map((item, idx) => (
                                    <span
                                      key={`${item.product_id || item.name}-${idx}`}
                                      className="rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                                    >
                                      {item.name} × {item.qty}
                                    </span>
                                  ))}
                                  {entry.items.length > 3 && (
                                    <span className="text-[10px] font-medium text-[var(--text-muted)]">
                                      +{entry.items.length - 3}
                                    </span>
                                  )}
                                  {Number(entry.discount_amount) > 0 && (
                                    <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                      −{formatSomoni(Number(entry.discount_amount), language)}
                                    </span>
                                  )}
                                </div>
                              )}
                              {entry.comment && !isDuplicateAutoComment && (
                                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                                  {entry.comment}
                                </p>
                              )}
                              <div className="mt-1 flex items-center gap-2">
                                <p className="text-[11px] text-[var(--text-muted)]/80">
                                  {formatDateTime(entry.created_at, language)}
                                </p>
                                {isIncome && onReturnSale && entry.items && entry.items.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerHapticImpact('light');
                                      onReturnSale(entry);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 active:scale-95"
                                  >
                                    <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                                    <span>{t.returnItemBtn}</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            <div
                              className={`shrink-0 text-right text-base font-extrabold tabular-nums ${
                                isIncome ? 'text-[var(--success-ink)]' : 'text-[var(--danger-ink)]'
                              }`}
                            >
                              {hideCashAmounts
                                ? t.maskedAmount
                                : `${isIncome ? '+' : '−'}${formatSomoni(entry.amount, language)}`}
                            </div>
                          </div>
                        </SwipeableRow>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            {!isSearchingFeed && cashFeedMeta.hasMore && (
              <button
                type="button"
                disabled={cashFeedMeta.isLoadingMore}
                onClick={() => {
                  triggerHapticImpact('light');
                  void onLoadMoreCashFeed();
                }}
                className="mt-1 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--color-accent)] shadow-sm transition-all hover:bg-[var(--surface-subtle)] active:scale-[0.98] disabled:opacity-60"
              >
                {cashFeedMeta.isLoadingMore ? (
                  <Loader2 className="h-4 w-4 animate-spin keep-motion" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {cashFeedMeta.isLoadingMore
                    ? t.loading
                    : t.loadMoreItems(CASH_PAGE_SIZE, remainingCount)}
                </span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* Floating Voice Input Button positioned clear of BottomNav (auto-hides on scroll down) */}
      {!embedded && onOpenVoiceInput && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
          style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="flex w-full max-w-lg justify-end">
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
              className={`fab-shadow inline-flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--accent-text)] transition-all duration-300 ease-out hover:bg-[var(--accent-hover)] active:scale-95 ${
                fabVisible
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none translate-y-24 opacity-0'
              }`}
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(entryToDelete)}
        title={t.cashDeleteTitle}
        body={
          entryToDelete
            ? t.cashDeleteBody(
                hideCashAmounts ? t.maskedAmount : formatSomoni(entryToDelete.amount, language),
              )
            : ''
        }
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        closeLabel={t.close}
        isBusy={isSaving}
        onCancel={() => setEntryToDelete(null)}
        onConfirm={() => {
          if (!entryToDelete) return;
          void onDeleteEntry(entryToDelete.id).then((ok) => {
            if (ok) setEntryToDelete(null);
          });
        }}
      />
    </div>
  );
}
