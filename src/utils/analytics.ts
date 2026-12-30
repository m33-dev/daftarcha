import { translations } from '../i18n/translations';
import type {
  CashCategory,
  CashEntry,
  Language,
  ReportPeriod,
  SupplierTransaction,
  Transaction,
} from '../types';
import { roundMoney, toLocalDateString } from './finance';

const MS_PER_DAY = 86_400_000;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDayMonth(date: Date, lang: Language): string {
  const month = translations[lang].monthsShort[date.getMonth()] ?? '';
  return `${date.getDate()} ${month}`;
}

export interface CashFlowBucket {
  id: string;
  shortLabel: string;
  subLabel?: string;
  tooltipLabel: string;
  income: number;
  expense: number;
  net: number;
}

export interface CashFlowSeries {
  buckets: CashFlowBucket[];
  avgIncome: number;
  maxVal: number;
  totalIncome: number;
  totalExpense: number;
}

/**
 * Builds income/expense bar series adapted to period:
 * - 7 days: 7 daily buckets
 * - 30 days: 5 six-day buckets covering the last 30 days
 * - 180 days (6 months): 6 monthly buckets
 */
export function buildCashFlowSeries(
  entries: CashEntry[],
  period: ReportPeriod,
  lang: Language,
): CashFlowSeries {
  const t = translations[lang];
  const now = new Date();
  const todayStart = startOfDay(now);

  const buckets: CashFlowBucket[] = [];

  if (period === 7) {
    const byKey = new Map<string, CashFlowBucket>();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(todayStart.getTime() - offset * MS_PER_DAY);
      const key = toLocalDateString(d);
      const bucket: CashFlowBucket = {
        id: key,
        shortLabel: t.weekdaysShort[d.getDay()] ?? '',
        subLabel: String(d.getDate()),
        tooltipLabel: `${t.weekdaysShort[d.getDay()] ?? ''}, ${formatDayMonth(d, lang)}`,
        income: 0,
        expense: 0,
        net: 0,
      };
      buckets.push(bucket);
      byKey.set(key, bucket);
    }

    for (const entry of entries) {
      const d = new Date(entry.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const bucket = byKey.get(toLocalDateString(d));
      if (!bucket) continue;
      if (entry.type === 'income') bucket.income = roundMoney(bucket.income + entry.amount);
      else bucket.expense = roundMoney(bucket.expense + entry.amount);
    }
  } else if (period === 30) {
    // 5 contiguous 6-day buckets covering the last 30 days (offset 29..0)
    const ranges: Array<{ startMs: number; endMs: number; bucket: CashFlowBucket }> = [];
    for (let i = 0; i < 5; i += 1) {
      const startOffset = 29 - i * 6;
      const endOffset = Math.max(0, startOffset - 5);
      const dStart = new Date(todayStart.getTime() - startOffset * MS_PER_DAY);
      const dEnd = new Date(todayStart.getTime() - endOffset * MS_PER_DAY);
      const startMs = dStart.getTime();
      const endMs = dEnd.getTime() + MS_PER_DAY - 1;
      const bucket: CashFlowBucket = {
        id: `${toLocalDateString(dStart)}_${toLocalDateString(dEnd)}`,
        shortLabel: `${dStart.getDate()}–${dEnd.getDate()}`,
        subLabel: t.monthsShort[dEnd.getMonth()] ?? '',
        tooltipLabel: `${formatDayMonth(dStart, lang)} – ${formatDayMonth(dEnd, lang)}`,
        income: 0,
        expense: 0,
        net: 0,
      };
      buckets.push(bucket);
      ranges.push({ startMs, endMs, bucket });
    }

    for (const entry of entries) {
      const ts = Date.parse(entry.created_at);
      if (Number.isNaN(ts)) continue;
      const match = ranges.find((r) => ts >= r.startMs && ts <= r.endMs);
      if (!match) continue;
      if (entry.type === 'income') {
        match.bucket.income = roundMoney(match.bucket.income + entry.amount);
      } else {
        match.bucket.expense = roundMoney(match.bucket.expense + entry.amount);
      }
    }
  } else {
    // 6 monthly buckets ending with current month
    const byMonth = new Map<string, CashFlowBucket>();
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const mLabel = t.monthsShort[d.getMonth()] ?? '';
      const bucket: CashFlowBucket = {
        id: key,
        shortLabel: mLabel,
        subLabel: String(d.getFullYear()).slice(-2),
        tooltipLabel: `${mLabel} ${d.getFullYear()}`,
        income: 0,
        expense: 0,
        net: 0,
      };
      buckets.push(bucket);
      byMonth.set(key, bucket);
    }

    for (const entry of entries) {
      const d = new Date(entry.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = byMonth.get(key);
      if (!bucket) continue;
      if (entry.type === 'income') bucket.income = roundMoney(bucket.income + entry.amount);
      else bucket.expense = roundMoney(bucket.expense + entry.amount);
    }
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let maxVal = 0;

  for (const b of buckets) {
    b.net = roundMoney(b.income - b.expense);
    totalIncome += b.income;
    totalExpense += b.expense;
    if (b.income > maxVal) maxVal = b.income;
    if (b.expense > maxVal) maxVal = b.expense;
  }

  totalIncome = roundMoney(totalIncome);
  totalExpense = roundMoney(totalExpense);
  const avgIncome = buckets.length > 0 ? roundMoney(totalIncome / buckets.length) : 0;

  return { buckets, avgIncome, maxVal, totalIncome, totalExpense };
}

export interface ExpenseSegment {
  category: CashCategory;
  amount: number;
  percent: number;
  color: string;
}

export interface ExpenseBreakdown {
  total: number;
  segments: ExpenseSegment[];
}

const EXPENSE_CATEGORY_COLORS: Record<CashCategory, string> = {
  wholesale: '#f97316', // orange
  rent: '#8b5cf6', // violet
  utilities: '#0ea5e9', // sky
  salary: '#ec4899', // pink
  personal: '#eab308', // amber
  other: '#64748b', // slate
  sales: '#10b981',
  debt_return: '#14b8a6',
};

export function filterEntriesForReportPeriod<T extends { created_at: string }>(
  entries: T[],
  period: ReportPeriod,
): T[] {
  const now = new Date();
  let cutoffMs: number;
  if (period === 180) {
    cutoffMs = new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime();
  } else {
    const todayStart = startOfDay(now).getTime();
    cutoffMs = todayStart - (period - 1) * MS_PER_DAY;
  }
  return entries.filter((e) => {
    const ts = Date.parse(e.created_at);
    return !Number.isNaN(ts) && ts >= cutoffMs;
  });
}

export function buildExpenseBreakdown(
  entries: CashEntry[],
  period: ReportPeriod,
): ExpenseBreakdown {
  const scoped = filterEntriesForReportPeriod(entries, period).filter(
    (e) => e.type === 'expense' && e.amount > 0,
  );
  const totals = new Map<CashCategory, number>();
  let total = 0;

  for (const e of scoped) {
    const cat: CashCategory = e.category ?? 'other';
    totals.set(cat, roundMoney((totals.get(cat) ?? 0) + e.amount));
    total += e.amount;
  }
  total = roundMoney(total);

  if (total <= 0) {
    return { total: 0, segments: [] };
  }

  const segments: ExpenseSegment[] = Array.from(totals.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      percent: Math.round((amount / total) * 100),
      color: EXPENSE_CATEGORY_COLORS[category] ?? '#64748b',
    }))
    .sort((a, b) => b.amount - a.amount);

  return { total, segments };
}

