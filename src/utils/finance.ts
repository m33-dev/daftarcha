import { translations } from '../i18n/translations';
import type { CashEntry, CashPeriod, Customer, Language, Supplier } from '../types';

const MS_PER_DAY = 86_400_000;
export const OVERDUE_DAYS = 14;

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function toLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoToLocalDateString(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return toLocalDateString();
  return toLocalDateString(d);
}

/**
 * Converts a YYYY-MM-DD local date into an ISO timestamp.
 * Uses current time-of-day (or noon fallback) so same-day entries preserve chronological order.
 */
export function buildIsoFromDateInput(dateStr: string | null | undefined): string {
  const today = toLocalDateString();
  if (!dateStr || dateStr.slice(0, 10) === today) {
    return new Date().toISOString();
  }
  const parts = dateStr.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return new Date().toISOString();
  }
  const now = new Date();
  const target = new Date(
    parts[0],
    parts[1] - 1,
    parts[2],
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
  );
  return Number.isNaN(target.getTime()) ? new Date().toISOString() : target.toISOString();
}

export function formatDateGroupLabel(dateKey: string, lang: Language): string {
  const today = toLocalDateString();
  const yesterday = addDaysDateString(-1);
  const t = translations[lang];

  if (dateKey === today) return t.today;
  if (dateKey === yesterday) return t.yesterday;

  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateKey;
  const month = t.monthsShort[parts[1] - 1] ?? '';
  const currentYear = new Date().getFullYear();
  if (parts[0] === currentYear) {
    return `${parts[2]} ${month}`;
  }
  return `${parts[2]} ${month} ${parts[0]}`;
}

export function addDaysDateString(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toLocalDateString(d);
}

export function nextFirstOfMonthDateString(): string {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return toLocalDateString(next);
}

export function isCustomerDueTodayOrPast(customer: Customer): boolean {
  if (customer.balance <= 0 || !customer.due_date) return false;
  return customer.due_date <= toLocalDateString();
}

export type SupplierDueStatus = 'overdue' | 'soon' | 'upcoming' | null;

export function getSupplierDueStatus(supplier: Supplier): SupplierDueStatus {
  if (supplier.balance <= 0 || !supplier.due_date) return null;
  const today = toLocalDateString();
  if (supplier.due_date < today) return 'overdue';
  const tomorrow = addDaysDateString(1);
  if (supplier.due_date <= tomorrow) return 'soon';
  return 'upcoming';
}

export function isSupplierDueTodayOrPast(supplier: Supplier): boolean {
  if (supplier.balance <= 0 || !supplier.due_date) return false;
  return supplier.due_date <= toLocalDateString();
}

export function formatDueDateLabel(dueDate: string | null | undefined, lang: Language): string {
  if (!dueDate) return '';
  const today = toLocalDateString();
  const tomorrow = addDaysDateString(1);
  const t = translations[lang];

  if (dueDate === today) return t.today;
  if (dueDate === tomorrow) return t.tomorrow;

  const parts = dueDate.split('-');
  if (parts.length !== 3) return dueDate;
  const day = Number(parts[2]);
  const monthIdx = Number(parts[1]) - 1;
  const month = t.monthsShort[monthIdx] ?? '';
  return `${day} ${month}`;
}

export function isOverCreditLimit(customer: Customer): boolean {
  return (
    customer.credit_limit !== null &&
    customer.credit_limit > 0 &&
    customer.balance > customer.credit_limit
  );
}

/**
 * Returns true if customer owes money (balance > 0) and has had no payment
 * in more than 14 days (or never paid and oldest debt / creation was >14 days ago).
 */
export function isCustomerOverdue(customer: Customer, nowMs = Date.now()): boolean {
  if (customer.balance <= 0) return false;

  const refIso = customer.last_payment_at ?? customer.oldest_debt_at ?? customer.created_at;
  const refTime = Date.parse(refIso);
  if (Number.isNaN(refTime)) return false;

  return nowMs - refTime > OVERDUE_DAYS * MS_PER_DAY;
}

export function filterCashEntriesByPeriod(entries: CashEntry[], period: CashPeriod): CashEntry[] {
  const now = new Date();
  let cutoffMs: number;

  if (period === 'today') {
    cutoffMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  } else if (period === 'week') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    cutoffMs = startOfToday - 6 * MS_PER_DAY;
  } else {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    cutoffMs = startOfToday - 29 * MS_PER_DAY;
  }

  return entries.filter((entry) => {
    const ts = Date.parse(entry.created_at);
    return !Number.isNaN(ts) && ts >= cutoffMs;
  });
}

export function filterCashEntriesByDays(entries: CashEntry[], days: number): CashEntry[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const cutoffMs = startOfToday - (days - 1) * MS_PER_DAY;
  return entries.filter((entry) => {
    const ts = Date.parse(entry.created_at);
    return !Number.isNaN(ts) && ts >= cutoffMs;
  });
}

export interface CashSummary {
  income: number;
  expense: number;
  profit: number;
  cashIncome: number;
  qrIncome: number;
}

export function summarizeCashEntries(entries: CashEntry[]): CashSummary {
  let income = 0;
  let expense = 0;
  let cashIncome = 0;
  let qrIncome = 0;

  for (const e of entries) {
    if (e.type === 'income') {
      income += e.amount;
      if (e.payment_method === 'qr_card') qrIncome += e.amount;
      else cashIncome += e.amount;
    } else {
      expense += e.amount;
    }
  }

  return {
    income: roundMoney(income),
    expense: roundMoney(expense),
    profit: roundMoney(income - expense),
    cashIncome: roundMoney(cashIncome),
    qrIncome: roundMoney(qrIncome),
  };
}

export interface DailyCashBucket {
  dateKey: string;
  weekdayLabel: string;
  dayNum: string;
  income: number;
  expense: number;
}

export function buildDailyCashSeries(
  entries: CashEntry[],
  lang: Language,
  days = 7,
): DailyCashBucket[] {
  const t = translations[lang];
  const now = new Date();
  const buckets: DailyCashBucket[] = [];
  const byKey = new Map<string, DailyCashBucket>();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = toLocalDateString(d);
    const bucket: DailyCashBucket = {
      dateKey: key,
      weekdayLabel: t.weekdaysShort[d.getDay()] ?? '',
      dayNum: String(d.getDate()),
      income: 0,
      expense: 0,
    };
    buckets.push(bucket);
    byKey.set(key, bucket);
  }

  for (const entry of entries) {
    const d = new Date(entry.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = toLocalDateString(d);
    const bucket = byKey.get(key);
    if (!bucket) continue;
    if (entry.type === 'income') {
      bucket.income = roundMoney(bucket.income + entry.amount);
    } else {
      bucket.expense = roundMoney(bucket.expense + entry.amount);
    }
  }

  return buckets;
}
