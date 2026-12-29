import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check } from 'lucide-react';
import {
  formatAmountNumber,
  formatSomoni,
  parseDecimalInput,
  translations,
} from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { Language, TransactionType } from '../types';
import { ModalSheet } from './ModalSheet';

interface TransactionModalProps {
  open: boolean;
  type: TransactionType;
  customerName: string;
  customerBalance: number;
  lang: Language;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (amount: number, comment: string) => Promise<void>;
}

export function TransactionModal({
  open,
  type,
  customerName,
  customerBalance,
  lang,
  isSaving,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const t = translations[lang];
  const amountId = useId();
  const amountErrorId = useId();
  const commentId = useId();
  const amountInputRef = useRef<HTMLInputElement>(null);

  const [amountRaw, setAmountRaw] = useState('');
  const [comment, setComment] = useState('');
  const [amountError, setAmountError] = useState('');

  const isDebt = type === 'debt';
  const chips = isDebt ? t.debtChips : t.paymentChips;

  useEffect(() => {
    if (!open) return;
    setAmountRaw('');
    setComment('');
    setAmountError('');

    const timer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, type]);

  const handleAmountChange = (raw: string) => {
    // Allow digits plus single dot/comma and up to 2 decimal places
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

  const handleChipClick = (chip: string) => {
    triggerHapticImpact('light');
    setComment((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return chip;
      const parts = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.includes(chip)) {
        return parts.filter((s) => s !== chip).join(', ');
      }
      return `${trimmed}, ${chip}`;
    });
  };

  const handleFillFullDebt = () => {
    if (customerBalance <= 0) return;
    triggerHapticImpact('light');
    const rounded = Math.round(customerBalance * 100) / 100;
    const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
    setAmountRaw(isWhole ? String(Math.round(rounded)) : rounded.toFixed(2).replace('.', ','));
    if (amountError) setAmountError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseDecimalInput(amountRaw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAmountError(t.txAmountError);
      triggerHapticNotification('error');
      amountInputRef.current?.focus();
      return;
    }
    await onSubmit(parsed, comment.trim());
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isDebt ? t.txModalDebtTitle : t.txModalPaymentTitle}
      closeLabel={t.close}
    >
      <div className="mb-4 flex items-center gap-2 text-sm text-[var(--text-muted)]">
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${
            isDebt
              ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
              : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
          }`}
        >
          {isDebt ? (
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <span className="font-medium text-[var(--text)]">{customerName}</span>
        <span>·</span>
        <span className="tabular-nums">{formatSomoni(customerBalance, lang)}</span>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={amountId} className="text-sm font-semibold text-[var(--text)]">
              {t.txAmountLabel}
            </label>
            {!isDebt && customerBalance > 0 && (
              <button
                type="button"
                onClick={handleFillFullDebt}
                className="min-h-8 rounded-full bg-[var(--success-soft)] px-3 py-1 text-xs font-semibold text-[var(--success-ink)] transition-transform active:scale-95"
              >
                {t.txFillFullDebt(formatAmountNumber(customerBalance))}
              </button>
            )}
          </div>

          <div
            className={`relative flex items-center rounded-2xl border-2 bg-[var(--surface-subtle)] px-4 transition-colors ${
              amountError
                ? 'border-[var(--danger)]'
                : isDebt
                  ? 'focus-within:border-[var(--danger)] border-transparent'
                  : 'focus-within:border-[var(--success)] border-transparent'
            }`}
          >
            <input
              ref={amountInputRef}
              id={amountId}
              name="amount"
              type="text"
              inputMode="decimal"
              enterKeyHint="done"
              autoFocus
              autoComplete="off"
              placeholder={t.txAmountPlaceholder}
              value={amountRaw}
              onChange={(e) => handleAmountChange(e.target.value)}
              aria-invalid={amountError ? 'true' : undefined}
              aria-describedby={amountError ? amountErrorId : undefined}
              className="w-full min-h-[68px] bg-transparent text-center text-4xl font-extrabold tracking-tight text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/40 focus:outline-none"
            />
            <span className="ml-2 shrink-0 text-xl font-bold text-[var(--text-muted)]">
              {t.currencyShort}
            </span>
          </div>

          {amountError && (
            <p
              id={amountErrorId}
              role="alert"
              className="text-sm font-medium text-[var(--danger-ink)]"
            >
              {amountError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.txQuickChipsLabel}
          </span>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {chips.map((chip) => {
              const isActive = comment
                .split(',')
                .map((s) => s.trim())
                .includes(chip);
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  aria-pressed={isActive}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors active:scale-95 ${
                    isActive
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {isActive && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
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
            name="comment"
            type="text"
            enterKeyHint="done"
            maxLength={140}
            placeholder={t.txCommentPlaceholder}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
          />
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className={`mt-1 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold text-white transition-all active:scale-[0.98] disabled:opacity-60 ${
            isDebt
              ? 'bg-[var(--danger)] hover:bg-[var(--danger-hover)]'
              : 'bg-[var(--success)] hover:bg-[var(--success-hover)]'
          }`}
        >
          <Check className="h-5 w-5" aria-hidden="true" />
          {isSaving ? t.saving : t.save}
        </button>
      </form>
    </ModalSheet>
  );
}