export interface DebtFlowBucket {
  id: string;
  shortLabel: string;
  subLabel?: string;
  tooltipLabel: string;
  issued: number;
  returned: number;
}

export interface DebtFlowSeries {
  buckets: DebtFlowBucket[];
  totalIssued: number;
  totalReturned: number;
  netDelta: number; // issued - returned (>0 means debts grew)
  maxVal: number;
}

export function buildDebtFlowSeries(
  transactions: Transaction[],
  period: ReportPeriod,
  lang: Language,
): DebtFlowSeries {
  const t = translations[lang];
  const now = new Date();
  const todayStart = startOfDay(now);
  const buckets: DebtFlowBucket[] = [];

  if (period === 7) {
    const byKey = new Map<string, DebtFlowBucket>();
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(todayStart.getTime() - offset * MS_PER_DAY);
      const key = toLocalDateString(d);
      const bucket: DebtFlowBucket = {
        id: key,
        shortLabel: t.weekdaysShort[d.getDay()] ?? '',
        subLabel: String(d.getDate()),
        tooltipLabel: `${t.weekdaysShort[d.getDay()] ?? ''}, ${formatDayMonth(d, lang)}`,
        issued: 0,
        returned: 0,
      };
      buckets.push(bucket);
      byKey.set(key, bucket);
    }

    for (const tx of transactions) {
      const d = new Date(tx.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const bucket = byKey.get(toLocalDateString(d));
      if (!bucket) continue;
      if (tx.type === 'debt') bucket.issued = roundMoney(bucket.issued + tx.amount);
      else bucket.returned = roundMoney(bucket.returned + tx.amount);
    }
  } else if (period === 30) {
    const ranges: Array<{ startMs: number; endMs: number; bucket: DebtFlowBucket }> = [];
    for (let i = 0; i < 5; i += 1) {
      const startOffset = 29 - i * 6;
      const endOffset = Math.max(0, startOffset - 5);
      const dStart = new Date(todayStart.getTime() - startOffset * MS_PER_DAY);
      const dEnd = new Date(todayStart.getTime() - endOffset * MS_PER_DAY);
      const startMs = dStart.getTime();
      const endMs = dEnd.getTime() + MS_PER_DAY - 1;
      const bucket: DebtFlowBucket = {
        id: `${toLocalDateString(dStart)}_${toLocalDateString(dEnd)}`,
        shortLabel: `${dStart.getDate()}–${dEnd.getDate()}`,
        subLabel: t.monthsShort[dEnd.getMonth()] ?? '',
        tooltipLabel: `${formatDayMonth(dStart, lang)} – ${formatDayMonth(dEnd, lang)}`,
        issued: 0,
        returned: 0,
      };
      buckets.push(bucket);
      ranges.push({ startMs, endMs, bucket });
    }

    for (const tx of transactions) {
      const ts = Date.parse(tx.created_at);
      if (Number.isNaN(ts)) continue;
      const match = ranges.find((r) => ts >= r.startMs && ts <= r.endMs);
      if (!match) continue;
      if (tx.type === 'debt') {
        match.bucket.issued = roundMoney(match.bucket.issued + tx.amount);
      } else {
        match.bucket.returned = roundMoney(match.bucket.returned + tx.amount);
      }
    }
  } else {
    const byMonth = new Map<string, DebtFlowBucket>();
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const mLabel = t.monthsShort[d.getMonth()] ?? '';
      const bucket: DebtFlowBucket = {
        id: key,
        shortLabel: mLabel,
        subLabel: String(d.getFullYear()).slice(-2),
        tooltipLabel: `${mLabel} ${d.getFullYear()}`,
        issued: 0,
        returned: 0,
      };
      buckets.push(bucket);
      byMonth.set(key, bucket);
    }

    for (const tx of transactions) {
      const d = new Date(tx.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = byMonth.get(key);
      if (!bucket) continue;
      if (tx.type === 'debt') bucket.issued = roundMoney(bucket.issued + tx.amount);
      else bucket.returned = roundMoney(bucket.returned + tx.amount);
    }
  }

  let totalIssued = 0;
  let totalReturned = 0;
  let maxVal = 0;

  for (const b of buckets) {
    totalIssued += b.issued;
    totalReturned += b.returned;
    if (b.issued > maxVal) maxVal = b.issued;
    if (b.returned > maxVal) maxVal = b.returned;
  }

  totalIssued = roundMoney(totalIssued);
  totalReturned = roundMoney(totalReturned);

  return {
    buckets,
    totalIssued,
    totalReturned,
    netDelta: roundMoney(totalIssued - totalReturned),
    maxVal,
  };
}

