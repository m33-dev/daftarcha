import { translations } from '../i18n/translations';
import type { CashEntry, Customer, Language, ReportPeriod, Supplier } from '../types';
import { formatTajikPhonePlain } from './whatsapp';

const UTF8_BOM = '\uFEFF';
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value.toFixed(2) : '0.00';
  }
  const raw = String(value);
  const guarded = FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  const escaped = guarded.replace(/"/g, '""');
  return /[",\r\n;]/.test(escaped) ? `"${escaped}"` : escaped;
}

function formatIsoForCsv(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function buildSafeFilenameSlug(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zа-яёӣқғҳҷӯ0-9-]/gi, '')
    .slice(0, 32);
  return cleaned || 'shop';
}

function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export function buildCustomersCsv(customers: Customer[], lang: Language): string {
  const h = translations[lang].csvHeaders;
  const headerRow = [
    h.name,
    h.phone,
    h.balance,
    h.creditLimit,
    h.status,
    h.notes,
    h.updatedAt,
  ]
    .map(sanitizeCsvCell)
    .join(',');

  const rows = customers.map((customer) => {
    const balance = Math.round(customer.balance * 100) / 100;
    const status = balance > 0 ? h.statusDebt : balance < 0 ? h.statusCredit : h.statusPaid;
    return [
      customer.name,
      formatTajikPhonePlain(customer.phone),
      balance,
      customer.credit_limit !== null ? customer.credit_limit : '',
      status,
      customer.notes,
      formatIsoForCsv(customer.updated_at),
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return `${UTF8_BOM}${[headerRow, ...rows].join('\r\n')}`;
}

export function downloadCustomersCsv(
  customers: Customer[],
  shopName: string,
  lang: Language,
): void {
  const csv = buildCustomersCsv(customers, lang);
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerCsvDownload(csv, `daftarcha-${buildSafeFilenameSlug(shopName)}-${dateStamp}.csv`);
}

export interface FullReportCsvParams {
  shopName: string;
  periodDays: ReportPeriod;
  income: number;
  expense: number;
  profit: number;
  customersOweUs: number;
  weOweSuppliers: number;
  netDebtPosition: number;
  cashEntries: CashEntry[];
  customers: Customer[];
  suppliers: Supplier[];
  lang: Language;
}

export function buildFullReportCsv(params: FullReportCsvParams): string {
  const {
    shopName,
    periodDays,
    income,
    expense,
    profit,
    customersOweUs,
    weOweSuppliers,
    netDebtPosition,
    cashEntries,
    customers,
    suppliers,
    lang,
  } = params;
  const t = translations[lang];
  const r = t.reportCsv;
  const h = t.csvHeaders;

  const lines: string[] = [];
  const pushRow = (cols: Array<string | number | null | undefined>) => {
    lines.push(cols.map(sanitizeCsvCell).join(','));
  };

  // Section 1: Summary
  pushRow([`${t.appName} — ${shopName}`, r.periodDays(periodDays)]);
  pushRow([r.summarySection]);
  pushRow([r.metricCol, r.valueCol]);
  pushRow([t.cashIncomeLabel, income]);
  pushRow([t.cashExpenseLabel, expense]);
  pushRow([t.reportsNetProfit, profit]);
  pushRow([t.reportsCustomersOweUs, customersOweUs]);
  pushRow([t.reportsWeOweSuppliers, weOweSuppliers]);
  pushRow([t.reportsNetDebtPosition, netDebtPosition]);
  lines.push('');

  // Section 2: Cash Entries
  pushRow([r.cashSection]);
  pushRow([r.dateCol, r.typeCol, r.methodCol, r.categoryCol, r.amountCol, r.commentCol]);
  for (const entry of cashEntries) {
    pushRow([
      formatIsoForCsv(entry.created_at),
      entry.type === 'income' ? t.cashIncomeLabel : t.cashExpenseLabel,
      entry.payment_method === 'qr_card' ? t.cashMethodQr : t.cashMethodCash,
      t.cashCategories[entry.category] ?? entry.category,
      entry.type === 'income' ? entry.amount : -entry.amount,
      entry.comment,
    ]);
  }
  lines.push('');

  // Section 3: Customers
  pushRow([r.customersSection]);
  pushRow([h.name, h.phone, h.balance, h.creditLimit, h.notes, h.updatedAt]);
  for (const c of customers) {
    pushRow([
      c.name,
      formatTajikPhonePlain(c.phone),
      c.balance,
      c.credit_limit !== null ? c.credit_limit : '',
      c.notes,
      formatIsoForCsv(c.updated_at),
    ]);
  }
  lines.push('');

  // Section 4: Suppliers
  pushRow([r.suppliersSection]);
  pushRow([h.name, h.phone, h.balance, h.notes, h.updatedAt]);
  for (const s of suppliers) {
    pushRow([
      s.name,
      formatTajikPhonePlain(s.phone),
      s.balance,
      s.notes,
      formatIsoForCsv(s.updated_at),
    ]);
  }

  return `${UTF8_BOM}${lines.join('\r\n')}`;
}

export function downloadFullReportCsv(params: FullReportCsvParams): void {
  const csv = buildFullReportCsv(params);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `daftarcha-report-${buildSafeFilenameSlug(params.shopName)}-${params.periodDays}d-${dateStamp}.csv`;
  triggerCsvDownload(csv, filename);
}
