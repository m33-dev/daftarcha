import { roundMoney, toLocalDateString } from './finance';

export interface FifoTransactionLike {
  id: string;
  type: 'debt' | 'payment' | 'goods_received' | 'paid';
  amount: number;
  created_at: string;
  due_date?: string | null;
}

export type TxFifoState = 'closed' | 'overdue' | 'due_today' | 'upcoming' | 'open' | 'paid';

export interface TxFifoStatus {
  state: TxFifoState;
  /** Remaining unpaid portion of this debt row (0 when closed) */
  remainingAmount: number;
  /** True when partially paid (0 < remaining < amount) */
  isPartial: boolean;
  /** ISO date of the payment that closed this debt (when known) */
  closedAt: string | null;
  /** ISO date of the payment row itself */
  paidAt: string | null;
  /** YYYY-MM-DD due date if present */
  dueDate: string | null;
  /** Positive integer days remaining (for 'upcoming') or days overdue (for 'overdue') */
  daysDiff: number;
}

const MS_PER_DAY = 86_400_000;

function isDebtType(type: FifoTransactionLike['type']): boolean {
  return type === 'debt' || type === 'goods_received';
}

function parseLocalDateMiddayMs(dateStr: string): number {
  const parts = dateStr.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return NaN;
  return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0).getTime();
}

function diffDaysFromToday(dueDate: string, todayStr: string): number {
  const dueMs = parseLocalDateMiddayMs(dueDate);
  const todayMs = parseLocalDateMiddayMs(todayStr);
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs)) return 0;
  return Math.round((dueMs - todayMs) / MS_PER_DAY);
}

export function formatDayMonth(dateOrIso: string | null | undefined): string {
  if (!dateOrIso) return '';
  const match = dateOrIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}.${match[2]}`;
  }
  const d = new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}`;
}

export interface ComputeFifoOptions {
  /** Authoritative balance of customer/supplier (used for exact status on paginated subsets) */
  currentBalance?: number;
  /** True when `transactions` contains the complete history; false when paginated */
  isCompleteHistory?: boolean;
  /** Optional override for today's YYYY-MM-DD (useful for tests) */
  todayStr?: string;
}

function buildOpenDebtStatus(
  tx: FifoTransactionLike,
  remainingAmount: number,
  todayStr: string,
): TxFifoStatus {
  const roundedRemaining = roundMoney(Math.max(0, remainingAmount));
  const isPartial = roundedRemaining > 0.005 && roundedRemaining < tx.amount - 0.005;
  const dueDate = tx.due_date ? tx.due_date.slice(0, 10) : null;

  if (!dueDate) {
    return {
      state: 'open',
      remainingAmount: roundedRemaining,
      isPartial,
      closedAt: null,
      paidAt: null,
      dueDate: null,
      daysDiff: 0,
    };
  }

  const diff = diffDaysFromToday(dueDate, todayStr);
  if (diff < 0) {
    return {
      state: 'overdue',
      remainingAmount: roundedRemaining,
      isPartial,
      closedAt: null,
      paidAt: null,
      dueDate,
      daysDiff: Math.abs(diff),
    };
  }
  if (diff === 0) {
    return {
      state: 'due_today',
      remainingAmount: roundedRemaining,
      isPartial,
      closedAt: null,
      paidAt: null,
      dueDate,
      daysDiff: 0,
    };
  }
  return {
    state: 'upcoming',
    remainingAmount: roundedRemaining,
    isPartial,
    closedAt: null,
    paidAt: null,
    dueDate,
    daysDiff: diff,
  };
}

/**
 * Computes FIFO payment-coverage and due-date status for every transaction row.
 * - Full history: runs exact chronological oldest-first FIFO so closed debts capture
 *   the exact date of the payment that finished covering them.
 * - Paginated subset: anchors unpaid debt backwards from `currentBalance` (since FIFO
 *   always closes oldest debts first, the active balance sits on the newest debts).
 */
