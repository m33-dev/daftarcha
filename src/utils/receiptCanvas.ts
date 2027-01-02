import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import type { Customer, Language, Shop, Transaction } from '../types';
import { getPlanLimits } from './planLimits';
import {
  formatCardNumber,
  loadImageElement,
  normalizePaymentPhoneForDisplay,
  shouldIncludePaymentInReceipt,
} from './paymentQr';
import { formatTajikPhone } from './whatsapp';

export interface ReceiptCanvasParams {
  shop: Shop;
  customer: Customer;
  transactions: Transaction[];
  lang: Language;
  accentColor?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * Draws a crisp 2x Retina branded receipt onto an HTMLCanvasElement.
 * Preloads payment QR image via Promise before rendering so it never draws blank.
 */
export async function renderReceiptToCanvas(
  canvas: HTMLCanvasElement,
  params: ReceiptCanvasParams,
): Promise<void> {
  const { shop, customer, transactions, lang } = params;
  const shopName = shop.name;
  const t = translations[lang];
  const recentTxs = transactions.slice(0, 5);

  const accent =
    params.accentColor ||
    (typeof window !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim()
      : '') ||
    '#0F766E';

  const hasDebt = customer.balance > 0;
  const showPayment = hasDebt && shouldIncludePaymentInReceipt(shop);
  const paymentPhone = showPayment ? normalizePaymentPhoneForDisplay(shop.payment_phone) : '';
  const paymentCard =
    showPayment && shop.payment_card ? formatCardNumber(shop.payment_card) : '';
  const paymentBankLabel =
    showPayment && shop.payment_bank ? t.paymentBankNames[shop.payment_bank] : '';

  let qrImg: HTMLImageElement | null = null;
  if (showPayment && shop.payment_qr_image) {
    try {
      qrImg = await loadImageElement(shop.payment_qr_image);
    } catch {
      qrImg = null;
    }
  }

  const shouldRenderPaymentBlock =
    showPayment && Boolean(qrImg || paymentPhone || paymentCard);
  const showWatermark = getPlanLimits(shop).receiptWatermark;

  const dpr = 2;
  const logicalW = 380;
  const rowHeight = 44;
  const opsSectionHeight = recentTxs.length > 0 ? 40 + recentTxs.length * rowHeight : 58;
  const phoneExtraHeight = customer.phone ? 17 : 0;
  const paymentBlockHeight = shouldRenderPaymentBlock
    ? qrImg
      ? 136
      : paymentCard && paymentPhone
        ? 96
        : 76
    : 0;
  const watermarkExtraHeight = showWatermark ? 16 : 0;
  const logicalH =
    304 + phoneExtraHeight + opsSectionHeight + paymentBlockHeight + watermarkExtraHeight;

  canvas.width = logicalW * dpr;
  canvas.height = logicalH * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  const fontStack =
    "-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, 'Segoe UI', Roboto, Arial, sans-serif";

  // Soft outer backdrop
  ctx.fillStyle = '#EAECEF';
  ctx.fillRect(0, 0, logicalW, logicalH);

  // Main white receipt card with soft shadow
  const pad = 16;
  const cardX = pad;
  const cardY = pad;
  const cardW = logicalW - pad * 2;
  const cardH = logicalH - pad * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Clip inner card for top accent ribbon
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(cardX, cardY, cardW, 10);
  ctx.restore();

  const innerX = cardX + 20;
  const innerRight = cardX + cardW - 20;
  const innerW = cardW - 40;
  let y = cardY + 34;

  // Badge: РАСИД / ЧЕК
  ctx.font = `700 11px ${fontStack}`;
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.fillText(t.receiptTitleBanner, innerX, y);

  // Current timestamp on right
  ctx.font = `500 11px ${fontStack}`;
  ctx.fillStyle = '#6B7280';
  ctx.textAlign = 'right';
  ctx.fillText(formatDateTime(new Date().toISOString(), lang), innerRight, y);

  // Shop name
  y += 24;
  ctx.font = `800 20px ${fontStack}`;
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'left';
  ctx.fillText(truncateText(ctx, shopName, innerW), innerX, y);

  // Dashed divider
  y += 18;
  ctx.save();
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerRight, y);
  ctx.stroke();
  ctx.restore();

