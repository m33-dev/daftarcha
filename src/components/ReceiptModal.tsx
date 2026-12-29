import { useEffect, useRef, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { translations } from '../i18n/translations';
import { triggerHapticNotification } from '../lib/telegram';
import type { Customer, Language, Shop, Transaction } from '../types';
import { canvasToPngBlob, renderReceiptToCanvas } from '../utils/receiptCanvas';
import { ModalSheet } from './ModalSheet';

interface ReceiptModalProps {
  open: boolean;
  shop: Shop;
  customer: Customer;
  transactions: Transaction[];
  lang: Language;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function ReceiptModal({
  open,
  shop,
  customer,
  transactions,
  lang,
  onClose,
  onNotify,
}: ReceiptModalProps) {
  const t = translations[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isRendering, setIsRendering] = useState(false);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    setIsRendering(true);
    void renderReceiptToCanvas(canvas, {
      shop,
      customer,
      transactions,
      lang,
    }).finally(() => {
      if (!cancelled) setIsRendering(false);
    });

    return () => {
      cancelled = true;
    };
  }, [open, shop, customer, transactions, lang]);

  const buildFilename = () => {
    const slug = customer.name
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^a-zа-яёӣқғҳҷӯ0-9-]/gi, '')
      .slice(0, 24);
    const stamp = new Date().toISOString().slice(0, 10);
    return `daftarcha-receipt-${slug || 'client'}-${stamp}.png`;
  };

  const triggerDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildFilename();
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    triggerHapticNotification('success');
    onNotify(t.receiptDownloadedToast);
  };

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isBusy || isRendering) return;
    setIsBusy(true);
    try {
      const blob = await canvasToPngBlob(canvas);
      if (blob) triggerDownload(blob);
    } finally {
      setIsBusy(false);
    }
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || isBusy || isRendering) return;
    setIsBusy(true);
    try {
      const blob = await canvasToPngBlob(canvas);
      if (!blob) return;

      const file = new File([blob], buildFilename(), { type: 'image/png' });
      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        try {
          await nav.share({
            files: [file],
            title: `${t.receiptModalTitle} — ${shop.name}`,
            text: `${customer.name} • ${shop.name}`,
          });
          triggerHapticNotification('success');
          onNotify(t.receiptSharedToast);
          return;
        } catch (err) {
          // User cancelled native share sheet -> do not force download
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
        }
      }

      // Fallback: download PNG automatically
      triggerDownload(blob);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.receiptModalTitle}
      closeLabel={t.close}
    >
      <div className="flex flex-col gap-4">
        <div className="flex justify-center overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-2">
          <canvas
            ref={canvasRef}
            className="h-auto w-full max-w-[360px] rounded-xl"
            aria-label={t.receiptModalTitle}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isBusy || isRendering}
            onClick={() => void handleShare()}
            className="inline-flex min-h-[52px] items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-[var(--color-accent)] px-3 text-xs font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-60 sm:text-sm"
          >
            <Share2 className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span>{t.receiptShareBtn}</span>
          </button>

          <button
            type="button"
            disabled={isBusy || isRendering}
            onClick={() => void handleDownload()}
            className="inline-flex min-h-[52px] items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98] disabled:opacity-60 sm:text-sm"
          >
            <Download className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span>{t.receiptDownloadBtn}</span>
          </button>
        </div>
      </div>
    </ModalSheet>
  );
}