export function computeFifoStatuses<T extends FifoTransactionLike>(
  transactions: T[],
  options: ComputeFifoOptions = {},
): Map<string, TxFifoStatus> {
  const result = new Map<string, TxFifoStatus>();
  const todayStr = options.todayStr ?? toLocalDateString();
  const isComplete = options.isCompleteHistory ?? true;

  // Sort oldest -> newest (stable tie-breaker by id)
  const chronological = [...transactions].sort((a, b) => {
    const diff = Date.parse(a.created_at) - Date.parse(b.created_at);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  if (isComplete || options.currentBalance === undefined) {
    const openDebts: Array<{ tx: T; remaining: number }> = [];

    for (const tx of chronological) {
      if (isDebtType(tx.type)) {
        openDebts.push({ tx, remaining: roundMoney(tx.amount) });
      } else {
        result.set(tx.id, {
          state: 'paid',
          remainingAmount: 0,
          isPartial: false,
          closedAt: null,
          paidAt: tx.created_at,
          dueDate: null,
          daysDiff: 0,
        });

        let paymentLeft = roundMoney(tx.amount);
        for (const entry of openDebts) {
          if (paymentLeft <= 0.005) break;
          if (entry.remaining <= 0.005) continue;

          if (paymentLeft + 0.005 >= entry.remaining) {
            paymentLeft = roundMoney(paymentLeft - entry.remaining);
            entry.remaining = 0;
            result.set(entry.tx.id, {
              state: 'closed',
              remainingAmount: 0,
              isPartial: false,
              closedAt: tx.created_at,
              paidAt: null,
              dueDate: entry.tx.due_date ? entry.tx.due_date.slice(0, 10) : null,
              daysDiff: 0,
            });
          } else {
            entry.remaining = roundMoney(entry.remaining - paymentLeft);
            paymentLeft = 0;
          }
        }
      }
    }

    // Any remaining unclosed debts
    for (const entry of openDebts) {
      if (entry.remaining > 0.005 && !result.has(entry.tx.id)) {
        result.set(entry.tx.id, buildOpenDebtStatus(entry.tx, entry.remaining, todayStr));
      }
    }

    return result;
  }

  // Paginated mode: allocate authoritative `currentBalance` backwards onto the newest debts
  let balanceToCover = roundMoney(Math.max(0, options.currentBalance));
  const paymentsNewestFirst = chronological.filter((tx) => !isDebtType(tx.type));

  for (const tx of paymentsNewestFirst) {
    result.set(tx.id, {
      state: 'paid',
      remainingAmount: 0,
      isPartial: false,
      closedAt: null,
      paidAt: tx.created_at,
      dueDate: null,
      daysDiff: 0,
    });
  }

  const debtsNewestFirst = [...chronological]
    .filter((tx) => isDebtType(tx.type))
    .reverse();

  for (const debt of debtsNewestFirst) {
    if (balanceToCover > 0.005) {
      const openPortion = Math.min(roundMoney(debt.amount), balanceToCover);
      balanceToCover = roundMoney(Math.max(0, balanceToCover - openPortion));
      result.set(debt.id, buildOpenDebtStatus(debt, openPortion, todayStr));
    } else {
      // Closed debt: estimate closing payment from loaded payments >= debt date
      const closingPayment = paymentsNewestFirst.find(
        (p) => Date.parse(p.created_at) >= Date.parse(debt.created_at),
      );
      result.set(debt.id, {
        state: 'closed',
        remainingAmount: 0,
        isPartial: false,
        closedAt: closingPayment?.created_at ?? null,
        paidAt: null,
        dueDate: debt.due_date ? debt.due_date.slice(0, 10) : null,
        daysDiff: 0,
      });
    }
  }

  return result;
}

/**
 * Computes the earliest active (unpaid) due_date across a customer's or supplier's
 * full transaction history via FIFO, or null if no unpaid transactions have a due_date.
 */
export function computeEarliestOpenDueDate<T extends FifoTransactionLike>(
  transactions: T[],
  fallbackBalance?: number,
): string | null {
  if (fallbackBalance !== undefined && fallbackBalance <= 0) return null;
  const statuses = computeFifoStatuses(transactions, { isCompleteHistory: true });
  let earliest: string | null = null;

  for (const tx of transactions) {
    if (!isDebtType(tx.type) || !tx.due_date) continue;
    const st = statuses.get(tx.id);
    if (!st || st.state === 'closed') continue;
    const normalized = tx.due_date.slice(0, 10);
    if (!earliest || normalized < earliest) {
      earliest = normalized;
    }
  }

  return earliest;
}
