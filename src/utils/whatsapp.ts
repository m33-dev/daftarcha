import { formatAmountNumber, translations } from '../i18n/translations';
import type { Language, ShoppingItem } from '../types';

/**
 * Normalizes Tajikistan phone numbers into `992XXXXXXXXX` format.
 * Returns empty string if input has no digits.
 */
export function normalizeTajikPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  const stripped = digits.startsWith('00') ? digits.slice(2) : digits;

  if (stripped.startsWith('992') && stripped.length === 12) {
    return stripped;
  }
  if (stripped.length === 9) {
    return `992${stripped}`;
  }
  if (stripped.startsWith('0') && stripped.length === 10) {
    return `992${stripped.slice(1)}`;
  }
  if (stripped.startsWith('8') && stripped.length === 10) {
    return `992${stripped.slice(1)}`;
  }
  return stripped;
}

export function isValidTajikPhone(phone: string): boolean {
  const normalized = normalizeTajikPhone(phone);
  return /^992\d{9}$/.test(normalized);
}

/**
 * Formats a normalized Tajikistan phone as `+992 90 123-45-67`.
 */
export function formatTajikPhone(phone: string): string {
  const normalized = normalizeTajikPhone(phone);
  if (!normalized) return '';
  if (!/^992\d{9}$/.test(normalized)) {
    return phone.trim();
  }
  const op = normalized.slice(3, 5);
  const p1 = normalized.slice(5, 8);
  const p2 = normalized.slice(8, 10);
  const p3 = normalized.slice(10, 12);
  return `+992 ${op} ${p1}-${p2}-${p3}`;
}

/**
 * Formats a phone for Excel/CSV without a leading `+` to avoid formula parsing.
 */
export function formatTajikPhonePlain(phone: string): string {
  const normalized = normalizeTajikPhone(phone);
  if (!normalized) return '';
  if (!/^992\d{9}$/.test(normalized)) {
    return phone.trim();
  }
  const op = normalized.slice(3, 5);
  const p1 = normalized.slice(5, 8);
  const p2 = normalized.slice(8, 10);
  const p3 = normalized.slice(10, 12);
  return `992 ${op} ${p1}-${p2}-${p3}`;
}

export function formatTelHref(phone: string): string {
  const normalized = normalizeTajikPhone(phone);
  return normalized ? `tel:+${normalized}` : '';
}

export interface ReminderTextParams {
  customerName: string;
  shopName: string;
  amount: number;
  lang: Language;
}

export function buildReminderText({
  customerName,
  shopName,
  amount,
  lang,
}: ReminderTextParams): string {
  const t = translations[lang];
  const rounded = Math.round(amount * 100) / 100;
  if (rounded <= 0) {
    return t.reminderZeroTemplate(customerName, shopName);
  }
  const formattedAmount = formatAmountNumber(rounded);
  return t.reminderDebtTemplate(customerName, shopName, formattedAmount);
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const normalized = normalizeTajikPhone(phone);
  const encodedText = encodeURIComponent(text);
  if (/^992\d{9}$/.test(normalized)) {
    return `https://wa.me/${normalized}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

export function buildTelegramShareUrl(text: string): string {
  return `https://t.me/share/url?url=&text=${encodeURIComponent(text)}`;
}

export function buildShoppingListText(
  items: ShoppingItem[],
  shopName: string,
  lang: Language,
): string {
  const pending = items.filter((item) => !item.is_bought);
  if (pending.length === 0) return '';
  const header = translations[lang].shoppingWhatsAppHeader(shopName);
  const lines = pending.map((item, idx) => {
    const qty = item.quantity.trim();
    return qty ? `${idx + 1}. ${item.item_name} — ${qty}` : `${idx + 1}. ${item.item_name}`;
  });
  return `${header}\n${lines.join('\n')}`;
}

export function buildShoppingListWhatsAppUrl(
  items: ShoppingItem[],
  shopName: string,
  lang: Language,
): string {
  const text = buildShoppingListText(items, shopName, lang);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
