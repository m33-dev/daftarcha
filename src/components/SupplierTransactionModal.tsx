import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowDownLeft, Calendar, Check, PackagePlus, X } from 'lucide-react';
import { formatAmountNumber, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { Language, SupplierTransactionType } from '../types';
import { evaluateAmountExpression } from '../utils/calcExpression';
import {
  addDaysDateString,
  formatDueDateLabel,
  nextFirstOfMonthDateString,
} from '../utils/finance';
import { AmountInputWithCalc } from './AmountInputWithCalc';
import { ModalSheet } from './ModalSheet';

interface SupplierTransactionModalProps {
  open: boolean;
  type: SupplierTransactionType;
  supplierName: string;
  supplierBalance: number;
  initialDueDate?: string | null;
  lang: Language;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (amount: number, comment: string, dueDate: string | null) => Promise<void>;
}

export function SupplierTransactionModal({
  open,
  type,
  supplierName,
  supplierBalance,
  initialDueDate,
  lang,
  isSaving,
  onClose,
  onSubmit,
}: SupplierTransactionModalProps) {
  const t = translations[lang];
  const formId = useId();
  const commentId = useId();
  const customDateId = useId();
  const amountInputRef = useRef<HTMLInputElement>(null);

  const [amountRaw, setAmountRaw] = useState('');
  const [comment, setComment] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [amountError, setAmountError] = useState('');

  const isGoods = type === 'goods_received';
  const chips = isGoods ? t.supplierGoodsChips : t.supplierPaidChips;

  const quickDates = useMemo(
    () => [
      { key: '3d', label: t.dueDateIn3Days, value: addDaysDateString(3) },
      { key: '7d', label: t.dueDateInWeek, value: addDaysDateString(7) },
      { key: '14d', label: t.dueDateIn14Days, value: addDaysDateString(14) },
      { key: '1st', label: t.dueDateFirstOfMonth, value: nextFirstOfMonthDateString() },
    ],
    [t.dueDateFirstOfMonth, t.dueDateIn14Days, t.dueDateIn3Days, t.dueDateInWeek],
  );

  const minDate = useMemo(() => addDaysDateString(0), []);

  useEffect(() => {
    if (!open) return;
    setAmountRaw('');
    setComment('');
    setDueDate(type === 'goods_received' ? initialDueDate ?? '' : '');
    setAmountError('');
    const timer = window.setTimeout(() => amountInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, type, initialDueDate]);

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
    const rounded = Math.round(supplierBalance * 100) / 100;
    const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
    setAmountRaw(isWhole ? String(Math.round(rounded)) : rounded.toFixed(2).replace('.', ','));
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
    await onSubmit(parsed, comment.trim(), isGoods ? dueDate || null : null);
  };

  const isCustomDateSelected =
    Boolean(dueDate) && !quickDates.some((qd) => qd.value === dueDate);

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isGoods ? t.supplierModalGoodsTitle : t.supplierModalPaidTitle}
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
            !isGoods && supplierBalance > 0 ? (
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

              <label
                htmlFor={customDateId}
                className={`relative inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                  isCustomDateSelected
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isCustomDateSelected ? formatDueDateLabel(dueDate, lang) : t.dueDatePickCustom}
                </span>
                <input
                  id={customDateId}
                  type="date"
                  min={minDate}
                  value={dueDate}
                  onChange={(e) => {
                    triggerHapticImpact('light');
                    setDueDate(e.target.value);
                  }}
                  aria-label={t.dueDatePickCustom}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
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
