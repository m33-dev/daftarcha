import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import { translations } from '../i18n/translations';
import { openExternalUrl, triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { Customer, Language, Shop } from '../types';
import { buildWhatsAppUrl } from '../utils/whatsapp';
import { ModalSheet } from './ModalSheet';

interface ShareLinkModalProps {
  open: boolean;
  shop: Shop;
  customer: Customer;
  lang: Language;
  isSaving: boolean;
  isSeller: boolean;
  onClose: () => void;
  onToggleShare: (customerId: string, enabled: boolean) => Promise<boolean>;
  onRotateToken: (customerId: string) => Promise<boolean>;
  onOpenPreview: (token: string) => void;
  onNotify: (message: string) => void;
}

async function copyTextSafe(text: string): Promise<boolean> {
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

export function ShareLinkModal({
  open,
  shop,
  customer,
  lang,
  isSaving,
  isSeller,
  onClose,
  onToggleShare,
  onRotateToken,
  onOpenPreview,
  onNotify,
}: ShareLinkModalProps) {
  const t = translations[lang];
  const [copied, setCopied] = useState(false);

  const shareUrl = customer.share_token
    ? `${window.location.origin}/c/${customer.share_token}`
    : '';

  const whatsAppText = t.shareLinkWhatsAppText(customer.name, shop.name, shareUrl);
  const whatsAppHref = buildWhatsAppUrl(customer.phone, whatsAppText);

  const handleCopy = async () => {
    if (!shareUrl) return;
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      triggerHapticNotification('success');
      setCopied(true);
      onNotify(t.shareLinkCopiedToast);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.shareLinkModalTitle}
      closeLabel={t.close}
    >
      <div className="flex flex-col gap-3.5">
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          {t.shareLinkModalHint}
        </p>

        {!customer.is_share_enabled && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-500/35 bg-[var(--warning-soft)] p-3 text-xs font-semibold text-[var(--warning-ink)]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.shareLinkDisabledWarning}</span>
          </div>
        )}

        {/* Read-only URL Display */}
        <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-3">
          <Link2 className="h-4 w-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          <span className="min-w-0 flex-1 break-all font-mono text-xs font-semibold text-[var(--text)] select-all">
            {shareUrl || '—'}
          </span>
        </div>

        {/* Share & Preview Buttons */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={!shareUrl}
            onClick={() => {
              triggerHapticImpact('light');
              openExternalUrl(whatsAppHref, false);
            }}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--whatsapp)] px-4 text-sm font-bold text-white transition-all hover:bg-[var(--whatsapp-hover)] active:scale-[0.98] disabled:opacity-50"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span>{t.shareLinkWhatsAppBtn}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!shareUrl}
              onClick={() => void handleCopy()}
              className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98] disabled:opacity-50 sm:text-sm"
            >
              {copied ? (
                <Check className="h-4 w-4 shrink-0 text-[var(--success-ink)]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              )}
              <span>{t.shareLinkCopyBtn}</span>
            </button>

            <button
              type="button"
              disabled={!customer.share_token}
              onClick={() => {
                if (!customer.share_token) return;
                triggerHapticImpact('light');
                onClose();
                onOpenPreview(customer.share_token);
              }}
              className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] px-3 text-xs font-bold text-[var(--color-accent)] transition-all hover:brightness-95 active:scale-[0.98] disabled:opacity-50 sm:text-sm"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.shareLinkPreviewBtn}</span>
            </button>
          </div>
        </div>

        {/* Owner-Only Access Controls */}
        {!isSeller && (
          <div className="mt-1 flex flex-col gap-3 border-t border-[var(--border)] pt-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[var(--text)]">{t.shareLinkToggleLabel}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">{t.shareLinkToggleHint}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={customer.is_share_enabled}
                aria-label={t.shareLinkToggleLabel}
                disabled={isSaving}
                onClick={() => {
                  triggerHapticImpact('light');
                  void onToggleShare(customer.id, !customer.is_share_enabled);
                }}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors disabled:opacity-60 ${
                  customer.is_share_enabled
                    ? 'bg-[var(--color-accent)]'
                    : 'bg-[var(--border-strong)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                    customer.is_share_enabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                triggerHapticImpact('medium');
                void onRotateToken(customer.id);
              }}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98] disabled:opacity-60 sm:text-sm"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${isSaving ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{t.shareLinkRotateBtn}</span>
            </button>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
