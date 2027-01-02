import { useState } from 'react';
import { Check, Copy, Crown, MessageCircle, Send, Sparkles } from 'lucide-react';
import {
  BILLING_PRICES,
  BILLING_SUPPORT_TELEGRAM,
  BILLING_SUPPORT_WHATSAPP,
  BILLING_WALLETS,
  buildProPaymentMessage,
} from '../constants/billing';
import { translations } from '../i18n/translations';
import { openExternalUrl } from '../lib/telegram';
import type { Language, Shop } from '../types';
import { haptics } from '../utils/haptics';
import { getEffectivePlan, type PaywallFeatureReason } from '../utils/planLimits';
import { ModalSheet } from './ModalSheet';

interface SubscriptionModalProps {
  open: boolean;
  shop: Shop;
  language: Language;
  reason?: PaywallFeatureReason;
  onClose: () => void;
  onNotify: (message: string) => void;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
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

export function SubscriptionModal({
  open,
  shop,
  language,
  reason = 'general',
  onClose,
  onNotify,
}: SubscriptionModalProps) {
  const t = translations[language];
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [step, setStep] = useState<'compare' | 'payment'>('compare');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const effectivePlan = getEffectivePlan(shop);
  const priceSomoni =
    period === 'yearly' ? BILLING_PRICES.yearlySomoni : BILLING_PRICES.monthlySomoni;

  const handleClose = () => {
    setStep('compare');
    onClose();
  };

  const handleCopyWallet = async (id: string, phone: string) => {
    const ok = await copyText(phone);
    if (ok) {
      haptics.success();
      setCopiedId(id);
      onNotify(t.donateCopiedToast);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    }
  };

  const paymentMsg = buildProPaymentMessage({
    language,
    shopName: shop.name,
    shopId: shop.id,
    period,
  });

  const handleSendTelegram = () => {
    haptics.light();
    const sep = BILLING_SUPPORT_TELEGRAM.includes('?') ? '&' : '?';
    openExternalUrl(`${BILLING_SUPPORT_TELEGRAM}${sep}text=${encodeURIComponent(paymentMsg)}`);
  };

  const handleSendWhatsApp = () => {
    haptics.light();
    const sep = BILLING_SUPPORT_WHATSAPP.includes('?') ? '&' : '?';
    openExternalUrl(`${BILLING_SUPPORT_WHATSAPP}${sep}text=${encodeURIComponent(paymentMsg)}`);
  };

  return (
    <ModalSheet
      open={open}
      onClose={handleClose}
      title={step === 'payment' ? t.subscriptionPaymentTitle : t.subscriptionTitle}
      subtitle={step === 'compare' ? t.subscriptionSubtitle : undefined}
      closeLabel={t.close}
      footer={
        step === 'compare' ? (
          <button
            type="button"
            onClick={() => {
              haptics.medium();
              setStep('payment');
            }}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-5 text-base font-extrabold text-white shadow-md transition-transform active:scale-[0.98]"
          >
            <Crown className="h-5 w-5" aria-hidden="true" />
            <span>
              {t.subscriptionConnectBtn} • {priceSomoni} {t.currencyShort}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              haptics.light();
              setStep('compare');
            }}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-sm font-bold text-[var(--text)] active:scale-[0.98]"
          >
            {t.subscriptionBackToPlans}
          </button>
        )
      }
    >
      {step === 'compare' ? (
        <div className="space-y-4">
          {/* Contextual paywall reason banner */}
          {reason !== 'general' && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.paywallReasons[reason]}</span>
            </div>
          )}

          {/* Billing period toggle */}
          <div
            role="tablist"
            className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--surface-subtle)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={period === 'monthly'}
              onClick={() => {
                haptics.selection();
                setPeriod('monthly');
              }}
              className={`min-h-11 rounded-xl px-2.5 text-xs font-bold transition-all ${
                period === 'monthly'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {t.subscriptionPeriodMonth}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={period === 'yearly'}
              onClick={() => {
                haptics.selection();
                setPeriod('yearly');
              }}
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-all ${
                period === 'yearly'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <span>{t.subscriptionPeriodYear}</span>
              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                {t.subscriptionSaveBadge(BILLING_PRICES.yearlyDiscountPercent)}
              </span>
            </button>
          </div>

          {/* Comparison table */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border)]">
            <div className="grid grid-cols-[1.5fr_0.75fr_0.85fr] border-b border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
              <span>{t.subscriptionCompareFeature}</span>
              <span className="text-center">{t.planFreeName}</span>
              <span className="text-center text-amber-600 dark:text-amber-400">
                {t.planProName}
              </span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {t.subscriptionRows.map((row) => (
                <div
                  key={row.feature}
                  className="grid grid-cols-[1.5fr_0.75fr_0.85fr] items-center px-3 py-2.5 text-xs"
                >
                  <span className="pr-2 font-medium text-[var(--text)]">{row.feature}</span>
                  <span className="text-center text-[var(--text-muted)] tabular-nums">
                    {row.free}
                  </span>
                  <span className="text-center font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {row.pro}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {effectivePlan === 'pro' && (
            <p className="text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              ✓ {t.planBadgePro()}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            {t.subscriptionPaymentHint}
          </p>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center">
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              {period === 'yearly' ? t.subscriptionPeriodYear : t.subscriptionPeriodMonth}
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-[var(--text)]">
              {priceSomoni} {t.currencyShort}
            </p>
          </div>

          <div className="space-y-2">
            {BILLING_WALLETS.map((wallet) => {
              const isCopied = copiedId === wallet.id;
              return (
                <button
                  key={wallet.id}
                  type="button"
                  onClick={() => void handleCopyWallet(wallet.id, wallet.phone)}
                  className="flex w-full items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-left transition-transform active:scale-[0.98]"
                >
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {wallet.label}
                    </p>
                    <p className="text-sm font-extrabold tabular-nums text-[var(--text)]">
                      {wallet.phone}
                    </p>
                  </div>
                  {isCopied ? (
                    <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4 text-[var(--color-accent)]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1">
            <button
              type="button"
              onClick={handleSendTelegram}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{t.subscriptionSendTelegram}</span>
            </button>

            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t.subscriptionSendWhatsApp}</span>
            </button>
          </div>
        </div>
      )}
    </ModalSheet>
  );
}
