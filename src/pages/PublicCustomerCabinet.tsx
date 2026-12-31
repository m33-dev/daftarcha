import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Link2Off,
  Phone,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ListRowsSkeleton } from '../components/Skeletons';
import { Toast } from '../components/Toast';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import * as storage from '../services/storage';
import type { Language, PublicCabinetData } from '../types';
import { formatDueDateLabel } from '../utils/finance';
import { formatCardNumber, normalizePaymentPhoneForDisplay } from '../utils/paymentQr';
import { formatTajikPhone, formatTelHref } from '../utils/whatsapp';

interface PublicCustomerCabinetProps {
  token: string;
  onExitToApp: () => void;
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

function readInitialLang(): Language {
  try {
    const saved = window.localStorage.getItem('daftarcha_lang');
    if (saved === 'tg' || saved === 'ru') return saved;
  } catch {
    // ignore
  }
  return 'tg';
}

function isDueTodayOrPastDate(dueDate: string | null): boolean {
  if (!dueDate) return false;
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return dueDate <= `${y}-${m}-${d}`;
}

export function PublicCustomerCabinet({ token, onExitToApp }: PublicCustomerCabinetProps) {
  const [lang, setLang] = useState<Language>(readInitialLang);
  const [data, setData] = useState<PublicCabinetData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedField, setCopiedField] = useState<'phone' | 'card' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const userChoseLangRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const t = translations[lang];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setData(null);

