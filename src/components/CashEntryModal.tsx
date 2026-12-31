import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { Banknote, Check, Clock, QrCode, User } from 'lucide-react';
import { translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type {
  CashCategory,
  CashEntry,
  CashEntryType,
  CreateCashEntryInput,
  Customer,
  Language,
  LineItem,
  PaymentMethod,
  Product,
} from '../types';
import { evaluateAmountExpression } from '../utils/calcExpression';
import {
  addDaysDateString,
  buildIsoFromDateInput,
  formatDueDateLabel,
  isoToLocalDateString,
  toLocalDateString,
} from '../utils/finance';
import { AmountInputWithCalc } from './AmountInputWithCalc';
import { LineItemsPicker, type LineItemsResult } from './LineItemsPicker';
import { ModalSheet } from './ModalSheet';
import { NativeDatePickerButton } from './NativeDatePickerButton';

interface CashEntryModalProps {
  open: boolean;
  type: CashEntryType;
  editingEntry?: CashEntry | null;
  lang: Language;
  isSaving: boolean;
  customers?: Customer[];
  products?: Product[];
  inventoryEnabled?: boolean;
  onClose: () => void;
  onSubmit: (input: CreateCashEntryInput) => Promise<void>;
}

const INCOME_CATEGORIES: CashCategory[] = ['sales', 'debt_return', 'other'];
const EXPENSE_CATEGORIES: CashCategory[] = [
  'wholesale',
  'rent',
  'utilities',
  'salary',
  'personal',
  'other',
];

function formatInitialAmount(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  return isWhole ? String(Math.round(rounded)) : rounded.toFixed(2).replace('.', ',');
}

export function CashEntryModal({
  open,
  type,
  editingEntry,
  lang,
  isSaving,
  customers = [],
  products = [],
  inventoryEnabled = true,
  onClose,
  onSubmit,
}: CashEntryModalProps) {
  const t = translations[lang];
  const formId = useId();
  const commentId = useId();
  const amountRef = useRef<HTMLInputElement>(null);

  const isEditing = Boolean(editingEntry);
  const effectiveType: CashEntryType = editingEntry?.type ?? type;
  const isIncome = effectiveType === 'income';
  const categoryOptions = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const todayStr = useMemo(() => toLocalDateString(), []);
  const yesterdayStr = useMemo(() => addDaysDateString(-1), []);

  const [amountRaw, setAmountRaw] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [category, setCategory] = useState<CashCategory>(isIncome ? 'sales' : 'wholesale');
  const [customerId, setCustomerId] = useState<string>('');
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [discountPercent, setDiscountPercent] = useState<number | null>(null);
  const [costTotal, setCostTotal] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [lastAutoComment, setLastAutoComment] = useState('');
  const [txDate, setTxDate] = useState<string>(todayStr);
  const [amountError, setAmountError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      setAmountRaw(formatInitialAmount(editingEntry.amount));
      setPaymentMethod(editingEntry.payment_method);
      setCategory(editingEntry.category);
      setCustomerId(editingEntry.customer_id ?? '');
      setLineItems(editingEntry.items ?? []);
      setDiscountAmount(editingEntry.discount_amount ?? 0);
      setDiscountPercent(editingEntry.discount_percent ?? null);
      setCostTotal(editingEntry.cost_total ?? null);
      setComment(editingEntry.comment ?? '');
      setLastAutoComment('');
      setTxDate(isoToLocalDateString(editingEntry.created_at) || todayStr);
    } else {
      setAmountRaw('');
      setPaymentMethod('cash');
      setCategory(type === 'income' ? 'sales' : 'wholesale');
      setCustomerId('');
      setLineItems([]);
      setDiscountAmount(0);
      setDiscountPercent(null);
      setCostTotal(null);
      setComment('');
      setLastAutoComment('');
      setTxDate(todayStr);
    }
    setAmountError('');
    const timer = window.setTimeout(() => amountRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, type, editingEntry, todayStr]);

  const handleLineItemsChange = (result: LineItemsResult) => {
    setLineItems(result.items);
    setDiscountAmount(result.discountAmount);
    setDiscountPercent(result.discountPercent);
    setCostTotal(result.costTotal);
    if (result.items.length > 0) {
      setAmountRaw(formatInitialAmount(result.total));
      if (amountError) setAmountError('');
      if (!comment.trim() || comment.trim() === lastAutoComment) {
        setComment(result.autoComment);
        setLastAutoComment(result.autoComment);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = evaluateAmountExpression(amountRaw);
    if (parsed === null || !Number.isFinite(parsed) || parsed <= 0) {
      setAmountError(t.txAmountError);
      triggerHapticNotification('error');
      amountRef.current?.focus();
      return;
    }

    let resolvedCreatedAt: string;
    if (editingEntry && txDate === isoToLocalDateString(editingEntry.created_at)) {
      resolvedCreatedAt = editingEntry.created_at;
    } else {
      resolvedCreatedAt = buildIsoFromDateInput(txDate);
    }

    await onSubmit({
      customer_id: isIncome ? customerId || null : null,
      type: effectiveType,
      payment_method: paymentMethod,
      category,
      amount: parsed,
      comment: comment.trim(),
      items: lineItems.length > 0 ? lineItems : null,
      discount_amount: discountAmount,
      discount_percent: discountPercent,
      cost_total: costTotal,
      created_at: resolvedCreatedAt,
    });
  };

  const isCustomTxDateSelected =
    Boolean(txDate) && txDate !== todayStr && txDate !== yesterdayStr;

  const modalTitle = isEditing
    ? isIncome
      ? t.cashModalEditIncomeTitle
      : t.cashModalEditExpenseTitle
    : isIncome
      ? t.cashModalIncomeTitle
      : t.cashModalExpenseTitle;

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
            isIncome
              ? 'bg-[var(--success)] hover:bg-[var(--success-hover)]'
              : 'bg-[var(--danger)] hover:bg-[var(--danger-hover)]'
          }`}
        >
          <Check className="h-5 w-5" aria-hidden="true" />
          {isSaving ? t.saving : t.save}
        </button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {/* Amount with Built-in Calculator */}
        <AmountInputWithCalc
          inputRef={amountRef}
          label={t.txAmountLabel}
          value={amountRaw}
          onChange={(next) => {
            setAmountRaw(next);
            if (amountError) setAmountError('');
          }}
          lang={lang}
          accentTone={isIncome ? 'success' : 'danger'}
          error={amountError}
          placeholder={t.txAmountPlaceholder}
        />

        {/* Optional Customer link for paid-immediately sales */}
        {isIncome && customers.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              {t.saleCustomerLabel}
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text)] outline-none"
            >
              <option value="">{t.saleCustomerNone}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Optional Warehouse LineItemsPicker with Discounts */}
        {isIncome && inventoryEnabled && products.length > 0 && (
          <LineItemsPicker
            language={lang}
            products={products}
            value={lineItems}
            discountAmount={discountAmount}
            discountPercent={discountPercent}
            onChange={handleLineItemsChange}
          />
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

        {/* Payment Method */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.cashMethodLabel}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setPaymentMethod('cash');
              }}
              aria-pressed={paymentMethod === 'cash'}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold transition-all active:scale-[0.98] ${
                paymentMethod === 'cash'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
              }`}
            >
              <Banknote className="h-4.5 w-4.5" aria-hidden="true" />
              <span>{t.cashMethodCash}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setPaymentMethod('qr_card');
              }}
              aria-pressed={paymentMethod === 'qr_card'}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold transition-all active:scale-[0.98] ${
                paymentMethod === 'qr_card'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
              }`}
            >
              <QrCode className="h-4.5 w-4.5" aria-hidden="true" />
              <span>{t.cashMethodQrFull}</span>
            </button>
          </div>
        </div>

        {/* Category Chips */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.cashCategoryLabel}
          </span>
          <div className="flex flex-wrap gap-2">
            {categoryOptions.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHapticImpact('light');
                    setCategory(cat);
                  }}
                  aria-pressed={active}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors active:scale-95 ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  {t.cashCategories[cat]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Comment */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={commentId} className="text-sm font-semibold text-[var(--text)]">
            {t.txCommentLabel}
          </label>
          <input
            id={commentId}
            name="cash_comment"
            type="text"
            enterKeyHint="done"
            maxLength={140}
            placeholder={t.cashCommentPlaceholder}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
          />
        </div>
      </form>
    </ModalSheet>
  );
}
