import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { parseDecimalInput, translations } from '../i18n/translations';
import { triggerHapticNotification } from '../lib/telegram';
import type { CreateCustomerInput, Customer, Language } from '../types';
import { formatTajikPhone, isValidTajikPhone, normalizeTajikPhone } from '../utils/whatsapp';
import { ModalSheet } from './ModalSheet';

interface AddCustomerModalProps {
  open: boolean;
  lang: Language;
  isSaving: boolean;
  customer?: Customer | null;
  onClose: () => void;
  onSubmit: (input: CreateCustomerInput) => Promise<void>;
}

export function AddCustomerModal({
  open,
  lang,
  isSaving,
  customer,
  onClose,
  onSubmit,
}: AddCustomerModalProps) {
  const t = translations[lang];
  const isEditing = Boolean(customer);

  const nameId = useId();
  const nameErrId = useId();
  const phoneId = useId();
  const phoneHintId = useId();
  const phoneErrId = useId();
  const notesId = useId();
  const limitId = useId();
  const limitHintId = useId();
  const limitErrId = useId();
  const debtId = useId();
  const debtHintId = useId();
  const debtErrId = useId();

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const limitRef = useRef<HTMLInputElement>(null);
  const debtRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [initialDebt, setInitialDebt] = useState('');
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    limit?: string;
    debt?: string;
  }>({});

  useEffect(() => {
    if (!open) return;
    if (customer) {
      setName(customer.name);
      setPhone(customer.phone ? formatTajikPhone(customer.phone) : '');
      setNotes(customer.notes);
      setCreditLimit(customer.credit_limit !== null ? String(customer.credit_limit) : '');
      setInitialDebt('');
    } else {
      setName('');
      setPhone('');
      setNotes('');
      setCreditLimit('');
      setInitialDebt('');
    }
    setErrors({});
    const timer = window.setTimeout(() => nameRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, customer]);

  const validatePhoneField = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (!isValidTajikPhone(trimmed)) return t.customerPhoneError;
    return undefined;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; phone?: string; limit?: string; debt?: string } = {};

    if (!name.trim()) {
      nextErrors.name = t.customerNameError;
    }
    const phoneErr = validatePhoneField(phone);
    if (phoneErr) {
      nextErrors.phone = phoneErr;
    }

    let parsedLimit: number | null = null;
    if (creditLimit.trim()) {
      const val = parseDecimalInput(creditLimit);
      if (!Number.isFinite(val) || val <= 0) {
        nextErrors.limit = t.customerCreditLimitError;
      } else {
        parsedLimit = val;
      }
    }

    let parsedDebt = 0;
    if (!isEditing && initialDebt.trim()) {
      const val = parseDecimalInput(initialDebt);
      if (!Number.isFinite(val) || val < 0) {
        nextErrors.debt = t.customerInitialDebtError;
      } else {
        parsedDebt = val;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      triggerHapticNotification('error');
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.phone) phoneRef.current?.focus();
      else if (nextErrors.limit) limitRef.current?.focus();
      else if (nextErrors.debt) debtRef.current?.focus();
      return;
    }

    await onSubmit({
      name: name.trim(),
      phone: phone.trim() ? normalizeTajikPhone(phone) : '',
      notes: notes.trim(),
      credit_limit: parsedLimit,
      initialDebt: parsedDebt > 0 ? parsedDebt : undefined,
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isEditing ? t.editCustomerTitle : t.addCustomerTitle}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={nameId} className="text-sm font-semibold text-[var(--text)]">
            {t.customerNameLabel}{' '}
            <span className="text-[var(--danger-ink)]" aria-hidden="true">
              *
            </span>
          </label>
          <input
            ref={nameRef}
            id={nameId}
            name="customer_name"
            type="text"
            autoComplete="name"
            enterKeyHint="next"
            required
            maxLength={80}
            placeholder={t.customerNamePlaceholder}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            aria-invalid={errors.name ? 'true' : undefined}
            aria-describedby={errors.name ? nameErrId : undefined}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
          />
          {errors.name && (
            <p id={nameErrId} role="alert" className="text-sm font-medium text-[var(--danger-ink)]">
              {errors.name}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={phoneId} className="text-sm font-semibold text-[var(--text)]">
            {t.customerPhoneLabel}
          </label>
          <input
            ref={phoneRef}
            id={phoneId}
            name="customer_phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="next"
            placeholder={t.customerPhonePlaceholder}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
            }}
            onBlur={() => {
              if (!phone.trim()) return;
              const err = validatePhoneField(phone);
              setErrors((prev) => ({ ...prev, phone: err }));
              if (!err) setPhone(formatTajikPhone(phone));
            }}
            aria-invalid={errors.phone ? 'true' : undefined}
            aria-describedby={errors.phone ? `${phoneHintId} ${phoneErrId}` : phoneHintId}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/70"
          />
          <span id={phoneHintId} className="text-xs text-[var(--text-muted)]">
            {t.customerPhoneHint}
          </span>
          {errors.phone && (
            <p id={phoneErrId} role="alert" className="text-sm font-medium text-[var(--danger-ink)]">
              {errors.phone}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={limitId} className="text-sm font-semibold text-[var(--text)]">
            {t.customerCreditLimitLabel}
          </label>
          <div className="relative flex items-center">
            <input
              ref={limitRef}
              id={limitId}
              name="credit_limit"
              type="text"
              inputMode="decimal"
              enterKeyHint="next"
              placeholder={t.customerCreditLimitPlaceholder}
              value={creditLimit}
              onChange={(e) => {
                setCreditLimit(e.target.value.replace(/[^\d.,]/g, ''));
                if (errors.limit) setErrors((prev) => ({ ...prev, limit: undefined }));
              }}
              aria-invalid={errors.limit ? 'true' : undefined}
              aria-describedby={errors.limit ? `${limitHintId} ${limitErrId}` : limitHintId}
              className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-3.5 pr-10 text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/70"
            />
            <span className="pointer-events-none absolute right-3.5 text-sm font-bold text-[var(--text-muted)]">
              {t.currencyShort}
            </span>
          </div>
          <span id={limitHintId} className="text-xs text-[var(--text-muted)]">
            {t.customerCreditLimitHint}
          </span>
          {errors.limit && (
            <p id={limitErrId} role="alert" className="text-sm font-medium text-[var(--danger-ink)]">
              {errors.limit}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={notesId} className="text-sm font-semibold text-[var(--text)]">
            {t.customerNotesLabel}
          </label>
          <input
            id={notesId}
            name="customer_notes"
            type="text"
            enterKeyHint={isEditing ? 'done' : 'next'}
            maxLength={140}
            placeholder={t.customerNotesPlaceholder}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
          />
        </div>

        {!isEditing && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={debtId} className="text-sm font-semibold text-[var(--text)]">
              {t.customerInitialDebtLabel}
            </label>
            <div className="relative flex items-center">
              <input
                ref={debtRef}
                id={debtId}
                name="initial_debt"
                type="text"
                inputMode="decimal"
                enterKeyHint="done"
                placeholder={t.customerInitialDebtPlaceholder}
                value={initialDebt}
                onChange={(e) => {
                  setInitialDebt(e.target.value.replace(/[^\d.,]/g, ''));
                  if (errors.debt) setErrors((prev) => ({ ...prev, debt: undefined }));
                }}
                aria-invalid={errors.debt ? 'true' : undefined}
                aria-describedby={errors.debt ? `${debtHintId} ${debtErrId}` : debtHintId}
                className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-3.5 pr-10 text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/70"
              />
              <span className="pointer-events-none absolute right-3.5 text-sm font-bold text-[var(--text-muted)]">
                {t.currencyShort}
              </span>
            </div>
            <span id={debtHintId} className="text-xs text-[var(--text-muted)]">
              {t.customerInitialDebtHint}
            </span>
            {errors.debt && (
              <p id={debtErrId} role="alert" className="text-sm font-medium text-[var(--danger-ink)]">
                {errors.debt}
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="mt-1 inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-base font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-60"
        >
          <Check className="h-5 w-5" aria-hidden="true" />
          {isSaving ? t.saving : t.save}
        </button>
      </form>
    </ModalSheet>
  );
}
