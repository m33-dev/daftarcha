import type { PaymentBank, Shop } from '../types';
import { formatTajikPhone, normalizeTajikPhone } from './whatsapp';

export const PAYMENT_BANKS: PaymentBank[] = [
  'alif',
  'dc',
  'eskhata',
  'korti_milli',
  'other',
];

export function isValidPaymentBank(value: unknown): value is PaymentBank {
  return (
    value === 'alif' ||
    value === 'dc' ||
    value === 'eskhata' ||
    value === 'korti_milli' ||
    value === 'other'
  );
}

/**
 * Formats a bank card number in groups of 4 digits (e.g. `5058 2701 4455 8899`).
 */
export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 19);
  if (!digits) return '';
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/**
 * Formats a Tajikistan payment transfer phone input smoothly as `+992 XX XXX-XX-XX`.
 */
export function formatPaymentPhoneInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return trimmed === '+' ? '+' : '';

  const normalized = digits.startsWith('992')
    ? digits.slice(0, 12)
    : digits.length <= 9
      ? `992${digits}`
      : digits.slice(0, 12);

  const local = normalized.startsWith('992') ? normalized.slice(3) : normalized;
  if (local.length === 0) return '+992';
  if (local.length <= 2) return `+992 ${local}`;
  if (local.length <= 5) return `+992 ${local.slice(0, 2)} ${local.slice(2)}`;
  if (local.length <= 7) {
    return `+992 ${local.slice(0, 2)} ${local.slice(2, 5)}-${local.slice(5)}`;
  }
  return `+992 ${local.slice(0, 2)} ${local.slice(2, 5)}-${local.slice(5, 7)}-${local.slice(7, 9)}`;
}

export function normalizePaymentPhoneForDisplay(phone: string | null | undefined): string {
  if (!phone || !phone.trim()) return '';
  const norm = normalizeTajikPhone(phone);
  if (/^992\d{9}$/.test(norm)) {
    return formatTajikPhone(norm);
  }
  return phone.trim();
}

export function hasShopPaymentInfo(shop: Shop | null | undefined): boolean {
  if (!shop) return false;
  return Boolean(
    (shop.payment_phone && shop.payment_phone.trim()) ||
      (shop.payment_card && shop.payment_card.trim()) ||
      (shop.payment_qr_image && shop.payment_qr_image.trim()),
  );
}

export function shouldIncludePaymentInReceipt(shop: Shop | null | undefined): boolean {
  if (!shop) return false;
  return (shop.include_payment_in_receipt ?? true) && hasShopPaymentInfo(shop);
}

/**
 * Loads an image data URL / URL via Promise so Canvas never renders blank frames.
 */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load QR image'));
    img.src = src;
  });
}

/**
 * Compresses an uploaded QR code photo client-side via hidden HTML5 Canvas:
 * - Scales down proportionally to max 400x400px
 * - Paints on solid white backdrop (preserves contrast for transparent PNG QRs)
 * - Outputs compact WebP/JPEG data URL (~15–45 KB) for instant offline storage
 */
export async function compressQrImageFile(
  file: File,
  maxSize = 400,
  quality = 0.8,
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (srcW <= 0 || srcH <= 0) {
      throw new Error('Invalid image dimensions');
    }

    const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer WebP when supported by browser, otherwise JPEG
    let dataUrl = canvas.toDataURL('image/webp', quality);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    // If still unexpectedly large (> 70 KB base64), step down quality once
    if (dataUrl.length > 72_000) {
      const format = dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
      dataUrl = canvas.toDataURL(format, 0.62);
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Generates a crisp lightweight Demo Mode QR PNG data URL (~3 KB)
 * so shopkeepers can preview the Quick QR cashier screen & receipt block right away.
 */
export function generateDemoQrDataUrl(): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const modules = 25;
    const quiet = 2;
    const cell = 10;
    const size = (modules + quiet * 2) * cell;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#111827';

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 7; c += 1) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          if (border || center) {
            ctx.fillRect((c0 + c + quiet) * cell, (r0 + r + quiet) * cell, cell, cell);
          }
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, modules - 7);
    drawFinder(modules - 7, 0);

    // Deterministic visual QR data matrix (demo preview)
    for (let r = 0; r < modules; r += 1) {
      for (let c = 0; c < modules; c += 1) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= modules - 8;
        const inBottomLeft = r >= modules - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;

        // Small alignment pattern near bottom-right
        if (r >= 16 && r <= 20 && c >= 16 && c <= 20) {
          const ab = r === 16 || r === 20 || c === 16 || c === 20 || (r === 18 && c === 18);
          if (ab) {
            ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
          }
          continue;
        }

        // Timing patterns
        if (r === 6 || c === 6) {
          if ((r + c) % 2 === 0) {
            ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
          }
          continue;
        }

        const hash = ((r * 37 + c * 17 + r * c * 7) ^ (r * 13 + c * 29)) & 7;
        if (hash === 0 || hash === 2 || hash === 5) {
          ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
        }
      }
    }

    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
