import { DONATE_WALLETS, SUPPORT_TELEGRAM_URL, SUPPORT_WHATSAPP_URL } from './donate';

export interface BillingWallet {
  id: 'alif' | 'dc' | 'eskhata';
  label: string;
  phone: string;
  badgeColor: string;
}

export const BILLING_PRICES = {
  monthlySomoni: 39,
  yearlySomoni: 320,
  yearlyDiscountPercent: 30,
  trialDays: 14,
} as const;

export const BILLING_WALLETS: BillingWallet[] = DONATE_WALLETS.map((w) => ({ ...w }));

export const BILLING_SUPPORT_TELEGRAM = SUPPORT_TELEGRAM_URL;
export const BILLING_SUPPORT_WHATSAPP = SUPPORT_WHATSAPP_URL;

export function buildProPaymentMessage(params: {
  language: 'tg' | 'ru';
  shopName: string;
  shopId: string;
  period: 'monthly' | 'yearly';
}): string {
  const { language, shopName, shopId, period } = params;
  const priceLabel =
    period === 'yearly'
      ? `${BILLING_PRICES.yearlySomoni} с. (${language === 'tg' ? 'солона' : 'год'})`
      : `${BILLING_PRICES.monthlySomoni} с. (${language === 'tg' ? 'моҳона' : 'месяц'})`;

  if (language === 'tg') {
    return `Салом! Ман тарофаи Pro (${priceLabel})-ро барои мағозаи «${shopName}» пардохт кардам.\nID: ${shopId}`;
  }
  return `Здравствуйте! Оплатил тариф Pro (${priceLabel}) для магазина «${shopName}».\nID: ${shopId}`;
}
