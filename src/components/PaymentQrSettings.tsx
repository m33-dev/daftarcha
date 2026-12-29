import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  CreditCard,
  ImagePlus,
  Loader2,
  Phone,
  QrCode,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { translations } from '../i18n/translations';
import {
  triggerHapticImpact,
  triggerHapticNotification,
  triggerHapticSelection,
} from '../lib/telegram';
import type { Language, PaymentBank, Shop, ShopPaymentSettings } from '../types';
import {
  PAYMENT_BANKS,
  compressQrImageFile,
  formatCardNumber,
  formatPaymentPhoneInput,
} from '../utils/paymentQr';

interface PaymentQrSettingsProps {
  shop: Shop;
  language: Language;
  isSaving: boolean;
  onSavePayment: (patch: Partial<ShopPaymentSettings>) => Promise<boolean>;
}

export function PaymentQrSettings({
  shop,
  language,
  isSaving,
  onSavePayment,
}: PaymentQrSettingsProps) {
  const t = translations[language];
  const phoneId = useId();
  const cardId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [bank, setBank] = useState<PaymentBank>(shop.payment_bank ?? 'alif');
  const [phone, setPhone] = useState<string>(shop.payment_phone ?? '');
  const [card, setCard] = useState<string>(shop.payment_card ?? '');
  const [qrImage, setQrImage] = useState<string | null>(shop.payment_qr_image ?? null);
  const [includeInReceipt, setIncludeInReceipt] = useState<boolean>(
    shop.include_payment_in_receipt ?? true,
  );
  const [isCompressing, setIsCompressing] = useState(false);
  const [qrError, setQrError] = useState('');

  useEffect(() => {
    setBank(shop.payment_bank ?? 'alif');
    setPhone(shop.payment_phone ?? '');
    setCard(shop.payment_card ?? '');
    setQrImage(shop.payment_qr_image ?? null);
    setIncludeInReceipt(shop.include_payment_in_receipt ?? true);
  }, [
    shop.payment_bank,
    shop.payment_phone,
    shop.payment_card,
    shop.payment_qr_image,
    shop.include_payment_in_receipt,
  ]);

  const hasUnsavedTextChanges =
    bank !== (shop.payment_bank ?? 'alif') ||
    phone.trim() !== (shop.payment_phone ?? '').trim() ||
    card.trim() !== (shop.payment_card ?? '').trim();

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setQrError('');
    setIsCompressing(true);
    try {
      const compressed = await compressQrImageFile(file, 400, 0.8);
      setQrImage(compressed);
      await onSavePayment({
        payment_bank: bank,
        payment_phone: phone.trim() || null,
        payment_card: card.trim() || null,
        payment_qr_image: compressed,
        include_payment_in_receipt: includeInReceipt,
      });
    } catch {
      setQrError(t.paymentQrError);
      triggerHapticNotification('error');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleRemoveQr = async () => {
    triggerHapticImpact('light');
    setQrError('');
    setQrImage(null);
    await onSavePayment({
      payment_qr_image: null,
    });
  };

  const handleToggleInclude = async () => {
    triggerHapticSelection();
    const next = !includeInReceipt;
    setIncludeInReceipt(next);
    await onSavePayment({
      include_payment_in_receipt: next,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSavePayment({
      payment_bank: bank,
      payment_phone: phone.trim() || null,
      payment_card: card.trim() || null,
      payment_qr_image: qrImage,
      include_payment_in_receipt: includeInReceipt,
    });
  };

  return (
    <section className="app-card rounded-3xl p-5">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          <QrCode className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">{t.paymentSectionTitle}</h2>
          <p className="text-xs text-[var(--text-muted)]">{t.paymentSectionHint}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {/* Bank / Wallet Chips */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.paymentBankLabel}
          </span>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_BANKS.map((bankId) => {
              const active = bank === bankId;
              return (
                <button
                  key={bankId}
                  type="button"
                  onClick={() => {
                    triggerHapticSelection();
                    setBank(bankId);
                  }}
                  aria-pressed={active}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-all active:scale-95 ${
                    active
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{t.paymentBankNames[bankId]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Transfer Phone (+992 mask) */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={phoneId}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            {t.paymentPhoneLabel}
          </label>
          <input
            id={phoneId}
            name="payment_phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            placeholder={t.paymentPhonePlaceholder}
            value={phone}
            onChange={(e) => setPhone(formatPaymentPhoneInput(e.target.value))}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/65"
          />
        </div>

        {/* Optional Card Number (4-digit groups) */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={cardId}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
          >
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            {t.paymentCardLabel}
          </label>
          <input
            id={cardId}
            name="payment_card"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={23}
            placeholder={t.paymentCardPlaceholder}
            value={card}
            onChange={(e) => setCard(formatCardNumber(e.target.value))}
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)] tabular-nums placeholder:text-[var(--text-muted)]/65"
          />
        </div>

        {/* QR Code Photo Uploader + Compressed Preview */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.paymentQrLabel}
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
            aria-label={t.paymentQrUploadBtn}
          />

          {qrImage ? (
            <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 p-3">
              {/* Always white background behind QR for crisp contrast */}
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/10 bg-white p-1.5 shadow-sm">
                <img
                  src={qrImage}
                  alt={t.paymentQrLabel}
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <button
                  type="button"
                  disabled={isCompressing || isSaving}
                  onClick={() => {
                    triggerHapticImpact('light');
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98] disabled:opacity-50"
                >
                  {isCompressing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{isCompressing ? t.paymentQrCompressing : t.paymentQrReplaceBtn}</span>
                </button>

                <button
                  type="button"
                  disabled={isCompressing || isSaving}
                  onClick={() => void handleRemoveQr()}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--danger-soft)] px-3 text-xs font-bold text-[var(--danger-ink)] transition-colors hover:brightness-95 active:scale-[0.98] disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.paymentQrRemoveBtn}</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={isCompressing || isSaving}
              onClick={() => {
                triggerHapticImpact('light');
                fileInputRef.current?.click();
              }}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)]/50 px-4 text-sm font-bold text-[var(--text)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]/50 hover:text-[var(--color-accent)] active:scale-[0.99] disabled:opacity-60"
            >
              {isCompressing ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              )}
              <span>{isCompressing ? t.paymentQrCompressing : t.paymentQrUploadBtn}</span>
            </button>
          )}

          <p className="text-[11px] leading-snug text-[var(--text-muted)]">{t.paymentQrHint}</p>

          {qrError && (
            <p role="alert" className="text-xs font-semibold text-[var(--danger-ink)]">
              {qrError}
            </p>
          )}
        </div>

        {/* Toggle: Include payment details & QR in receipt and reminders */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--text)]">{t.paymentIncludeToggleLabel}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
              {t.paymentIncludeToggleHint}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={includeInReceipt}
            aria-label={t.paymentIncludeToggleLabel}
            onClick={() => void handleToggleInclude()}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              includeInReceipt ? 'bg-[var(--color-accent)]' : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              className={`inline-block h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                includeInReceipt ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Save Details Button */}
        <button
          type="submit"
          disabled={isSaving || isCompressing || !hasUnsavedTextChanges}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-4 text-sm font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-45"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          <span>{isSaving ? t.saving : t.save}</span>
        </button>
      </form>
    </section>
  );
}
