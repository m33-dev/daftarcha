import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Minus,
  Package,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatAmountNumber, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type {
  Language,
  LineItem,
  Product,
  SupplierTransaction,
  SupplierTransactionType,
} from '../types';
import { evaluateAmountExpression } from '../utils/calcExpression';
import {
  addDaysDateString,
  buildIsoFromDateInput,
  formatDueDateLabel,
  isoToLocalDateString,
  nextFirstOfMonthDateString,
  toLocalDateString,
} from '../utils/finance';
import { AmountInputWithCalc } from './AmountInputWithCalc';
import { ModalSheet } from './ModalSheet';
import { NativeDatePickerButton } from './NativeDatePickerButton';

interface SupplierTransactionModalProps {
  open: boolean;
  type: SupplierTransactionType;
  supplierName: string;
  supplierBalance: number;
  initialDueDate?: string | null;
  editingTransaction?: SupplierTransaction | null;
  products?: Product[];
  inventoryEnabled?: boolean;
  lang: Language;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (
    amount: number,
    comment: string,
    dueDate: string | null,
    createdAt: string,
    items?: LineItem[] | null,
  ) => Promise<void>;
}

function formatInitialAmount(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  return isWhole ? String(Math.round(rounded)) : rounded.toFixed(2).replace('.', ',');
}

