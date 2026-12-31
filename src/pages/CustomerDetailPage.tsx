import { Suspense, useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Link2,
  Loader2,
  MessageCircle,
  Pencil,
  Phone,
  Receipt,
  RotateCcw,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatedAmount } from '../components/AnimatedAmount';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FifoStatusBadge } from '../components/FifoStatusBadge';
import { ShareLinkModal } from '../components/ShareLinkModal';
import { SwipeableRow } from '../components/SwipeableRow';
import { lazyNamedWithRetry } from '../utils/lazyWithRetry';

const ReceiptModal = lazyNamedWithRetry(
  () => import('../components/ReceiptModal'),
  'ReceiptModal',
);
import { useSecurity } from '../context/SecurityContext';
import { TX_PAGE_SIZE, type ListPageMeta } from '../hooks/useDaftarcha';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import { openExternalUrl, triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { CashEntry, Customer, Language, Shop, Transaction, TransactionType } from '../types';
import {
  formatDueDateLabel,
  isCustomerDueTodayOrPast,
  isCustomerOverdue,
  isOverCreditLimit,
} from '../utils/finance';
import { computeFifoStatuses } from '../utils/transactionStatus';
import {
  buildReminderText,
  buildTelegramShareUrl,
  buildWhatsAppUrl,
  formatTajikPhone,
  formatTelHref,
} from '../utils/whatsapp';

interface CustomerDetailPageProps {
  shop: Shop;
  customer: Customer | undefined;
  transactions: Transaction[];
  paidSales?: CashEntry[];
  txMeta?: ListPageMeta;
  language: Language;
  isSaving: boolean;
  onBack: () => void;
  onLoadTransactions: (customerId: string, opts?: { search?: string }) => void | Promise<void>;
  onLoadMoreTransactions: (customerId: string) => void | Promise<void>;
  onOpenTransaction: (type: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (customerId: string) => Promise<boolean>;
  onDeleteTransaction: (customerId: string, transactionId: string) => Promise<boolean>;
  onToggleCustomerShare: (customerId: string, enabled: boolean) => Promise<boolean>;
  onRotateShareToken: (customerId: string) => Promise<boolean>;
  onPreviewPublicCabinet: (token: string) => void;
  onReturnSale?: (entry: CashEntry) => void;
  onReturnDebt?: (tx: Transaction) => void;
  onRequestUnlockOwner?: (reason?: string) => void;
  onCopySuccess: (message: string) => void;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback for WebViews restricting clipboard API
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CustomerDetailPage({
  shop,
  customer,
  transactions,
  paidSales = [],
  txMeta,
  language,
  isSaving,
  onBack,
  onLoadTransactions,
  onLoadMoreTransactions,
  onOpenTransaction,
  onEditTransaction,
  onEditCustomer,
  onDeleteCustomer,
  onDeleteTransaction,
  onToggleCustomerShare,
  onRotateShareToken,
  onPreviewPublicCabinet,
  onReturnSale,
  onReturnDebt,
  onRequestUnlockOwner,
  onCopySuccess,
}: CustomerDetailPageProps) {
  const t = translations[language];
  const { isSeller, hideCustomerAmounts, canModifyRecord } = useSecurity();
  const historySearchId = useId();
  const [txToDelete, setTxToDelete] = useState<Transaction | null>(null);
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [shareLinkOpen, setShareLinkOpen] = useState(false);
  const [justCopied, setJustCopied] = useState(false);
  const [historySearch, setHistorySearch] = useState('');

  const customerId = customer?.id;

  useEffect(() => {
    setHistorySearch('');
  }, [customerId]);

  useEffect(() => {
    if (!customerId) return;
    const timer = window.setTimeout(() => {
      void onLoadTransactions(customerId, { search: historySearch });
    }, historySearch ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [customerId, historySearch, onLoadTransactions]);

  const fifoStatuses = useMemo(() => {
    if (!customer) return new Map();
    const isComplete = !txMeta?.hasMore && historySearch.trim().length === 0;
    return computeFifoStatuses(transactions, {
      currentBalance: customer.balance,
      isCompleteHistory: isComplete,
    });
  }, [transactions, customer, txMeta?.hasMore, historySearch]);

  if (!customer) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col items-center justify-center px-5 text-center">
        <p className="mb-4 text-base font-bold text-[var(--text)]">{t.notFoundTitle}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-bold text-[var(--accent-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.backToDashboard}
        </button>
      </main>
    );
  }

  const hasDebt = customer.balance > 0;
  const isCredit = customer.balance < 0;
  const overLimit = isOverCreditLimit(customer);
  const overdue = isCustomerOverdue(customer);
  const dueNow = isCustomerDueTodayOrPast(customer);
  const totalCount = txMeta?.total ?? transactions.length;
  const remainingCount = Math.max(0, totalCount - transactions.length);
  const showHistorySearch = totalCount > 10 || historySearch.trim().length > 0;

  const reminderText = buildReminderText({
    customerName: customer.name,
    shopName: shop.name,
    amount: customer.balance,
    lang: language,
    shop,
  });
  const whatsAppUrl = buildWhatsAppUrl(customer.phone, reminderText);
  const telegramShareUrl = buildTelegramShareUrl(reminderText);
  const formattedPhone = formatTajikPhone(customer.phone);
  const telHref = formatTelHref(customer.phone);

  const handleCopyReminder = async () => {
    const ok = await copyTextSafe(reminderText);
    if (ok) {
      triggerHapticNotification('success');
      setJustCopied(true);
      onCopySuccess(t.reminderCopied);
      window.setTimeout(() => setJustCopied(false), 1800);
    }
  };

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-10 safe-top">
      {/* Header */}
      <header className="mb-4 flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('light');
            onBack();
          }}
          aria-label={t.back}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1 pt-1 text-center">
          <h1 className="text-xl font-extrabold leading-tight tracking-tight text-[var(--text)]">
            {customer.name}
          </h1>
          {customer.notes && (
            <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
              {customer.notes}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isSeller) {
              triggerHapticNotification('warning');
              onRequestUnlockOwner?.(t.ownerOnlyHint);
              return;
            }
            triggerHapticImpact('light');
            onEditCustomer(customer);
          }}
          aria-label={isSeller ? t.ownerOnlyHint : t.edit}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <Pencil className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </header>

      {/* Contact Chip */}
      {formattedPhone && (
        <div className="mb-3 flex justify-center">
          <a
            href={telHref}
            aria-label={t.callPhoneAria(formattedPhone)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--color-accent)] tabular-nums shadow-sm transition-colors hover:bg-[var(--color-accent-soft)] active:scale-95"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>{formattedPhone}</span>
          </a>
        </div>
      )}

      {/* Balance Card */}
      <section className="app-card mb-4 rounded-3xl p-5 text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {t.customerCurrentBalance}
        </p>
        <p
          className={`mt-1 text-5xl font-extrabold tracking-tight ${
            hasDebt
              ? 'text-[var(--danger-ink)]'
              : isCredit
                ? 'text-[var(--color-accent)]'
                : 'text-[var(--success-ink)]'
          }`}
        >
          <AnimatedAmount
            value={Math.abs(customer.balance)}
            language={language}
            masked={hideCustomerAmounts}
          />
        </p>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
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
              {t.dueDateChipPrefix(formatDueDateLabel(customer.due_date, language))}
            </span>
          )}
          {overLimit && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500/20 to-red-500/20 px-3 py-1 text-xs font-bold text-red-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t.limitExceededBadge}
            </span>
          )}
          {overdue && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-soft)] px-3 py-1 text-xs font-bold text-[var(--warning-ink)]">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t.filterOverdue} ({t.overdueHintBadge})
            </span>
          )}
          {customer.credit_limit !== null && (
            <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
              {t.creditLimitLabel(
                hideCustomerAmounts
                  ? t.maskedAmount
                  : formatSomoni(customer.credit_limit, language),
              )}
            </span>
          )}
        </div>

        {/* Two Big Contrast Action Buttons */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('medium');
              onOpenTransaction('debt');
            }}
            className="inline-flex min-h-[58px] items-center justify-center rounded-2xl bg-[var(--danger)] px-2.5 py-2.5 text-white shadow-sm transition-all hover:bg-[var(--danger-hover)] active:scale-[0.97]"
          >
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[14px] font-extrabold sm:text-[15px]">
              <ArrowUpRight className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>+ {t.btnTakeDebt}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('medium');
              onOpenTransaction('payment');
            }}
            className="inline-flex min-h-[58px] items-center justify-center rounded-2xl bg-[var(--success)] px-2.5 py-2.5 text-white shadow-sm transition-all hover:bg-[var(--success-hover)] active:scale-[0.97]"
          >
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[14px] font-extrabold sm:text-[15px]">
              <ArrowDownLeft className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>− {t.btnReturnPayment}</span>
            </span>
          </button>
        </div>
      </section>

      {/* Reminder & Receipt Section */}
      <section className="app-card mb-5 rounded-3xl p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
            {t.reminderTitle}
          </h2>
          {!formattedPhone && (
            <span className="text-[11px] text-[var(--text-muted)]">{t.noPhone}</span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('light');
              openExternalUrl(whatsAppUrl, false);
            }}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--whatsapp)] px-4 text-sm font-bold text-white transition-all hover:bg-[var(--whatsapp-hover)] active:scale-[0.98]"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span>{t.btnRemindWhatsApp}</span>
          </button>

          {/* Branded PNG Receipt & Read-Only Client Link Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setReceiptOpen(true);
              }}
              className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--color-accent)]/35 bg-[var(--color-accent-soft)] px-3 text-xs font-bold text-[var(--color-accent)] transition-all hover:brightness-95 active:scale-[0.98] sm:text-sm"
            >
              <Receipt className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>{t.btnSendReceipt}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setShareLinkOpen(true);
              }}
              className="inline-flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--text)] transition-all hover:bg-[var(--surface-subtle)] active:scale-[0.98] sm:text-sm"
            >
              <Link2 className="h-4.5 w-4.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
              <span>{t.btnCustomerShareLink}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                openExternalUrl(telegramShareUrl, true);
              }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
            >
              <Send className="h-4 w-4 text-[#0088cc]" aria-hidden="true" />
              <span>{t.btnRemindTelegram}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyReminder()}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
            >
              {justCopied ? (
                <Check className="h-4 w-4 text-[var(--success-ink)]" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              )}
              <span>{t.btnCopyReminder}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Transaction History */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">{t.historyTitle}</h2>
            {transactions.length > 0 && (
              <p className="text-[11px] text-[var(--text-muted)]">{t.swipeLeftHint}</p>
            )}
          </div>
          <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
            {txMeta?.hasMore
              ? t.showingItemsCount(transactions.length, totalCount)
              : t.historyCount(totalCount)}
          </span>
        </div>

        {/* Compact Comment Search (shown when > 10 records or actively searching) */}
        {showHistorySearch && (
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              id={historySearchId}
              type="search"
              inputMode="search"
              placeholder={t.historySearchPlaceholder}
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]/75"
            />
            {historySearch && (
              <button
                type="button"
                onClick={() => setHistorySearch('')}
                aria-label={t.searchClear}
                className="absolute right-0 inline-flex h-10 w-10 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {transactions.length === 0 ? (
          <div className="app-card rounded-2xl px-5 py-8 text-center">
            <p className="text-sm font-bold text-[var(--text)]">
              {historySearch.trim() ? t.emptyFilteredTitle : t.historyEmptyTitle}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {historySearch.trim() ? t.emptyFilteredHint : t.historyEmptyHint}
            </p>
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {transactions.map((tx) => {
                const isDebt = tx.type === 'debt';
                const canModify = canModifyRecord(tx);
                const fifo = fifoStatuses.get(tx.id);

                return (
                  <li key={tx.id} className="overflow-hidden rounded-2xl">
                    <SwipeableRow
                      canEdit={canModify}
                      canDelete={canModify}
                      editLabel={t.swipeEditShort}
                      deleteLabel={t.swipeDeleteShort}
                      onEdit={() => onEditTransaction(tx)}
                      onDelete={() => setTxToDelete(tx)}
                      onLockedAction={() => {
                        triggerHapticNotification('warning');
                        onRequestUnlockOwner?.(t.ownerOnlyHint);
                      }}
                    >
                      <div className="app-card flex items-center gap-3 rounded-2xl p-3.5">
                        <div
                          aria-hidden="true"
                          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-[var(--text)]">
                              {tx.comment ||
                                (isDebt ? t.txDefaultDebtComment : t.txDefaultPaymentComment)}
                            </span>
                            {tx.created_by_role === 'seller' && (
                              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
                                {t.roleSellerTag}
                              </span>
                            )}
                            {tx.pending_sync && (
                              <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                                {t.pendingSyncTag}
                              </span>
                            )}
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
                                  −{formatSomoni(tx.discount_amount, language)}
                                </span>
                              )}
                            </div>
                          )}
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                            <span>
                              {isDebt ? t.txDebtLabel : t.txPaymentLabel} ·{' '}
                              {formatDateTime(tx.created_at, language)}
                            </span>
                            {isDebt && onReturnDebt && tx.items && tx.items.length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  triggerHapticImpact('light');
                                  onReturnDebt(tx);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 active:scale-95"
                              >
                                <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>{t.returnItemBtn}</span>
                              </button>
                            )}
                          </div>
                          <FifoStatusBadge
                            status={fifo}
                            lang={language}
                            hideAmounts={hideCustomerAmounts}
                          />
                        </div>

                        <div
                          className={`shrink-0 text-right text-base font-extrabold tabular-nums ${
                            isDebt ? 'text-[var(--danger-ink)]' : 'text-[var(--success-ink)]'
                          }`}
                        >
                          {hideCustomerAmounts
                            ? t.maskedAmount
                            : `${isDebt ? '+' : '−'}${formatSomoni(tx.amount, language)}`}
                        </div>
                      </div>
                    </SwipeableRow>
                  </li>
                );
              })}
            </ul>

            {txMeta?.hasMore && (
              <button
                type="button"
                disabled={txMeta.isLoadingMore}
                onClick={() => {
                  triggerHapticImpact('light');
                  void onLoadMoreTransactions(customer.id);
                }}
                className="mt-1 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-bold text-[var(--color-accent)] shadow-sm transition-all hover:bg-[var(--surface-subtle)] active:scale-[0.98] disabled:opacity-60"
              >
                {txMeta.isLoadingMore ? (
                  <Loader2 className="h-4 w-4 animate-spin keep-motion" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {txMeta.isLoadingMore
                    ? t.loading
                    : t.loadMoreItems(TX_PAGE_SIZE, remainingCount)}
                </span>
              </button>
            )}
          </>
        )}

        {/* Paid-immediately purchases linked to this customer */}
        {paidSales.length > 0 && (
          <div className="mt-5 flex flex-col gap-2">
            <h3 className="px-1 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              {t.saleCustomerPaidBadge} ({paidSales.length})
            </h3>
            <ul className="flex flex-col gap-2">
              {paidSales.map((sale) => (
                <li
                  key={sale.id}
                  className="app-card flex items-start gap-3 rounded-2xl p-3.5"
                >
                  <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        {t.saleCustomerPaidBadge}
                      </span>
                      {sale.discount_amount && sale.discount_amount > 0 && (
                        <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          −{formatSomoni(sale.discount_amount, language)}
                        </span>
                      )}
                    </div>
                    {sale.items && sale.items.length > 0 ? (
                      <p className="mt-1 text-xs font-semibold text-[var(--text)]">
                        {sale.items
                          .map((i) => `${i.name} × ${i.qty} ${t.productUnits[i.unit]}`)
                          .join(', ')}
                      </p>
                    ) : (
                      sale.comment && (
                        <p className="mt-1 text-xs font-semibold text-[var(--text)]">
                          {sale.comment}
                        </p>
                      )
                    )}
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatDateTime(sale.created_at, language)}
                      </span>
                      {onReturnSale && sale.items && sale.items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHapticImpact('light');
                            onReturnSale(sale);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 active:scale-95"
                        >
                          <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{t.returnItemBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-sm font-extrabold tabular-nums text-[var(--success-ink)]">
                    {hideCustomerAmounts ? t.maskedAmount : formatSomoni(sale.amount, language)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Danger Zone: Delete Customer (Owner only) */}
      {!isSeller && (
        <div className="mt-7 flex justify-center">
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('light');
              setConfirmDeleteCustomer(true);
            }}
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl px-4 text-sm font-semibold text-[var(--danger-ink)] transition-colors hover:bg-[var(--danger-soft)] active:scale-95"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{t.customerDeleteBtn}</span>
          </button>
        </div>
      )}

      {/* Branded Receipt PNG Preview Modal (lazy-loaded on demand) */}
      {receiptOpen && (
        <Suspense fallback={null}>
          <ReceiptModal
            open={receiptOpen}
            shop={shop}
            customer={customer}
            transactions={transactions}
            lang={language}
            onClose={() => setReceiptOpen(false)}
            onNotify={onCopySuccess}
          />
        </Suspense>
      )}

      {/* Read-Only Client Cabinet Link Modal */}
      <ShareLinkModal
        open={shareLinkOpen}
        shop={shop}
        customer={customer}
        lang={language}
        isSaving={isSaving}
        isSeller={isSeller}
        onClose={() => setShareLinkOpen(false)}
        onToggleShare={onToggleCustomerShare}
        onRotateToken={onRotateShareToken}
        onOpenPreview={onPreviewPublicCabinet}
        onNotify={onCopySuccess}
      />

      {/* Confirm Delete Transaction */}
      <ConfirmDialog
        open={Boolean(txToDelete)}
        title={t.txDeleteTitle}
        body={
          txToDelete
            ? t.txDeleteBody(
                hideCustomerAmounts
                  ? t.maskedAmount
                  : formatSomoni(txToDelete.amount, language),
              )
            : ''
        }
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        closeLabel={t.close}
        isBusy={isSaving}
        onCancel={() => setTxToDelete(null)}
        onConfirm={() => {
          if (!txToDelete) return;
          void onDeleteTransaction(customer.id, txToDelete.id).then((ok) => {
            if (ok) setTxToDelete(null);
          });
        }}
      />

      {/* Confirm Delete Customer */}
      <ConfirmDialog
        open={confirmDeleteCustomer}
        title={t.customerDeleteTitle}
        body={t.customerDeleteBody(customer.name)}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        closeLabel={t.close}
        isBusy={isSaving}
        onCancel={() => setConfirmDeleteCustomer(false)}
        onConfirm={() => {
          void onDeleteCustomer(customer.id).then((ok) => {
            if (ok) {
              setConfirmDeleteCustomer(false);
              onBack();
            }
          });
        }}
      />
    </div>
  );
}
