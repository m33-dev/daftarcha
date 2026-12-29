import { useId, type RefObject } from 'react';
import { formatAmountNumber, translations } from '../i18n/translations';
import { triggerHapticImpact } from '../lib/telegram';
import type { Language } from '../types';
import {
  evaluateAmountExpression,
  evaluateLivePreview,
  formatCalcNumber,
  hasCalcOperator,
  sanitizeExpressionInput,
} from '../utils/calcExpression';

interface AmountInputWithCalcProps {
  inputRef?: RefObject<HTMLInputElement | null>;
  label: string;
  value: string;
  onChange: (next: string) => void;
  lang: Language;
  accentTone?: 'danger' | 'success' | 'accent';
  error?: string;
  placeholder?: string;
  autoFocus?: boolean;
  rightAction?: React.ReactNode;
}

const CALC_OPS: Array<{ label: string; insert: string }> = [
  { label: '+', insert: '+' },
  { label: '−', insert: '-' },
  { label: '×', insert: '×' },
  { label: '=', insert: '=' },
];

export function AmountInputWithCalc({
  inputRef,
  label,
  value,
  onChange,
  lang,
  accentTone = 'accent',
  error,
  placeholder = '0',
  autoFocus = true,
  rightAction,
}: AmountInputWithCalcProps) {
  const t = translations[lang];
  const inputId = useId();
  const errorId = useId();

  const showPreview = hasCalcOperator(value);
  const liveValue = showPreview ? evaluateLivePreview(value) : null;

  const focusBorder =
    error
      ? 'border-[var(--danger)]'
      : accentTone === 'danger'
        ? 'border-transparent focus-within:border-[var(--danger)]'
        : accentTone === 'success'
          ? 'border-transparent focus-within:border-[var(--success)]'
          : 'border-transparent focus-within:border-[var(--color-accent)]';

  const handleTextChange = (raw: string) => {
    const clean = sanitizeExpressionInput(raw).replace(/\*/g, '×').replace(/\//g, '÷');
    onChange(clean);
  };

  const handleOperatorClick = (op: string) => {
    triggerHapticImpact('light');

    if (op === '=') {
      const evaluated = evaluateAmountExpression(value);
      if (evaluated !== null && evaluated >= 0) {
        onChange(formatCalcNumber(evaluated));
      }
      inputRef?.current?.focus();
      return;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      inputRef?.current?.focus();
      return;
    }

    // Replace trailing operator instead of stacking two operators
    if (/[+\-−×*÷/]$/.test(trimmed)) {
      onChange(`${trimmed.slice(0, -1).trimEnd()} ${op} `);
    } else {
      onChange(`${trimmed} ${op} `);
    }
    inputRef?.current?.focus();
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold text-[var(--text)]">
          {label}
        </label>
        {rightAction}
      </div>

      <div
        className={`relative flex items-center rounded-2xl border-2 bg-[var(--surface-subtle)] px-4 transition-colors ${focusBorder}`}
      >
        <input
          ref={inputRef}
          id={inputId}
          name="amount_calc"
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          autoFocus={autoFocus}
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => handleTextChange(e.target.value)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`min-h-[64px] w-full bg-transparent text-center font-extrabold tracking-tight text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/40 focus:outline-none ${
            showPreview ? 'text-2xl' : 'text-4xl'
          }`}
        />

        {showPreview && liveValue !== null ? (
          <span className="ml-2 shrink-0 rounded-xl bg-[var(--color-accent-soft)] px-2.5 py-1 text-sm font-extrabold text-[var(--color-accent)] tabular-nums">
            {t.calcPreviewPrefix} {formatAmountNumber(liveValue)} {t.currencyShort}
          </span>
        ) : (
          <span className="ml-2 shrink-0 text-xl font-bold text-[var(--text-muted)]">
            {t.currencyShort}
          </span>
        )}
      </div>

      {/* Compact Calc Operator Bar */}
      <div className="grid grid-cols-4 gap-1.5">
        {CALC_OPS.map((op) => {
          const isEquals = op.insert === '=';
          return (
            <button
              key={op.label}
              type="button"
              onClick={() => handleOperatorClick(op.insert)}
              className={`inline-flex min-h-11 items-center justify-center rounded-xl text-lg font-bold transition-all active:scale-95 ${
                isEquals
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)] ring-1 ring-[var(--border)]'
                  : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              {op.label}
            </button>
          );
        })}
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-[var(--danger-ink)]">
          {error}
        </p>
      )}
    </div>
  );
}