  // Customer info block
  y += 22;
  ctx.font = `600 11px ${fontStack}`;
  ctx.fillStyle = '#6B7280';
  ctx.textAlign = 'left';
  ctx.fillText(t.receiptCustomerLabel.toUpperCase(), innerX, y);

  y += 20;
  ctx.font = `700 16px ${fontStack}`;
  ctx.fillStyle = '#111827';
  ctx.fillText(truncateText(ctx, customer.name, innerW), innerX, y);

  if (customer.phone) {
    y += 17;
    ctx.font = `500 12px ${fontStack}`;
    ctx.fillStyle = '#6B7280';
    ctx.fillText(formatTajikPhone(customer.phone), innerX, y);
  }

  // Highlight Balance Box
  y += 16;
  const boxH = 74;
  drawRoundedRect(ctx, innerX, y, innerW, boxH, 14);
  ctx.fillStyle = hasDebt ? '#FEF2F2' : '#ECFDF3';
  ctx.fill();

  ctx.font = `600 11px ${fontStack}`;
  ctx.fillStyle = hasDebt ? '#991B1B' : '#166534';
  ctx.textAlign = 'center';
  ctx.fillText(t.receiptBalanceLabel.toUpperCase(), innerX + innerW / 2, y + 23);

  ctx.font = `800 28px ${fontStack}`;
  ctx.fillStyle = hasDebt ? '#DC2626' : '#15803D';
  ctx.fillText(formatSomoni(Math.abs(customer.balance), lang), innerX + innerW / 2, y + 57);

  y += boxH + 24;

  // Last 5 operations section
  ctx.font = `700 12px ${fontStack}`;
  ctx.fillStyle = '#374151';
  ctx.textAlign = 'left';
  ctx.fillText(t.receiptLastOpsTitle, innerX, y);

