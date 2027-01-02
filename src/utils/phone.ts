export const PHONE_AUTH_EMAIL_DOMAIN = '@phone.daftarcha.app';

/**
 * Extract up to 9 local Tajik digits (after stripping optional leading 992 / +992).
 */
export function extractTajikLocalDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('992') && digits.length > 9) {
    digits = digits.slice(3);
  } else if (digits.startsWith('992') && digits.length === 9) {
    // Keep as-is only if user actually started typing 992... without prefix
  }
  return digits.slice(0, 9);
}

/**
 * Format local 9 digits as `XX XXX-XX-XX` for input next to static `+992` prefix.
 */
export function formatTajikLocalPhoneInput(raw: string): string {
  const d = extractTajikLocalDigits(raw);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)} ${d.slice(2)}`;
  if (d.length <= 7) return `${d.slice(0, 2)} ${d.slice(2, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 2)} ${d.slice(2, 5)}-${d.slice(5, 7)}-${d.slice(7, 9)}`;
}

/**
 * Normalize to `992XXXXXXXXX` (12 digits) or return null if incomplete/invalid.
 */
export function normalizeTajikPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 9) {
    digits = `992${digits}`;
  }
  if (!/^992\d{9}$/.test(digits)) {
    return null;
  }
  return digits;
}

/**
 * Format normalized or raw Tajik phone for display: `+992 XX XXX-XX-XX`.
 */
export function formatTajikPhoneDisplay(raw: string): string {
  const norm = normalizeTajikPhone(raw);
  if (!norm) return raw;
  const local = norm.slice(3);
  return `+992 ${local.slice(0, 2)} ${local.slice(2, 5)}-${local.slice(5, 7)}-${local.slice(7, 9)}`;
}

/**
 * Map a Tajik phone number to its technical Supabase Auth email.
 */
export function phoneToAuthEmail(raw: string): string | null {
  const norm = normalizeTajikPhone(raw);
  if (!norm) return null;
  return `${norm}${PHONE_AUTH_EMAIL_DOMAIN}`;
}

export function isPhoneAuthEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith(PHONE_AUTH_EMAIL_DOMAIN);
}

export function phoneFromAuthEmail(email: string | null | undefined): string | null {
  if (!isPhoneAuthEmail(email) || !email) return null;
  const localPart = email.slice(0, -PHONE_AUTH_EMAIL_DOMAIN.length);
  return normalizeTajikPhone(localPart);
}
