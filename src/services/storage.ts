import { translations } from '../i18n/translations';
import { IS_DEMO_MODE, supabase } from '../lib/supabase';
import type {
  CashCategory,
  CashEntry,
  CashPeriod,
  CreateCashEntryInput,
  CreateCustomerInput,
  CreateProductInput,
  CreateProductReturnInput,
  CreateShoppingItemInput,
  CreateSupplierInput,
  CreateSupplierTransactionInput,
  CreateTransactionInput,
  Customer,
  Language,
  LineItem,
  PagedResult,
  PaymentBank,
  Product,
  ProductCategory,
  ProductReturn,
  ProductReturnItem,
  ProductUnit,
  PublicCabinetData,
  RestockProductInput,
  SellerEditPolicy,
  Shop,
  ShoppingItem,
  Supplier,
  SupplierTransaction,
  Transaction,
  UpdateCashEntryInput,
  UpdateCustomerInput,
  UpdateProductInput,
  UpdateSupplierInput,
  UpdateSupplierTransactionInput,
  UpdateTransactionInput,
  UserRole,
} from '../types';
import {
  addDaysDateString,
  filterCashEntriesByPeriod,
  roundMoney,
  toLocalDateString,
} from '../utils/finance';
import { generateDemoQrDataUrl, isValidPaymentBank } from '../utils/paymentQr';
import { computeEarliestOpenDueDate } from '../utils/transactionStatus';
import { normalizeTajikPhone } from '../utils/whatsapp';

const DEMO_STORAGE_KEY = 'daftarcha_demo_v1';
const OFFLINE_QUEUE_KEY = 'daftarcha_offline_queue_v1';

interface DemoDatabase {
  shop: Shop | null;
  customers: Customer[];
  transactions: Transaction[];
  cash_entries: CashEntry[];
  suppliers: Supplier[];
  supplier_transactions: SupplierTransaction[];
  shopping_list: ShoppingItem[];
  products: Product[];
  product_returns: ProductReturn[];
  v2Seeded?: boolean;
  v3Seeded?: boolean;
  v4Seeded?: boolean;
  v5Seeded?: boolean;
  v6Seeded?: boolean;
  v7Seeded?: boolean;
  v8Seeded?: boolean;
  v8StoreOsSeeded?: boolean;
}

function normalizeSellerEditPolicy(value: unknown): SellerEditPolicy {
  if (value === 'none' || value === 'own_15m' || value === 'all') return value;
  return 'own_15m';
}

function getCashPeriodStartIso(period: CashPeriod): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  if (period === 'week') {
    start.setDate(start.getDate() - 6);
  } else if (period === 'month') {
    start.setDate(start.getDate() - 29);
  }
  return start.toISOString();
}

