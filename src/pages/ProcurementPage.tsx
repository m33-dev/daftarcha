import { useId, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Lock,
  MessageCircle,
  Plus,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { AnimatedAmount } from '../components/AnimatedAmount';
import { FloatingOrbs } from '../components/FloatingOrbs';
import { KpiCarousel } from '../components/KpiCarousel';
import { ShopHeader } from '../components/ShopHeader';
import { useSecurity } from '../context/SecurityContext';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { formatShortDate, formatSomoni, translations } from '../i18n/translations';
import { openExternalUrl, triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type {
  CreateShoppingItemInput,
  Language,
  ProcurementSubTab,
  Shop,
  ShoppingItem,
  Supplier,
  SupplierTransaction,
} from '../types';
import { computeSupplier30DayPaid } from '../utils/analytics';
import {
  addDaysDateString,
  formatDueDateLabel,
  getSupplierDueStatus,
  isSupplierDueTodayOrPast,
} from '../utils/finance';
import { buildShoppingListWhatsAppUrl, formatTajikPhone } from '../utils/whatsapp';

interface ProcurementPageProps {
  shop: Shop;
  shoppingList: ShoppingItem[];
  suppliers: Supplier[];
  allSupplierTransactions: SupplierTransaction[];
  language: Language;
  subTab: ProcurementSubTab;
  isSaving: boolean;
  onSubTabChange: (tab: ProcurementSubTab) => void;
  onAddShoppingItem: (input: CreateShoppingItemInput) => Promise<boolean>;
  onToggleShoppingItem: (itemId: string, isBought: boolean) => Promise<void>;
  onDeleteShoppingItem: (itemId: string) => Promise<void>;
  onClearBought: () => Promise<void>;
  onSelectSupplier: (supplierId: string) => void;
  onOpenAddSupplier: () => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
  onNotify: (message: string) => void;
  embedded?: boolean;
}

export function ProcurementPage({
  shop,
  shoppingList,
  suppliers,
  allSupplierTransactions,
  language,
  subTab,
  isSaving,
  onSubTabChange,
  onAddShoppingItem,
  onToggleShoppingItem,
  onDeleteShoppingItem,
  onClearBought,
  onSelectSupplier,
  onOpenAddSupplier,
  onOpenSettings,
  onRequestUnlockOwner,
  onNotify,
  embedded = false,
}: ProcurementPageProps) {
  const t = translations[language];
  const { hideSummaryAmounts, hideSupplierAmounts, isSeller } = useSecurity();
  const { isVisible: fabVisible } = useScrollDirection();
  const itemInputId = useId();
  const qtyInputId = useId();

  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [onlyDueSuppliers, setOnlyDueSuppliers] = useState(false);

  const shoppingStats = useMemo(() => {
    const unbought = shoppingList.filter((i) => !i.is_bought).length;
    const bought = shoppingList.length - unbought;
    return { unbought, bought };
  }, [shoppingList]);

  const supplierStats = useMemo(() => {
    let totalOwed = 0;
    let withDebt = 0;
    let dueCount = 0;
    let dueSum = 0;
    let dueSoonSum = 0;
    const soonCutoff = addDaysDateString(3);
    for (const s of suppliers) {
      if (s.balance > 0) {
        totalOwed += s.balance;
        withDebt += 1;
        if (isSupplierDueTodayOrPast(s)) {
          dueCount += 1;
          dueSum += s.balance;
        }
        if (s.due_date && s.due_date <= soonCutoff) {
          dueSoonSum += s.balance;
        }
      }
    }
    return {
      totalOwed: Math.round(totalOwed * 100) / 100,
      withDebt,
      dueCount,
      dueSum: Math.round(dueSum * 100) / 100,
      dueSoonSum: Math.round(dueSoonSum * 100) / 100,
      total: suppliers.length,
    };
  }, [suppliers]);

  const paidSuppliers30d = useMemo(
    () => computeSupplier30DayPaid(allSupplierTransactions),
    [allSupplierTransactions],
  );

  const displayedSuppliers = useMemo(() => {
    if (!onlyDueSuppliers || supplierStats.dueCount === 0) return suppliers;
    return suppliers.filter((s) => isSupplierDueTodayOrPast(s));
  }, [suppliers, onlyDueSuppliers, supplierStats.dueCount]);

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    const ok = await onAddShoppingItem({
      item_name: itemName.trim(),
      quantity: quantity.trim(),
    });
    if (ok) {
      setItemName('');
      setQuantity('');
    }
  };

  const handleSendShoppingWhatsApp = () => {
    if (shoppingStats.unbought === 0) {
      triggerHapticNotification('warning');
      onNotify(t.shoppingNothingToSend);
      return;
    }
    triggerHapticImpact('light');
    const url = buildShoppingListWhatsAppUrl(shoppingList, shop.name, language);
    openExternalUrl(url, false);
  };

  const isDueFilterActive = onlyDueSuppliers && supplierStats.dueCount > 0;

  const procurementKpiSlides = useMemo(
    () => [
      {
        id: 'suppliers-debt',
        content: (
          <div className="relative flex min-h-[152px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-rose-700 via-red-800 to-rose-950 p-5 text-white shadow-lg">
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
              <span className="inline-flex items-center rounded-full bg-white/18 px-3 py-1.5 text-xs font-semibold text-white tabular-nums">
                {t.suppliersCountLabel(supplierStats.total)}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/22 px-3 py-1.5 text-xs font-semibold text-rose-50 tabular-nums">
                {t.kpiSuppliersDueSoon(
                  hideSummaryAmounts
                    ? t.maskedAmount
                    : formatSomoni(supplierStats.dueSoonSum, language),
                )}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: 'procurement-30d',
        content: (
          <div className="relative flex min-h-[152px] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-slate-700 via-slate-800 to-zinc-950 p-5 text-white shadow-lg">
            <FloatingOrbs />
            <div className="relative z-10">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-200">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                {t.kpiProcurementMonthTitle}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                <AnimatedAmount
                  value={paidSuppliers30d}
                  language={language}
                  masked={hideSummaryAmounts}
                />
              </p>
            </div>
            <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/16 px-3 py-1.5 text-xs font-medium text-slate-100">
                {t.kpiPaidSuppliers30d}
              </span>
              <span className="inline-flex items-center rounded-full bg-black/25 px-3 py-1.5 text-xs font-semibold text-white tabular-nums">
                {t.kpiShoppingListItems(shoppingStats.unbought)}
              </span>
            </div>
          </div>
        ),
      },
    ],
    [t, hideSummaryAmounts, supplierStats, paidSuppliers30d, shoppingStats.unbought, language],
  );

  return (
    <div
      className={
        embedded
          ? `flex flex-col ${subTab === 'suppliers' ? 'pb-40' : 'pb-28'}`
          : `screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 safe-top ${
              subTab === 'suppliers' ? 'pb-40' : 'pb-28'
            }`
      }
    >
      {!embedded && (
        <ShopHeader
          shop={shop}
          language={language}
          subtitle={t.procurementTitle}
          onOpenSettings={onOpenSettings}
          onRequestUnlockOwner={onRequestUnlockOwner}
        />
      )}

      {/* Swipeable 2-Card KPI Carousel */}
      <KpiCarousel
        slides={procurementKpiSlides}
        language={language}
        ariaLabel={t.procurementTitle}
      />

      {/* 2 Sub-tabs: Shopping List / Suppliers (hidden when embedded in GoodsPage) */}
      {!embedded && (
        <div
          role="tablist"
          aria-label={t.procurementTitle}
          className="mb-4 flex gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'shopping'}
            onClick={() => {
              if (subTab !== 'shopping') {
                triggerHapticImpact('light');
                onSubTabChange('shopping');
              }
            }}
            className={`inline-flex min-h-11 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${
              subTab === 'shopping'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.procurementTabShopping}</span>
            {shoppingStats.unbought > 0 && (
              <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] text-[var(--accent)] tabular-nums">
                {shoppingStats.unbought}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'suppliers'}
            onClick={() => {
              if (subTab !== 'suppliers') {
                triggerHapticImpact('light');
                onSubTabChange('suppliers');
              }
            }}
            className={`inline-flex min-h-11 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2 text-xs font-bold transition-all active:scale-[0.98] sm:text-sm ${
              subTab === 'suppliers'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {isSeller ? (
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            ) : (
              <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{t.procurementTabSuppliers}</span>
            {!isSeller && (
              <span className="rounded-full bg-[var(--border)]/60 px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                {supplierStats.total}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Sub-tab A: Shopping List */}
      {subTab === 'shopping' && (
        <main className="flex flex-1 flex-col gap-3.5">
          {/* Quick Add Form */}
          <form onSubmit={handleAddItem} className="app-card flex flex-col gap-2 rounded-3xl p-3.5">
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor={itemInputId} className="sr-only">
                  {t.shoppingItemPlaceholder}
                </label>
                <input
                  id={itemInputId}
                  name="item_name"
                  type="text"
                  enterKeyHint="next"
                  maxLength={100}
                  placeholder={t.shoppingItemPlaceholder}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/75"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving || !itemName.trim()}
                aria-label={t.shoppingAddAria}
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-95 disabled:opacity-45"
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label htmlFor={qtyInputId} className="sr-only">
                {t.shoppingQtyPlaceholder}
              </label>
              <input
                id={qtyInputId}
                name="item_quantity"
                type="text"
                enterKeyHint="done"
                maxLength={50}
                placeholder={t.shoppingQtyPlaceholder}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]/75"
              />
            </div>
          </form>

          {/* WhatsApp Share & Clear Bought Actions */}
          {shoppingList.length > 0 && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleSendShoppingWhatsApp}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--whatsapp)] px-4 text-sm font-bold text-white transition-all hover:bg-[var(--whatsapp-hover)] active:scale-[0.98]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                <span>{t.shoppingSendWhatsApp}</span>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
                <span className="font-semibold">
                  {t.shoppingToBuyCount(shoppingStats.unbought)} ·{' '}
                  {t.shoppingBoughtCount(shoppingStats.bought)}
                </span>
                {shoppingStats.bought > 0 && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      if (isSeller) {
                        triggerHapticNotification('warning');
                        onRequestUnlockOwner?.(t.ownerOnlyHint);
                        return;
                      }
                      void onClearBought();
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-3 text-xs font-semibold text-[var(--danger-ink)] transition-colors hover:bg-[var(--danger-soft)] active:scale-95"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.shoppingClearBought}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Checklist */}
          {shoppingList.length === 0 ? (
            <div className="app-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
              <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                <ClipboardList className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[var(--text)]">{t.shoppingEmptyTitle}</p>
              <p className="mt-1 max-w-[30ch] text-xs text-[var(--text-muted)]">
                {t.shoppingEmptyHint}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {shoppingList.map((item) => (
                <li
                  key={item.id}
                  className={`app-card flex min-h-[60px] items-center gap-2 rounded-2xl pl-3.5 pr-1.5 transition-opacity ${
                    item.is_bought ? 'opacity-65' : ''
                  }`}
                >
                  <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
                    <input
                      type="checkbox"
                      checked={item.is_bought}
                      onChange={(e) => void onToggleShoppingItem(item.id, e.target.checked)}
                      className="h-5 w-5 shrink-0 cursor-pointer rounded accent-[var(--accent)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold ${
                          item.is_bought
                            ? 'text-[var(--text-muted)] line-through'
                            : 'text-[var(--text)]'
                        }`}
                      >
                        {item.item_name}
                      </div>
                      {item.quantity && (
                        <div className="text-xs text-[var(--text-muted)]">{item.quantity}</div>
                      )}
                    </div>
                  </label>

                  <button
                    type="button"
                    onClick={() => void onDeleteShoppingItem(item.id)}
                    aria-label={t.shoppingDeleteItemAria}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger-ink)] active:scale-95"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </main>
      )}

      {/* Sub-tab B: Suppliers (Locked for Seller — Owner PIN required) */}
      {subTab === 'suppliers' && isSeller && (
        <main className="flex flex-1 flex-col items-center justify-center py-8">
          <div className="app-card flex w-full flex-col items-center rounded-3xl p-7 text-center">
            <span className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Lock className="h-8 w-8" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
              {t.suppliersLockedTitle}
            </h2>
            <p className="mt-2 max-w-[32ch] text-sm leading-relaxed text-[var(--text-muted)]">
              {t.suppliersLockedDesc}
            </p>
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('medium');
                onRequestUnlockOwner?.(t.ownerOnlyHint);
              }}
              className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              <Lock className="h-4.5 w-4.5" aria-hidden="true" />
              <span>{t.enterOwnerPinBtn}</span>
            </button>
          </div>
        </main>
      )}

      {subTab === 'suppliers' && !isSeller && (
        <main className="flex flex-1 flex-col gap-3">
          {/* Supplier Payment Due Reminder Banner ("Пора оплатить поставщикам") */}
          {supplierStats.dueCount > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setOnlyDueSuppliers((prev) => !prev);
              }}
              aria-pressed={isDueFilterActive}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.99] ${
                isDueFilterActive
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-sm'
                  : 'border-amber-500/35 bg-[var(--warning-soft)] shadow-sm hover:border-amber-500/60'
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isDueFilterActive
                    ? 'bg-[var(--color-accent)] text-[var(--accent-text)]'
                    : 'bg-amber-500/20 text-[var(--warning-ink)]'
                }`}
              >
                <CalendarClock className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm font-extrabold leading-snug tabular-nums ${
                    isDueFilterActive
                      ? 'text-[var(--color-accent)]'
                      : 'text-[var(--warning-ink)]'
                  }`}
                >
                  {t.supplierDueBannerTitle(
                    hideSummaryAmounts
                      ? t.maskedAmount
                      : formatSomoni(supplierStats.dueSum, language),
                    supplierStats.dueCount,
                  )}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                  {isDueFilterActive ? t.supplierDueFilterActive : t.supplierDueBannerHint}
                </p>
              </div>
              {isDueFilterActive ? (
                <X className="h-4.5 w-4.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
              ) : (
                <ChevronRight
                  className="h-4.5 w-4.5 shrink-0 text-[var(--warning-ink)]"
                  aria-hidden="true"
                />
              )}
            </button>
          )}

          {displayedSuppliers.length === 0 ? (
            <div className="app-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
              <div className="mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
                <Truck className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[var(--text)]">{t.suppliersEmptyTitle}</p>
              <p className="mt-1 max-w-[30ch] text-xs text-[var(--text-muted)]">
                {t.suppliersEmptyHint}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {displayedSuppliers.map((sup) => {
                const hasDebt = sup.balance > 0;
                const dueStatus = getSupplierDueStatus(sup);
                const sub = sup.phone ? formatTajikPhone(sup.phone) : sup.notes || t.noPhone;

                return (
                  <button
                    key={sup.id}
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('light');
                      onSelectSupplier(sup.id);
                    }}
                    className="app-card flex min-h-[76px] w-full items-center gap-3 rounded-2xl p-3.5 text-left transition-all hover:border-[var(--border-strong)] active:scale-[0.99]"
                  >
                    <div
                      aria-hidden="true"
                      className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                        dueStatus === 'overdue'
                          ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                          : hasDebt
                            ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                            : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                      }`}
                    >
                      <Truck className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="font-bold leading-snug text-[var(--text)]">{sup.name}</div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">{sub}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[var(--text-muted)]/85">
                          {formatShortDate(sup.updated_at, language)}
                        </span>
                        {hasDebt && sup.due_date && (
                          <span
                            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              dueStatus === 'overdue'
                                ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                                : dueStatus === 'soon'
                                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                  : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            <Calendar className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            {dueStatus === 'overdue'
                              ? t.supplierDueOverduePrefix(formatDueDateLabel(sup.due_date, language))
                              : t.supplierDuePayPrefix(formatDueDateLabel(sup.due_date, language))}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <div className="text-right">
                        <div
                          className={`text-base font-extrabold tabular-nums ${
                            hasDebt ? 'text-[var(--danger-ink)]' : 'text-[var(--success-ink)]'
                          }`}
                        >
                          {hideSupplierAmounts
                            ? t.maskedAmount
                            : formatSomoni(Math.abs(sup.balance), language)}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold">
                          {hasDebt ? (
                            <span className="text-[var(--danger-ink)]/85">
                              {t.supplierOwedShort}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-[var(--success-ink)]">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              {t.supplierSettledBadge}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 text-[var(--text-muted)]/60"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Add Supplier FAB (auto-hides on scroll down) */}
          {!embedded && (
            <div
              className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
              style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="flex w-full max-w-lg justify-end">
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticImpact('medium');
                    onOpenAddSupplier();
                  }}
                  aria-hidden={!fabVisible}
                  tabIndex={fabVisible ? 0 : -1}
                  className={`fab-shadow inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-text)] transition-all duration-300 ease-out hover:bg-[var(--accent-hover)] active:scale-95 ${
                    fabVisible
                      ? 'pointer-events-auto translate-y-0 opacity-100'
                      : 'pointer-events-none translate-y-24 opacity-0'
                  }`}
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  <span>{t.addSupplierFab}</span>
                </button>
              </div>
            </div>
          )}
        </main>
      )}
    </div>
  );
}
