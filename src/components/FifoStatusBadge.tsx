import type { ReactNode } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { formatSomoni, translations } from '../i18n/translations';
import type { Language } from '../types';
import { formatDayMonth, type TxFifoStatus } from '../utils/transactionStatus';

interface FifoStatusBadgeProps {
  status: TxFifoStatus | undefined;
  lang: Language;
  hideAmounts?: boolean;
}

export function FifoStatusBadge({ status, lang, hideAmounts = false }: FifoStatusBadgeProps) {
  if (!status) return null;
  const t = translations[lang];

  let mainBadge: ReactNode = null;

  if (status.state === 'closed') {
    const ddmm = formatDayMonth(status.closedAt);
    mainBadge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--success-ink)]">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{ddmm ? t.txStatusClosed(ddmm) : t.txStatusClosedNoDate}</span>
      </span>
    );
  } else if (status.state === 'overdue') {
    const ddmm = formatDayMonth(status.dueDate);
    mainBadge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--danger-ink)]">
        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{t.txStatusOverdueDays(status.daysDiff, ddmm)}</span>
      </span>
    );
  } else if (status.state === 'due_today') {
    mainBadge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{t.txStatusDueToday}</span>
      </span>
    );
  } else if (status.state === 'upcoming') {
    const ddmm = formatDayMonth(status.dueDate);
    mainBadge = (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-400/20 dark:text-sky-300">
        <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{t.txStatusRemainingDays(status.daysDiff, ddmm)}</span>
      </span>
    );
  } else if (status.state === 'open') {
    mainBadge = (
      <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
        {t.txStatusOpen}
      </span>
    );
  } else if (status.state === 'paid') {
    const ddmm = formatDayMonth(status.paidAt);
    if (!ddmm) return null;
    mainBadge = (
      <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
        {t.txStatusPaidOn(ddmm)}
      </span>
    );
  }

  const showPartial =
    status.isPartial &&
    status.state !== 'closed' &&
    status.state !== 'paid' &&
    !hideAmounts &&
    status.remainingAmount > 0;

  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      {mainBadge}
      {showPartial && (
        <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
          {t.txStatusPartialLeft(formatSomoni(status.remainingAmount, lang))}
        </span>
      )}
    </div>
  );
}
