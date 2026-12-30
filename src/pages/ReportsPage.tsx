import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  KeyRound,
  Lock,
  Scale,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { ShopHeader } from '../components/ShopHeader';
import { useSecurity } from '../context/SecurityContext';
import { formatAmountNumber, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { CashEntry, Customer, Language, ReportPeriod, Shop, Supplier } from '../types';
import { downloadFullReportCsv } from '../utils/exportCsv';
import {
  buildDailyCashSeries,
  filterCashEntriesByDays,
  isOverCreditLimit,
  roundMoney,
  summarizeCashEntries,
} from '../utils/finance';

interface ReportsPageProps {
  shop: Shop;
  customers: Customer[];
  suppliers: Supplier[];
  cashEntries: CashEntry[];
  language: Language;
  onSelectCustomer: (customerId: string) => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
  onNotify: (message: string) => void;
}

export function ReportsPage({
  shop,
  customers,
  suppliers,
  cashEntries,
  language,
  onSelectCustomer,
  onOpenSettings,
  onRequestUnlockOwner,
  onNotify,
}: ReportsPageProps) {
  const t = translations[language];
  const { isSeller, hideSummaryAmounts: privacyMode } = useSecurity();
  const [period, setPeriod] = useState<ReportPeriod>(7);

  const periodCashEntries = useMemo(
    () => filterCashEntriesByDays(cashEntries, period),
    [cashEntries, period],
  );

  const cashSummary = useMemo(
    () => summarizeCashEntries(periodCashEntries),
    [periodCashEntries],
  );

  const businessMetrics = useMemo(() => {
    const customersOweUs = roundMoney(
      customers.reduce((sum, c) => (c.balance > 0 ? sum + c.balance : sum), 0),
    );
    const weOweSuppliers = roundMoney(
      suppliers.reduce((sum, s) => (s.balance > 0 ? sum + s.balance : sum), 0),
    );
    const netDebtPosition = roundMoney(customersOweUs - weOweSuppliers);
    return { customersOweUs, weOweSuppliers, netDebtPosition };
  }, [customers, suppliers]);

  const dailySeries = useMemo(
    () => buildDailyCashSeries(cashEntries, language, 7),
    [cashEntries, language],
  );

  const maxBarValue = useMemo(() => {
    let maxVal = 0;
    for (const day of dailySeries) {
      if (day.income > maxVal) maxVal = day.income;
      if (day.expense > maxVal) maxVal = day.expense;
    }
    return maxVal;
  }, [dailySeries]);

  const topDebtors = useMemo(
    () =>
      [...customers]
        .filter((c) => c.balance > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 5),
    [customers],
  );

  const handleExportFullReport = () => {
    downloadFullReportCsv({
      shopName: shop.name,
      periodDays: period,
      income: cashSummary.income,
      expense: cashSummary.expense,
      profit: cashSummary.profit,
      customersOweUs: businessMetrics.customersOweUs,
      weOweSuppliers: businessMetrics.weOweSuppliers,
      netDebtPosition: businessMetrics.netDebtPosition,
      cashEntries: periodCashEntries,
      customers,
      suppliers,
      lang: language,
    });
    triggerHapticNotification('success');
    onNotify(t.reportsExportDone);
  };

  // Seller mode lock screen — hide analytics & exports behind Owner PIN
  if (isSeller) {
    return (
      <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-28 safe-top">
        <ShopHeader
          shop={shop}
          language={language}
          subtitle={t.reportsTitle}
          showPrivacyToggle={false}
          onOpenSettings={onOpenSettings}
          onRequestUnlockOwner={onRequestUnlockOwner}
        />

        <main className="flex flex-1 flex-col items-center justify-center py-8">
          <section className="app-card flex w-full flex-col items-center rounded-3xl px-6 py-10 text-center">
            <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <Lock className="h-8 w-8" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
              {t.reportsLockedTitle}
            </h2>
            <p className="mt-2 max-w-[30ch] text-sm leading-relaxed text-[var(--text-muted)]">
              {t.reportsLockedDesc}
            </p>
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('medium');
                onRequestUnlockOwner?.(t.ownerOnlyHint);
              }}
              className="mt-6 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <KeyRound className="h-5 w-5" aria-hidden="true" />
              <span>{t.enterOwnerPinBtn}</span>
            </button>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-28 safe-top">
      <ShopHeader
        shop={shop}
        language={language}
        subtitle={t.reportsTitle}
        onOpenSettings={onOpenSettings}
        onRequestUnlockOwner={onRequestUnlockOwner}
      />

      {/* Period Toggle: 7 days / 30 days */}
      <div
        role="tablist"
        aria-label={t.reportsTitle}
        className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        {([7, 30] as ReportPeriod[]).map((days) => {
          const active = period === days;
          return (
            <button
              key={days}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (!active) {
                  triggerHapticImpact('light');
                  setPeriod(days);
                }
              }}
              className={`min-h-11 rounded-xl text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {days === 7 ? t.reportsPeriod7 : t.reportsPeriod30}
            </button>
          );
        })}
      </div>

      <main className="flex flex-col gap-4">
        {/* 4 Key Business Balance Metrics */}
        <section>
          <h2 className="mb-2.5 px-1 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            {t.reportsBusinessBalance}
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {/* 1. Net Profit */}
            <div className="app-card rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <TrendingUp className="h-3.5 w-3.5 text-[var(--success-ink)]" aria-hidden="true" />
                <span>{t.reportsNetProfit}</span>
              </div>
              <p
                className={`mt-1.5 text-xl font-extrabold tabular-nums ${
                  cashSummary.profit >= 0 ? 'text-[var(--success-ink)]' : 'text-[var(--danger-ink)]'
                }`}
              >
                {privacyMode
                  ? t.maskedAmount
                  : formatSomoni(cashSummary.profit, language, true)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                {privacyMode
                  ? t.maskedAmount
                  : `+${formatAmountNumber(cashSummary.income)} / −${formatAmountNumber(cashSummary.expense)}`}
              </p>
            </div>

            {/* 2. Customers Owe Us */}
            <div className="app-card rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Users className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                <span>{t.reportsCustomersOweUs}</span>
              </div>
              <p className="mt-1.5 text-xl font-extrabold text-[var(--color-accent)] tabular-nums">
                {privacyMode
                  ? t.maskedAmount
                  : formatSomoni(businessMetrics.customersOweUs, language)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                {t.kpiActiveDebtors(customers.filter((c) => c.balance > 0).length)}
              </p>
            </div>

            {/* 3. We Owe Suppliers */}
            <div className="app-card rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Truck className="h-3.5 w-3.5 text-[var(--danger-ink)]" aria-hidden="true" />
                <span>{t.reportsWeOweSuppliers}</span>
              </div>
              <p className="mt-1.5 text-xl font-extrabold text-[var(--danger-ink)] tabular-nums">
                {privacyMode
                  ? t.maskedAmount
                  : formatSomoni(businessMetrics.weOweSuppliers, language)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                {t.suppliersWithDebtCount(suppliers.filter((s) => s.balance > 0).length)}
              </p>
            </div>

            {/* 4. Net Debt Position */}
            <div className="app-card rounded-2xl p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                <Scale className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>{t.reportsNetDebtPosition}</span>
              </div>
              <p
                className={`mt-1.5 text-xl font-extrabold tabular-nums ${
                  businessMetrics.netDebtPosition >= 0
                    ? 'text-[var(--success-ink)]'
                    : 'text-[var(--danger-ink)]'
                }`}
              >
                {privacyMode
                  ? t.maskedAmount
                  : formatSomoni(businessMetrics.netDebtPosition, language, true)}
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t.navDebts} − {t.procurementTabSuppliers}
              </p>
            </div>
          </div>
        </section>

        {/* Lightweight Pure SVG Bar Chart: Income vs Expense (7 days) */}
        <section className="app-card rounded-3xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">{t.reportsChartTitle}</h2>
              <p className="text-xs text-[var(--text-muted)]">{t.reportsChartSubtitle}</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-[var(--success-ink)]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" aria-hidden="true" />
                {t.cashIncomeLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--danger-ink)]">
                <span className="h-2.5 w-2.5 rounded-sm bg-[var(--danger)]" aria-hidden="true" />
                {t.cashExpenseLabel}
              </span>
            </div>
          </div>

          {maxBarValue <= 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              {t.reportsChartNoData}
            </div>
          ) : (
            <div className="w-full">
              <svg
                viewBox="0 0 350 176"
                role="img"
                aria-label={t.reportsChartTitle}
                className={`h-44 w-full overflow-visible transition-all duration-200 ${
                  privacyMode ? 'blur-[6px] select-none' : ''
                }`}
              >
                {/* Horizontal grid lines */}
                {[0, 0.5, 1].map((ratio) => {
                  const y = 136 - ratio * 116;
                  const labelVal = Math.round(maxBarValue * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1="34"
                        x2="346"
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.1"
                        strokeDasharray={ratio === 0 ? undefined : '3 3'}
                      />
                      <text
                        x="30"
                        y={y + 3}
                        textAnchor="end"
                        fill="var(--text-muted)"
                        fontSize="10"
                      >
                        {labelVal >= 1000
                          ? `${(labelVal / 1000).toFixed(1).replace('.0', '')}k`
                          : labelVal}
                      </text>
                    </g>
                  );
                })}

                {/* Grouped bars per day */}
                {dailySeries.map((day, i) => {
                  const slotWidth = 310 / 7;
                  const baseX = 38 + i * slotWidth;
                  const barW = 13;
                  const incH = Math.max(day.income > 0 ? 4 : 0, (day.income / maxBarValue) * 116);
                  const expH = Math.max(day.expense > 0 ? 4 : 0, (day.expense / maxBarValue) * 116);
                  const center = baseX + barW + 1.5;

                  return (
                    <g key={day.dateKey}>
                      <rect
                        x={baseX}
                        y={136 - incH}
                        width={barW}
                        height={incH}
                        rx="4"
                        fill="var(--success)"
                      >
                        <title>{`${day.weekdayLabel} ${day.dayNum}: +${formatSomoni(day.income, language)}`}</title>
                      </rect>
                      <rect
                        x={baseX + barW + 3}
                        y={136 - expH}
                        width={barW}
                        height={expH}
                        rx="4"
                        fill="var(--danger)"
                      >
                        <title>{`${day.weekdayLabel} ${day.dayNum}: −${formatSomoni(day.expense, language)}`}</title>
                      </rect>
                      <text
                        x={center}
                        y="153"
                        textAnchor="middle"
                        fill="var(--text-muted)"
                        fontSize="10.5"
                        fontWeight="600"
                      >
                        {day.weekdayLabel}
                      </text>
                      <text
                        x={center}
                        y="167"
                        textAnchor="middle"
                        fill="var(--text-muted)"
                        fontSize="9.5"
                        opacity="0.75"
                      >
                        {day.dayNum}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </section>

        {/* Top-5 Largest Debtors */}
        <section className="app-card rounded-3xl p-4">
          <h2 className="mb-3 text-sm font-bold text-[var(--text)]">{t.reportsTopDebtorsTitle}</h2>
          {topDebtors.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">
              {t.reportsTopDebtorsEmpty}
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-[var(--border)]">
              {topDebtors.map((debtor, idx) => {
                const overLimit = isOverCreditLimit(debtor);
                return (
                  <button
                    key={debtor.id}
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('light');
                      onSelectCustomer(debtor.id);
                    }}
                    className="flex min-h-[54px] w-full items-center gap-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-subtle)]/50 active:scale-[0.99]"
                  >
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-xs font-extrabold text-[var(--text-muted)] tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-[var(--text)]">
                        {debtor.name}
                      </div>
                      {overLimit && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          {t.limitExceededBadge}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-extrabold text-[var(--danger-ink)] tabular-nums">
                      {privacyMode ? t.maskedAmount : formatSomoni(debtor.balance, language)}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[var(--text-muted)]/60"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Export Full Report CSV */}
        <button
          type="button"
          onClick={handleExportFullReport}
          className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
        >
          <Download className="h-5 w-5" aria-hidden="true" />
          <span>{t.reportsExportBtn}</span>
        </button>
      </main>
    </div>
  );
}
