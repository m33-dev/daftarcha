import { useState } from 'react';
import { Check, Copy, CreditCard, Phone, QrCode } from 'lucide-react';
import { translations } from '../i18n/translations';
import { triggerHapticNotification } from '../lib/telegram';
import type { Language, Shop } from '../types';
import { formatCardNumber, normalizePaymentPhoneForDisplay } from '../utils/paymentQr';
import { ModalSheet } from './ModalSheet';

interface QuickQrModalProps {
  open: boolean;
  shop: Shop;
  lang: Language;
  onClose: () => void;
  onNotify: (message: string) => void;
}

async function copySafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function QuickQrModal({ open, shop, lang, onClose, onNotify }: QuickQrModalProps) {
  const t = translations[lang];
  const [copiedField, setCopiedField] = useState<'phone' | 'card' | null>(null);

  const bankName = shop.payment_bank ? t.paymentBankNames[shop.payment_bank] : null;
  const formattedPhone = normalizePaymentPhoneForDisplay(shop.payment_phone);
  const formattedCard = shop.payment_card ? formatCardNumber(shop.payment_card) : '';

  const handleCopy = async (value: string, field: 'phone' | 'card') => {
    const ok = await copySafe(value);
    if (ok) {
      triggerHapticNotification('success');
      setCopiedField(field);
      onNotify(t.quickQrCopiedToast);
      window.setTimeout(() => setCopiedField(null), 1600);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.quickQrModalTitle}
      closeLabel={t.close}
      variant="centered"
    >
      <div className="flex flex-col items-center gap-4">
        {/* Always bright white scanning surface — even in OLED Dark Mode */}
        <div className="flex w-full flex-col items-center rounded-3xl border border-black/10 bg-white px-5 py-6 text-center text-zinc-900 shadow-sm">
          {bankName && (
            <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 ring-1 ring-emerald-200">
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              {bankName}
            </span>
          )}

          <h3 className="text-lg font-extrabold tracking-tight text-zinc-950">{shop.name}</h3>

          {shop.payment_qr_image && (
            <div className="mt-4 flex w-full max-w-[260px] items-center justify-center rounded-2xl border-2 border-zinc-100 bg-white p-3 shadow-inner">
              <img
                src={shop.payment_qr_image}
                alt={`${t.quickQrModalTitle} — ${shop.name}`}
                className="aspect-square w-full max-w-[236px] object-contain"
              />
            </div>
          )}

          {formattedPhone && (
            <div className="mt-4 flex flex-col items-center">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                {t.paymentPhoneLabel}
              </span>
              <span className="mt-0.5 text-2xl font-extrabold tracking-tight text-zinc-950 tabular-nums">
                {formattedPhone}
              </span>
            </div>
          )}

          {formattedCard && (
            <div className="mt-2.5 flex flex-col items-center">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                {t.paymentCardShort}
              </span>
              <span className="mt-0.5 text-base font-bold tracking-wider text-zinc-800 tabular-nums">
                {formattedCard}
              </span>
            </div>
          )}

          {shop.payment_qr_image && (
            <p className="mt-3 max-w-[26ch] text-xs font-medium text-zinc-500">
              {t.quickQrScanHint}
            </p>
          )}
        </div>

        {/* Quick 1-tap Copy Buttons */}
        {(formattedPhone || formattedCard) && (
          <div
            className={`grid w-full gap-2 ${
              formattedPhone && formattedCard ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {formattedPhone && (
              <button
                type="button"
                onClick={() => void handleCopy(formattedPhone, 'phone')}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-[var(--color-accent)] px-3 text-xs font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] sm:text-sm"
              >
                {copiedField === 'phone' ? (
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{t.quickQrCopyPhoneBtn}</span>
              </button>
            )}

            {formattedCard && (
              <button
                type="button"
                onClick={() => void handleCopy(formattedCard, 'card')}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98] sm:text-sm"
              >
                {copiedField === 'card' ? (
                  <Check className="h-4 w-4 shrink-0 text-[var(--success-ink)]" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <Copy className="hidden h-3.5 w-3.5 sm:inline" aria-hidden="true" />
                <span>{t.quickQrCopyCardBtn}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
