import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  PackagePlus,
  Pencil,
  Phone,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useSecurity } from '../context/SecurityContext';
import { formatDateTime, formatSomoni, translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type {
  Language,
  Supplier,
  SupplierTransaction,
  SupplierTransactionType,
} from '../types';
import { formatDueDateLabel, getSupplierDueStatus } from '../utils/finance';
import { formatTajikPhone, formatTelHref } from '../utils/whatsapp';

interface SupplierDetailPageProps {
  supplier: Supplier | undefined;
  transactions: SupplierTransaction[];
  language: Language;
  isSaving: boolean;
  onBack: () => void;
  onLoadTransactions: (supplierId: string) => void | Promise<void>;
  onOpenTransaction: (type: SupplierTransactionType) => void;
  onEditSupplier: (supplier: Supplier) => void;
  onDeleteSupplier: (supplierId: string) => Promise<boolean>;
  onDeleteTransaction: (supplierId: string, transactionId: string) => Promise<boolean>;
  onRequestUnlockOwner?: (reason?: string) => void;
}

export function SupplierDetailPage({
  supplier,
  transactions,
  language,
  isSaving,
  onBack,
  onLoadTransactions,
  onOpenTransaction,
  onEditSupplier,
  onDeleteSupplier,
  onDeleteTransaction,
  onRequestUnlockOwner,
}: SupplierDetailPageProps) {
  const t = translations[language];
  const { isSeller, hideDetailAmounts } = useSecurity();
  const [txToDelete, setTxToDelete] = useState<SupplierTransaction | null>(null);
  const [confirmDeleteSupplier, setConfirmDeleteSupplier] = useState(false);

  const supplierId = supplier?.id;

  useEffect(() => {
    if (supplierId) {
      void onLoadTransactions(supplierId);
    }
  }, [supplierId, onLoadTransactions]);

  if (!supplier) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col items-center justify-center px-5 text-center">
        <p className="mb-4 text-base font-bold text-[var(--text)]">{t.supplierNotFound}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[var(--color-accent)] px-5 text-sm font-bold text-[var(--accent-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t.backToSuppliers}
        </button>
      </main>
    );
  }

  const hasDebt = supplier.balance > 0;
  const dueStatus = getSupplierDueStatus(supplier);
  const formattedPhone = formatTajikPhone(supplier.phone);
  const telHref = formatTelHref(supplier.phone);

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-10 safe-top">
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
            {supplier.name}
          </h1>
          {supplier.notes && (
            <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
              {supplier.notes}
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
            onEditSupplier(supplier);
          }}
          aria-label={isSeller ? t.ownerOnlyHint : t.edit}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <Pencil className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </header>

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
      <section className="app-card mb-5 rounded-3xl p-5 text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {t.supplierCurrentDebt}
        </p>
        <p
          className={`mt-1 text-5xl font-extrabold tracking-tight tabular-nums ${
            hasDebt ? 'text-[var(--danger-ink)]' : 'text-[var(--success-ink)]'
          }`}
        >
          {hideDetailAmounts ? t.maskedAmount : formatSomoni(Math.abs(supplier.balance), language)}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
          {!hasDebt && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-soft)] px-3 py-1 text-xs font-semibold text-[var(--success-ink)]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.supplierSettledHint}
            </span>
          )}
          {hasDebt && supplier.due_date && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                dueStatus === 'overdue'
                  ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                  : dueStatus === 'soon'
                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {dueStatus === 'overdue'
                ? t.supplierDueOverduePrefix(formatDueDateLabel(supplier.due_date, language))
                : t.supplierDuePayPrefix(formatDueDateLabel(supplier.due_date, language))}
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('medium');
              onOpenTransaction('goods_received');
            }}
            className="inline-flex min-h-[58px] items-center justify-center rounded-2xl bg-[var(--danger)] px-2.5 py-2.5 text-white shadow-sm transition-all hover:bg-[var(--danger-hover)] active:scale-[0.97]"
          >
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-extrabold sm:text-[15px]">
              <PackagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>+ {t.supplierBtnGoods}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('medium');
              onOpenTransaction('paid');
            }}
            className="inline-flex min-h-[58px] items-center justify-center rounded-2xl bg-[var(--success)] px-2.5 py-2.5 text-white shadow-sm transition-all hover:bg-[var(--success-hover)] active:scale-[0.97]"
          >
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-extrabold sm:text-[15px]">
              <ArrowDownLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>− {t.supplierBtnPaid}</span>
            </span>
          </button>
        </div>
      </section>

      {/* History */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[var(--text)]">{t.historyTitle}</h2>
          <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
            {t.historyCount(transactions.length)}
          </span>
        </div>

        {transactions.length === 0 ? (
          <div className="app-card rounded-2xl px-5 py-8 text-center">
            <p className="text-sm font-bold text-[var(--text)]">{t.historyEmptyTitle}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{t.historyEmptyHint}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {transactions.map((tx) => {
              const isGoods = tx.type === 'goods_received';
              return (
                <li
                  key={tx.id}
                  className="app-card flex items-center gap-3 rounded-2xl p-3.5"
                >
                  <div
                    aria-hidden="true"
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      isGoods
                        ? 'bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                        : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                    }`}
                  >
                    {isGoods ? (
                      <PackagePlus className="h-5 w-5" />
                    ) : (
                      <ArrowDownLeft className="h-5 w-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[var(--text)]">
                        {tx.comment ||
                          (isGoods ? t.supplierTxGoodsLabel : t.supplierTxPaidLabel)}
                      </span>
                      {tx.created_by_role === 'seller' && (
                        <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
                          {t.roleSellerTag}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {isGoods ? t.supplierTxGoodsLabel : t.supplierTxPaidLabel} ·{' '}
                      {formatDateTime(tx.created_at, language)}
                    </div>
                  </div>

                  <div
                    className={`shrink-0 text-base font-extrabold tabular-nums ${
                      isGoods ? 'text-[var(--danger-ink)]' : 'text-[var(--success-ink)]'
                    }`}
                  >
                    {hideDetailAmounts
                      ? t.maskedAmount
                      : `${isGoods ? '+' : '−'}${formatSomoni(tx.amount, language)}`}
                  </div>

                  {!isSeller && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticImpact('light');
                        setTxToDelete(tx);
                      }}
                      aria-label={t.txDeleteAria}
                      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger-ink)] active:scale-95"
                    >
                      <Trash2 className="h-4.5 w-4.5" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Delete Supplier (Owner only) */}
      {!isSeller && (
        <div className="mt-7 flex justify-center">
          <button
            type="button"
            onClick={() => {
              triggerHapticImpact('light');
              setConfirmDeleteSupplier(true);
            }}
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl px-4 text-sm font-semibold text-[var(--danger-ink)] transition-colors hover:bg-[var(--danger-soft)] active:scale-95"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{t.supplierDeleteBtn}</span>
          </button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(txToDelete)}
        title={t.supplierTxDeleteTitle}
        body={
          txToDelete
            ? t.supplierTxDeleteBody(formatSomoni(txToDelete.amount, language))
            : ''
        }
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        closeLabel={t.close}
        isBusy={isSaving}
        onCancel={() => setTxToDelete(null)}
        onConfirm={() => {
          if (!txToDelete) return;
          void onDeleteTransaction(supplier.id, txToDelete.id).then((ok) => {
            if (ok) setTxToDelete(null);
          });
        }}
      />

      <ConfirmDialog
        open={confirmDeleteSupplier}
        title={t.supplierDeleteTitle}
        body={t.supplierDeleteBody(supplier.name)}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        closeLabel={t.close}
        isBusy={isSaving}
        onCancel={() => setConfirmDeleteSupplier(false)}
        onConfirm={() => {
          void onDeleteSupplier(supplier.id).then((ok) => {
            if (ok) {
              setConfirmDeleteSupplier(false);
              onBack();
            }
          });
        }}
      />
    </div>
  );
}
