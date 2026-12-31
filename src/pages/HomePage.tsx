import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Mic,
  Moon,
  Package,
  QrCode,
  Receipt,
  ShoppingBag,
  Sun,
  Sunrise,
  Sunset,
  TrendingUp,
  Truck,
  User,
  Users,
} from 'lucide-react';
import { AnimatedAmount } from '../components/AnimatedAmount';
import { FloatingOrbs } from '../components/FloatingOrbs';
import { KpiCarousel } from '../components/KpiCarousel';
import { useSecurity } from '../context/SecurityContext';
import { useTheme } from '../context/ThemeContext';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import type {
  CashEntry,
  Customer,
  Language,
  Product,
  Shop,
  Supplier,
  Transaction,
} from '../types';
import {
  addDaysDateString,
  filterCashEntriesByPeriod,
  isCustomerDueTodayOrPast,
  isSupplierDueTodayOrPast,
  roundMoney,
  summarizeCashEntries,
  toLocalDateString,
} from '../utils/finance';
import { haptics } from '../utils/haptics';
import { hasShopPaymentInfo } from '../utils/paymentQr';
import { getTimeGreeting } from '../utils/timeGreeting';

interface HomePageProps {
  shop: Shop;
  customers: Customer[];
  suppliers: Supplier[];
  products: Product[];
  cashEntries: CashEntry[];
  allTransactions: Transaction[];
  language: Language;
  onQuickSale: () => void;
  onQuickDebt: () => void;
  onQuickPayDebt: () => void;
  onQuickExpense: () => void;
  onOpenVoiceInput: () => void;
  onOpenQuickQr: () => void;
  onOpenProfile: () => void;
  onOpenDueCustomers: () => void;
  onOpenDueSuppliers: () => void;
  onOpenLowStock: () => void;
  onOpenAllCash: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
}

