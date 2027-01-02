import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronRight,
  Download,
  KeyRound,
  Lock,
  RotateCcw,
  Scale,
  ShieldCheck,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { AnimatedAmount } from '../components/AnimatedAmount';
import { AppHeader } from '../components/AppHeader';
import { FloatingOrbs } from '../components/FloatingOrbs';
import { KpiCarousel } from '../components/KpiCarousel';
import { CashFlowChart } from '../components/charts/CashFlowChart';
import { DebtFlowChart } from '../components/charts/DebtFlowChart';
import { ExpenseDonutChart } from '../components/charts/ExpenseDonutChart';
import { PaymentAndWeekdaysCard } from '../components/charts/PaymentAndWeekdaysCard';
import { useSecurity } from '../context/SecurityContext';
import { formatAmountNumber, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type {
  CashEntry,
  Customer,
  Language,
  ProductReturn,
  ReportPeriod,
  Shop,
  Supplier,
  Transaction,
} from '../types';
import {
  buildCashFlowSeries,
  buildDebtFlowSeries,
  buildExpenseBreakdown,
  buildWeekdayAverages,
  computePeriodComparison,
  filterEntriesForReportPeriod,
} from '../utils/analytics';
import { downloadFullReportCsv } from '../utils/exportCsv';
import { isOverCreditLimit, roundMoney, summarizeCashEntries } from '../utils/finance';
import { getPlanLimits, type PaywallFeatureReason } from '../utils/planLimits';

interface ReportsPageProps {
  shop: Shop;
  customers: Customer[];
  suppliers: Supplier[];
  cashEntries: CashEntry[];
  allTransactions: Transaction[];
  productReturns?: ProductReturn[];
  language: Language;
  onSelectCustomer: (customerId: string) => void;
  onOpenProfile?: () => void;
  onOpenQuickQr?: () => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
  onPaywall?: (reason: PaywallFeatureReason) => void;
  onNotify: (message: string) => void;
}

function formatDeltaBadge(delta: number | null, fallback: string): string {
  if (delta === null) return fallback;
  return `${delta >= 0 ? '+' : '−'}${Math.abs(delta)}%`;
}

export function ReportsPage({
  shop,
  customers,
  suppliers,
  cashEntries,
  allTransactions,
  productReturns = [],
  language,
  onSelectCustomer,
  onOpenProfile,
  onOpenQuickQr,
  onOpenSettings,
  onRequestUnlockOwner,
  onPaywall,
  onNotify,
}: ReportsPageProps) {
  const t = translations[language];
  const { isSeller, hideSummaryAmounts: privacyMode } = useSecurity();
  const planLimits = getPlanLimits(shop);
  const [selectedPeriod, setSelectedPeriod] = useState<ReportPeriod>(30);
  const period: ReportPeriod = planLimits.allowFullReports ? selectedPeriod : 7;

  const periodCashEntries = useMemo(
    () => filterEntriesForReportPeriod(cashEntries, period),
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
    const businessHealth = roundMoney(cashSummary.profit + customersOweUs - weOweSuppliers);

    // Net margin on sales that recorded cost_total
    let marginSalesRev = 0;
    let marginSalesCost = 0;
    for (const e of periodCashEntries) {
      if (e.type === 'income' && typeof e.cost_total === 'number' && e.cost_total >= 0) {
        marginSalesRev += e.amount;
        marginSalesCost += e.cost_total;
      }
    }
    const netMargin = roundMoney(marginSalesRev - marginSalesCost);

    const cutoffMs = Date.now() - period * 24 * 60 * 60 * 1000;
    const periodReturns = productReturns.filter((r) => new Date(r.created_at).getTime() >= cutoffMs);
    const returnsTotal = roundMoney(periodReturns.reduce((s, r) => s + r.total_amount, 0));

    return {
      customersOweUs,
      weOweSuppliers,
      netDebtPosition,
      businessHealth,
      netMargin,
      returnsCount: periodReturns.length,
      returnsTotal,
    };
  }, [customers, suppliers, cashSummary.profit, periodCashEntries, productReturns, period]);

  const periodComparison = useMemo(
    () => computePeriodComparison(cashEntries, period),
    [cashEntries, period],
  );

  const cashFlowSeries = useMemo(
    () => buildCashFlowSeries(cashEntries, period, language),
    [cashEntries, period, language],
  );

  const expenseBreakdown = useMemo(
    () => buildExpenseBreakdown(cashEntries, period),
    [cashEntries, period],
  );

  const debtFlowSeries = useMemo(
    () => buildDebtFlowSeries(allTransactions, period, language),
    [allTransactions, period, language],
  );

  const weekdaySeries = useMemo(
    () => buildWeekdayAverages(cashEntries, language),
    [cashEntries, language],
  );

  const topDebtors = useMemo(
    () =>
      [...customers]
        .filter((c) => c.balance > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 5),
    [customers],
  );

  const reportKpiSlides = useMemo(
    () => [
      {
        id: 'business-health',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-amber-600 via-yellow-700 to-zinc-900 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-100">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {t.kpiBusinessHealthTitle}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={businessMetrics.businessHealth}
                  language={language}
                  showSign
                  masked={privacyMode}
                />
              </p>
              <p className="mt-1 text-[11px] font-medium text-amber-100/85">
                {t.kpiBusinessHealthFormula}
              </p>
            </div>
            <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1 text-xs font-semibold text-white tabular-nums">
                +{privacyMode ? t.maskedAmount : formatSomoni(businessMetrics.customersOweUs, language)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/28 px-3 py-1 text-xs font-semibold text-amber-50 tabular-nums">
                −{privacyMode ? t.maskedAmount : formatSomoni(businessMetrics.weOweSuppliers, language)}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: 'period-compare',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-100">
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                {t.kpiPeriodCompareTitle}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <p className="text-[11px] font-medium text-indigo-100/85">
                    {t.kpiRevenueChange}
                  </p>
                  <p className="mt-0.5 text-2xl font-extrabold text-emerald-300">
                    {privacyMode
                      ? '••%'
                      : formatDeltaBadge(periodComparison.incomeDeltaPct, t.kpiNoPrevData)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-indigo-100/85">
                    {t.kpiExpenseChange}
                  </p>
                  <p className="mt-0.5 text-2xl font-extrabold text-rose-300">
                    {privacyMode
                      ? '••%'
                      : formatDeltaBadge(periodComparison.expenseDeltaPct, t.kpiNoPrevData)}
                  </p>
                </div>
              </div>
            </div>
            <p className="relative z-10 mt-3 text-[11px] font-medium text-indigo-100/80">
              {t.kpiVsPrevPeriod}
            </p>
          </div>
        ),
      },
    ],
    [t, privacyMode, businessMetrics, periodComparison, language],
  );

  const handleExportFullReport = () => {
    if (!planLimits.allowCsvExport) {
      triggerHapticNotification('warning');
      onPaywall?.('csv_export');
      return;
    }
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
        <AppHeader
          shop={shop}
          language={language}
          title={t.navReportsV8}
          onOpenProfile={onOpenProfile ?? onOpenSettings}
          onOpenQuickQr={onOpenQuickQr}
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

  const periodOptions: Array<{ value: ReportPeriod; label: string }> = [
    { value: 7, label: t.reportsPeriod7 },
    { value: 30, label: t.reportsPeriod30 },
    { value: 180, label: t.reportsPeriod180 },
  ];

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-28 safe-top">
      <AppHeader
        shop={shop}
        language={language}
        title={t.navReportsV8}
        onOpenProfile={onOpenProfile ?? onOpenSettings}
        onOpenQuickQr={onOpenQuickQr}
        onRequestUnlockOwner={onRequestUnlockOwner}
      />

      {/* Scale Switcher: 7 days / 30 days / 6 months */}
      <div
        role="tablist"
        aria-label={t.reportsTitle}
        className="mb-3.5 grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        {periodOptions.map((opt) => {
          const locked = !planLimits.allowFullReports && opt.value !== 7;
          const active = period === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (locked) {
                  triggerHapticNotification('warning');
                  onPaywall?.('reports_full');
                  return;
                }
                if (!active) {
                  triggerHapticImpact('light');
                  setSelectedPeriod(opt.value);
                }
              }}
              className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-xl text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${
                active
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {locked && <Lock className="h-3 w-3 opacity-70" aria-hidden="true" />}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Swipeable 2-Card KPI Carousel */}
      <KpiCarousel slides={reportKpiSlides} language={language} ariaLabel={t.reportsTitle} />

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
                className={`mt-1.5 text-xl font-extrabold ${
                  cashSummary.profit >= 0 ? 'text-[var(--success-ink)]' : 'text-[var(--danger-ink)]'
                }`}
              >
                <AnimatedAmount
                  value={cashSummary.profit}
                  language={language}
                  showSign
                  masked={privacyMode}
                />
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
              <p className="mt-1.5 text-xl font-extrabold text-[var(--color-accent)]">
                <AnimatedAmount
                  value={businessMetrics.customersOweUs}
                  language={language}
                  masked={privacyMode}
                />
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
              <p className="mt-1.5 text-xl font-extrabold text-[var(--danger-ink)]">
                <AnimatedAmount
                  value={businessMetrics.weOweSuppliers}
                  language={language}
                  masked={privacyMode}
                />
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
                className={`mt-1.5 text-xl font-extrabold ${
                  businessMetrics.netDebtPosition >= 0
                    ? 'text-[var(--success-ink)]'
                    : 'text-[var(--danger-ink)]'
                }`}
              >
                <AnimatedAmount
                  value={businessMetrics.netDebtPosition}
                  language={language}
                  showSign
                  masked={privacyMode}
                />
              </p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                {t.navDebts} − {t.procurementTabSuppliers}
              </p>
            </div>

            {/* 5. Net Margin on Sales (Pro) */}
            {planLimits.allowFullReports ? (
              <div className="app-card rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                  <span className="truncate">{t.reportsNetMarginLabel}</span>
                </div>
                <p className="mt-1.5 text-xl font-extrabold text-[var(--success-ink)]">
                  <AnimatedAmount
                    value={businessMetrics.netMargin}
                    language={language}
                    masked={privacyMode}
                  />
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t.goodsTabInventory}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHapticImpact('light');
                  onPaywall?.('reports_full');
                }}
                className="app-card flex flex-col items-start rounded-2xl p-3.5 text-left active:scale-[0.98]"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  <span className="truncate">{t.reportsNetMarginLabel}</span>
                </div>
                <span className="mt-2 inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  {t.planProName}
                </span>
              </button>
            )}

            {/* 6. Returns & Defect (Pro) */}
            {planLimits.allowFullReports ? (
              <div className="app-card rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  <RotateCcw className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                  <span className="truncate">{t.reportsReturnsAndDefectLabel}</span>
                </div>
                <p className="mt-1.5 text-xl font-extrabold text-[var(--danger-ink)]">
                  <AnimatedAmount
                    value={businessMetrics.returnsTotal}
                    language={language}
                    masked={privacyMode}
                  />
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                  {t.reportsReturnsCount(businessMetrics.returnsCount)}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHapticImpact('light');
                  onPaywall?.('reports_full');
                }}
                className="app-card flex flex-col items-start rounded-2xl p-3.5 text-left active:scale-[0.98]"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  <Lock className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  <span className="truncate">{t.reportsReturnsAndDefectLabel}</span>
                </div>
                <span className="mt-2 inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                  {t.planProName}
                </span>
              </button>
            )}
          </div>
        </section>

        {/* Chart 1: Interactive Cash Flow (Income vs Expense + Avg Line + Clickable Legend) */}
        <CashFlowChart
          series={cashFlowSeries}
          language={language}
          privacyMode={privacyMode}
        />

        {/* Chart 2: Expense Categories Donut Chart */}
        <ExpenseDonutChart
          breakdown={expenseBreakdown}
          language={language}
          privacyMode={privacyMode}
        />

        {/* Chart 3: Debt Flow (Issued vs Returned + 1-line Insight) */}
        <DebtFlowChart
          series={debtFlowSeries}
          language={language}
          privacyMode={privacyMode}
        />

        {/* Chart 4: Cash vs QR Progress Bar + Best Days of Week */}
        <PaymentAndWeekdaysCard
          cashIncome={cashSummary.cashIncome}
          qrIncome={cashSummary.qrIncome}
          weekdaySeries={weekdaySeries}
          language={language}
          privacyMode={privacyMode}
        />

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