export interface WeekdayAverageBucket {
  /** 0 = Mon, 1 = Tue, ..., 6 = Sun */
  orderIndex: number;
  /** JS Date.getDay(): 1..6, 0 */
  jsDay: number;
  label: string;
  avgIncome: number;
  totalIncome: number;
  daysCount: number;
}

export interface WeekdayAverageSeries {
  days: WeekdayAverageBucket[];
  bestIndex: number; // -1 if no revenue
  maxAvg: number;
}

/**
 * Average daily income by weekday (Mon -> Sun) over the last 30 days.
 */
export function buildWeekdayAverages(
  entries: CashEntry[],
  lang: Language,
): WeekdayAverageSeries {
  const t = translations[lang];
  const todayStart = startOfDay(new Date());
  const cutoffMs = todayStart.getTime() - 29 * MS_PER_DAY;

  // Count how many times each JS weekday (0..6) appears in the last 30 days
  const dayOccurrences = [0, 0, 0, 0, 0, 0, 0];
  for (let offset = 0; offset < 30; offset += 1) {
    const d = new Date(todayStart.getTime() - offset * MS_PER_DAY);
    dayOccurrences[d.getDay()] += 1;
  }

  const dayTotals = [0, 0, 0, 0, 0, 0, 0];
  for (const e of entries) {
    if (e.type !== 'income') continue;
    const ts = Date.parse(e.created_at);
    if (Number.isNaN(ts) || ts < cutoffMs) continue;
    const d = new Date(ts);
    dayTotals[d.getDay()] = roundMoney(dayTotals[d.getDay()] + e.amount);
  }

  // Order Monday (1) .. Saturday (6), Sunday (0)
  const monToSunJsDays = [1, 2, 3, 4, 5, 6, 0];
  let bestIndex = -1;
  let maxAvg = 0;

  const days: WeekdayAverageBucket[] = monToSunJsDays.map((jsDay, orderIndex) => {
    const count = Math.max(1, dayOccurrences[jsDay]);
    const total = dayTotals[jsDay];
    const avg = roundMoney(total / count);
    if (avg > maxAvg) {
      maxAvg = avg;
      bestIndex = orderIndex;
    }
    return {
      orderIndex,
      jsDay,
      label: t.weekdaysShort[jsDay] ?? '',
      avgIncome: avg,
      totalIncome: total,
      daysCount: count,
    };
  });

  return { days, bestIndex, maxAvg };
}