    void storage
      .getPublicCustomerCabinet(token)
      .then((result) => {
        if (!active) return;
        setData(result);
        if (result && !userChoseLangRef.current) {
          setLang(result.shop.language === 'ru' ? 'ru' : 'tg');
        }
      })
      .catch(() => {
        if (!active) return;
        setData(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleSelectLanguage = (next: Language) => {
    userChoseLangRef.current = true;
    setLang(next);
  };

  const handleCopy = async (value: string, field: 'phone' | 'card') => {
    const ok = await copyTextSafe(value);
    if (ok) {
      setCopiedField(field);
      showToast(t.quickQrCopiedToast);
      window.setTimeout(() => setCopiedField(null), 1600);
    }
  };

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col gap-4 px-4 py-6 safe-top">
        <div className="h-36 w-full rounded-3xl bg-[var(--surface-subtle)] animate-pulse" />
        <ListRowsSkeleton count={5} />
      </main>
    );
  }

  const LanguageSwitch = (
    <div
      role="group"
      aria-label={t.langSwitchAria}
      className="inline-flex shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5 shadow-sm"
    >
      {(['tg', 'ru'] as const).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => handleSelectLanguage(code)}
            aria-pressed={active}
            className={`min-h-9 rounded-full px-2.5 text-xs font-bold transition-all ${
              active
                ? 'bg-[var(--color-accent)] text-[var(--accent-text)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {code === 'tg' ? t.langLabelTg : t.langLabelRu}
          </button>
        );
      })}
    </div>
  );

  if (!data) {
    return (
      <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-8 safe-top">
        <header className="mb-8 flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={36} />
            <span className="text-base font-extrabold tracking-tight text-[var(--text)]">
              {t.appName}
            </span>
          </div>
          {LanguageSwitch}
        </header>

        <main className="flex flex-1 flex-col items-center justify-center">
          <div className="app-card flex w-full flex-col items-center rounded-3xl px-6 py-10 text-center">
            <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--surface-subtle)] text-[var(--text-muted)]">
              <Link2Off className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-extrabold tracking-tight text-[var(--text)]">
              {t.publicCabinetNotFoundTitle}
            </h1>
            <p className="mt-2 max-w-[34ch] text-sm leading-relaxed text-[var(--text-muted)]">
              {t.publicCabinetNotFoundDesc}
            </p>
            <button
              type="button"
              onClick={onExitToApp}
              className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-6 text-sm font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
            >
              {t.publicCabinetBackToAppBtn}
            </button>
          </div>
        </main>
      </div>
    );
  }

  const { shop, customer, transactions } = data;
  const hasDebt = customer.balance > 0;
  const isCredit = customer.balance < 0;
  const dueNow = hasDebt && isDueTodayOrPastDate(customer.due_date);

  const bankName = shop.payment_bank ? t.paymentBankNames[shop.payment_bank] : null;
  const formattedPaymentPhone = normalizePaymentPhoneForDisplay(shop.payment_phone);
  const formattedPaymentCard = shop.payment_card ? formatCardNumber(shop.payment_card) : '';
  const hasPaymentSection =
    hasDebt && Boolean(formattedPaymentPhone || formattedPaymentCard || shop.payment_qr_image);

  const shopPhoneDisplay = shop.phone ? formatTajikPhone(shop.phone) : '';
  const shopPhoneHref = shop.phone ? formatTelHref(shop.phone) : '';

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-8 safe-top">
      {/* Top Bar: Shop Name + Language Switch */}
      <header className="mb-4 flex items-center justify-between gap-3 pt-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandLogo size={38} />
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold leading-tight tracking-tight text-[var(--text)]">
              {shop.name}
            </h1>
            {shopPhoneDisplay && shopPhoneHref ? (
              <a
                href={shopPhoneHref}
                className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent)] tabular-nums"
              >
                <Phone className="h-3 w-3" aria-hidden="true" />
                <span>{shopPhoneDisplay}</span>
              </a>
            ) : (
              <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                {t.appName}
              </p>
            )}
          </div>
        </div>
        {LanguageSwitch}
      </header>

      {/* Customer Balance Card */}
      <section className="app-card mb-4 rounded-3xl p-5 text-center">
        <p className="text-base font-extrabold tracking-tight text-[var(--text)]">
          {customer.name}
        </p>
        <p className="mt-1 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {t.customerCurrentBalance}
        </p>

        <p
          className={`mt-1.5 text-5xl font-extrabold tracking-tight tabular-nums ${
            hasDebt
              ? 'text-[var(--danger-ink)]'
              : isCredit
                ? 'text-[var(--color-accent)]'
                : 'text-[var(--success-ink)]'
          }`}
        >
          {formatSomoni(Math.abs(customer.balance), lang)}
        </p>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          {!hasDebt && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-3 py-1 text-xs font-semibold text-[var(--success-ink)]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isCredit ? t.customerCreditHint : t.customerSettledHint}
            </span>
          )}
          {hasDebt && customer.due_date && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                dueNow
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                  : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t.dueDateChipPrefix(formatDueDateLabel(customer.due_date, lang))}
            </span>
          )}
        </div>

        <p className="mt-3 text-[11px] font-medium text-[var(--text-muted)]">
          {t.publicCabinetLastUpdated(formatDateTime(customer.updated_at, lang))}
        </p>
      </section>

      {/* Payment Block (shown only when balance > 0 and shop configured QR / transfer details) */}
      {hasPaymentSection && (
        <section className="app-card mb-5 rounded-3xl p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-extrabold text-[var(--text)]">
              {t.publicCabinetPaySectionTitle}
            </h2>
          </div>

          {/* Pure white card for reliable QR scanning in both light & dark modes */}
          <div className="flex flex-col items-center rounded-2xl border border-black/10 bg-white px-4 py-5 text-center text-zinc-900 shadow-sm">
            {bankName && (
              <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                {bankName}
              </span>
            )}

            {shop.payment_qr_image && (
              <div className="mt-2 flex w-full max-w-[228px] items-center justify-center rounded-2xl border-2 border-zinc-100 bg-white p-2.5 shadow-inner">
                <img
                  src={shop.payment_qr_image}
                  alt={`${t.publicCabinetPaySectionTitle} — ${shop.name}`}
                  className="aspect-square w-full max-w-[208px] object-contain"
                />
              </div>
            )}

            {formattedPaymentPhone && (
              <div className="mt-3.5 flex flex-col items-center">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                  {t.paymentPhoneLabel}
                </span>
                <span className="mt-0.5 text-xl font-extrabold tracking-tight text-zinc-950 tabular-nums">
                  {formattedPaymentPhone}
                </span>
              </div>
            )}

            {formattedPaymentCard && (
              <div className="mt-2 flex flex-col items-center">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                  {t.paymentCardShort}
                </span>
                <span className="mt-0.5 text-sm font-bold tracking-wider text-zinc-800 tabular-nums">
                  {formattedPaymentCard}
                </span>
              </div>
            )}

            <p className="mt-2.5 max-w-[30ch] text-xs font-medium text-zinc-500">
              {t.publicCabinetPayScanHint}
            </p>
          </div>

          {(formattedPaymentPhone || formattedPaymentCard) && (
            <div
              className={`mt-3 grid gap-2 ${
                formattedPaymentPhone && formattedPaymentCard ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {formattedPaymentPhone && (
                <button
                  type="button"
                  onClick={() => void handleCopy(formattedPaymentPhone, 'phone')}
                  className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-[var(--color-accent)] px-3 text-xs font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] sm:text-sm"
                >
                  {copiedField === 'phone' ? (
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{t.quickQrCopyPhoneBtn}</span>
                </button>
              )}

              {formattedPaymentCard && (
                <button
                  type="button"
                  onClick={() => void handleCopy(formattedPaymentCard, 'card')}
                  className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98] sm:text-sm"
                >
                  {copiedField === 'card' ? (
                    <Check className="h-4 w-4 shrink-0 text-[var(--success-ink)]" aria-hidden="true" />
                  ) : (
                    <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{t.quickQrCopyCardBtn}</span>
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Chronological Transaction History (Read-Only) */}
      <section className="flex flex-1 flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[var(--text)]">{t.publicCabinetHistoryTitle}</h2>
          <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
            {t.historyCount(transactions.length)}
          </span>
        </div>

        {transactions.length === 0 ? (
          <div className="app-card rounded-2xl px-5 py-8 text-center">
            <p className="text-sm font-semibold text-[var(--text-muted)]">
              {t.publicCabinetHistoryEmpty}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {transactions.map((tx) => {
              const isDebt = tx.type === 'debt';
              return (
                <li
                  key={tx.id}
                  className="app-card flex items-center gap-3 rounded-2xl p-3.5"
                >
                  <div
                    aria-hidden="true"
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      isDebt
                        ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                        : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                    }`}
                  >
                    {isDebt ? (
                      <ArrowUpRight className="h-5 w-5" />
                    ) : (
                      <ArrowDownLeft className="h-5 w-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--text)]">
                      {tx.comment || (isDebt ? t.txDefaultDebtComment : t.txDefaultPaymentComment)}
                    </div>
                    {tx.items && tx.items.length > 0 && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {tx.items.slice(0, 3).map((item, idx) => (
                          <span
                            key={`${item.product_id || item.name}-${idx}`}
                            className="rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
                          >
                            {item.name} × {item.qty}
                          </span>
                        ))}
                        {tx.discount_amount && tx.discount_amount > 0 && (
                          <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            −{formatSomoni(tx.discount_amount, lang)}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {isDebt ? t.txDebtLabel : t.txPaymentLabel} ·{' '}
                      {formatDateTime(tx.created_at, lang)}
                    </div>
                  </div>

                  <div
                    className={`shrink-0 text-base font-extrabold tabular-nums ${
                      isDebt ? 'text-[var(--danger-ink)]' : 'text-[var(--success-ink)]'
                    }`}
                  >
                    {`${isDebt ? '+' : '−'}${formatSomoni(tx.amount, lang)}`}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Subtle Daftarcha Footer */}
      <footer className="mt-8 border-t border-[var(--border)] pt-5 text-center">
        <button
          type="button"
          onClick={onExitToApp}
          className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
          <span>{t.publicCabinetFooterBrand}</span>
          <span aria-hidden="true">•</span>
          <span className="font-bold text-[var(--color-accent)]">{t.publicCabinetFooterCta}</span>
        </button>
      </footer>

      <Toast message={toastMessage} />
    </div>
  );
}