export function HomePage({
  shop,
  customers,
  suppliers,
  products,
  cashEntries,
  allTransactions,
  language,
  onQuickSale,
  onQuickDebt,
  onQuickPayDebt,
  onQuickExpense,
  onOpenVoiceInput,
  onOpenQuickQr,
  onOpenProfile,
  onOpenDueCustomers,
  onOpenDueSuppliers,
  onOpenLowStock,
  onOpenAllCash,
  onRequestUnlockOwner,
}: HomePageProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const {
    privacyMode,
    isPrivacyLocked,
    hideSummaryAmounts,
    hideCashAmounts,
    hideCustomerAmounts,
    isSeller,
    togglePrivacyMode,
  } = useSecurity();
  const { isVisible: fabVisible } = useScrollDirection();

  // Zero-interval time-of-day greeting (re-checked only on visibilitychange)
  const [greeting, setGreeting] = useState(() => getTimeGreeting());

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setGreeting(getTimeGreeting());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const inventoryEnabled = shop.inventory_enabled !== false;
  const maxProducts = shop.max_products ?? 500;
  const canShowQuickQr = hasShopPaymentInfo(shop);

  const todayCashEntries = useMemo(
    () => filterCashEntriesByPeriod(cashEntries, 'today'),
    [cashEntries],
  );
  const todayCashSummary = useMemo(
    () => summarizeCashEntries(todayCashEntries),
    [todayCashEntries],
  );
  const todaySalesCount = useMemo(
    () => todayCashEntries.filter((e) => e.type === 'income').length,
    [todayCashEntries],
  );

  const debtStats = useMemo(() => {
    let total = 0;
    let debtors = 0;
    let dueCount = 0;
    let dueSum = 0;
    for (const c of customers) {
      if (c.balance > 0) {
        total += c.balance;
        debtors += 1;
        if (isCustomerDueTodayOrPast(c)) {
          dueCount += 1;
          dueSum += c.balance;
        }
      }
    }
    return {
      total: roundMoney(total),
      debtors,
      dueCount,
      dueSum: roundMoney(dueSum),
    };
  }, [customers]);

  const inventoryStats = useMemo(() => {
    let retailValue = 0;
    let costValue = 0;
    let lowCount = 0;
    for (const p of products) {
      retailValue += p.stock * p.sell_price;
      if (p.buy_price !== null) costValue += p.stock * p.buy_price;
      if (p.stock <= p.min_stock) lowCount += 1;
    }
    return {
      count: products.length,
      retailValue: roundMoney(retailValue),
      costValue: roundMoney(costValue),
      lowCount,
    };
  }, [products]);

  const supplierStats = useMemo(() => {
    let totalOwed = 0;
    let dueCount = 0;
    let dueSoonSum = 0;
    const soonCutoff = addDaysDateString(3);
    for (const s of suppliers) {
      if (s.balance > 0) {
        totalOwed += s.balance;
        if (isSupplierDueTodayOrPast(s)) dueCount += 1;
        if (s.due_date && s.due_date <= soonCutoff) dueSoonSum += s.balance;
      }
    }
    return {
      totalOwed: roundMoney(totalOwed),
      dueCount,
      dueSoonSum: roundMoney(dueSoonSum),
    };
  }, [suppliers]);

  const customerNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of customers) map.set(c.id, c.name);
    return map;
  }, [customers]);

  // Last 5 operations today (cash sales/expenses + customer debt/payments)
  const recentToday = useMemo(() => {
    const todayStr = toLocalDateString();
    type RecentItem = {
      id: string;
      title: string;
      subtitle: string;
      amount: number;
      sign: '+' | '−';
      colorClass: string;
      masked: boolean;
      created_at: string;
    };
    const items: RecentItem[] = [];

    for (const e of todayCashEntries) {
      const custName = e.customer_id ? customerNameById.get(e.customer_id) : null;
      items.push({
        id: `cash-${e.id}`,
        title: custName ? `${custName} · ${t.saleCustomerPaidBadge}` : t.cashCategories[e.category],
        subtitle: e.comment || (e.payment_method === 'qr_card' ? t.cashMethodQr : t.cashMethodCash),
        amount: e.amount,
        sign: e.type === 'income' ? '+' : '−',
        colorClass: e.type === 'income' ? 'text-[var(--success-ink)]' : 'text-[var(--danger-ink)]',
        masked: hideCashAmounts,
        created_at: e.created_at,
      });
    }

    for (const tx of allTransactions) {
      if (tx.created_at.slice(0, 10) !== todayStr) continue;
      const custName = customerNameById.get(tx.customer_id) ?? t.navDebts;
      items.push({
        id: `tx-${tx.id}`,
        title: custName,
        subtitle: tx.comment || (tx.type === 'debt' ? t.txDebtLabel : t.txPaymentLabel),
        amount: tx.amount,
        sign: tx.type === 'debt' ? '+' : '−',
        colorClass: tx.type === 'debt' ? 'text-[var(--danger-ink)]' : 'text-[var(--success-ink)]',
        masked: hideCustomerAmounts,
        created_at: tx.created_at,
      });
    }

    return items
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, 5);
  }, [todayCashEntries, allTransactions, customerNameById, t, hideCashAmounts, hideCustomerAmounts]);

  const GreetingIcon =
    greeting.period === 'morning'
      ? Sunrise
      : greeting.period === 'day'
        ? Sun
        : greeting.period === 'evening'
          ? Sunset
          : Moon;

  const greetingSub =
    greeting.period === 'evening' && !isSeller
      ? t.greetingSubEveningOwner
      : greeting.period === 'night'
        ? t.greetingSubNight
        : t.greetingSubMorningDay;

  const kpiSlides = useMemo(() => {
    const slides = [
      {
        id: 'home-today-revenue',
        content: (
          <div className="hero-kpi relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl p-5">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-white/85">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                {t.homeKpiTodayRevenue}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={todayCashSummary.income}
                  language={language}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1 text-xs font-semibold text-white tabular-nums">
                {t.homeKpiSalesCount(todaySalesCount)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/20 px-3 py-1 text-xs font-medium text-white/90 tabular-nums">
                {t.cashMethodCash}:{' '}
                {hideSummaryAmounts
                  ? t.maskedAmount
                  : formatSomoni(todayCashSummary.cashIncome, language)}{' '}
                · QR:{' '}
                {hideSummaryAmounts
                  ? t.maskedAmount
                  : formatSomoni(todayCashSummary.qrIncome, language)}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: 'home-debts',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-amber-600 via-orange-700 to-amber-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-100">
                <Users className="h-4 w-4" aria-hidden="true" />
                {t.kpiTotalDebtLabel}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={debtStats.total}
                  language={language}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1 text-xs font-semibold text-white">
                {t.kpiActiveDebtors(debtStats.debtors)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/20 px-3 py-1 text-xs font-medium text-amber-50 tabular-nums">
                {t.kpiDueTodaySum(
                  hideSummaryAmounts ? t.maskedAmount : formatSomoni(debtStats.dueSum, language),
                )}
              </span>
            </div>
          </div>
        ),
      },
    ];

    if (inventoryEnabled) {
      slides.push({
        id: 'home-inventory',
        content: (
          <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-sky-600 via-blue-700 to-indigo-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-100">
                <Package className="h-4 w-4" aria-hidden="true" />
                {t.homeKpiInventoryTitle}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={inventoryStats.retailValue}
                  language={language}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1 text-xs font-semibold text-white tabular-nums">
                {t.homeKpiInventoryItems(inventoryStats.count, maxProducts)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/22 px-3 py-1 text-xs font-semibold text-amber-200 tabular-nums">
                {t.homeKpiInventoryLow(inventoryStats.lowCount)}
              </span>
              {!isSeller && !hideSummaryAmounts && inventoryStats.costValue > 0 && (
                <span className="inline-flex items-center rounded-full bg-black/20 px-2.5 py-1 text-[11px] font-medium text-sky-100 tabular-nums">
                  {t.homeKpiInventoryCost(formatSomoni(inventoryStats.costValue, language))}
                </span>
              )}
            </div>
          </div>
        ),
      });
    }

    slides.push({
      id: 'home-suppliers',
      content: (
        <div className="relative flex min-h-[156px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-rose-700 via-red-800 to-rose-950 p-5 text-white shadow-lg">
          <FloatingOrbs />
          <div className="relative z-10">
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-100">
              <Truck className="h-4 w-4" aria-hidden="true" />
              {t.suppliersOwedTotalLabel}
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
              <AnimatedAmount
                value={supplierStats.totalOwed}
                language={language}
                masked={hideSummaryAmounts}
              />
            </p>
          </div>
          <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1 text-xs font-semibold text-white tabular-nums">
              {t.kpiSuppliersDueSoon(
                hideSummaryAmounts
                  ? t.maskedAmount
                  : formatSomoni(supplierStats.dueSoonSum, language),
              )}
            </span>
          </div>
        </div>
      ),
    });

    return slides;
  }, [
    t,
    todayCashSummary,
    todaySalesCount,
    debtStats,
    inventoryEnabled,
    inventoryStats,
    maxProducts,
    supplierStats,
    hideSummaryAmounts,
    isSeller,
    language,
  ]);

  const attentionItems = useMemo(() => {
    const list: Array<{
      id: string;
      label: string;
      tone: 'amber' | 'rose' | 'sky';
      onClick: () => void;
    }> = [];

    if (debtStats.dueCount > 0) {
      list.push({
        id: 'due-customers',
        label: t.homeAttentionDueCustomers(debtStats.dueCount),
        tone: 'amber',
        onClick: onOpenDueCustomers,
      });
    }
    if (!isSeller && supplierStats.dueCount > 0) {
      list.push({
        id: 'due-suppliers',
        label: t.homeAttentionDueSuppliers(supplierStats.dueCount),
        tone: 'rose',
        onClick: onOpenDueSuppliers,
      });
    }
    if (inventoryEnabled && inventoryStats.lowCount > 0) {
      list.push({
        id: 'low-stock',
        label: t.homeAttentionLowStock(inventoryStats.lowCount),
        tone: 'sky',
        onClick: onOpenLowStock,
      });
    }
    return list;
  }, [
    debtStats.dueCount,
    supplierStats.dueCount,
    inventoryEnabled,
    inventoryStats.lowCount,
    isSeller,
    t,
    onOpenDueCustomers,
    onOpenDueSuppliers,
    onOpenLowStock,
  ]);

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-36 safe-top">
      {/* Time-of-Day Greeting Header (static CSS radial-gradient, 0% runtime cost) */}
      <header
        className="mb-3.5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 shadow-sm"
        style={{
          backgroundImage:
            resolvedTheme === 'dark' ? greeting.darkGradient : greeting.lightGradient,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenProfile();
            }}
            aria-label={t.profileOpenAria}
            className="flex min-w-0 items-center gap-2.5 text-left transition-opacity hover:opacity-85 active:scale-[0.98]"
          >
            <img
              src="/icon.svg"
              alt=""
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-2xl shadow-sm"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <GreetingIcon
                  className={`h-4 w-4 shrink-0 ${greeting.iconColorClass}`}
                  aria-hidden="true"
                />
                <span className="truncate text-xs font-bold text-[var(--text-muted)]">
                  {t.greetingByPeriod[greeting.period]}
                  {shop.owner_name && !isSeller ? `, ${shop.owner_name.split(' ')[0]}` : ''}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <h1 className="truncate text-base font-extrabold tracking-tight text-[var(--text)]">
                  {shop.name}
                </h1>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                    IS_DEMO_MODE
                      ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                      : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                  }`}
                >
                  {IS_DEMO_MODE ? t.demoBadge : t.onlineBadge}
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-[var(--text-muted)]">
                {greetingSub}
              </p>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {canShowQuickQr && (
              <button
                type="button"
                onClick={() => {
                  haptics.light();
                  onOpenQuickQr();
                }}
                aria-label={t.quickQrButtonAria}
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] text-[var(--color-accent)] transition-transform active:scale-95"
              >
                <QrCode className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            )}

            {isPrivacyLocked ? (
              <button
                type="button"
                onClick={() => {
                  haptics.warning();
                  onRequestUnlockOwner?.(t.ownerOnlyHint);
                }}
                aria-label={t.privacyLockedAria}
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15 text-amber-700 transition-transform active:scale-95 dark:text-amber-300"
              >
                <Lock className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  haptics.selection();
                  togglePrivacyMode();
                }}
                aria-label={privacyMode ? t.privacyShowAria : t.privacyHideAria}
                className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition-transform active:scale-95 ${
                  privacyMode
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                }`}
              >
                {privacyMode ? (
                  <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-4.5 w-4.5" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                haptics.light();
                onOpenProfile();
              }}
              aria-label={t.profileOpenAria}
              className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition-transform active:scale-95"
            >
              <User className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Wallet Deck KPI Carousel (4 cards) */}
      <KpiCarousel slides={kpiSlides} language={language} ariaLabel={t.navHome} />

      {/* 2x2 Quick Actions Grid */}
      <section aria-label={t.navHome} className="mb-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            haptics.medium();
            onQuickSale();
          }}
          className="flex min-h-[64px] items-center gap-3 rounded-2xl bg-[var(--success)] px-4 py-3 text-left text-white shadow-sm transition-transform hover:brightness-95 active:scale-[0.98]"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-sm font-extrabold leading-tight">{t.homeQuickSale}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.medium();
            onQuickDebt();
          }}
          className="flex min-h-[64px] items-center gap-3 rounded-2xl bg-amber-600 px-4 py-3 text-left text-white shadow-sm transition-transform hover:bg-amber-700 active:scale-[0.98]"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-sm font-extrabold leading-tight">{t.homeQuickDebt}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.medium();
            onQuickPayDebt();
          }}
          className="flex min-h-[64px] items-center gap-3 rounded-2xl bg-sky-600 px-4 py-3 text-left text-white shadow-sm transition-transform hover:bg-sky-700 active:scale-[0.98]"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-sm font-extrabold leading-tight">{t.homeQuickPayDebt}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.medium();
            onQuickExpense();
          }}
          className="flex min-h-[64px] items-center gap-3 rounded-2xl bg-rose-600 px-4 py-3 text-left text-white shadow-sm transition-transform hover:bg-rose-700 active:scale-[0.98]"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <Receipt className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-sm font-extrabold leading-tight">{t.homeQuickExpense}</span>
        </button>
      </section>

      {/* Smart "Requires Attention" Block */}
      {attentionItems.length > 0 && (
        <section className="mb-4 flex flex-col gap-2">
          <h2 className="px-1 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            {t.homeAttentionTitle}
          </h2>
          {attentionItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                haptics.light();
                item.onClick();
              }}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-transform active:scale-[0.99] ${
                item.tone === 'amber'
                  ? 'border-amber-500/35 bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                  : item.tone === 'rose'
                    ? 'border-rose-500/35 bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                    : 'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:text-sky-300'
              }`}
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/50 dark:bg-black/20">
                {item.tone === 'amber' ? (
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                ) : item.tone === 'rose' ? (
                  <Truck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1 text-xs font-extrabold">{item.label}</span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
            </button>
          ))}
        </section>
      )}

      {/* Recent Operations Today */}
      <section className="flex flex-1 flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            {t.homeRecentTodayTitle}
          </h2>
          <button
            type="button"
            onClick={() => {
              haptics.light();
              onOpenAllCash();
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-accent)] transition-opacity hover:opacity-80"
          >
            <span>{t.homeRecentSeeAll}</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>

        {recentToday.length === 0 ? (
          <div className="app-card rounded-3xl px-5 py-8 text-center text-xs font-medium text-[var(--text-muted)]">
            {t.homeRecentEmpty}
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {recentToday.map((item) => (
              <li
                key={item.id}
                className="app-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[var(--text)]">{item.title}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {item.subtitle} · {formatDateTime(item.created_at, language)}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-extrabold tabular-nums ${item.colorClass}`}>
                  {item.masked
                    ? t.maskedAmount
                    : `${item.sign}${formatSomoni(item.amount, language)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Single Circular Voice AI FAB (auto-hides on scroll down) */}
      <div
        className={`pointer-events-none fixed right-4 bottom-24 z-30 transition-all duration-300 ease-out ${
          fabVisible ? 'translate-y-0 opacity-100' : 'translate-y-24 opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            haptics.medium();
            onOpenVoiceInput();
          }}
          aria-label={t.voiceButtonAria}
          className={`fab-shadow inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--accent-text)] transition-transform hover:brightness-95 active:scale-95 ${
            fabVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <Mic className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
