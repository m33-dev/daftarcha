import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { parseDecimalInput, translations } from '../i18n/translations';
import { triggerHapticNotification } from '../lib/telegram';
import type { CreateSupplierInput, Language, Supplier } from '../types';
import { formatTajikPhone, isValidTajikPhone, normalizeTajikPhone } from '../utils/whatsapp';
import { ModalSheet } from './ModalSheet';

interface AddSupplierModalProps {
  open: boolean;
  lang: Language;
  isSaving: boolean;
  supplier?: Supplier | null;
  onClose: () => void;
  onSubmit: (input: CreateSupplierInput) => Promise<void>;
}

export function AddSupplierModal({
  open,
  lang,
  isSaving,
  supplier,
  onClose,
  onSubmit,
}: AddSupplierModalProps) {
  const t = translations[lang];
  const isEditing = Boolean(supplier);

  const nameId = useId();
  const nameErrId = useId();
  const phoneId = useId();
  const phoneHintId = useId();
  const phoneErrId = useId();
  const notesId = useId();
  const debtId = useId();
  const debtErrId = useId();

  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const debtRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [initialDebt, setInitialDebt] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string; debt?: string }>({});

  useEffect(() => {
    if (!open) return;
    if (supplier) {
      setName(supplier.name);
      setPhone(supplier.phone ? formatTajikPhone(supplier.phone) : '');
      setNotes(supplier.notes);
      setInitialDebt('');
    } else {
      setName('');
      setPhone('');
      setNotes('');
      setInitialDebt('');
    }
    setErrors({});
    const timer = window.setTimeout(() => nameRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, supplier]);

  const validatePhoneField = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (!isValidTajikPhone(trimmed)) return t.customerPhoneError;
    return undefined;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; phone?: string; debt?: string } = {};

    if (!name.trim()) nextErrors.name = t.supplierNameError;
    const phoneErr = validatePhoneField(phone);
    if (phoneErr) nextErrors.phone = phoneErr;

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
      else if (nextErrors.debt) debtRef.current?.focus();
      return;
    }

    await onSubmit({
      name: name.trim(),
      phone: phone.trim() ? normalizeTajikPhone(phone) : '',
      notes: notes.trim(),
      initialDebt: parsedDebt > 0 ? parsedDebt : undefined,
    });
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={isEditing ? t.editSupplierTitle : t.addSupplierTitle}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={nameId} className="text-sm font-semibold text-[var(--text)]">
            {t.supplierNameLabel}{' '}
            <span className="text-[var(--danger-ink)]" aria-hidden="true">
              *
            </span>
          </label>
          <input
            ref={nameRef}
            id={nameId}
            name="supplier_name"
            type="text"
            enterKeyHint="next"
            required
            maxLength={80}
            placeholder={t.supplierNamePlaceholder}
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
            name="supplier_phone"
            type="tel"
            inputMode="tel"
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
          <label htmlFor={notesId} className="text-sm font-semibold text-[var(--text)]">
            {t.customerNotesLabel}
          </label>
          <input
            id={notesId}
            name="supplier_notes"
            type="text"
            enterKeyHint={isEditing ? 'done' : 'next'}
            maxLength={140}
            placeholder={t.supplierNotesPlaceholder}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
          />
        </div>

        {!isEditing && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={debtId} className="text-sm font-semibold text-[var(--text)]">
              {t.supplierInitialDebtLabel}
            </label>
            <div className="relative flex items-center">
              <input
                ref={debtRef}
                id={debtId}
                name="supplier_initial_debt"
                type="text"
                inputMode="decimal"
                enterKeyHint="done"
                placeholder="0"
                value={initialDebt}
                onChange={(e) => {
                  setInitialDebt(e.target.value.replace(/[^\d.,]/g, ''));
                  if (errors.debt) setErrors((prev) => ({ ...prev, debt: undefined }));
                }}
                aria-invalid={errors.debt ? 'true' : undefined}
                aria-describedby={errors.debt ? debtErrId : undefined}
                className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-3.5 pr-10 text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/70"
              />
              <span className="pointer-events-none absolute right-3.5 text-sm font-bold text-[var(--text-muted)]">
                {t.currencyShort}
              </span>
            </div>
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