  y += 12;
  ctx.strokeStyle = '#F3F4F6';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerRight, y);
  ctx.stroke();

  if (recentTxs.length === 0) {
    y += 26;
    ctx.font = `500 12px ${fontStack}`;
    ctx.fillStyle = '#9CA3AF';
    ctx.textAlign = 'center';
    ctx.fillText(t.receiptNoOps, innerX + innerW / 2, y);
    y += 18;
  } else {
    recentTxs.forEach((tx, idx) => {
      const isDebt = tx.type === 'debt';
      const rowTop = y + idx * rowHeight;

      const itemsSummary =
        tx.items && tx.items.length > 0
          ? tx.items.map((i) => `${i.name} ×${i.qty}`).join(', ')
          : '';
      const baseLabel =
        itemsSummary || tx.comment || (isDebt ? t.txDefaultDebtComment : t.txDefaultPaymentComment);
      const label =
        tx.discount_amount && tx.discount_amount > 0
          ? `${baseLabel} (−${formatSomoni(tx.discount_amount, lang)})`
          : baseLabel;
      const amountStr = `${isDebt ? '+' : '−'}${formatSomoni(tx.amount, lang)}`;

      ctx.font = `700 13px ${fontStack}`;
      const amtWidth = ctx.measureText(amountStr).width;

      ctx.font = `600 13px ${fontStack}`;
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'left';
      ctx.fillText(truncateText(ctx, label, innerW - amtWidth - 14), innerX, rowTop + 18);

      ctx.font = `500 11px ${fontStack}`;
      ctx.fillStyle = '#6B7280';
      ctx.fillText(formatDateTime(tx.created_at, lang), innerX, rowTop + 34);

      ctx.font = `700 13px ${fontStack}`;
      ctx.fillStyle = isDebt ? '#DC2626' : '#15803D';
      ctx.textAlign = 'right';
      ctx.fillText(amountStr, innerRight, rowTop + 24);

      if (idx < recentTxs.length - 1) {
        ctx.strokeStyle = '#F3F4F6';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, rowTop + rowHeight);
        ctx.lineTo(innerRight, rowTop + rowHeight);
        ctx.stroke();
      }
    });
    y += recentTxs.length * rowHeight + 10;
  }

  // Optional Payment Transfer Details & QR Block (only when customer owes money)
  if (shouldRenderPaymentBlock) {
    y += 6;
    ctx.save();
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(innerX, y);
    ctx.lineTo(innerRight, y);
    ctx.stroke();
    ctx.restore();

    y += 14;
    const payCardH = qrImg ? 108 : paymentCard && paymentPhone ? 68 : 48;
    drawRoundedRect(ctx, innerX, y, innerW, payCardH, 14);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.stroke();

    const qrBoxSize = 86;
    const textLeft = innerX + 12;
    const textMaxW = qrImg ? innerW - qrBoxSize - 30 : innerW - 24;

    let py = y + 19;
    ctx.font = `700 10px ${fontStack}`;
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.fillText(t.paymentReceiptSectionTitle.toUpperCase(), textLeft, py);

    if (paymentBankLabel) {
      py += 18;
      ctx.font = `700 13px ${fontStack}`;
      ctx.fillStyle = '#111827';
      ctx.fillText(truncateText(ctx, paymentBankLabel, textMaxW), textLeft, py);
    }

    if (paymentPhone) {
      py += 20;
      ctx.font = `800 14.5px ${fontStack}`;
      ctx.fillStyle = '#0F172A';
      ctx.fillText(truncateText(ctx, paymentPhone, textMaxW), textLeft, py);
    }

    if (paymentCard) {
      py += 17;
      ctx.font = `600 11px ${fontStack}`;
      ctx.fillStyle = '#475569';
      ctx.fillText(
        truncateText(ctx, `${t.paymentCardShort}: ${paymentCard}`, textMaxW),
        textLeft,
        py,
      );
    }

    if (qrImg) {
      const qrX = innerRight - qrBoxSize - 10;
      const qrY = y + Math.round((payCardH - qrBoxSize) / 2);

      // Pure white rounded frame around QR for reliable camera scanning
      ctx.save();
      drawRoundedRect(ctx, qrX, qrY, qrBoxSize, qrBoxSize, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Clip inside rounded frame with small quiet padding
      const inset = 5;
      const drawArea = qrBoxSize - inset * 2;
      drawRoundedRect(ctx, qrX + inset, qrY + inset, drawArea, drawArea, 6);
      ctx.clip();

      const imgW = qrImg.naturalWidth || qrImg.width;
      const imgH = qrImg.naturalHeight || qrImg.height;
      const ratio = Math.min(drawArea / imgW, drawArea / imgH);
      const dw = imgW * ratio;
      const dh = imgH * ratio;
      const dx = qrX + inset + (drawArea - dw) / 2;
      const dy = qrY + inset + (drawArea - dh) / 2;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(qrImg, dx, dy, dw, dh);
      ctx.restore();
    }
  }

  // Footer divider & polite signature
  const footerY = cardY + cardH - (showWatermark ? 48 : 36);
  ctx.save();
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 14);
  ctx.lineTo(innerRight, footerY - 14);
  ctx.stroke();
  ctx.restore();

  ctx.font = `600 12px ${fontStack}`;
  ctx.fillStyle = '#4B5563';
  ctx.textAlign = 'center';
  ctx.fillText(t.receiptFooterThanks, innerX + innerW / 2, footerY + 10);

  if (showWatermark) {
    ctx.font = `500 10px ${fontStack}`;
    ctx.fillStyle = '#9CA3AF';
    ctx.fillText(t.receiptCreatedInDaftarcha, innerX + innerW / 2, footerY + 26);
  }

  ctx.restore();
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
  });
}
