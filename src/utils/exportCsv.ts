import { translations } from '../i18n/translations';
import type { Customer, Language } from '../types';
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

export function buildCustomersCsv(customers: Customer[], lang: Language): string {
  const h = translations[lang].csvHeaders;
  const headerRow = [h.name, h.phone, h.balance, h.status, h.notes, h.updatedAt]
    .map(sanitizeCsvCell)
    .join(',');

  const rows = customers.map((customer) => {
    const balance = Math.round(customer.balance * 100) / 100;
    const status = balance > 0 ? h.statusDebt : balance < 0 ? h.statusCredit : h.statusPaid;
    return [
      customer.name,
      formatTajikPhonePlain(customer.phone),
      balance,
      status,
      customer.notes,
      formatIsoForCsv(customer.updated_at),
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return `${UTF8_BOM}${[headerRow, ...rows].join('\r\n')}`;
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

export function downloadCustomersCsv(
  customers: Customer[],
  shopName: string,
  lang: Language,
): void {
  const csv = buildCustomersCsv(customers, lang);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `daftarcha-${buildSafeFilenameSlug(shopName)}-${dateStamp}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Defer revocation slightly for older Android WebViews
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}