export function SupplierTransactionModal({
  open,
  type,
  supplierName,
  supplierBalance,
  initialDueDate,
  editingTransaction,
  products = [],
  inventoryEnabled = true,
  lang,
  isSaving,
  onClose,
  onSubmit,
}: SupplierTransactionModalProps) {
  const t = translations[lang];
  const formId = useId();
  const commentId = useId();
  const amountInputRef = useRef<HTMLInputElement>(null);

  const isEditing = Boolean(editingTransaction);
  const effectiveType: SupplierTransactionType = editingTransaction?.type ?? type;
  const isGoods = effectiveType === 'goods_received';
  const chips = isGoods ? t.supplierGoodsChips : t.supplierPaidChips;

  const todayStr = useMemo(() => toLocalDateString(), []);
  const yesterdayStr = useMemo(() => addDaysDateString(-1), []);

  const [amountRaw, setAmountRaw] = useState('');
  const [comment, setComment] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [txDate, setTxDate] = useState<string>(todayStr);
  const [amountError, setAmountError] = useState('');
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [pickerExpanded, setPickerExpanded] = useState(false);
  const [productQuery, setProductQuery] = useState('');

  const quickDates = useMemo(
    () => [
      { key: '3d', label: t.dueDateIn3Days, value: addDaysDateString(3) },
      { key: '7d', label: t.dueDateInWeek, value: addDaysDateString(7) },
      { key: '14d', label: t.dueDateIn14Days, value: addDaysDateString(14) },
      { key: '1st', label: t.dueDateFirstOfMonth, value: nextFirstOfMonthDateString() },
    ],
    [t.dueDateFirstOfMonth, t.dueDateIn14Days, t.dueDateIn3Days, t.dueDateInWeek],
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products;
    return list.slice(0, 12);
  }, [products, productQuery]);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setAmountRaw(formatInitialAmount(editingTransaction.amount));
      setComment(editingTransaction.comment ?? '');
      setDueDate(
        editingTransaction.type === 'goods_received' ? editingTransaction.due_date ?? '' : '',
      );
      setTxDate(isoToLocalDateString(editingTransaction.created_at) || todayStr);
      setLineItems(editingTransaction.items ?? []);
      setPickerExpanded(Boolean(editingTransaction.items && editingTransaction.items.length > 0));
    } else {
      setAmountRaw('');
      setComment('');
      setDueDate(type === 'goods_received' ? initialDueDate ?? '' : '');
      setTxDate(todayStr);
      setLineItems([]);
      setPickerExpanded(false);
    }
    setProductQuery('');
    setAmountError('');
    const timer = window.setTimeout(() => amountInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, type, initialDueDate, editingTransaction, todayStr]);

  const syncAmountFromItems = (nextItems: LineItem[]) => {
    setLineItems(nextItems);
    if (nextItems.length > 0) {
      const total =
        Math.round(nextItems.reduce((s, it) => s + it.qty * it.unit_price, 0) * 100) / 100;
      setAmountRaw(formatInitialAmount(total));
      if (amountError) setAmountError('');
    }
  };

  const handleAddProduct = (product: Product) => {
    triggerHapticImpact('light');
    const unitBuy = product.buy_price ?? product.sell_price;
    const existing = lineItems.find((i) => i.product_id === product.id);
    const next = existing
      ? lineItems.map((i) =>
          i.product_id === product.id
            ? { ...i, qty: Math.round((i.qty + 1) * 1000) / 1000 }
            : i,
        )
      : [
          ...lineItems,
          {
            product_id: product.id,
            name: product.name,
            unit: product.unit,
            qty: 1,
            base_price: unitBuy,
            unit_price: unitBuy,
            buy_price: unitBuy,
          },
        ];
    syncAmountFromItems(next);
  };

  const handleItemQty = (idx: number, nextQty: number) => {
    triggerHapticImpact('light');
    if (nextQty <= 0) {
      syncAmountFromItems(lineItems.filter((_, i) => i !== idx));
      return;
    }
    syncAmountFromItems(
      lineItems.map((it, i) =>
        i === idx ? { ...it, qty: Math.round(nextQty * 1000) / 1000 } : it,
      ),
    );
  };

  const handleItemPrice = (idx: number, raw: string) => {
    const parsed = Number.parseFloat(raw.replace(',', '.'));
    const nextPrice = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    syncAmountFromItems(
      lineItems.map((it, i) =>
        i === idx ? { ...it, unit_price: nextPrice, buy_price: nextPrice } : it,
      ),
    );
  };

  const handleChipClick = (chip: string) => {
    triggerHapticImpact('light');
    setComment((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return chip;
      const parts = trimmed
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.includes(chip)) return parts.filter((s) => s !== chip).join(', ');
      return `${trimmed}, ${chip}`;
    });
  };

  const handleFillFull = () => {
    if (supplierBalance <= 0) return;
    triggerHapticImpact('light');
    setAmountRaw(formatInitialAmount(supplierBalance));
    if (amountError) setAmountError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = evaluateAmountExpression(amountRaw);
    if (parsed === null || !Number.isFinite(parsed) || parsed <= 0) {
      setAmountError(t.txAmountError);
      triggerHapticNotification('error');
      amountInputRef.current?.focus();
      return;
    }

    let resolvedCreatedAt: string;
    if (
      editingTransaction &&
      txDate === isoToLocalDateString(editingTransaction.created_at)
    ) {
      resolvedCreatedAt = editingTransaction.created_at;
    } else {
      resolvedCreatedAt = buildIsoFromDateInput(txDate);
    }

    await onSubmit(
      parsed,
      comment.trim(),
      isGoods ? dueDate || null : null,
      resolvedCreatedAt,
      isGoods && lineItems.length > 0 ? lineItems : null,
    );
  };

  const isCustomDueDateSelected =
    Boolean(dueDate) && !quickDates.some((qd) => qd.value === dueDate);
  const isCustomTxDateSelected =
    Boolean(txDate) && txDate !== todayStr && txDate !== yesterdayStr;

  const modalTitle = isEditing
    ? isGoods
      ? t.supplierModalEditGoodsTitle
      : t.supplierModalEditPaidTitle
    : isGoods
      ? t.supplierModalGoodsTitle
      : t.supplierModalPaidTitle;

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={modalTitle}
      closeLabel={t.close}
      footer={
        <button
          type="submit"
          form={formId}
          disabled={isSaving}
          className={`inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold text-white shadow-sm transition-all active:scale-[0.98] disabled:opacity-60 ${
            isGoods
              ? 'bg-[var(--danger)] hover:bg-[var(--danger-hover)]'
              : 'bg-[var(--success)] hover:bg-[var(--success-hover)]'
          }`}
        >
          <Check className="h-5 w-5" aria-hidden="true" />
          {isSaving ? t.saving : t.save}
        </button>
      }
    >
      <div className="mb-3.5 flex items-center gap-2 text-sm text-[var(--text-muted)]">
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${
            isGoods
              ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
              : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
          }`}
        >
          {isGoods ? (
            <PackagePlus className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <span className="truncate font-medium text-[var(--text)]">{supplierName}</span>
        <span>·</span>
        <span className="shrink-0 tabular-nums">{formatSomoni(supplierBalance, lang)}</span>
      </div>

      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <AmountInputWithCalc
          inputRef={amountInputRef}
          label={t.txAmountLabel}
          value={amountRaw}
          onChange={(next) => {
            setAmountRaw(next);
            if (amountError) setAmountError('');
          }}
          lang={lang}
          accentTone={isGoods ? 'danger' : 'success'}
          error={amountError}
          placeholder="0"
          rightAction={
            !isEditing && !isGoods && supplierBalance > 0 ? (
              <button
                type="button"
                onClick={handleFillFull}
                className="min-h-8 rounded-full bg-[var(--success-soft)] px-3 py-1 text-xs font-semibold text-[var(--success-ink)] active:scale-95"
              >
                {t.txFillFullDebt(formatAmountNumber(supplierBalance))}
              </button>
            ) : undefined
          }
        />

        {/* Optional Warehouse Restock Picker when receiving goods from supplier */}
        {isGoods && inventoryEnabled && products.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/50">
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setPickerExpanded((v) => !v);
              }}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left active:opacity-80"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Package className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
                <span className="truncate text-sm font-semibold text-[var(--text)]">
                  {t.supplierAddProductsToggle}
                </span>
                {lineItems.length > 0 && (
                  <span className="rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                    {lineItems.length}
                  </span>
                )}
              </div>
              {pickerExpanded ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              )}
            </button>

            {pickerExpanded && (
              <div className="space-y-2.5 border-t border-[var(--border)] p-3">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    placeholder={t.lineItemsSearchPlaceholder}
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 text-xs text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/75"
                  />
                  {productQuery && (
                    <button
                      type="button"
                      onClick={() => setProductQuery('')}
                      aria-label={t.searchClear}
                      className="absolute right-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {filteredProducts.map((p) => {
                    const selected = lineItems.some((i) => i.product_id === p.id);
                    const buyP = p.buy_price ?? p.sell_price;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleAddProduct(p)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold active:scale-[0.97] ${
                          selected
                            ? 'border-transparent bg-[var(--color-accent)] text-[var(--accent-text)]'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                        }`}
                      >
                        <span className="max-w-[125px] truncate">{p.name}</span>
                        <span className={`tabular-nums ${selected ? 'opacity-85' : 'text-[var(--text-muted)]'}`}>
                          {buyP} {t.currencyShort}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {lineItems.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {lineItems.map((item, idx) => (
                      <div
                        key={`${item.product_id || item.name}-${idx}`}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-[var(--text)]">
                            {item.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleItemQty(idx, 0)}
                            aria-label={t.delete}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--danger-ink)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleItemQty(idx, item.qty - 1)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--surface-subtle)]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0.01"
                              step="1"
                              value={item.qty}
                              onChange={(e) => {
                                const v = Number.parseFloat(e.target.value);
                                if (Number.isFinite(v) && v > 0) handleItemQty(idx, v);
                              }}
                              className="w-14 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] py-1 text-center text-xs font-bold tabular-nums outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleItemQty(idx, item.qty + 1)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--surface-subtle)]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {t.lineItemsPricePerUnit}:
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              value={item.unit_price}
                              onChange={(e) => handleItemPrice(idx, e.target.value)}
                              className="w-16 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-1 text-right text-xs font-bold tabular-nums outline-none"
                            />
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {t.currencyShort}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Operation Date (backdating support) */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {t.txDateLabel}
            </span>
            {txDate && (
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {formatDueDateLabel(txDate, lang)}
              </span>
            )}
          </div>
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setTxDate(todayStr);
              }}
              aria-pressed={txDate === todayStr}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                txDate === todayStr
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              {txDate === todayStr && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              {t.today}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setTxDate(yesterdayStr);
              }}
              aria-pressed={txDate === yesterdayStr}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                txDate === yesterdayStr
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              {txDate === yesterdayStr && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              {t.yesterday}
            </button>

            <NativeDatePickerButton
              value={txDate}
              max={todayStr}
              active={isCustomTxDateSelected}
              label={isCustomTxDateSelected ? formatDueDateLabel(txDate, lang) : t.txDateOther}
              ariaLabel={t.txDateOther}
              onChange={(val) => {
                if (!val) return;
                triggerHapticImpact('light');
                setTxDate(val);
              }}
            />
          </div>
        </div>

        {/* Optional Payment Due Date for Goods Received ("Когда оплатить / Мӯҳлати пардохт") */}
        {isGoods && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {t.supplierDueDateLabel}
              </span>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHapticImpact('light');
                    setDueDate('');
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                >
                  <span>{formatDueDateLabel(dueDate, lang)}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span className="sr-only">{t.dueDateClear}</span>
                </button>
              )}
            </div>

            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              {quickDates.map((qd) => {
                const active = dueDate === qd.value;
                return (
                  <button
                    key={qd.key}
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('light');
                      setDueDate(active ? '' : qd.value);
                    }}
                    aria-pressed={active}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {qd.label}
                  </button>
                );
              })}

              <NativeDatePickerButton
                value={dueDate}
                min={isEditing ? undefined : todayStr}
                active={isCustomDueDateSelected}
                label={
                  isCustomDueDateSelected ? formatDueDateLabel(dueDate, lang) : t.dueDatePickCustom
                }
                ariaLabel={t.dueDatePickCustom}
                onChange={(val) => {
                  triggerHapticImpact('light');
                  setDueDate(val);
                }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.txQuickChipsLabel}
          </span>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {chips.map((chip) => {
              const active = comment
                .split(',')
                .map((s) => s.trim())
                .includes(chip);
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  aria-pressed={active}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors active:scale-95 ${
                    active
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  {chip}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={commentId} className="text-sm font-semibold text-[var(--text)]">
            {t.txCommentLabel}
          </label>
          <input
            id={commentId}
            name="supplier_comment"
            type="text"
            enterKeyHint="done"
            maxLength={140}
            placeholder={t.txCommentPlaceholder}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
          />
        </div>
      </form>
    </ModalSheet>
  );
}
