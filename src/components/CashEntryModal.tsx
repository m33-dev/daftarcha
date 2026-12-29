import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Banknote, Check, QrCode } from 'lucide-react';
import { parseDecimalInput, translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type {
  CashCategory,
  CashEntryType,
  CreateCashEntryInput,
  Language,
  PaymentMethod,
} from '../types';
import { ModalSheet } from './ModalSheet';

interface CashEntryModalProps {
  open: boolean;
  type: CashEntryType;
  lang: Language;
  isSaving: boolean;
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

export function CashEntryModal({
  open,
  type,
  lang,
  isSaving,
  onClose,
  onSubmit,
}: CashEntryModalProps) {
  const t = translations[lang];
  const amountId = useId();
  const amountErrId = useId();
  const commentId = useId();
  const amountRef = useRef<HTMLInputElement>(null);

  const isIncome = type === 'income';
  const categoryOptions = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const [amountRaw, setAmountRaw] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [category, setCategory] = useState<CashCategory>(isIncome ? 'sales' : 'wholesale');
  const [comment, setComment] = useState('');
  const [amountError, setAmountError] = useState('');

  useEffect(() => {
    if (!open) return;
    setAmountRaw('');
    setPaymentMethod('cash');
    setCategory(type === 'income' ? 'sales' : 'wholesale');
    setComment('');
    setAmountError('');
    const timer = window.setTimeout(() => amountRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, type]);

  const handleAmountChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d.,]/g, '');
    const sepMatch = cleaned.match(/[.,]/);
    let next = cleaned;
    if (sepMatch && sepMatch.index !== undefined) {
      const head = cleaned.slice(0, sepMatch.index + 1);
      const tail = cleaned.slice(sepMatch.index + 1).replace(/[.,]/g, '').slice(0, 2);
      next = head + tail;
    }
    setAmountRaw(next);
    if (amountError) setAmountError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseDecimalInput(amountRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAmountError(t.txAmountError);
      triggerHapticNotification('error');
      amountRef.current?.focus();
      return;
    }

    await onSubmit({
      type,
      payment_method: paymentMethod,
      category,
      amount: parsed,
      comment: comment.trim(),
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isIncome ? t.cashModalIncomeTitle : t.cashModalExpenseTitle}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {/* Amount */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={amountId} className="text-sm font-semibold text-[var(--text)]">
            {t.txAmountLabel}
          </label>
          <div
            className={`relative flex items-center rounded-2xl border-2 bg-[var(--surface-subtle)] px-4 transition-colors ${
              amountError
                ? 'border-[var(--danger)]'
                : isIncome
                  ? 'border-transparent focus-within:border-[var(--success)]'
                  : 'border-transparent focus-within:border-[var(--danger)]'
            }`}
          >
            <input
              ref={amountRef}
              id={amountId}
              name="cash_amount"
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              autoFocus
              autoComplete="off"
              placeholder={t.txAmountPlaceholder}
              value={amountRaw}
              onChange={(e) => handleAmountChange(e.target.value)}
              aria-invalid={amountError ? 'true' : undefined}
              aria-describedby={amountError ? amountErrId : undefined}
              className="min-h-[64px] w-full bg-transparent text-center text-4xl font-extrabold tracking-tight text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/40 focus:outline-none"
            />
            <span className="ml-2 shrink-0 text-xl font-bold text-[var(--text-muted)]">
              {t.currencyShort}
            </span>
          </div>
          {amountError && (
            <p id={amountErrId} role="alert" className="text-sm font-medium text-[var(--danger-ink)]">
              {amountError}
            </p>
          )}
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

        <button
          type="submit"
          disabled={isSaving}
          className={`mt-1 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold text-white transition-all active:scale-[0.98] disabled:opacity-60 ${
            isIncome
              ? 'bg-[var(--success)] hover:bg-[var(--success-hover)]'
              : 'bg-[var(--danger)] hover:bg-[var(--danger-hover)]'
          }`}
        >
          <Check className="h-5 w-5" aria-hidden="true" />
          {isSaving ? t.saving : t.save}
        </button>
      </form>
    </ModalSheet>
  );
}