export interface PeriodComparison {
  currentIncome: number;
  prevIncome: number;
  currentExpense: number;
  prevExpense: number;
  incomeDeltaPct: number | null;
  expenseDeltaPct: number | null;
}

function calcDeltaPct(current: number, prev: number): number | null {
  if (prev <= 0) {
    return current > 0 ? 100 : null;
  }
  return Math.round(((current - prev) / prev) * 100);
}

export function computePeriodComparison(
  entries: CashEntry[],
  period: ReportPeriod,
): PeriodComparison {
  const now = new Date();
  const todayStart = startOfDay(now);

  let currentStartMs: number;
  let prevStartMs: number;
  let prevEndMs: number;

  if (period === 180) {
    currentStartMs = new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime();
    prevStartMs = new Date(now.getFullYear(), now.getMonth() - 11, 1).getTime();
    prevEndMs = currentStartMs - 1;
  } else {
    currentStartMs = todayStart.getTime() - (period - 1) * MS_PER_DAY;
    prevStartMs = currentStartMs - period * MS_PER_DAY;
    prevEndMs = currentStartMs - 1;
  }

  let currentIncome = 0;
  let prevIncome = 0;
  let currentExpense = 0;
  let prevExpense = 0;

  for (const e of entries) {
    const ts = Date.parse(e.created_at);
    if (Number.isNaN(ts)) continue;
    if (ts >= currentStartMs) {
      if (e.type === 'income') currentIncome += e.amount;
      else currentExpense += e.amount;
    } else if (ts >= prevStartMs && ts <= prevEndMs) {
      if (e.type === 'income') prevIncome += e.amount;
      else prevExpense += e.amount;
    }
  }

  currentIncome = roundMoney(currentIncome);
  prevIncome = roundMoney(prevIncome);
  currentExpense = roundMoney(currentExpense);
  prevExpense = roundMoney(prevExpense);

  return {
    currentIncome,
    prevIncome,
    currentExpense,
    prevExpense,
    incomeDeltaPct: calcDeltaPct(currentIncome, prevIncome),
    expenseDeltaPct: calcDeltaPct(currentExpense, prevExpense),
  };
}

export interface DayPaceStats {
  todayOpsCount: number;
  todayIncome: number;
  yesterdayIncome: number;
  deltaPct: number | null;
}

export function computeTodayVsYesterdayPace(entries: CashEntry[]): DayPaceStats {
  const todayStart = startOfDay(new Date()).getTime();
  const yesterdayStart = todayStart - MS_PER_DAY;

  let todayOpsCount = 0;
  let todayIncome = 0;
  let yesterdayIncome = 0;

  for (const e of entries) {
    const ts = Date.parse(e.created_at);
    if (Number.isNaN(ts)) continue;
    if (ts >= todayStart) {
      todayOpsCount += 1;
      if (e.type === 'income') todayIncome += e.amount;
    } else if (ts >= yesterdayStart && ts < todayStart) {
      if (e.type === 'income') yesterdayIncome += e.amount;
    }
  }

  todayIncome = roundMoney(todayIncome);
  yesterdayIncome = roundMoney(yesterdayIncome);

  return {
    todayOpsCount,
    todayIncome,
    yesterdayIncome,
    deltaPct: calcDeltaPct(todayIncome, yesterdayIncome),
  };
}

export interface Debt30DayStats {
  issued: number;
  returned: number;
  returnRatePct: number;
}

export function computeDebt30DayStats(transactions: Transaction[]): Debt30DayStats {
  const cutoffMs = startOfDay(new Date()).getTime() - 29 * MS_PER_DAY;
  let issued = 0;
  let returned = 0;

  for (const tx of transactions) {
    const ts = Date.parse(tx.created_at);
    if (Number.isNaN(ts) || ts < cutoffMs) continue;
    if (tx.type === 'debt') issued += tx.amount;
    else returned += tx.amount;
  }

  issued = roundMoney(issued);
  returned = roundMoney(returned);

  const returnRatePct =
    issued > 0 ? Math.min(999, Math.round((returned / issued) * 100)) : returned > 0 ? 100 : 0;

  return { issued, returned, returnRatePct };
}

export function computeSupplier30DayPaid(supplierTransactions: SupplierTransaction[]): number {
  const cutoffMs = startOfDay(new Date()).getTime() - 29 * MS_PER_DAY;
  let paid = 0;
  for (const tx of supplierTransactions) {
    if (tx.type !== 'paid') continue;
    const ts = Date.parse(tx.created_at);
    if (Number.isNaN(ts) || ts < cutoffMs) continue;
    paid += tx.amount;
  }
  return roundMoney(paid);
}