export type OfflineQueueItem =
  | {
      id: string;
      kind: 'transaction';
      shopId: string;
      payload: CreateTransactionInput;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'cash_entry';
      shopId: string;
      payload: CreateCashEntryInput;
      createdAt: string;
    };

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function generateShareToken(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      return Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback below
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`.slice(0, 16);
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function daysAgo(days: number, hourOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(Math.max(8, Math.min(21, 13 + hourOffset)), 15, 0, 0);
  return d.toISOString();
}

function sortCustomers(customers: Customer[]): Customer[] {
  return [...customers].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
}

function sortSuppliers(suppliers: Supplier[]): Supplier[] {
  return [...suppliers].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
}

function sortByCreatedDesc<T extends { created_at: string }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

function sortShoppingList(items: ShoppingItem[]): ShoppingItem[] {
  return [...items].sort((a, b) => {
    if (a.is_bought !== b.is_bought) return a.is_bought ? 1 : -1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

function attachCustomerPaymentMeta(
  customers: Customer[],
  transactions: Array<{ customer_id: string; type: string; created_at: string }>,
): Customer[] {
  const lastPaymentMap = new Map<string, string>();
  const oldestDebtMap = new Map<string, string>();

  for (const tx of transactions) {
    if (tx.type === 'payment') {
      const prev = lastPaymentMap.get(tx.customer_id);
      if (!prev || tx.created_at > prev) {
        lastPaymentMap.set(tx.customer_id, tx.created_at);
      }
    } else if (tx.type === 'debt') {
      const prev = oldestDebtMap.get(tx.customer_id);
      if (!prev || tx.created_at < prev) {
        oldestDebtMap.set(tx.customer_id, tx.created_at);
      }
    }
  }

  return customers.map((c) => ({
    ...c,
    last_payment_at: lastPaymentMap.get(c.id) ?? null,
    oldest_debt_at: oldestDebtMap.get(c.id) ?? null,
  }));
}

// ============================================================================
// Offline Sync Queue (for Supabase Mode)
// ============================================================================

function readOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items: OfflineQueueItem[]): void {
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(OFFLINE_QUEUE_KEY);
    } else {
      window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore storage errors
  }
}

export function getOfflineQueueCount(): number {
  return readOfflineQueue().length;
}

function enqueueOfflineItem(item: OfflineQueueItem): void {
  const queue = readOfflineQueue();
  queue.push(item);
  writeOfflineQueue(queue);
}

function isOfflineNow(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export async function flushOfflineQueue(shopId: string): Promise<number> {
  if (IS_DEMO_MODE || !supabase || isOfflineNow()) return 0;
  const queue = readOfflineQueue();
  if (queue.length === 0) return 0;

  const remaining: OfflineQueueItem[] = [];
  let syncedCount = 0;

  for (const item of queue) {
    if (item.shopId !== shopId) {
      remaining.push(item);
      continue;
    }

    try {
      if (item.kind === 'transaction') {
        const txDueDate =
          item.payload.type === 'debt' && item.payload.due_date
            ? item.payload.due_date.slice(0, 10)
            : null;
        const { error } = await supabase.from('transactions').insert({
          shop_id: shopId,
          customer_id: item.payload.customer_id,
          type: item.payload.type,
          amount: roundMoney(item.payload.amount),
          comment: (item.payload.comment ?? '').trim() || null,
          due_date: txDueDate,
          created_by_role: item.payload.created_by_role ?? 'owner',
          created_at: item.payload.created_at ?? item.createdAt,
        });
        if (error) throw error;

        if (item.payload.type === 'debt' && txDueDate) {
          await supabase
            .from('customers')
            .update({ due_date: txDueDate })
            .eq('id', item.payload.customer_id)
            .eq('shop_id', shopId);
        }
        syncedCount += 1;
      } else if (item.kind === 'cash_entry') {
        const { error } = await supabase.from('cash_entries').insert({
          shop_id: shopId,
          type: item.payload.type,
          payment_method: item.payload.payment_method,
          category: item.payload.category,
          amount: roundMoney(item.payload.amount),
          comment: (item.payload.comment ?? '').trim() || null,
          created_by_role: item.payload.created_by_role ?? 'owner',
          created_at: item.payload.created_at ?? item.createdAt,
        });
        if (error) throw error;
        syncedCount += 1;
      }
    } catch {
      remaining.push(item);
    }
  }

  writeOfflineQueue(remaining);
  return syncedCount;
}

// ============================================================================
// Demo Mode Seeding & Migration
// ============================================================================

function seedV2Collections(shopId: string): {
  cash_entries: CashEntry[];
  suppliers: Supplier[];
  supplier_transactions: SupplierTransaction[];
  shopping_list: ShoppingItem[];
} {
  const cash_entries: CashEntry[] = [
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 1450,
      comment: 'Савдои субҳ ва нисфирӯзӣ',
      created_by_role: 'seller',
      created_at: hoursAgo(1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'qr_card',
      category: 'sales',
      amount: 680,
      comment: 'Пардохт тавассути Alif / DC',
      created_by_role: 'owner',
      created_at: hoursAgo(3),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'wholesale',
      amount: 520,
      comment: 'Хариди нон, шир ва тухм',
      created_by_role: 'seller',
      created_at: hoursAgo(4),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 1620,
      comment: 'Савдои рӯзона',
      created_by_role: 'owner',
      created_at: daysAgo(1, 3),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'qr_card',
      category: 'debt_return',
      amount: 340,
      comment: 'Бозгашти қарзи мизоҷон',
      created_by_role: 'owner',
      created_at: daysAgo(1, 1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'utilities',
      amount: 210,
      comment: 'Барқ ва об',
      created_by_role: 'owner',
      created_at: daysAgo(1, -2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 1380,
      comment: 'Савдои рӯз',
      created_by_role: 'owner',
      created_at: daysAgo(2, 4),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'qr_card',
      category: 'sales',
      amount: 510,
      comment: 'QR Alif',
      created_by_role: 'owner',
      created_at: daysAgo(2, 2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'wholesale',
      amount: 1150,
      comment: 'Бор аз бозори яклухт',
      created_by_role: 'owner',
      created_at: daysAgo(2, -3),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 1540,
      comment: 'Савдои рӯзона',
      created_by_role: 'owner',
      created_at: daysAgo(3, 3),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'personal',
      amount: 180,
      comment: 'Хароҷоти хона',
      created_by_role: 'owner',
      created_at: daysAgo(3, -1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 1290,
      comment: 'Савдои нақдӣ',
      created_by_role: 'owner',
      created_at: daysAgo(4, 2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'qr_card',
      category: 'sales',
      amount: 460,
      comment: 'QR DC',
      created_by_role: 'owner',
      created_at: daysAgo(4, 4),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'wholesale',
      amount: 890,
      comment: 'Нӯшокиҳо ва ширинӣ',
      created_by_role: 'owner',
      created_at: daysAgo(4, -2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 1710,
      comment: 'Савдои рӯзи истироҳат',
      created_by_role: 'owner',
      created_at: daysAgo(5, 3),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'qr_card',
      category: 'rent',
      amount: 1200,
      comment: 'Қисми иҷораи моҳона',
      created_by_role: 'owner',
      created_at: daysAgo(5, -1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 1320,
      comment: 'Савдои рӯз',
      created_by_role: 'owner',
      created_at: daysAgo(6, 2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'qr_card',
      category: 'sales',
      amount: 390,
      comment: 'Корт / QR',
      created_by_role: 'owner',
      created_at: daysAgo(6, 4),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'wholesale',
      amount: 640,
      comment: 'Орд ва макарон',
      created_by_role: 'owner',
      created_at: daysAgo(6, -2),
    },
  ];

  const sup1: Supplier = {
    id: makeId(),
    shop_id: shopId,
    name: 'Анбори Орд «Корвон»',
    phone: '992900445566',
    notes: 'Орд, биринҷ ва макарон · Қатори 4',
    balance: 1850,
    due_date: toLocalDateString(),
    created_at: daysAgo(20),
    updated_at: daysAgo(1, 2),
  };

  const sup2: Supplier = {
    id: makeId(),
    shop_id: shopId,
    name: 'Саидаҳмад (Равған ва Шакар)',
    phone: '992917332211',
    notes: 'Бозори Саховат, анбори 7',
    balance: 640,
    due_date: addDaysDateString(4),
    created_at: daysAgo(15),
    updated_at: daysAgo(2, 1),
  };

  const supplier_transactions: SupplierTransaction[] = [
    {
      id: makeId(),
      shop_id: shopId,
      supplier_id: sup1.id,
      type: 'goods_received',
      amount: 1650,
      comment: 'Орд 50кг (5 халта)',
      due_date: addDaysDateString(-2),
      created_by_role: 'owner',
      created_at: daysAgo(10),
    },
    {
      id: makeId(),
      shop_id: shopId,
      supplier_id: sup1.id,
      type: 'paid',
      amount: 1000,
      comment: 'Пардохти нақдӣ',
      due_date: null,
      created_by_role: 'owner',
      created_at: daysAgo(5),
    },
    {
      id: makeId(),
      shop_id: shopId,
      supplier_id: sup1.id,
      type: 'goods_received',
      amount: 1200,
      comment: 'Биринҷ ва макарон',
      due_date: toLocalDateString(),
      created_by_role: 'seller',
      created_at: daysAgo(1, 2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      supplier_id: sup2.id,
      type: 'goods_received',
      amount: 1140,
      comment: 'Равғани 5л (3 қуттӣ), шакар',
      due_date: addDaysDateString(4),
      created_by_role: 'owner',
      created_at: daysAgo(6),
    },
    {
      id: makeId(),
      shop_id: shopId,
      supplier_id: sup2.id,
      type: 'paid',
      amount: 500,
      comment: 'Қисман тавассути QR',
      due_date: null,
      created_by_role: 'owner',
      created_at: daysAgo(2, 1),
    },
  ];

  const shopping_list: ShoppingItem[] = [
    {
      id: makeId(),
      shop_id: shopId,
      item_name: 'Орд 50кг (Осиё)',
      quantity: '3 халта',
      is_bought: false,
      created_at: hoursAgo(1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      item_name: 'Равғани офтобпараст 5л',
      quantity: '2 қуттӣ',
      is_bought: false,
      created_at: hoursAgo(2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      item_name: 'Шакар',
      quantity: '1 халта',
      is_bought: false,
      created_at: hoursAgo(5),
    },
    {
      id: makeId(),
      shop_id: shopId,
      item_name: 'Чойи кабуд №95',
      quantity: '1 блок',
      is_bought: true,
      created_at: daysAgo(1),
    },
  ];

  return {
    cash_entries,
    suppliers: [sup1, sup2],
    supplier_transactions,
    shopping_list,
  };
}

function seedDemoData(shop: Shop): DemoDatabase {
  const todayStr = toLocalDateString();

  const c1: Customer = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Фарҳод Раҳимов',
    phone: '992901234567',
    notes: 'Хонаи 14, подъезди 2',
    balance: 485,
    credit_limit: 500,
    due_date: todayStr, // due today!
    share_token: 'demo-1',
    is_share_enabled: true,
    created_at: daysAgo(12),
    updated_at: hoursAgo(2),
  };
  const c2: Customer = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Бахтиёр Саидов',
    phone: '992987654321',
    notes: 'Устои мошин, гаражи 3',
    balance: 1420,
    credit_limit: 1000,
    due_date: addDaysDateString(-4),
    share_token: 'demo-2',
    is_share_enabled: true,
    created_at: daysAgo(24),
    updated_at: hoursAgo(6),
  };
  const c3: Customer = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Рустам Ҷӯраев',
    phone: '992927774455',
    notes: 'Ронандаи такси',
    balance: 290,
    credit_limit: 400,
    due_date: addDaysDateString(-3),
    share_token: 'demo-3',
    is_share_enabled: true,
    created_at: daysAgo(25),
    updated_at: daysAgo(1, -2),
  };
  const c4: Customer = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Мадина Каримова',
    phone: '992935551122',
    notes: 'Ҳамсояи тарафи мактаб',
    balance: 125,
    credit_limit: null,
    due_date: todayStr, // due today!
    share_token: 'demo-4',
    is_share_enabled: true,
    created_at: daysAgo(7),
    updated_at: daysAgo(2, 1),
  };
  const c5: Customer = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Зуҳро Мирзоева',
    phone: '992918889900',
    notes: 'Дӯзанда, ошёнаи 1',
    balance: 0,
    credit_limit: 300,
    due_date: null,
    share_token: 'demo-5',
    is_share_enabled: true,
    created_at: daysAgo(14),
    updated_at: daysAgo(3, 3),
  };

  const transactions: Transaction[] = [
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c1.id,
      type: 'debt',
      amount: 100,
      comment: 'Нон, чой, макарон',
      due_date: addDaysDateString(-4),
      created_by_role: 'owner',
      created_at: daysAgo(9),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c1.id,
      type: 'debt',
      amount: 250,
      comment: 'Орд, равған, шакар',
      due_date: todayStr,
      created_by_role: 'owner',
      created_at: daysAgo(6),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c1.id,
      type: 'payment',
      amount: 100,
      comment: 'Қисман баргардонд',
      due_date: null,
      created_by_role: 'owner',
      created_at: daysAgo(2),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c1.id,
      type: 'debt',
      amount: 235,
      comment: 'Маҳсулоти хӯрокворӣ, чой',
      due_date: addDaysDateString(5),
      created_by_role: 'seller',
      created_at: hoursAgo(2),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c2.id,
      type: 'debt',
      amount: 920,
      comment: 'Маҳсулот барои хона',
      due_date: addDaysDateString(-4),
      created_by_role: 'owner',
      created_at: daysAgo(21),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c2.id,
      type: 'debt',
      amount: 500,
      comment: 'Биринҷ, гӯшт, равған',
      due_date: addDaysDateString(7),
      created_by_role: 'owner',
      created_at: hoursAgo(6),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c3.id,
      type: 'debt',
      amount: 490,
      comment: 'Маҳсулоти ҳаррӯза',
      due_date: addDaysDateString(-3),
      created_by_role: 'owner',
      created_at: daysAgo(22),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c3.id,
      type: 'payment',
      amount: 200,
      comment: 'Нақд баргардонд',
      due_date: null,
      created_by_role: 'owner',
      created_at: daysAgo(18),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c4.id,
      type: 'debt',
      amount: 85,
      comment: 'Шакар, шир, тухм',
      due_date: todayStr,
      created_by_role: 'owner',
      created_at: daysAgo(4),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c4.id,
      type: 'debt',
      amount: 40,
      comment: 'Нон ва макарон',
      due_date: null,
      created_by_role: 'seller',
      created_at: daysAgo(2, 1),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c5.id,
      type: 'debt',
      amount: 160,
      comment: 'Равған ва чой',
      due_date: addDaysDateString(-1),
      created_by_role: 'owner',
      created_at: daysAgo(7),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c5.id,
      type: 'payment',
      amount: 160,
      comment: 'Пурра пардохт шуд',
      due_date: null,
      created_by_role: 'owner',
      created_at: daysAgo(3, 3),
    },
  ];

  const v2 = seedV2Collections(shop.id);
  const v8 = seedV8HistoricalAnalytics(shop.id, [c1, c2, c3, c4, c5], v2.suppliers);
  const storeOs = seedV8StoreOsData(shop.id, [c1, c2, c3, c4, c5], v2.suppliers);

  const enrichedShop: Shop = {
    ...shop,
    owner_name: shop.owner_name ?? 'Алишер Назаров',
    city: shop.city ?? 'Душанбе',
    inventory_enabled: shop.inventory_enabled ?? true,
    return_window_days: shop.return_window_days === undefined ? 7 : shop.return_window_days,
    plan: shop.plan ?? 'trial',
    trial_ends_at:
      shop.trial_ends_at ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    plan_expires_at: shop.plan_expires_at ?? null,
    ai_voice_daily_count: shop.ai_voice_daily_count ?? 0,
    ai_voice_monthly_count: shop.ai_voice_monthly_count ?? 0,
    max_products: shop.max_products ?? 500,
    seller_allow_returns: shop.seller_allow_returns ?? false,
  };

  return {
    shop: enrichedShop,
    customers: [c1, c2, c3, c4, c5],
    transactions: [...transactions, ...v8.transactions],
    cash_entries: [...storeOs.cash_entries, ...v2.cash_entries, ...v8.cash_entries],
    suppliers: v2.suppliers,
    supplier_transactions: [...v2.supplier_transactions, ...v8.supplier_transactions],
    shopping_list: v2.shopping_list,
    products: storeOs.products,
    product_returns: storeOs.product_returns,
    v2Seeded: true,
    v3Seeded: true,
    v4Seeded: true,
    v5Seeded: true,
    v6Seeded: true,
    v7Seeded: true,
    v8Seeded: true,
    v8StoreOsSeeded: true,
  };
}

function seedV8StoreOsData(
  shopId: string,
  customers: Customer[],
  suppliers: Supplier[],
): {
  products: Product[];
  cash_entries: CashEntry[];
  product_returns: ProductReturn[];
} {
  const sup1Id = suppliers[0]?.id ?? null;
  const sup2Id = suppliers[1]?.id ?? null;

  const pNotebook: Product = {
    id: makeId(),
    shop_id: shopId,
    name: 'Дафтар 48-варақа',
    category: 'other',
    unit: 'pcs',
    stock: 34,
    min_stock: 10,
    buy_price: 3.5,
    sell_price: 5,
    supplier_id: null,
    created_at: daysAgo(15),
    updated_at: hoursAgo(2),
  };

  const pOil: Product = {
    id: makeId(),
    shop_id: shopId,
    name: 'Равғани офтобпараст 1л',
    category: 'groceries',
    unit: 'l',
    stock: 3, // low stock!
    min_stock: 6,
    buy_price: 18,
    sell_price: 23,
    supplier_id: sup2Id,
    created_at: daysAgo(14),
    updated_at: hoursAgo(3),
  };

  const pSugar: Product = {
    id: makeId(),
    shop_id: shopId,
    name: 'Шакар (вазнӣ)',
    category: 'groceries',
    unit: 'kg',
    stock: 4.5, // low stock + fractional!
    min_stock: 8,
    buy_price: 11.5,
    sell_price: 14,
    supplier_id: sup2Id,
    created_at: daysAgo(14),
    updated_at: hoursAgo(4),
  };

  const products: Product[] = [
    pNotebook,
    pOil,
    pSugar,
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Нони гарм',
      category: 'bakery_dairy',
      unit: 'pcs',
      stock: 18,
      min_stock: 5,
      buy_price: 3,
      sell_price: 4,
      supplier_id: null,
      created_at: daysAgo(10),
      updated_at: hoursAgo(1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Орд «Осиё» 50кг',
      category: 'groceries',
      unit: 'pack',
      stock: 12,
      min_stock: 4,
      buy_price: 290,
      sell_price: 325,
      supplier_id: sup1Id,
      created_at: daysAgo(18),
      updated_at: daysAgo(1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Чойи кабуд №95',
      category: 'drinks',
      unit: 'pack',
      stock: 22,
      min_stock: 6,
      buy_price: 12,
      sell_price: 16,
      supplier_id: sup1Id,
      created_at: daysAgo(12),
      updated_at: daysAgo(2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Кола 1.5л',
      category: 'drinks',
      unit: 'pcs',
      stock: 16,
      min_stock: 6,
      buy_price: 9.5,
      sell_price: 13,
      supplier_id: null,
      created_at: daysAgo(9),
      updated_at: daysAgo(1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Шири тоза 1л',
      category: 'bakery_dairy',
      unit: 'l',
      stock: 11,
      min_stock: 4,
      buy_price: 9,
      sell_price: 12,
      supplier_id: null,
      created_at: daysAgo(6),
      updated_at: hoursAgo(5),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Макарон 1кг',
      category: 'groceries',
      unit: 'pack',
      stock: 19,
      min_stock: 5,
      buy_price: 10,
      sell_price: 13.5,
      supplier_id: sup1Id,
      created_at: daysAgo(11),
      updated_at: daysAgo(3),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Хокаи ҷомашӯӣ 450г',
      category: 'household',
      unit: 'pack',
      stock: 9,
      min_stock: 4,
      buy_price: 14,
      sell_price: 19,
      supplier_id: null,
      created_at: daysAgo(13),
      updated_at: daysAgo(4),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Шоколад «Алёнка»',
      category: 'sweets',
      unit: 'pcs',
      stock: 14,
      min_stock: 5,
      buy_price: 11,
      sell_price: 15,
      supplier_id: null,
      created_at: daysAgo(8),
      updated_at: daysAgo(2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      name: 'Тухм (қуттӣ 10 дона)',
      category: 'bakery_dairy',
      unit: 'pack',
      stock: 8,
      min_stock: 3,
      buy_price: 16,
      sell_price: 20,
      supplier_id: null,
      created_at: daysAgo(5),
      updated_at: hoursAgo(6),
    },
  ];

  const cFirst = customers[0];
  const cFourth = customers[3] ?? cFirst;
  const cash_entries: CashEntry[] = [];
  const product_returns: ProductReturn[] = [];

  if (cFirst) {
    const sale1Id = makeId();
    cash_entries.push({
      id: sale1Id,
      shop_id: shopId,
      customer_id: cFirst.id,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: 100,
      comment: '',
      items: [
        {
          product_id: pNotebook.id,
          name: pNotebook.name,
          unit: 'pcs',
          qty: 20,
          base_price: 5,
          unit_price: 5,
          buy_price: 3.5,
        },
      ],
      discount_amount: 0,
      discount_percent: null,
      cost_total: 70,
      created_by_role: 'owner',
      created_at: hoursAgo(2),
    });

    product_returns.push({
      id: makeId(),
      shop_id: shopId,
      customer_id: cFirst.id,
      source_type: 'cash_sale',
      source_id: sale1Id,
      items: [
        {
          product_id: pNotebook.id,
          name: pNotebook.name,
          unit: 'pcs',
          qty: 2,
          unit_price: 5,
          condition: 'restock',
        },
      ],
      total_amount: 10,
      refund_method: 'cash',
      reason: 'Мувофиқ наомад',
      created_by_role: 'owner',
      created_at: hoursAgo(1),
    });
  }

  if (cFourth) {
    cash_entries.push({
      id: makeId(),
      shop_id: shopId,
      customer_id: cFourth.id,
      type: 'income',
      payment_method: 'qr_card',
      category: 'sales',
      amount: 67,
      comment: '',
      items: [
        {
          product_id: pOil.id,
          name: pOil.name,
          unit: 'l',
          qty: 2,
          base_price: 23,
          unit_price: 23,
          buy_price: 18,
        },
        {
          product_id: pSugar.id,
          name: pSugar.name,
          unit: 'kg',
          qty: 2,
          base_price: 14,
          unit_price: 14,
          buy_price: 11.5,
        },
      ],
      discount_amount: 7,
      discount_percent: null,
      cost_total: 59,
      created_by_role: 'owner',
      created_at: daysAgo(1, 2),
    });
  }

  product_returns.push({
    id: makeId(),
    shop_id: shopId,
    customer_id: null,
    source_type: 'manual',
    source_id: null,
    items: [
      {
        product_id: pOil.id,
        name: pOil.name,
        unit: 'l',
        qty: 1,
        unit_price: 23,
        condition: 'defect',
      },
    ],
    total_amount: 23,
    refund_method: 'cash',
    reason: 'Брак / зарф шикаста',
    created_by_role: 'owner',
    created_at: daysAgo(2, 1),
  });

  return { products, cash_entries, product_returns };
}

/**
 * Generates realistic 30-day + 6-month historical entries (varied weekdays, all 6 expense
 * categories, matched debt/payment pairs, and supplier payments) so all 4 Reports charts,
 * period comparisons, and KPI carousels look alive right away without shifting current balances.
 */
function seedV8HistoricalAnalytics(
  shopId: string,
  customers: Customer[],
  suppliers: Supplier[],
): {
  cash_entries: CashEntry[];
  transactions: Transaction[];
  supplier_transactions: SupplierTransaction[];
} {
  const cash_entries: CashEntry[] = [];
  const transactions: Transaction[] = [];
  const supplier_transactions: SupplierTransaction[] = [];

  // Weekday base multipliers (Sun=0 .. Sat=6) so Friday & Saturday peak naturally
  const weekdayBase: Record<number, number> = {
    0: 1480, // Sun
    1: 1240, // Mon
    2: 1360, // Tue
    3: 1420, // Wed
    4: 1550, // Thu
    5: 1980, // Fri (peak)
    6: 2150, // Sat (peak)
  };

  // Fill days 7..29 (days 0..6 are already covered by seedV2Collections)
  for (let d = 7; d <= 29; d += 1) {
    const dateObj = new Date();
    dateObj.setDate(dateObj.getDate() - d);
    const dow = dateObj.getDay();
    const base = weekdayBase[dow] ?? 1400;
    const jitter = ((d * 73) % 240) - 110;
    const totalDaySales = Math.max(900, Math.round((base + jitter) / 10) * 10);
    const qrShare = d % 3 === 0 ? 0.36 : 0.28;
    const qrAmount = Math.round((totalDaySales * qrShare) / 10) * 10;
    const cashAmount = totalDaySales - qrAmount;

    cash_entries.push({
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'cash',
      category: 'sales',
      amount: cashAmount,
      comment: 'Савдои рӯзона (нақд)',
      created_by_role: d % 4 === 0 ? 'seller' : 'owner',
      created_at: daysAgo(d, 3),
    });

    cash_entries.push({
      id: makeId(),
      shop_id: shopId,
      type: 'income',
      payment_method: 'qr_card',
      category: 'sales',
      amount: qrAmount,
      comment: d % 2 === 0 ? 'Пардохт бо Alif QR' : 'Пардохт бо DC QR',
      created_by_role: 'owner',
      created_at: daysAgo(d, 1),
    });

    // Wholesale restock every 3 days
    if (d % 3 === 1) {
      cash_entries.push({
        id: makeId(),
        shop_id: shopId,
        type: 'expense',
        payment_method: 'cash',
        category: 'wholesale',
        amount: 720 + ((d * 41) % 380),
        comment: 'Хариди бор аз анбор',
        created_by_role: 'owner',
        created_at: daysAgo(d, -2),
      });
    }
  }

  // Diverse expense categories over the last 30 days (so Donut chart shows all 6 slices)
  cash_entries.push(
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'qr_card',
      category: 'rent',
      amount: 1800,
      comment: 'Иҷораи мағоза',
      created_by_role: 'owner',
      created_at: daysAgo(15, 2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'salary',
      amount: 1450,
      comment: 'Маоши фурӯшанда',
      created_by_role: 'owner',
      created_at: daysAgo(12, 1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'qr_card',
      category: 'utilities',
      amount: 340,
      comment: 'Барқ, об ва интернет',
      created_by_role: 'owner',
      created_at: daysAgo(19, 2),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'personal',
      amount: 420,
      comment: 'Хароҷоти оилавӣ',
      created_by_role: 'owner',
      created_at: daysAgo(11, -1),
    },
    {
      id: makeId(),
      shop_id: shopId,
      type: 'expense',
      payment_method: 'cash',
      category: 'other',
      amount: 260,
      comment: 'Халта, скотч ва таъмири хурд',
      created_by_role: 'owner',
      created_at: daysAgo(22, 0),
    },
  );

  // Previous 30-day window & 6-month history so Period Comparison & 6m chart look rich
  const monthlyPoints = [
    { daysBack: 38, incCash: 16200, incQr: 6400, expWholesale: 11200, expRent: 3000, expSalary: 1400 },
    { daysBack: 68, incCash: 14900, incQr: 5800, expWholesale: 10400, expRent: 3000, expSalary: 1400 },
    { daysBack: 98, incCash: 15800, incQr: 5200, expWholesale: 10800, expRent: 2800, expSalary: 1350 },
    { daysBack: 128, incCash: 13900, incQr: 4600, expWholesale: 9600, expRent: 2800, expSalary: 1300 },
    { daysBack: 158, incCash: 13200, incQr: 4100, expWholesale: 9100, expRent: 2800, expSalary: 1300 },
  ];

  for (const m of monthlyPoints) {
    cash_entries.push(
      {
        id: makeId(),
        shop_id: shopId,
        type: 'income',
        payment_method: 'cash',
        category: 'sales',
        amount: m.incCash,
        comment: 'Ҷамъбасти савдои моҳ (нақд)',
        created_by_role: 'owner',
        created_at: daysAgo(m.daysBack, 2),
      },
      {
        id: makeId(),
        shop_id: shopId,
        type: 'income',
        payment_method: 'qr_card',
        category: 'sales',
        amount: m.incQr,
        comment: 'Ҷамъбасти савдои моҳ (QR)',
        created_by_role: 'owner',
        created_at: daysAgo(m.daysBack - 1, 2),
      },
      {
        id: makeId(),
        shop_id: shopId,
        type: 'expense',
        payment_method: 'cash',
        category: 'wholesale',
        amount: m.expWholesale,
        comment: 'Хариди яклухти моҳона',
        created_by_role: 'owner',
        created_at: daysAgo(m.daysBack + 1, 1),
      },
      {
        id: makeId(),
        shop_id: shopId,
        type: 'expense',
        payment_method: 'qr_card',
        category: 'rent',
        amount: m.expRent,
        comment: 'Иҷораи моҳона',
        created_by_role: 'owner',
        created_at: daysAgo(m.daysBack + 2, 1),
      },
      {
        id: makeId(),
        shop_id: shopId,
        type: 'expense',
        payment_method: 'cash',
        category: 'salary',
        amount: m.expSalary,
        comment: 'Маоши фурӯшанда',
        created_by_role: 'owner',
        created_at: daysAgo(m.daysBack, -1),
      },
    );
  }

  // Matched historical customer debt/payment pairs (net 0 effect on current customer balances)
  const cFirst = customers[0];
  const cSecond = customers[1] ?? cFirst;
  const cThird = customers[2] ?? cFirst;
  const cFifth = customers[4] ?? cFirst;

  if (cFirst) {
    const pairs: Array<{
      customer: Customer;
      amount: number;
      debtDaysAgo: number;
      payDaysAgo: number;
      debtComment: string;
      payComment: string;
    }> = [
      {
        customer: cFirst,
        amount: 320,
        debtDaysAgo: 26,
        payDaysAgo: 21,
        debtComment: 'Орд, биринҷ ва чой',
        payComment: 'Бозгашти қарз (нақд)',
      },
      {
        customer: cSecond,
        amount: 480,
        debtDaysAgo: 17,
        payDaysAgo: 13,
        debtComment: 'Равған ва шакар',
        payComment: 'Пардохт бо Alif',
      },
      {
        customer: cThird,
        amount: 260,
        debtDaysAgo: 14,
        payDaysAgo: 10,
        debtComment: 'Маҳсулоти хӯрокворӣ',
        payComment: 'Пурра баргардонд',
      },
      {
        customer: cFifth,
        amount: 190,
        debtDaysAgo: 5,
        payDaysAgo: 1,
        debtComment: 'Маҳсулоти рӯзгор',
        payComment: 'Нақд баргардонд',
      },
      {
        customer: cFirst,
        amount: 410,
        debtDaysAgo: 46,
        payDaysAgo: 39,
        debtComment: 'Харид барои тӯй',
        payComment: 'Пардохти пурра',
      },
      {
        customer: cSecond,
        amount: 550,
        debtDaysAgo: 78,
        payDaysAgo: 69,
        debtComment: 'Маҳсулоти моҳона',
        payComment: 'Бозгашт тавассути корт',
      },
    ];

    for (const p of pairs) {
      transactions.push(
        {
          id: makeId(),
          shop_id: shopId,
          customer_id: p.customer.id,
          type: 'debt',
          amount: p.amount,
          comment: p.debtComment,
          due_date: addDaysDateString(-p.payDaysAgo),
          created_by_role: 'owner',
          created_at: daysAgo(p.debtDaysAgo, 2),
        },
        {
          id: makeId(),
          shop_id: shopId,
          customer_id: p.customer.id,
          type: 'payment',
          amount: p.amount,
          comment: p.payComment,
          due_date: null,
          created_by_role: 'owner',
          created_at: daysAgo(p.payDaysAgo, 1),
        },
      );
    }
  }

  // Matched historical supplier pair within last 30 days (net 0 effect on supplier balance)
  if (suppliers[0]) {
    supplier_transactions.push(
      {
        id: makeId(),
        shop_id: shopId,
        supplier_id: suppliers[0].id,
        type: 'goods_received',
        amount: 1400,
        comment: 'Партияи орд ва шакар',
        due_date: addDaysDateString(-16),
        created_by_role: 'owner',
        created_at: daysAgo(23, 2),
      },
      {
        id: makeId(),
        shop_id: shopId,
        supplier_id: suppliers[0].id,
        type: 'paid',
        amount: 1400,
        comment: 'Пардохти пурра ба анбор',
        due_date: null,
        created_by_role: 'owner',
        created_at: daysAgo(16, 1),
      },
    );
  }

  return { cash_entries, transactions, supplier_transactions };
}

function readDemoDb(): DemoDatabase {
  const empty: DemoDatabase = {
    shop: null,
    customers: [],
    transactions: [],
    cash_entries: [],
    suppliers: [],
    supplier_transactions: [],
    shopping_list: [],
    products: [],
    product_returns: [],
  };

  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<DemoDatabase>;
    const db: DemoDatabase = {
      shop: parsed.shop
        ? {
            ...parsed.shop,
            owner_name: parsed.shop.owner_name ?? null,
            city: parsed.shop.city ?? null,
            inventory_enabled:
              typeof parsed.shop.inventory_enabled === 'boolean'
                ? parsed.shop.inventory_enabled
                : true,
            max_products:
              typeof parsed.shop.max_products === 'number' && parsed.shop.max_products > 0
                ? parsed.shop.max_products
                : 500,
            seller_allow_returns: Boolean(parsed.shop.seller_allow_returns),
            seller_edit_policy: normalizeSellerEditPolicy(parsed.shop.seller_edit_policy),
            seller_strict_privacy: Boolean(parsed.shop.seller_strict_privacy),
            payment_bank: isValidPaymentBank(parsed.shop.payment_bank)
              ? parsed.shop.payment_bank
              : null,
            payment_phone: parsed.shop.payment_phone ?? null,
            payment_card: parsed.shop.payment_card ?? null,
            payment_qr_image: parsed.shop.payment_qr_image ?? null,
            include_payment_in_receipt: parsed.shop.include_payment_in_receipt ?? true,
          }
        : null,
      customers: Array.isArray(parsed.customers)
        ? parsed.customers.map((c, idx) => ({
            ...c,
            credit_limit: c.credit_limit ?? null,
            due_date: c.due_date ?? null,
            share_token:
              typeof c.share_token === 'string' && c.share_token.trim()
                ? c.share_token.trim()
                : `demo-${idx + 1}`,
            is_share_enabled:
              typeof c.is_share_enabled === 'boolean' ? c.is_share_enabled : true,
          }))
        : [],
      transactions: Array.isArray(parsed.transactions)
        ? parsed.transactions.map((tx) => ({
            ...tx,
            due_date: tx.due_date ? String(tx.due_date).slice(0, 10) : null,
            items: Array.isArray(tx.items) ? tx.items : null,
            discount_amount: roundMoney(Number(tx.discount_amount ?? 0)),
            discount_percent:
              tx.discount_percent !== null && tx.discount_percent !== undefined
                ? Number(tx.discount_percent)
                : null,
            cost_total:
              tx.cost_total !== null && tx.cost_total !== undefined
                ? roundMoney(Number(tx.cost_total))
                : null,
            created_by_role: tx.created_by_role === 'seller' ? 'seller' : 'owner',
          }))
        : [],
      cash_entries: Array.isArray(parsed.cash_entries)
        ? parsed.cash_entries.map((e) => ({
            ...e,
            customer_id: e.customer_id ?? null,
            items: Array.isArray(e.items) ? e.items : null,
            discount_amount: roundMoney(Number(e.discount_amount ?? 0)),
            discount_percent:
              e.discount_percent !== null && e.discount_percent !== undefined
                ? Number(e.discount_percent)
                : null,
            cost_total:
              e.cost_total !== null && e.cost_total !== undefined
                ? roundMoney(Number(e.cost_total))
                : null,
            created_by_role: e.created_by_role === 'seller' ? 'seller' : 'owner',
          }))
        : [],
      suppliers: Array.isArray(parsed.suppliers)
        ? parsed.suppliers.map((s) => ({
            ...s,
            due_date: s.due_date ?? null,
          }))
        : [],
      supplier_transactions: Array.isArray(parsed.supplier_transactions)
        ? parsed.supplier_transactions.map((tx) => ({
            ...tx,
            due_date: tx.due_date ? String(tx.due_date).slice(0, 10) : null,
            items: Array.isArray(tx.items) ? tx.items : null,
            created_by_role: tx.created_by_role === 'seller' ? 'seller' : 'owner',
          }))
        : [],
      shopping_list: Array.isArray(parsed.shopping_list) ? parsed.shopping_list : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      product_returns: Array.isArray(parsed.product_returns) ? parsed.product_returns : [],
      v2Seeded: parsed.v2Seeded,
      v3Seeded: parsed.v3Seeded,
      v4Seeded: parsed.v4Seeded,
      v5Seeded: parsed.v5Seeded,
      v6Seeded: parsed.v6Seeded,
      v7Seeded: parsed.v7Seeded,
      v8Seeded: parsed.v8Seeded,
      v8StoreOsSeeded: parsed.v8StoreOsSeeded,
    };

    let mutated = false;
    if (db.shop && !db.v2Seeded) {
      const v2 = seedV2Collections(db.shop.id);
      db.cash_entries = db.cash_entries.length > 0 ? db.cash_entries : v2.cash_entries;
      db.suppliers = db.suppliers.length > 0 ? db.suppliers : v2.suppliers;
      db.supplier_transactions =
        db.supplier_transactions.length > 0
          ? db.supplier_transactions
          : v2.supplier_transactions;
      db.shopping_list = db.shopping_list.length > 0 ? db.shopping_list : v2.shopping_list;
      db.v2Seeded = true;
      mutated = true;
    }

    // Upgrade existing v2 Demo users smoothly so they can immediately see v3 due_date banner
    if (db.shop && !db.v3Seeded) {
      const todayStr = toLocalDateString();
      const debtors = db.customers.filter((c) => c.balance > 0);
      if (debtors.length > 0 && !debtors.some((c) => c.due_date)) {
        debtors[0].due_date = todayStr;
      }
      db.v3Seeded = true;
      mutated = true;
    }

    // Upgrade existing v3 Demo users so Quick QR & Receipt payment block work right away
    if (db.shop && !db.v4Seeded) {
      if (!db.shop.payment_phone && !db.shop.payment_card && !db.shop.payment_qr_image) {
        db.shop.payment_bank = 'alif';
        db.shop.payment_phone = '+992 90 100-20-30';
        db.shop.payment_qr_image = generateDemoQrDataUrl();
        db.shop.include_payment_in_receipt = true;
      }
      db.v4Seeded = true;
      mutated = true;
    }

    // Upgrade existing v4 Demo users so every customer has a persisted share_token
    if (db.shop && !db.v5Seeded) {
      db.v5Seeded = true;
      mutated = true;
    }

    // Upgrade existing v5 Demo users so the first owed supplier has due_date = today
    if (db.shop && !db.v6Seeded) {
      const todayStr = toLocalDateString();
      const owedSuppliers = db.suppliers.filter((s) => s.balance > 0);
      if (owedSuppliers.length > 0 && !owedSuppliers.some((s) => s.due_date)) {
        owedSuppliers[0].due_date = todayStr;
      }
      db.v6Seeded = true;
      mutated = true;
    }

    // Upgrade existing v6 Demo users with per-transaction due dates so FIFO badges display immediately
    if (db.shop && !db.v7Seeded) {
      const hasAnyTxDue = db.transactions.some((tx) => Boolean(tx.due_date));
      if (!hasAnyTxDue) {
        for (const customer of db.customers) {
          if (customer.balance <= 0 || !customer.due_date) continue;
          const debts = db.transactions
            .filter((tx) => tx.customer_id === customer.id && tx.type === 'debt')
            .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
          if (debts[0]) {
            debts[0].due_date = customer.due_date;
          }
        }
      }
      const hasAnySupTxDue = db.supplier_transactions.some((tx) => Boolean(tx.due_date));
      if (!hasAnySupTxDue) {
        for (const supplier of db.suppliers) {
          if (supplier.balance <= 0 || !supplier.due_date) continue;
          const goods = db.supplier_transactions
            .filter((tx) => tx.supplier_id === supplier.id && tx.type === 'goods_received')
            .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
          if (goods[0]) {
            goods[0].due_date = supplier.due_date;
          }
        }
      }
      db.v7Seeded = true;
      mutated = true;
    }

    // Upgrade existing v7 Demo users with 30-day & 6-month analytics data for Reports charts
    if (db.shop && !db.v8Seeded) {
      const v8 = seedV8HistoricalAnalytics(db.shop.id, db.customers, db.suppliers);
      db.cash_entries = [...db.cash_entries, ...v8.cash_entries];
      db.transactions = [...db.transactions, ...v8.transactions];
      db.supplier_transactions = [...db.supplier_transactions, ...v8.supplier_transactions];
      db.v8Seeded = true;
      mutated = true;
    }

    // Upgrade existing Demo users with v8.0 Store OS products, paid customer sales, and returns
    if (db.shop && !db.v8StoreOsSeeded) {
      const storeOs = seedV8StoreOsData(db.shop.id, db.customers, db.suppliers);
      if (db.products.length === 0) db.products = storeOs.products;
      if (db.product_returns.length === 0) db.product_returns = storeOs.product_returns;
      db.cash_entries = [...storeOs.cash_entries, ...db.cash_entries];
      if (!db.shop.owner_name) db.shop.owner_name = 'Алишер Назаров';
      if (!db.shop.city) db.shop.city = 'Душанбе';
      if (typeof db.shop.inventory_enabled !== 'boolean') db.shop.inventory_enabled = true;
      if (!db.shop.max_products) db.shop.max_products = 500;
      db.v8StoreOsSeeded = true;
      mutated = true;
    }

    if (mutated) writeDemoDb(db);
    return db;
  } catch {
    return empty;
  }
}

function writeDemoDb(db: DemoDatabase): void {
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

function recalculateDemoCustomer(
  db: DemoDatabase,
  customerId: string,
  newDueDate?: string | null,
  strictDueRecalc = false,
): Customer {
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer) throw new Error('Customer not found');
  const txs = db.transactions.filter((tx) => tx.customer_id === customerId);
  const balance = txs.reduce(
    (sum, tx) => (tx.type === 'debt' ? sum + Number(tx.amount) : sum - Number(tx.amount)),
    0,
  );
  customer.balance = roundMoney(balance);
  if (customer.balance <= 0) {
    customer.due_date = null;
  } else {
    const earliestOpen = computeEarliestOpenDueDate(txs, customer.balance);
    if (earliestOpen !== null) {
      customer.due_date = earliestOpen;
    } else if (newDueDate !== undefined) {
      customer.due_date = newDueDate;
    } else if (strictDueRecalc) {
      customer.due_date = null;
    }
  }
  customer.updated_at = new Date().toISOString();
  return attachCustomerPaymentMeta([{ ...customer }], txs)[0];
}

function recalculateDemoSupplier(
  db: DemoDatabase,
  supplierId: string,
  newDueDate?: string | null,
  strictDueRecalc = false,
): Supplier {
  const supplier = db.suppliers.find((s) => s.id === supplierId);
  if (!supplier) throw new Error('Supplier not found');
  const txs = db.supplier_transactions.filter((tx) => tx.supplier_id === supplierId);
  const balance = txs.reduce(
    (sum, tx) =>
      tx.type === 'goods_received' ? sum + Number(tx.amount) : sum - Number(tx.amount),
    0,
  );
  supplier.balance = roundMoney(balance);
  if (supplier.balance <= 0) {
    supplier.due_date = null;
  } else {
    const earliestOpen = computeEarliestOpenDueDate(txs, supplier.balance);
    if (earliestOpen !== null) {
      supplier.due_date = earliestOpen;
    } else if (newDueDate !== undefined) {
      supplier.due_date = newDueDate;
    } else if (strictDueRecalc) {
      supplier.due_date = null;
    }
  }
  supplier.updated_at = new Date().toISOString();
  return { ...supplier };
}

function normalizeLineItems(raw: unknown): LineItem[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const validUnits: ProductUnit[] = ['pcs', 'kg', 'l', 'pack'];
  return raw.map((item) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    const rawUnit = String(obj.unit ?? 'pcs');
    const unit: ProductUnit = validUnits.includes(rawUnit as ProductUnit)
      ? (rawUnit as ProductUnit)
      : 'pcs';
    const unitPrice = roundMoney(Number(obj.unit_price ?? obj.base_price ?? 0));
    const basePrice = roundMoney(Number(obj.base_price ?? unitPrice));
    return {
      product_id: obj.product_id ? String(obj.product_id) : null,
      name: String(obj.name ?? ''),
      unit,
      qty: Number(obj.qty ?? 1),
      base_price: basePrice,
      unit_price: unitPrice,
      buy_price:
        obj.buy_price !== null && obj.buy_price !== undefined
          ? roundMoney(Number(obj.buy_price))
          : null,
    };
  });
}

function normalizeShopRow(row: Record<string, unknown>): Shop {
  const rawPlan = row.plan;
  const plan =
    rawPlan === 'free' || rawPlan === 'trial' || rawPlan === 'pro' ? rawPlan : 'trial';
  const rawReturnWindow = row.return_window_days;
  const returnWindowDays =
    rawReturnWindow === null
      ? null
      : typeof rawReturnWindow === 'number' && rawReturnWindow >= 1
        ? Math.round(rawReturnWindow)
        : rawReturnWindow === undefined
          ? 7
          : null;

  return {
    id: String(row.id),
    auth_user_id: row.auth_user_id ? String(row.auth_user_id) : null,
    telegram_id: typeof row.telegram_id === 'number' ? row.telegram_id : null,
    name: String(row.name),
    owner_name: row.owner_name ? String(row.owner_name) : null,
    phone: row.phone ? String(row.phone) : null,
    city: row.city ? String(row.city) : null,
    language: row.language === 'ru' ? 'ru' : 'tg',
    owner_pin_hash: row.owner_pin_hash ? String(row.owner_pin_hash) : null,
    privacy_mode_default: Boolean(row.privacy_mode_default),
    seller_edit_policy: normalizeSellerEditPolicy(row.seller_edit_policy),
    seller_strict_privacy: Boolean(row.seller_strict_privacy),
    seller_allow_returns: Boolean(row.seller_allow_returns),
    return_window_days: returnWindowDays,
    inventory_enabled:
      typeof row.inventory_enabled === 'boolean' ? row.inventory_enabled : true,
    max_products:
      typeof row.max_products === 'number' && row.max_products > 0 ? row.max_products : 500,
    plan,
    trial_ends_at: row.trial_ends_at ? String(row.trial_ends_at) : null,
    plan_expires_at: row.plan_expires_at ? String(row.plan_expires_at) : null,
    ai_voice_daily_count: Number(row.ai_voice_daily_count ?? 0) || 0,
    ai_voice_reset_date: row.ai_voice_reset_date ? String(row.ai_voice_reset_date).slice(0, 10) : null,
    ai_voice_monthly_count: Number(row.ai_voice_monthly_count ?? 0) || 0,
    ai_voice_month: row.ai_voice_month ? String(row.ai_voice_month) : null,
    payment_bank: isValidPaymentBank(row.payment_bank) ? row.payment_bank : null,
    payment_phone: row.payment_phone ? String(row.payment_phone) : null,
    payment_card: row.payment_card ? String(row.payment_card) : null,
    payment_qr_image: row.payment_qr_image ? String(row.payment_qr_image) : null,
    include_payment_in_receipt:
      typeof row.include_payment_in_receipt === 'boolean'
        ? row.include_payment_in_receipt
        : true,
    created_at: String(row.created_at),
  };
}

function normalizeCustomerRow(row: Record<string, unknown>): Customer {
  const rawLimit = row.credit_limit;
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    balance: roundMoney(Number(row.balance ?? 0)),
    credit_limit:
      rawLimit === null || rawLimit === undefined || rawLimit === ''
        ? null
        : roundMoney(Number(rawLimit)),
    due_date: row.due_date ? String(row.due_date).slice(0, 10) : null,
    notes: String(row.notes ?? ''),
    share_token:
      typeof row.share_token === 'string' && row.share_token.trim()
        ? row.share_token.trim()
        : null,
    is_share_enabled:
      typeof row.is_share_enabled === 'boolean' ? row.is_share_enabled : true,
    updated_at: String(row.updated_at ?? new Date().toISOString()),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeTransactionRow(row: Record<string, unknown>): Transaction {
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    customer_id: String(row.customer_id),
    type: row.type === 'payment' ? 'payment' : 'debt',
    amount: roundMoney(Number(row.amount ?? 0)),
    comment: String(row.comment ?? ''),
    due_date: row.due_date ? String(row.due_date).slice(0, 10) : null,
    items: normalizeLineItems(row.items),
    discount_amount: roundMoney(Number(row.discount_amount ?? 0)),
    discount_percent:
      row.discount_percent !== null && row.discount_percent !== undefined
        ? Number(row.discount_percent)
        : null,
    cost_total:
      row.cost_total !== null && row.cost_total !== undefined
        ? roundMoney(Number(row.cost_total))
        : null,
    created_by_role: row.created_by_role === 'seller' ? 'seller' : 'owner',
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeCashEntryRow(row: Record<string, unknown>): CashEntry {
  const validCategories: CashCategory[] = [
    'sales',
    'debt_return',
    'wholesale',
    'rent',
    'utilities',
    'salary',
    'personal',
    'other',
  ];
  const rawCat = String(row.category ?? 'other');
  const category = validCategories.includes(rawCat as CashCategory)
    ? (rawCat as CashCategory)
    : 'other';

  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    customer_id: row.customer_id ? String(row.customer_id) : null,
    type: row.type === 'expense' ? 'expense' : 'income',
    payment_method: row.payment_method === 'qr_card' ? 'qr_card' : 'cash',
    category,
    amount: roundMoney(Number(row.amount ?? 0)),
    comment: String(row.comment ?? ''),
    items: normalizeLineItems(row.items),
    discount_amount: roundMoney(Number(row.discount_amount ?? 0)),
    discount_percent:
      row.discount_percent !== null && row.discount_percent !== undefined
        ? Number(row.discount_percent)
        : null,
    cost_total:
      row.cost_total !== null && row.cost_total !== undefined
        ? roundMoney(Number(row.cost_total))
        : null,
    created_by_role: row.created_by_role === 'seller' ? 'seller' : 'owner',
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeSupplierRow(row: Record<string, unknown>): Supplier {
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    balance: roundMoney(Number(row.balance ?? 0)),
    due_date: row.due_date ? String(row.due_date).slice(0, 10) : null,
    notes: String(row.notes ?? ''),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeSupplierTransactionRow(row: Record<string, unknown>): SupplierTransaction {
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    supplier_id: String(row.supplier_id),
    type: row.type === 'paid' ? 'paid' : 'goods_received',
    amount: roundMoney(Number(row.amount ?? 0)),
    comment: String(row.comment ?? ''),
    due_date: row.due_date ? String(row.due_date).slice(0, 10) : null,
    items: normalizeLineItems(row.items),
    created_by_role: row.created_by_role === 'seller' ? 'seller' : 'owner',
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeProductRow(row: Record<string, unknown>): Product {
  const validCats: ProductCategory[] = [
    'groceries',
    'drinks',
    'bakery_dairy',
    'household',
    'sweets',
    'other',
  ];
  const validUnits: ProductUnit[] = ['pcs', 'kg', 'l', 'pack'];
  const rawCat = String(row.category ?? 'other');
  const rawUnit = String(row.unit ?? 'pcs');
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    name: String(row.name ?? ''),
    category: validCats.includes(rawCat as ProductCategory)
      ? (rawCat as ProductCategory)
      : 'other',
    unit: validUnits.includes(rawUnit as ProductUnit) ? (rawUnit as ProductUnit) : 'pcs',
    stock: Math.round(Number(row.stock ?? 0) * 1000) / 1000,
    min_stock: Math.round(Number(row.min_stock ?? 5) * 1000) / 1000,
    buy_price:
      row.buy_price !== null && row.buy_price !== undefined && row.buy_price !== ''
        ? roundMoney(Number(row.buy_price))
        : null,
    sell_price: roundMoney(Number(row.sell_price ?? 0)),
    supplier_id: row.supplier_id ? String(row.supplier_id) : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
    updated_at: String(row.updated_at ?? new Date().toISOString()),
  };
}

function normalizeProductReturnRow(row: Record<string, unknown>): ProductReturn {
  const rawItems = Array.isArray(row.items) ? row.items : [];
  const items: ProductReturnItem[] = rawItems.map((it) => {
    const o = (it ?? {}) as Record<string, unknown>;
    return {
      product_id: o.product_id ? String(o.product_id) : null,
      name: String(o.name ?? ''),
      unit:
        o.unit === 'kg' || o.unit === 'l' || o.unit === 'pack' ? o.unit : 'pcs',
      qty: Number(o.qty ?? 1),
      unit_price: roundMoney(Number(o.unit_price ?? 0)),
      condition: o.condition === 'defect' ? 'defect' : 'restock',
    };
  });
  const rawSource = String(row.source_type ?? 'manual');
  const source_type =
    rawSource === 'cash_sale' || rawSource === 'debt' ? rawSource : 'manual';
  const rawRefund = String(row.refund_method ?? 'cash');
  const refund_method =
    rawRefund === 'qr_card' || rawRefund === 'reduce_debt' ? rawRefund : 'cash';

  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    customer_id: row.customer_id ? String(row.customer_id) : null,
    source_type,
    source_id: row.source_id ? String(row.source_id) : null,
    items,
    total_amount: roundMoney(Number(row.total_amount ?? 0)),
    refund_method,
    reason: row.reason ? String(row.reason) : null,
    created_by_role: row.created_by_role === 'seller' ? 'seller' : 'owner',
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function normalizeShoppingItemRow(row: Record<string, unknown>): ShoppingItem {
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    item_name: String(row.item_name ?? ''),
    quantity: String(row.quantity ?? ''),
    is_bought: Boolean(row.is_bought),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

async function ensureSupabaseSession(lang: Language): Promise<string> {
  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (sessionData.session?.user?.id) {
    return sessionData.session.user.id;
  }

  const { data: signInData, error: signInError } = await supabase.auth.signInAnonymously();
  if (signInError || !signInData.user?.id) {
    throw new Error(translations[lang].supabaseAuthHint);
  }
  return signInData.user.id;
}

// ============================================================================
// Shop
// ============================================================================

export async function getShop(
  telegramId?: number | null,
  lang: Language = 'tg',
): Promise<Shop | null> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return db.shop ? { ...db.shop } : null;
  }

  if (!supabase) return null;
  const userId = await ensureSupabaseSession(lang);

  let query = supabase.from('shops').select('*').limit(1);
  if (typeof telegramId === 'number') {
    query = query.or(`auth_user_id.eq.${userId},telegram_id.eq.${telegramId}`);
  } else {
    query = query.eq('auth_user_id', userId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return normalizeShopRow(data as Record<string, unknown>);
}

export async function createShop(input: {
  name: string;
  language: Language;
  telegramId?: number | null;
  owner_name?: string | null;
  city?: string | null;
  phone?: string | null;
}): Promise<Shop> {
  const trimmedName = input.name.trim();
  const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  if (IS_DEMO_MODE) {
    const shop: Shop = {
      id: makeId(),
      telegram_id: input.telegramId ?? null,
      name: trimmedName,
      owner_name: input.owner_name?.trim() || null,
      city: input.city?.trim() || null,
      phone: input.phone?.trim() || null,
      language: input.language,
      owner_pin_hash: null,
      privacy_mode_default: false,
      seller_edit_policy: 'own_15m',
      seller_strict_privacy: false,
      return_window_days: 7,
      plan: 'trial',
      trial_ends_at: trialEndsAt,
      plan_expires_at: null,
      ai_voice_daily_count: 0,
      ai_voice_monthly_count: 0,
      payment_bank: 'alif',
      payment_phone: '+992 90 100-20-30',
      payment_card: null,
      payment_qr_image: generateDemoQrDataUrl(),
      include_payment_in_receipt: true,
      created_at: new Date().toISOString(),
    };
    const seeded = seedDemoData(shop);
    writeDemoDb(seeded);
    return { ...seeded.shop! };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const userId = await ensureSupabaseSession(input.language);

  const { data, error } = await supabase
    .from('shops')
    .insert({
      auth_user_id: userId,
      telegram_id: input.telegramId ?? null,
      name: trimmedName,
      owner_name: input.owner_name?.trim() || null,
      city: input.city?.trim() || null,
      phone: input.phone?.trim() || null,
      language: input.language,
      plan: 'trial',
      trial_ends_at: trialEndsAt,
      return_window_days: 7,
    })
    .select('*')
    .single();

  if (error) throw error;
  return normalizeShopRow(data as Record<string, unknown>);
}

export async function updateShop(
  shopId: string,
  patch: {
    name?: string;
    owner_name?: string | null;
    phone?: string | null;
    city?: string | null;
    language?: Language;
    owner_pin_hash?: string | null;
    privacy_mode_default?: boolean;
    seller_edit_policy?: SellerEditPolicy;
    seller_strict_privacy?: boolean;
    seller_allow_returns?: boolean;
    return_window_days?: number | null;
    inventory_enabled?: boolean;
    plan?: 'free' | 'trial' | 'pro';
    trial_ends_at?: string | null;
    plan_expires_at?: string | null;
    ai_voice_daily_count?: number;
    ai_voice_reset_date?: string | null;
    ai_voice_monthly_count?: number;
    ai_voice_month?: string | null;
    payment_bank?: PaymentBank | null;
    payment_phone?: string | null;
    payment_card?: string | null;
    payment_qr_image?: string | null;
    include_payment_in_receipt?: boolean;
  },
): Promise<Shop> {
  const payload: Record<string, unknown> = {};
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.owner_name !== undefined) payload.owner_name = patch.owner_name?.trim() || null;
  if (patch.phone !== undefined) payload.phone = patch.phone?.trim() || null;
  if (patch.city !== undefined) payload.city = patch.city?.trim() || null;
  if (patch.language !== undefined) payload.language = patch.language;
  if (patch.owner_pin_hash !== undefined) payload.owner_pin_hash = patch.owner_pin_hash;
  if (patch.privacy_mode_default !== undefined) {
    payload.privacy_mode_default = patch.privacy_mode_default;
  }
  if (patch.seller_edit_policy !== undefined) {
    payload.seller_edit_policy = patch.seller_edit_policy;
  }
  if (patch.seller_strict_privacy !== undefined) {
    payload.seller_strict_privacy = patch.seller_strict_privacy;
  }
  if (patch.seller_allow_returns !== undefined) {
    payload.seller_allow_returns = patch.seller_allow_returns;
  }
  if (patch.return_window_days !== undefined) {
    payload.return_window_days = patch.return_window_days;
  }
  if (patch.inventory_enabled !== undefined) {
    payload.inventory_enabled = patch.inventory_enabled;
  }
  if (patch.plan !== undefined) payload.plan = patch.plan;
  if (patch.trial_ends_at !== undefined) payload.trial_ends_at = patch.trial_ends_at;
  if (patch.plan_expires_at !== undefined) payload.plan_expires_at = patch.plan_expires_at;
  if (patch.ai_voice_daily_count !== undefined) {
    payload.ai_voice_daily_count = patch.ai_voice_daily_count;
  }
  if (patch.ai_voice_reset_date !== undefined) {
    payload.ai_voice_reset_date = patch.ai_voice_reset_date;
  }
  if (patch.ai_voice_monthly_count !== undefined) {
    payload.ai_voice_monthly_count = patch.ai_voice_monthly_count;
  }
  if (patch.ai_voice_month !== undefined) payload.ai_voice_month = patch.ai_voice_month;
  if (patch.payment_bank !== undefined) payload.payment_bank = patch.payment_bank;
  if (patch.payment_phone !== undefined) {
    payload.payment_phone = patch.payment_phone?.trim() || null;
  }
  if (patch.payment_card !== undefined) {
    payload.payment_card = patch.payment_card?.trim() || null;
  }
  if (patch.payment_qr_image !== undefined) {
    payload.payment_qr_image = patch.payment_qr_image || null;
  }
  if (patch.include_payment_in_receipt !== undefined) {
    payload.include_payment_in_receipt = patch.include_payment_in_receipt;
  }

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    if (!db.shop || db.shop.id !== shopId) throw new Error('Shop not found');
    db.shop = {
      ...db.shop,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.owner_name !== undefined
        ? { owner_name: patch.owner_name?.trim() || null }
        : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone?.trim() || null } : {}),
      ...(patch.city !== undefined ? { city: patch.city?.trim() || null } : {}),
      ...(patch.language !== undefined ? { language: patch.language } : {}),
      ...(patch.owner_pin_hash !== undefined ? { owner_pin_hash: patch.owner_pin_hash } : {}),
      ...(patch.privacy_mode_default !== undefined
        ? { privacy_mode_default: patch.privacy_mode_default }
        : {}),
      ...(patch.seller_edit_policy !== undefined
        ? { seller_edit_policy: patch.seller_edit_policy }
        : {}),
      ...(patch.seller_strict_privacy !== undefined
        ? { seller_strict_privacy: patch.seller_strict_privacy }
        : {}),
      ...(patch.seller_allow_returns !== undefined
        ? { seller_allow_returns: patch.seller_allow_returns }
        : {}),
      ...(patch.return_window_days !== undefined
        ? { return_window_days: patch.return_window_days }
        : {}),
      ...(patch.inventory_enabled !== undefined
        ? { inventory_enabled: patch.inventory_enabled }
        : {}),
      ...(patch.plan !== undefined ? { plan: patch.plan } : {}),
      ...(patch.trial_ends_at !== undefined ? { trial_ends_at: patch.trial_ends_at } : {}),
      ...(patch.plan_expires_at !== undefined ? { plan_expires_at: patch.plan_expires_at } : {}),
      ...(patch.ai_voice_daily_count !== undefined
        ? { ai_voice_daily_count: patch.ai_voice_daily_count }
        : {}),
      ...(patch.ai_voice_reset_date !== undefined
        ? { ai_voice_reset_date: patch.ai_voice_reset_date }
        : {}),
      ...(patch.ai_voice_monthly_count !== undefined
        ? { ai_voice_monthly_count: patch.ai_voice_monthly_count }
        : {}),
      ...(patch.ai_voice_month !== undefined ? { ai_voice_month: patch.ai_voice_month } : {}),
      ...(patch.payment_bank !== undefined ? { payment_bank: patch.payment_bank } : {}),
      ...(patch.payment_phone !== undefined
        ? { payment_phone: patch.payment_phone?.trim() || null }
        : {}),
      ...(patch.payment_card !== undefined
        ? { payment_card: patch.payment_card?.trim() || null }
        : {}),
      ...(patch.payment_qr_image !== undefined
        ? { payment_qr_image: patch.payment_qr_image || null }
        : {}),
      ...(patch.include_payment_in_receipt !== undefined
        ? { include_payment_in_receipt: patch.include_payment_in_receipt }
        : {}),
    };
    writeDemoDb(db);
    return { ...db.shop };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data, error } = await supabase
    .from('shops')
    .update(payload)
    .eq('id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  return normalizeShopRow(data as Record<string, unknown>);
}

export async function incrementShopVoiceUsage(shop: Shop): Promise<Shop> {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const nextDaily =
    shop.ai_voice_reset_date?.slice(0, 10) === today ? (shop.ai_voice_daily_count ?? 0) + 1 : 1;
  const nextMonthly =
    shop.ai_voice_month === month ? (shop.ai_voice_monthly_count ?? 0) + 1 : 1;

  return updateShop(shop.id, {
    ai_voice_daily_count: nextDaily,
    ai_voice_reset_date: today,
    ai_voice_monthly_count: nextMonthly,
    ai_voice_month: month,
  });
}

// ============================================================================
// Customers & Transactions
// ============================================================================

export async function getCustomers(shopId: string): Promise<Customer[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const list = sortCustomers(db.customers.filter((c) => c.shop_id === shopId));
    return attachCustomerPaymentMeta(list, db.transactions);
  }

  if (!supabase) return [];
  const [customersRes, txMetaRes] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .eq('shop_id', shopId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('transactions')
      .select('customer_id, type, created_at')
      .eq('shop_id', shopId),
  ]);

  if (customersRes.error) throw customersRes.error;
  const normalized = (customersRes.data ?? []).map((row) =>
    normalizeCustomerRow(row as Record<string, unknown>),
  );
  const txMeta = (txMetaRes.data ?? []) as Array<{
    customer_id: string;
    type: string;
    created_at: string;
  }>;
  return attachCustomerPaymentMeta(normalized, txMeta);
}

export async function createCustomer(
  shopId: string,
  input: CreateCustomerInput,
  lang: Language = 'tg',
  role: UserRole = 'owner',
): Promise<{ customer: Customer; initialTransaction: Transaction | null }> {
  const name = input.name.trim();
  const phone = normalizeTajikPhone(input.phone ?? '');
  const notes = (input.notes ?? '').trim();
  const creditLimit =
    input.credit_limit !== undefined && input.credit_limit !== null && input.credit_limit > 0
      ? roundMoney(input.credit_limit)
      : null;
  const initialDebt = input.initialDebt && input.initialDebt > 0 ? roundMoney(input.initialDebt) : 0;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const now = new Date().toISOString();
    const customer: Customer = {
      id: makeId(),
      shop_id: shopId,
      name,
      phone,
      balance: 0,
      credit_limit: creditLimit,
      due_date: input.due_date ?? null,
      notes,
      share_token: generateShareToken(),
      is_share_enabled: true,
      created_at: now,
      updated_at: now,
      last_payment_at: null,
      oldest_debt_at: null,
    };
    db.customers.push(customer);

    let initialTransaction: Transaction | null = null;
    if (initialDebt > 0) {
      initialTransaction = {
        id: makeId(),
        shop_id: shopId,
        customer_id: customer.id,
        type: 'debt',
        amount: initialDebt,
        comment: translations[lang].customerInitialDebtComment,
        created_by_role: role,
        created_at: now,
      };
      db.transactions.push(initialTransaction);
      const updated = recalculateDemoCustomer(db, customer.id, input.due_date ?? null);
      writeDemoDb(db);
      return { customer: updated, initialTransaction };
    }

    writeDemoDb(db);
    return { customer: { ...customer }, initialTransaction: null };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data: created, error } = await supabase
    .from('customers')
    .insert({
      shop_id: shopId,
      name,
      phone: phone || null,
      notes: notes || null,
      credit_limit: creditLimit,
      due_date: input.due_date ?? null,
    })
    .select('*')
    .single();

  if (error) throw error;
  let customer = normalizeCustomerRow(created as Record<string, unknown>);
  let initialTransaction: Transaction | null = null;

  if (initialDebt > 0) {
    const added = await addTransaction(shopId, {
      customer_id: customer.id,
      type: 'debt',
      amount: initialDebt,
      comment: translations[lang].customerInitialDebtComment,
      created_by_role: role,
      due_date: input.due_date ?? null,
    });
    if (added.customer) customer = added.customer;
    initialTransaction = added.transaction;
  }

  return { customer, initialTransaction };
}

export async function updateCustomer(
  shopId: string,
  customerId: string,
  patch: UpdateCustomerInput,
): Promise<Customer> {
  const normalizedPhone =
    patch.phone !== undefined ? normalizeTajikPhone(patch.phone) : undefined;
  const creditLimit =
    patch.credit_limit === undefined
      ? undefined
      : patch.credit_limit !== null && patch.credit_limit > 0
        ? roundMoney(patch.credit_limit)
        : null;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const customer = db.customers.find((c) => c.id === customerId && c.shop_id === shopId);
    if (!customer) throw new Error('Customer not found');
    if (patch.name !== undefined) customer.name = patch.name.trim();
    if (normalizedPhone !== undefined) customer.phone = normalizedPhone;
    if (patch.notes !== undefined) customer.notes = patch.notes.trim();
    if (creditLimit !== undefined) customer.credit_limit = creditLimit;
    if (patch.due_date !== undefined) customer.due_date = patch.due_date;
    if (patch.is_share_enabled !== undefined) customer.is_share_enabled = patch.is_share_enabled;
    customer.updated_at = new Date().toISOString();
    writeDemoDb(db);
    const txs = db.transactions.filter((tx) => tx.customer_id === customerId);
    return attachCustomerPaymentMeta([{ ...customer }], txs)[0];
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (normalizedPhone !== undefined) payload.phone = normalizedPhone || null;
  if (patch.notes !== undefined) payload.notes = patch.notes.trim() || null;
  if (creditLimit !== undefined) payload.credit_limit = creditLimit;
  if (patch.due_date !== undefined) payload.due_date = patch.due_date;
  if (patch.is_share_enabled !== undefined) payload.is_share_enabled = patch.is_share_enabled;

  const { data, error } = await supabase
    .from('customers')
    .update(payload)
    .eq('id', customerId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  const txs = await getTransactions(customerId);
  return attachCustomerPaymentMeta([normalizeCustomerRow(data as Record<string, unknown>)], txs)[0];
}

export async function rotateCustomerShareToken(
  shopId: string,
  customerId: string,
): Promise<Customer> {
  const nextToken = generateShareToken();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const customer = db.customers.find((c) => c.id === customerId && c.shop_id === shopId);
    if (!customer) throw new Error('Customer not found');
    customer.share_token = nextToken;
    customer.is_share_enabled = true;
    writeDemoDb(db);
    const txs = db.transactions.filter((tx) => tx.customer_id === customerId);
    return attachCustomerPaymentMeta([{ ...customer }], txs)[0];
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data, error } = await supabase
    .from('customers')
    .update({
      share_token: nextToken,
      is_share_enabled: true,
    })
    .eq('id', customerId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  const txs = await getTransactions(customerId);
  return attachCustomerPaymentMeta([normalizeCustomerRow(data as Record<string, unknown>)], txs)[0];
}

export async function getPublicCustomerCabinet(
  token: string,
): Promise<PublicCabinetData | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  if (IS_DEMO_MODE) {
    let db = readDemoDb();
    if (!db.shop && cleanToken.startsWith('demo-')) {
      const previewShop: Shop = {
        id: 'demo-preview-shop',
        name: 'Мағозаи Баракат',
        language: 'tg',
        payment_bank: 'alif',
        payment_phone: '+992 90 100-20-30',
        payment_card: null,
        payment_qr_image: generateDemoQrDataUrl(),
        include_payment_in_receipt: true,
        created_at: new Date().toISOString(),
      };
      db = seedDemoData(previewShop);
    }

    if (!db.shop) return null;
    const customer = db.customers.find(
      (c) => c.share_token === cleanToken && c.is_share_enabled !== false,
    );
    if (!customer) return null;

    const txs = sortByCreatedDesc(
      db.transactions.filter((tx) => tx.customer_id === customer.id),
    )
      .slice(0, 50)
      .map((tx) => ({
        id: tx.id,
        type: tx.type,
        amount: roundMoney(tx.amount),
        comment: tx.comment,
        created_at: tx.created_at,
      }));

    return {
      shop: {
        name: db.shop.name,
        phone: db.shop.phone ?? null,
        language: db.shop.language,
        payment_bank: db.shop.payment_bank ?? null,
        payment_phone: db.shop.payment_phone ?? null,
        payment_card: db.shop.payment_card ?? null,
        payment_qr_image: db.shop.payment_qr_image ?? null,
      },
      customer: {
        name: customer.name,
        balance: roundMoney(customer.balance),
        due_date: customer.due_date ?? null,
        updated_at: customer.updated_at,
      },
      transactions: txs,
    };
  }

  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_public_customer_cabinet', {
    p_token: cleanToken,
  });

  if (error || !data || typeof data !== 'object') {
    return null;
  }

  const raw = data as Record<string, unknown>;
  const rawShop = raw.shop as Record<string, unknown> | undefined;
  const rawCustomer = raw.customer as Record<string, unknown> | undefined;
  const rawTxs = Array.isArray(raw.transactions) ? raw.transactions : [];

  if (!rawShop || !rawCustomer) return null;

  return {
    shop: {
      name: String(rawShop.name ?? ''),
      phone: rawShop.phone ? String(rawShop.phone) : null,
      language: rawShop.language === 'ru' ? 'ru' : 'tg',
      payment_bank: isValidPaymentBank(rawShop.payment_bank) ? rawShop.payment_bank : null,
      payment_phone: rawShop.payment_phone ? String(rawShop.payment_phone) : null,
      payment_card: rawShop.payment_card ? String(rawShop.payment_card) : null,
      payment_qr_image: rawShop.payment_qr_image ? String(rawShop.payment_qr_image) : null,
    },
    customer: {
      name: String(rawCustomer.name ?? ''),
      balance: roundMoney(Number(rawCustomer.balance ?? 0)),
      due_date: rawCustomer.due_date ? String(rawCustomer.due_date).slice(0, 10) : null,
      updated_at: String(rawCustomer.updated_at ?? new Date().toISOString()),
    },
    transactions: rawTxs.map((item) => {
      const row = item as Record<string, unknown>;
      return {
        id: String(row.id ?? makeId()),
        type: row.type === 'payment' ? 'payment' : 'debt',
        amount: roundMoney(Number(row.amount ?? 0)),
        comment: String(row.comment ?? ''),
        created_at: String(row.created_at ?? new Date().toISOString()),
      };
    }),
  };
}

export async function deleteCustomer(shopId: string, customerId: string): Promise<void> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.customers = db.customers.filter((c) => !(c.id === customerId && c.shop_id === shopId));
    db.transactions = db.transactions.filter(
      (tx) => !(tx.customer_id === customerId && tx.shop_id === shopId),
    );
    writeDemoDb(db);
    return;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase
    .from('customers')
    .delete()
    .eq('id', customerId)
    .eq('shop_id', shopId);

  if (error) throw error;
}

export async function getAllTransactions(shopId: string): Promise<Transaction[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortByCreatedDesc(db.transactions.filter((tx) => tx.shop_id === shopId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })
    .limit(2000);

  if (error) throw error;
  return (data ?? []).map((row) => normalizeTransactionRow(row as Record<string, unknown>));
}

export async function getTransactions(customerId: string): Promise<Transaction[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortByCreatedDesc(db.transactions.filter((tx) => tx.customer_id === customerId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => normalizeTransactionRow(row as Record<string, unknown>));
}

export async function getTransactionsPage(
  customerId: string,
  options: { limit?: number; offset?: number; search?: string } = {},
): Promise<PagedResult<Transaction>> {
  const limit = Math.max(1, options.limit ?? 15);
  const offset = Math.max(0, options.offset ?? 0);
  const q = (options.search ?? '').trim().toLowerCase();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    let all = sortByCreatedDesc(db.transactions.filter((tx) => tx.customer_id === customerId));
    if (q) {
      all = all.filter((tx) => tx.comment.toLowerCase().includes(q));
    }
    const items = all.slice(offset, offset + limit);
    return {
      items,
      total: all.length,
      hasMore: offset + items.length < all.length,
    };
  }

  if (!supabase) return { items: [], total: 0, hasMore: false };
  let query = supabase
    .from('transactions')
    .select('*', { count: 'exact' })
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });

  if (q) {
    query = query.ilike('comment', `%${q}%`);
  }

  const { data, error, count } = await query.range(offset, offset + limit - 1);
  if (error) throw error;
  const items = (data ?? []).map((row) => normalizeTransactionRow(row as Record<string, unknown>));
  const total = count ?? offset + items.length;
  return {
    items,
    total,
    hasMore: offset + items.length < total,
  };
}

export async function addTransaction(
  shopId: string,
  input: CreateTransactionInput,
): Promise<{ transaction: Transaction; customer: Customer | null; queued: boolean }> {
  const amount = roundMoney(input.amount);
  const comment = (input.comment ?? '').trim();
  const role: UserRole = input.created_by_role === 'seller' ? 'seller' : 'owner';
  const createdAt = input.created_at || new Date().toISOString();
  const txDueDate =
    input.type === 'debt' && input.due_date ? input.due_date.slice(0, 10) : null;
  const items = input.items && input.items.length > 0 ? input.items : null;
  const discountAmount = roundMoney(Number(input.discount_amount ?? 0));
  const discountPercent =
    input.discount_percent !== null && input.discount_percent !== undefined
      ? Number(input.discount_percent)
      : null;
  const costTotal =
    input.cost_total !== null && input.cost_total !== undefined
      ? roundMoney(Number(input.cost_total))
      : null;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const transaction: Transaction = {
      id: makeId(),
      shop_id: shopId,
      customer_id: input.customer_id,
      type: input.type,
      amount,
      comment,
      due_date: txDueDate,
      items,
      discount_amount: discountAmount,
      discount_percent: discountPercent,
      cost_total: costTotal,
      created_by_role: role,
      created_at: createdAt,
    };
    db.transactions.push(transaction);
    if (input.type === 'debt' && items) {
      for (const item of items) {
        if (!item.product_id) continue;
        const prod = db.products.find((p) => p.id === item.product_id && p.shop_id === shopId);
        if (prod) {
          prod.stock = Math.max(0, Math.round((prod.stock - item.qty) * 1000) / 1000);
          prod.updated_at = new Date().toISOString();
        }
      }
    }
    const dueUpdate = input.type === 'debt' && txDueDate ? txDueDate : undefined;
    const customer = recalculateDemoCustomer(db, input.customer_id, dueUpdate);
    writeDemoDb(db);
    return { transaction, customer, queued: false };
  }

  // Offline queueing in Supabase mode
  if (!supabase || isOfflineNow()) {
    const localTx: Transaction = {
      id: `offline_${makeId()}`,
      shop_id: shopId,
      customer_id: input.customer_id,
      type: input.type,
      amount,
      comment,
      due_date: txDueDate,
      items,
      discount_amount: discountAmount,
      discount_percent: discountPercent,
      cost_total: costTotal,
      created_by_role: role,
      created_at: createdAt,
      pending_sync: true,
    };
    enqueueOfflineItem({
      id: localTx.id,
      kind: 'transaction',
      shopId,
      payload: {
        ...input,
        amount,
        comment,
        due_date: txDueDate,
        items,
        discount_amount: discountAmount,
        discount_percent: discountPercent,
        cost_total: costTotal,
        created_by_role: role,
        created_at: createdAt,
      },
      createdAt,
    });
    return { transaction: localTx, customer: null, queued: true };
  }

  const { data: txData, error: txError } = await supabase
    .from('transactions')
    .insert({
      shop_id: shopId,
      customer_id: input.customer_id,
      type: input.type,
      amount,
      comment: comment || null,
      due_date: txDueDate,
      items,
      discount_amount: discountAmount,
      discount_percent: discountPercent,
      cost_total: costTotal,
      created_by_role: role,
      created_at: createdAt,
    })
    .select('*')
    .single();

  if (txError) throw txError;
  if (input.type === 'debt' && items) {
    await adjustProductStocks(
      shopId,
      items
        .filter((it): it is LineItem & { product_id: string } => Boolean(it.product_id))
        .map((it) => ({ product_id: it.product_id, delta: -it.qty })),
    );
  }

  const [custRes, txs] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .eq('id', input.customer_id)
      .eq('shop_id', shopId)
      .single(),
    getTransactions(input.customer_id),
  ]);

  if (custRes.error) throw custRes.error;
  let customer = attachCustomerPaymentMeta(
    [normalizeCustomerRow(custRes.data as Record<string, unknown>)],
    txs,
  )[0];

  const nextDue =
    customer.balance <= 0
      ? null
      : computeEarliestOpenDueDate(txs, customer.balance) ?? txDueDate ?? customer.due_date;

  if (nextDue !== customer.due_date) {
    await supabase
      .from('customers')
      .update({ due_date: nextDue })
      .eq('id', input.customer_id)
      .eq('shop_id', shopId);
    customer = { ...customer, due_date: nextDue };
  }

  return {
    transaction: normalizeTransactionRow(txData as Record<string, unknown>),
    customer,
    queued: false,
  };
}

export async function updateTransaction(
  shopId: string,
  customerId: string,
  transactionId: string,
  patch: UpdateTransactionInput,
): Promise<{ transaction: Transaction; customer: Customer }> {
  const nextAmount = patch.amount !== undefined ? roundMoney(patch.amount) : undefined;
  const nextComment = patch.comment !== undefined ? patch.comment.trim() : undefined;
  const nextDueDate =
    patch.due_date === undefined
      ? undefined
      : patch.due_date
        ? patch.due_date.slice(0, 10)
        : null;
  const nextCreatedAt = patch.created_at;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const tx = db.transactions.find(
      (item) =>
        item.id === transactionId && item.customer_id === customerId && item.shop_id === shopId,
    );
    if (!tx) throw new Error('Transaction not found');
    if (nextAmount !== undefined) tx.amount = nextAmount;
    if (nextComment !== undefined) tx.comment = nextComment;
    if (nextDueDate !== undefined) tx.due_date = tx.type === 'debt' ? nextDueDate : null;
    if (nextCreatedAt !== undefined) tx.created_at = nextCreatedAt;
    const customer = recalculateDemoCustomer(db, customerId, undefined, true);
    writeDemoDb(db);
    return { transaction: { ...tx }, customer };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const payload: Record<string, unknown> = {};
  if (nextAmount !== undefined) payload.amount = nextAmount;
  if (nextComment !== undefined) payload.comment = nextComment || null;
  if (nextDueDate !== undefined) payload.due_date = nextDueDate;
  if (nextCreatedAt !== undefined) payload.created_at = nextCreatedAt;

  const { data: txData, error: txError } = await supabase
    .from('transactions')
    .update(payload)
    .eq('id', transactionId)
    .eq('customer_id', customerId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (txError) throw txError;

  const [custRes, txs] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .eq('id', customerId)
      .eq('shop_id', shopId)
      .single(),
    getTransactions(customerId),
  ]);

  if (custRes.error) throw custRes.error;
  let customer = attachCustomerPaymentMeta(
    [normalizeCustomerRow(custRes.data as Record<string, unknown>)],
    txs,
  )[0];

  const nextDue =
    customer.balance <= 0 ? null : computeEarliestOpenDueDate(txs, customer.balance);
  if (nextDue !== customer.due_date) {
    await supabase
      .from('customers')
      .update({ due_date: nextDue })
      .eq('id', customerId)
      .eq('shop_id', shopId);
    customer = { ...customer, due_date: nextDue };
  }

  return {
    transaction: normalizeTransactionRow(txData as Record<string, unknown>),
    customer,
  };
}

export async function deleteTransaction(
  shopId: string,
  customerId: string,
  transactionId: string,
): Promise<Customer> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.transactions = db.transactions.filter(
      (tx) => !(tx.id === transactionId && tx.customer_id === customerId && tx.shop_id === shopId),
    );
    const customer = recalculateDemoCustomer(db, customerId, undefined, true);
    writeDemoDb(db);
    return customer;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error: delError } = await supabase
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .eq('customer_id', customerId)
    .eq('shop_id', shopId);

  if (delError) throw delError;

  const [custRes, txs] = await Promise.all([
    supabase
      .from('customers')
      .select('*')
      .eq('id', customerId)
      .eq('shop_id', shopId)
      .single(),
    getTransactions(customerId),
  ]);

  if (custRes.error) throw custRes.error;
  let customer = attachCustomerPaymentMeta(
    [normalizeCustomerRow(custRes.data as Record<string, unknown>)],
    txs,
  )[0];

  const nextDue =
    customer.balance <= 0 ? null : computeEarliestOpenDueDate(txs, customer.balance);
  if (nextDue !== customer.due_date) {
    await supabase
      .from('customers')
      .update({ due_date: nextDue })
      .eq('id', customerId)
      .eq('shop_id', shopId);
    customer = { ...customer, due_date: nextDue };
  }

  return customer;
}

// ============================================================================
// Cashbox (cash_entries)
// ============================================================================

export async function getCashEntries(shopId: string): Promise<CashEntry[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortByCreatedDesc(db.cash_entries.filter((e) => e.shop_id === shopId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('cash_entries')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => normalizeCashEntryRow(row as Record<string, unknown>));
}

export async function getCashEntriesPage(
  shopId: string,
  options: { limit?: number; offset?: number; period?: CashPeriod; search?: string } = {},
): Promise<PagedResult<CashEntry>> {
  const limit = Math.max(1, options.limit ?? 20);
  const offset = Math.max(0, options.offset ?? 0);
  const period = options.period;
  const q = (options.search ?? '').trim().toLowerCase();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    let all = sortByCreatedDesc(db.cash_entries.filter((e) => e.shop_id === shopId));
    if (period) {
      all = filterCashEntriesByPeriod(all, period);
    }
    if (q) {
      const qDot = q.replace(',', '.');
      const customerNames = new Map(db.customers.map((c) => [c.id, c.name.toLowerCase()]));
      all = all.filter((e) => {
        if (e.comment.toLowerCase().includes(q)) return true;
        if (e.customer_id && (customerNames.get(e.customer_id) ?? '').includes(q)) return true;
        if (e.items?.some((it) => it.name.toLowerCase().includes(q))) return true;
        if (e.category.toLowerCase().includes(q)) return true;
        if (e.payment_method.toLowerCase().includes(q)) return true;
        if (String(e.amount).includes(qDot) || e.amount.toFixed(2).replace('.', ',').includes(q)) {
          return true;
        }
        return false;
      });
    }
    const items = all.slice(offset, offset + limit);
    return {
      items,
      total: all.length,
      hasMore: offset + items.length < all.length,
    };
  }

  if (!supabase) return { items: [], total: 0, hasMore: false };
  let query = supabase
    .from('cash_entries')
    .select('*', { count: 'exact' })
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false });

  if (period) {
    query = query.gte('created_at', getCashPeriodStartIso(period));
  }
  if (q) {
    query = query.ilike('comment', `%${q}%`);
  }

  const { data, error, count } = await query.range(offset, offset + limit - 1);
  if (error) throw error;
  const items = (data ?? []).map((row) => normalizeCashEntryRow(row as Record<string, unknown>));
  const total = count ?? offset + items.length;
  return {
    items,
    total,
    hasMore: offset + items.length < total,
  };
}

export async function addCashEntry(
  shopId: string,
  input: CreateCashEntryInput,
): Promise<{ entry: CashEntry; queued: boolean }> {
  const amount = roundMoney(input.amount);
  const comment = (input.comment ?? '').trim();
  const createdByRole: UserRole = input.created_by_role === 'seller' ? 'seller' : 'owner';
  const createdAt = input.created_at || new Date().toISOString();
  const customerId = input.customer_id || null;
  const items = input.items && input.items.length > 0 ? input.items : null;
  const discountAmount = roundMoney(Number(input.discount_amount ?? 0));
  const discountPercent =
    input.discount_percent !== null && input.discount_percent !== undefined
      ? Number(input.discount_percent)
      : null;
  const costTotal =
    input.cost_total !== null && input.cost_total !== undefined
      ? roundMoney(Number(input.cost_total))
      : null;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const entry: CashEntry = {
      id: makeId(),
      shop_id: shopId,
      customer_id: customerId,
      type: input.type,
      payment_method: input.payment_method,
      category: input.category,
      amount,
      comment,
      items,
      discount_amount: discountAmount,
      discount_percent: discountPercent,
      cost_total: costTotal,
      created_by_role: createdByRole,
      created_at: createdAt,
    };
    db.cash_entries.push(entry);
    if (input.type === 'income' && items) {
      for (const item of items) {
        if (!item.product_id) continue;
        const prod = db.products.find((p) => p.id === item.product_id && p.shop_id === shopId);
        if (prod) {
          prod.stock = Math.max(0, Math.round((prod.stock - item.qty) * 1000) / 1000);
          prod.updated_at = new Date().toISOString();
        }
      }
    }
    writeDemoDb(db);
    return { entry, queued: false };
  }

  if (!supabase || isOfflineNow()) {
    const localEntry: CashEntry = {
      id: `offline_${makeId()}`,
      shop_id: shopId,
      customer_id: customerId,
      type: input.type,
      payment_method: input.payment_method,
      category: input.category,
      amount,
      comment,
      items,
      discount_amount: discountAmount,
      discount_percent: discountPercent,
      cost_total: costTotal,
      created_by_role: createdByRole,
      created_at: createdAt,
      pending_sync: true,
    };
    enqueueOfflineItem({
      id: localEntry.id,
      kind: 'cash_entry',
      shopId,
      payload: {
        ...input,
        customer_id: customerId,
        amount,
        comment,
        items,
        discount_amount: discountAmount,
        discount_percent: discountPercent,
        cost_total: costTotal,
        created_by_role: createdByRole,
        created_at: createdAt,
      },
      createdAt,
    });
    return { entry: localEntry, queued: true };
  }

  const { data, error } = await supabase
    .from('cash_entries')
    .insert({
      shop_id: shopId,
      customer_id: customerId,
      type: input.type,
      payment_method: input.payment_method,
      category: input.category,
      amount,
      comment: comment || null,
      items,
      discount_amount: discountAmount,
      discount_percent: discountPercent,
      cost_total: costTotal,
      created_by_role: createdByRole,
      created_at: createdAt,
    })
    .select('*')
    .single();

  if (error) throw error;
  if (input.type === 'income' && items) {
    await adjustProductStocks(
      shopId,
      items
        .filter((it): it is LineItem & { product_id: string } => Boolean(it.product_id))
        .map((it) => ({ product_id: it.product_id, delta: -it.qty })),
    );
  }
  return { entry: normalizeCashEntryRow(data as Record<string, unknown>), queued: false };
}

export async function updateCashEntry(
  shopId: string,
  entryId: string,
  patch: UpdateCashEntryInput,
): Promise<CashEntry> {
  const nextAmount = patch.amount !== undefined ? roundMoney(patch.amount) : undefined;
  const nextComment = patch.comment !== undefined ? patch.comment.trim() : undefined;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const entry = db.cash_entries.find((e) => e.id === entryId && e.shop_id === shopId);
    if (!entry) throw new Error('Cash entry not found');
    if (nextAmount !== undefined) entry.amount = nextAmount;
    if (patch.payment_method !== undefined) entry.payment_method = patch.payment_method;
    if (patch.category !== undefined) entry.category = patch.category;
    if (nextComment !== undefined) entry.comment = nextComment;
    if (patch.created_at !== undefined) entry.created_at = patch.created_at;
    writeDemoDb(db);
    return { ...entry };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const payload: Record<string, unknown> = {};
  if (nextAmount !== undefined) payload.amount = nextAmount;
  if (patch.payment_method !== undefined) payload.payment_method = patch.payment_method;
  if (patch.category !== undefined) payload.category = patch.category;
  if (nextComment !== undefined) payload.comment = nextComment || null;
  if (patch.created_at !== undefined) payload.created_at = patch.created_at;

  const { data, error } = await supabase
    .from('cash_entries')
    .update(payload)
    .eq('id', entryId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  return normalizeCashEntryRow(data as Record<string, unknown>);
}

export async function deleteCashEntry(shopId: string, entryId: string): Promise<void> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.cash_entries = db.cash_entries.filter(
      (e) => !(e.id === entryId && e.shop_id === shopId),
    );
    writeDemoDb(db);
    return;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase
    .from('cash_entries')
    .delete()
    .eq('id', entryId)
    .eq('shop_id', shopId);

  if (error) throw error;
}

// ============================================================================
// Suppliers & Supplier Transactions
// ============================================================================

export async function getSuppliers(shopId: string): Promise<Supplier[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortSuppliers(db.suppliers.filter((s) => s.shop_id === shopId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('suppliers')
    .select('*')
    .eq('shop_id', shopId)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => normalizeSupplierRow(row as Record<string, unknown>));
}

export async function createSupplier(
  shopId: string,
  input: CreateSupplierInput,
  lang: Language = 'tg',
): Promise<{ supplier: Supplier; initialTransaction: SupplierTransaction | null }> {
  const name = input.name.trim();
  const phone = normalizeTajikPhone(input.phone ?? '');
  const notes = (input.notes ?? '').trim();
  const initialDebt = input.initialDebt && input.initialDebt > 0 ? roundMoney(input.initialDebt) : 0;
  const dueDate = input.due_date ? input.due_date.slice(0, 10) : null;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const now = new Date().toISOString();
    const supplier: Supplier = {
      id: makeId(),
      shop_id: shopId,
      name,
      phone,
      balance: 0,
      due_date: initialDebt > 0 ? dueDate : null,
      notes,
      created_at: now,
      updated_at: now,
    };
    db.suppliers.push(supplier);

    let initialTransaction: SupplierTransaction | null = null;
    if (initialDebt > 0) {
      initialTransaction = {
        id: makeId(),
        shop_id: shopId,
        supplier_id: supplier.id,
        type: 'goods_received',
        amount: initialDebt,
        comment: translations[lang].supplierInitialDebtComment,
        created_by_role: 'owner',
        created_at: now,
      };
      db.supplier_transactions.push(initialTransaction);
      const updated = recalculateDemoSupplier(db, supplier.id, dueDate);
      writeDemoDb(db);
      return { supplier: updated, initialTransaction };
    }

    writeDemoDb(db);
    return { supplier: { ...supplier }, initialTransaction: null };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data: created, error } = await supabase
    .from('suppliers')
    .insert({
      shop_id: shopId,
      name,
      phone: phone || null,
      due_date: initialDebt > 0 ? dueDate : null,
      notes: notes || null,
    })
    .select('*')
    .single();

  if (error) throw error;
  let supplier = normalizeSupplierRow(created as Record<string, unknown>);
  let initialTransaction: SupplierTransaction | null = null;

  if (initialDebt > 0) {
    const added = await addSupplierTransaction(shopId, {
      supplier_id: supplier.id,
      type: 'goods_received',
      amount: initialDebt,
      comment: translations[lang].supplierInitialDebtComment,
      due_date: dueDate,
    });
    supplier = added.supplier;
    initialTransaction = added.transaction;
  }

  return { supplier, initialTransaction };
}

export async function updateSupplier(
  shopId: string,
  supplierId: string,
  patch: UpdateSupplierInput,
): Promise<Supplier> {
  const normalizedPhone =
    patch.phone !== undefined ? normalizeTajikPhone(patch.phone) : undefined;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const supplier = db.suppliers.find((s) => s.id === supplierId && s.shop_id === shopId);
    if (!supplier) throw new Error('Supplier not found');
    if (patch.name !== undefined) supplier.name = patch.name.trim();
    if (normalizedPhone !== undefined) supplier.phone = normalizedPhone;
    if (patch.notes !== undefined) supplier.notes = patch.notes.trim();
    if (patch.due_date !== undefined) {
      supplier.due_date = supplier.balance > 0 && patch.due_date ? patch.due_date.slice(0, 10) : null;
    }
    supplier.updated_at = new Date().toISOString();
    writeDemoDb(db);
    return { ...supplier };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (normalizedPhone !== undefined) payload.phone = normalizedPhone || null;
  if (patch.notes !== undefined) payload.notes = patch.notes.trim() || null;
  if (patch.due_date !== undefined) {
    payload.due_date = patch.due_date ? patch.due_date.slice(0, 10) : null;
  }

  const { data, error } = await supabase
    .from('suppliers')
    .update(payload)
    .eq('id', supplierId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  return normalizeSupplierRow(data as Record<string, unknown>);
}

export async function deleteSupplier(shopId: string, supplierId: string): Promise<void> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.suppliers = db.suppliers.filter((s) => !(s.id === supplierId && s.shop_id === shopId));
    db.supplier_transactions = db.supplier_transactions.filter(
      (tx) => !(tx.supplier_id === supplierId && tx.shop_id === shopId),
    );
    writeDemoDb(db);
    return;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase
    .from('suppliers')
    .delete()
    .eq('id', supplierId)
    .eq('shop_id', shopId);

  if (error) throw error;
}

export async function getAllSupplierTransactions(shopId: string): Promise<SupplierTransaction[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortByCreatedDesc(db.supplier_transactions.filter((tx) => tx.shop_id === shopId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('supplier_transactions')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error) throw error;
  return (data ?? []).map((row) =>
    normalizeSupplierTransactionRow(row as Record<string, unknown>),
  );
}

export async function getSupplierTransactions(supplierId: string): Promise<SupplierTransaction[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortByCreatedDesc(
      db.supplier_transactions.filter((tx) => tx.supplier_id === supplierId),
    );
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('supplier_transactions')
    .select('*')
    .eq('supplier_id', supplierId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) =>
    normalizeSupplierTransactionRow(row as Record<string, unknown>),
  );
}

export async function getSupplierTransactionsPage(
  supplierId: string,
  options: { limit?: number; offset?: number; search?: string } = {},
): Promise<PagedResult<SupplierTransaction>> {
  const limit = Math.max(1, options.limit ?? 15);
  const offset = Math.max(0, options.offset ?? 0);
  const q = (options.search ?? '').trim().toLowerCase();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    let all = sortByCreatedDesc(
      db.supplier_transactions.filter((tx) => tx.supplier_id === supplierId),
    );
    if (q) {
      const qDot = q.replace(',', '.');
      all = all.filter(
        (tx) =>
          tx.comment.toLowerCase().includes(q) ||
          Boolean(tx.items?.some((it) => it.name.toLowerCase().includes(q))) ||
          String(tx.amount).includes(qDot) ||
          tx.amount.toFixed(2).replace('.', ',').includes(q),
      );
    }
    const items = all.slice(offset, offset + limit);
    return {
      items,
      total: all.length,
      hasMore: offset + items.length < all.length,
    };
  }

  if (!supabase) return { items: [], total: 0, hasMore: false };
  let query = supabase
    .from('supplier_transactions')
    .select('*', { count: 'exact' })
    .eq('supplier_id', supplierId)
    .order('created_at', { ascending: false });

  if (q) {
    query = query.ilike('comment', `%${q}%`);
  }

  const { data, error, count } = await query.range(offset, offset + limit - 1);
  if (error) throw error;
  const items = (data ?? []).map((row) =>
    normalizeSupplierTransactionRow(row as Record<string, unknown>),
  );
  const total = count ?? offset + items.length;
  return {
    items,
    total,
    hasMore: offset + items.length < total,
  };
}

export async function addSupplierTransaction(
  shopId: string,
  input: CreateSupplierTransactionInput,
): Promise<{ transaction: SupplierTransaction; supplier: Supplier }> {
  const amount = roundMoney(input.amount);
  const comment = (input.comment ?? '').trim();
  const createdByRole: UserRole = input.created_by_role === 'seller' ? 'seller' : 'owner';
  const createdAt = input.created_at || new Date().toISOString();
  const txDueDate =
    input.type === 'goods_received' && input.due_date ? input.due_date.slice(0, 10) : null;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const transaction: SupplierTransaction = {
      id: makeId(),
      shop_id: shopId,
      supplier_id: input.supplier_id,
      type: input.type,
      amount,
      comment,
      items: input.items && input.items.length > 0 ? input.items : null,
      due_date: txDueDate,
      created_by_role: createdByRole,
      created_at: createdAt,
    };
    db.supplier_transactions.push(transaction);
    const dueUpdate = input.type === 'goods_received' && txDueDate ? txDueDate : undefined;
    const supplier = recalculateDemoSupplier(db, input.supplier_id, dueUpdate);
    writeDemoDb(db);
    return { transaction, supplier };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data: txData, error: txError } = await supabase
    .from('supplier_transactions')
    .insert({
      shop_id: shopId,
      supplier_id: input.supplier_id,
      type: input.type,
      amount,
      comment: comment || null,
      items: input.items && input.items.length > 0 ? input.items : null,
      due_date: txDueDate,
      created_by_role: createdByRole,
      created_at: createdAt,
    })
    .select('*')
    .single();

  if (txError) throw txError;

  const [supRes, txs] = await Promise.all([
    supabase
      .from('suppliers')
      .select('*')
      .eq('id', input.supplier_id)
      .eq('shop_id', shopId)
      .single(),
    getSupplierTransactions(input.supplier_id),
  ]);

  if (supRes.error) throw supRes.error;
  let supplier = normalizeSupplierRow(supRes.data as Record<string, unknown>);

  const nextDue =
    supplier.balance <= 0
      ? null
      : computeEarliestOpenDueDate(txs, supplier.balance) ?? txDueDate ?? supplier.due_date;

  if (nextDue !== supplier.due_date) {
    const { data: updatedDue } = await supabase
      .from('suppliers')
      .update({ due_date: nextDue })
      .eq('id', input.supplier_id)
      .eq('shop_id', shopId)
      .select('*')
      .single();
    if (updatedDue) supplier = normalizeSupplierRow(updatedDue as Record<string, unknown>);
  }

  return {
    transaction: normalizeSupplierTransactionRow(txData as Record<string, unknown>),
    supplier,
  };
}

export async function updateSupplierTransaction(
  shopId: string,
  supplierId: string,
  transactionId: string,
  patch: UpdateSupplierTransactionInput,
): Promise<{ transaction: SupplierTransaction; supplier: Supplier }> {
  const nextAmount = patch.amount !== undefined ? roundMoney(patch.amount) : undefined;
  const nextComment = patch.comment !== undefined ? patch.comment.trim() : undefined;
  const nextDueDate =
    patch.due_date === undefined
      ? undefined
      : patch.due_date
        ? patch.due_date.slice(0, 10)
        : null;
  const nextCreatedAt = patch.created_at;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const tx = db.supplier_transactions.find(
      (item) =>
        item.id === transactionId && item.supplier_id === supplierId && item.shop_id === shopId,
    );
    if (!tx) throw new Error('Supplier transaction not found');
    if (nextAmount !== undefined) tx.amount = nextAmount;
    if (nextComment !== undefined) tx.comment = nextComment;
    if (nextDueDate !== undefined) {
      tx.due_date = tx.type === 'goods_received' ? nextDueDate : null;
    }
    if (nextCreatedAt !== undefined) tx.created_at = nextCreatedAt;
    const supplier = recalculateDemoSupplier(db, supplierId, undefined, true);
    writeDemoDb(db);
    return { transaction: { ...tx }, supplier };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const payload: Record<string, unknown> = {};
  if (nextAmount !== undefined) payload.amount = nextAmount;
  if (nextComment !== undefined) payload.comment = nextComment || null;
  if (nextDueDate !== undefined) payload.due_date = nextDueDate;
  if (nextCreatedAt !== undefined) payload.created_at = nextCreatedAt;

  const { data: txData, error: txError } = await supabase
    .from('supplier_transactions')
    .update(payload)
    .eq('id', transactionId)
    .eq('supplier_id', supplierId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (txError) throw txError;

  const [supRes, txs] = await Promise.all([
    supabase
      .from('suppliers')
      .select('*')
      .eq('id', supplierId)
      .eq('shop_id', shopId)
      .single(),
    getSupplierTransactions(supplierId),
  ]);

  if (supRes.error) throw supRes.error;
  let supplier = normalizeSupplierRow(supRes.data as Record<string, unknown>);

  const nextDue =
    supplier.balance <= 0 ? null : computeEarliestOpenDueDate(txs, supplier.balance);
  if (nextDue !== supplier.due_date) {
    const { data: updatedDue } = await supabase
      .from('suppliers')
      .update({ due_date: nextDue })
      .eq('id', supplierId)
      .eq('shop_id', shopId)
      .select('*')
      .single();
    if (updatedDue) supplier = normalizeSupplierRow(updatedDue as Record<string, unknown>);
  }

  return {
    transaction: normalizeSupplierTransactionRow(txData as Record<string, unknown>),
    supplier,
  };
}

export async function deleteSupplierTransaction(
  shopId: string,
  supplierId: string,
  transactionId: string,
): Promise<Supplier> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.supplier_transactions = db.supplier_transactions.filter(
      (tx) => !(tx.id === transactionId && tx.supplier_id === supplierId && tx.shop_id === shopId),
    );
    const supplier = recalculateDemoSupplier(db, supplierId, undefined, true);
    writeDemoDb(db);
    return supplier;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error: delError } = await supabase
    .from('supplier_transactions')
    .delete()
    .eq('id', transactionId)
    .eq('supplier_id', supplierId)
    .eq('shop_id', shopId);

  if (delError) throw delError;

  const [supRes, txs] = await Promise.all([
    supabase
      .from('suppliers')
      .select('*')
      .eq('id', supplierId)
      .eq('shop_id', shopId)
      .single(),
    getSupplierTransactions(supplierId),
  ]);

  if (supRes.error) throw supRes.error;
  let supplier = normalizeSupplierRow(supRes.data as Record<string, unknown>);

  const nextDue =
    supplier.balance <= 0 ? null : computeEarliestOpenDueDate(txs, supplier.balance);
  if (nextDue !== supplier.due_date) {
    const { data: updatedDue } = await supabase
      .from('suppliers')
      .update({ due_date: nextDue })
      .eq('id', supplierId)
      .eq('shop_id', shopId)
      .select('*')
      .single();
    if (updatedDue) supplier = normalizeSupplierRow(updatedDue as Record<string, unknown>);
  }

  return supplier;
}

// ============================================================================
// Shopping List (shopping_list)
// ============================================================================

export async function getShoppingList(shopId: string): Promise<ShoppingItem[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortShoppingList(db.shopping_list.filter((item) => item.shop_id === shopId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('shopping_list')
    .select('*')
    .eq('shop_id', shopId)
    .order('is_bought', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => normalizeShoppingItemRow(row as Record<string, unknown>));
}

export async function addShoppingItem(
  shopId: string,
  input: CreateShoppingItemInput,
): Promise<ShoppingItem> {
  const itemName = input.item_name.trim();
  const quantity = (input.quantity ?? '').trim();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const item: ShoppingItem = {
      id: makeId(),
      shop_id: shopId,
      item_name: itemName,
      quantity,
      is_bought: false,
      created_at: new Date().toISOString(),
    };
    db.shopping_list.push(item);
    writeDemoDb(db);
    return item;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data, error } = await supabase
    .from('shopping_list')
    .insert({
      shop_id: shopId,
      item_name: itemName,
      quantity: quantity || null,
      is_bought: false,
    })
    .select('*')
    .single();

  if (error) throw error;
  return normalizeShoppingItemRow(data as Record<string, unknown>);
}

export async function toggleShoppingItem(
  shopId: string,
  itemId: string,
  isBought: boolean,
): Promise<ShoppingItem> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const item = db.shopping_list.find((i) => i.id === itemId && i.shop_id === shopId);
    if (!item) throw new Error('Shopping item not found');
    item.is_bought = isBought;
    writeDemoDb(db);
    return { ...item };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data, error } = await supabase
    .from('shopping_list')
    .update({ is_bought: isBought })
    .eq('id', itemId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  return normalizeShoppingItemRow(data as Record<string, unknown>);
}

export async function deleteShoppingItem(shopId: string, itemId: string): Promise<void> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.shopping_list = db.shopping_list.filter(
      (i) => !(i.id === itemId && i.shop_id === shopId),
    );
    writeDemoDb(db);
    return;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase
    .from('shopping_list')
    .delete()
    .eq('id', itemId)
    .eq('shop_id', shopId);

  if (error) throw error;
}

export async function clearBoughtShoppingItems(shopId: string): Promise<void> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.shopping_list = db.shopping_list.filter(
      (i) => !(i.shop_id === shopId && i.is_bought),
    );
    writeDemoDb(db);
    return;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase
    .from('shopping_list')
    .delete()
    .eq('shop_id', shopId)
    .eq('is_bought', true);

  if (error) throw error;
}

// ============================================================================
// Demo Reset
// ============================================================================

export async function resetDemoData(shopName?: string, language?: Language): Promise<Shop> {
  const existing = readDemoDb().shop;
  const shop: Shop = {
    id: existing?.id ?? makeId(),
    telegram_id: existing?.telegram_id ?? null,
    name: (shopName ?? existing?.name ?? 'Мағозаи Баракат').trim(),
    language: language ?? existing?.language ?? 'tg',
    owner_pin_hash: existing?.owner_pin_hash ?? null,
    privacy_mode_default: existing?.privacy_mode_default ?? false,
    seller_edit_policy: existing?.seller_edit_policy ?? 'own_15m',
    seller_strict_privacy: existing?.seller_strict_privacy ?? false,
    payment_bank: existing?.payment_bank ?? 'alif',
    payment_phone: existing?.payment_phone ?? '+992 90 100-20-30',
    payment_card: existing?.payment_card ?? null,
    payment_qr_image: existing?.payment_qr_image ?? generateDemoQrDataUrl(),
    include_payment_in_receipt: existing?.include_payment_in_receipt ?? true,
    created_at: new Date().toISOString(),
  };
  const seeded = seedDemoData(shop);
  writeDemoDb(seeded);
  return { ...shop };
}

// ============================================================================
// Products (Lightweight Inventory up to 500 items) & Product Returns (v8.0)
// ============================================================================

export async function getProducts(shopId: string): Promise<Product[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return [...db.products]
      .filter((p) => p.shop_id === shopId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('shop_id', shopId)
    .order('name', { ascending: true })
    .limit(600);

  if (error) throw error;
  return (data ?? []).map((row) => normalizeProductRow(row as Record<string, unknown>));
}

export async function createProduct(
  shopId: string,
  input: CreateProductInput,
): Promise<Product> {
  const now = new Date().toISOString();
  const stock = Math.max(0, Math.round(Number(input.stock ?? 0) * 1000) / 1000);
  const minStock = Math.max(0, Math.round(Number(input.min_stock ?? 5) * 1000) / 1000);
  const sellPrice = Math.max(0, roundMoney(Number(input.sell_price ?? 0)));
  const buyPrice =
    input.buy_price !== null && input.buy_price !== undefined
      ? Math.max(0, roundMoney(Number(input.buy_price)))
      : null;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const maxProducts = db.shop?.max_products ?? 500;
    const count = db.products.filter((p) => p.shop_id === shopId).length;
    if (count >= maxProducts) {
      throw new Error(`Product limit reached (${maxProducts})`);
    }
    const product: Product = {
      id: makeId(),
      shop_id: shopId,
      name: input.name.trim(),
      category: input.category,
      unit: input.unit,
      stock,
      min_stock: minStock,
      buy_price: buyPrice,
      sell_price: sellPrice,
      supplier_id: input.supplier_id || null,
      created_at: now,
      updated_at: now,
    };
    db.products.push(product);
    writeDemoDb(db);
    return { ...product };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data, error } = await supabase
    .from('products')
    .insert({
      shop_id: shopId,
      name: input.name.trim(),
      category: input.category,
      unit: input.unit,
      stock,
      min_stock: minStock,
      buy_price: buyPrice,
      sell_price: sellPrice,
      supplier_id: input.supplier_id || null,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single();

  if (error) throw error;
  return normalizeProductRow(data as Record<string, unknown>);
}

export async function updateProduct(
  shopId: string,
  productId: string,
  patch: UpdateProductInput,
): Promise<Product> {
  const now = new Date().toISOString();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const idx = db.products.findIndex((p) => p.id === productId && p.shop_id === shopId);
    if (idx === -1) throw new Error('Product not found');
    const cur = db.products[idx];
    const updated: Product = {
      ...cur,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.unit !== undefined ? { unit: patch.unit } : {}),
      ...(patch.stock !== undefined
        ? { stock: Math.max(0, Math.round(Number(patch.stock) * 1000) / 1000) }
        : {}),
      ...(patch.min_stock !== undefined
        ? { min_stock: Math.max(0, Math.round(Number(patch.min_stock) * 1000) / 1000) }
        : {}),
      ...(patch.buy_price !== undefined
        ? {
            buy_price:
              patch.buy_price === null ? null : Math.max(0, roundMoney(Number(patch.buy_price))),
          }
        : {}),
      ...(patch.sell_price !== undefined
        ? { sell_price: Math.max(0, roundMoney(Number(patch.sell_price))) }
        : {}),
      ...(patch.supplier_id !== undefined ? { supplier_id: patch.supplier_id || null } : {}),
      updated_at: now,
    };
    db.products[idx] = updated;
    writeDemoDb(db);
    return { ...updated };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const payload: Record<string, unknown> = { updated_at: now };
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.category !== undefined) payload.category = patch.category;
  if (patch.unit !== undefined) payload.unit = patch.unit;
  if (patch.stock !== undefined) {
    payload.stock = Math.max(0, Math.round(Number(patch.stock) * 1000) / 1000);
  }
  if (patch.min_stock !== undefined) {
    payload.min_stock = Math.max(0, Math.round(Number(patch.min_stock) * 1000) / 1000);
  }
  if (patch.buy_price !== undefined) {
    payload.buy_price =
      patch.buy_price === null ? null : Math.max(0, roundMoney(Number(patch.buy_price)));
  }
  if (patch.sell_price !== undefined) {
    payload.sell_price = Math.max(0, roundMoney(Number(patch.sell_price)));
  }
  if (patch.supplier_id !== undefined) payload.supplier_id = patch.supplier_id || null;

  const { data, error } = await supabase
    .from('products')
    .update(payload)
    .eq('id', productId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  return normalizeProductRow(data as Record<string, unknown>);
}

export async function deleteProduct(shopId: string, productId: string): Promise<void> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    db.products = db.products.filter((p) => !(p.id === productId && p.shop_id === shopId));
    writeDemoDb(db);
    return;
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('shop_id', shopId);

  if (error) throw error;
}

export async function adjustProductStocks(
  shopId: string,
  deltas: Array<{ product_id: string; delta: number }>,
): Promise<void> {
  if (deltas.length === 0) return;
  const now = new Date().toISOString();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    for (const { product_id, delta } of deltas) {
      const prod = db.products.find((p) => p.id === product_id && p.shop_id === shopId);
      if (prod) {
        prod.stock = Math.max(0, Math.round((prod.stock + delta) * 1000) / 1000);
        prod.updated_at = now;
      }
    }
    writeDemoDb(db);
    return;
  }

  if (!supabase) return;
  for (const { product_id, delta } of deltas) {
    const { data } = await supabase
      .from('products')
      .select('stock')
      .eq('id', product_id)
      .eq('shop_id', shopId)
      .maybeSingle();
    if (!data) continue;
    const current = Number((data as { stock?: unknown }).stock ?? 0);
    const nextStock = Math.max(0, Math.round((current + delta) * 1000) / 1000);
    await supabase
      .from('products')
      .update({ stock: nextStock, updated_at: now })
      .eq('id', product_id)
      .eq('shop_id', shopId);
  }
}

export async function restockProduct(
  shopId: string,
  input: RestockProductInput,
  role: UserRole = 'owner',
): Promise<{
  product: Product;
  cashEntry: CashEntry | null;
  supplierTransaction: SupplierTransaction | null;
}> {
  const qty = Math.max(0.001, Math.round(Number(input.qty) * 1000) / 1000);
  const unitPrice = Math.max(0, roundMoney(Number(input.unit_buy_price)));
  const totalCost = roundMoney(qty * unitPrice);

  const products = await getProducts(shopId);
  const existing = products.find((p) => p.id === input.product_id);
  if (!existing) throw new Error('Product not found');

  const updatedProduct = await updateProduct(shopId, existing.id, {
    stock: Math.round((existing.stock + qty) * 1000) / 1000,
    ...(input.update_base_buy_price ? { buy_price: unitPrice } : {}),
    ...(input.supplier_id ? { supplier_id: input.supplier_id } : {}),
  });

  const lineItem: LineItem = {
    product_id: existing.id,
    name: existing.name,
    unit: existing.unit,
    qty,
    base_price: existing.buy_price ?? unitPrice,
    unit_price: unitPrice,
    buy_price: unitPrice,
  };
  const cleanComment = input.comment?.trim() || '';

  let cashEntry: CashEntry | null = null;
  let supplierTransaction: SupplierTransaction | null = null;

  if (input.payment_mode === 'cash' && totalCost > 0) {
    const res = await addCashEntry(shopId, {
      type: 'expense',
      payment_method: input.payment_method ?? 'cash',
      category: 'wholesale',
      amount: totalCost,
      comment: cleanComment,
      items: [lineItem],
      created_by_role: role,
    });
    cashEntry = res.entry;
  } else if (input.payment_mode === 'supplier_debt' && input.supplier_id && totalCost > 0) {
    const res = await addSupplierTransaction(shopId, {
      supplier_id: input.supplier_id,
      type: 'goods_received',
      amount: totalCost,
      comment: cleanComment,
      due_date: input.due_date ?? null,
      items: [lineItem],
      created_by_role: role,
    });
    supplierTransaction = res.transaction;
  }

  return { product: updatedProduct, cashEntry, supplierTransaction };
}

export async function getProductReturns(shopId: string): Promise<ProductReturn[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortByCreatedDesc(db.product_returns.filter((r) => r.shop_id === shopId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('product_returns')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) throw error;
  return (data ?? []).map((row) => normalizeProductReturnRow(row as Record<string, unknown>));
}

export async function createProductReturn(
  shopId: string,
  input: CreateProductReturnInput,
): Promise<{
  productReturn: ProductReturn;
  cashEntry: CashEntry | null;
  customerTx: Transaction | null;
}> {
  const now = new Date().toISOString();
  const totalAmount = roundMoney(Math.max(0, input.total_amount));
  const role: UserRole = input.created_by_role === 'seller' ? 'seller' : 'owner';

  let productReturn: ProductReturn;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    productReturn = {
      id: makeId(),
      shop_id: shopId,
      customer_id: input.customer_id || null,
      source_type: input.source_type,
      source_id: input.source_id || null,
      items: input.items,
      total_amount: totalAmount,
      refund_method: input.refund_method,
      reason: input.reason?.trim() || null,
      created_by_role: role,
      created_at: now,
    };
    db.product_returns.push(productReturn);
    writeDemoDb(db);
  } else {
    if (!supabase) throw new Error('Supabase client is not initialized');
    const { data, error } = await supabase
      .from('product_returns')
      .insert({
        shop_id: shopId,
        customer_id: input.customer_id || null,
        source_type: input.source_type,
        source_id: input.source_id || null,
        items: input.items,
        total_amount: totalAmount,
        refund_method: input.refund_method,
        reason: input.reason?.trim() || null,
        created_by_role: role,
        created_at: now,
      })
      .select('*')
      .single();
    if (error) throw error;
    productReturn = normalizeProductReturnRow(data as Record<string, unknown>);
  }

  // Restock items marked as 'restock' (defect items are NOT returned to sellable stock)
  const restockDeltas = input.items
    .filter(
      (it): it is ProductReturnItem & { product_id: string } =>
        it.condition === 'restock' && Boolean(it.product_id),
    )
    .map((it) => ({ product_id: it.product_id, delta: it.qty }));

  if (restockDeltas.length > 0) {
    await adjustProductStocks(shopId, restockDeltas);
  }

  const itemSummary = input.items.map((it) => `${it.name} ×${it.qty}`).join(', ');
  const commentText = input.reason?.trim()
    ? `Возврат: ${itemSummary} (${input.reason.trim()})`
    : `Возврат: ${itemSummary}`;

  let cashEntry: CashEntry | null = null;
  let customerTx: Transaction | null = null;

  if (totalAmount > 0) {
    if (input.refund_method === 'reduce_debt' && input.customer_id) {
      const res = await addTransaction(shopId, {
        customer_id: input.customer_id,
        type: 'payment',
        amount: totalAmount,
        comment: commentText,
        created_by_role: role,
      });
      customerTx = res.transaction;
    } else if (input.refund_method === 'cash' || input.refund_method === 'qr_card') {
      const res = await addCashEntry(shopId, {
        customer_id: input.customer_id || null,
        type: 'expense',
        payment_method: input.refund_method,
        category: 'other',
        amount: totalAmount,
        comment: commentText,
        created_by_role: role,
      });
      cashEntry = res.entry;
    }
  }

  return { productReturn, cashEntry, customerTx };
}
