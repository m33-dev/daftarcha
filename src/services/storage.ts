import { IS_DEMO_MODE, supabase } from '../lib/supabase';
import { translations } from '../i18n/translations';
import { normalizeTajikPhone } from '../utils/whatsapp';
import type {
  CreateCustomerInput,
  CreateTransactionInput,
  Customer,
  Language,
  Shop,
  Transaction,
  UpdateCustomerInput,
} from '../types';

const DEMO_STORAGE_KEY = 'daftarcha_demo_v1';

interface DemoDatabase {
  shop: Shop | null;
  customers: Customer[];
  transactions: Transaction[];
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function daysAgo(days: number, hourOffset = 0): string {
  return new Date(Date.now() - days * 86_400_000 + hourOffset * 3_600_000).toISOString();
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function readDemoDb(): DemoDatabase {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return { shop: null, customers: [], transactions: [] };
    const parsed = JSON.parse(raw) as Partial<DemoDatabase>;
    return {
      shop: parsed.shop ?? null,
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    return { shop: null, customers: [], transactions: [] };
  }
}

function writeDemoDb(db: DemoDatabase): void {
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage quota errors shouldn't crash demo UX
  }
}

function sortCustomers(customers: Customer[]): Customer[] {
  return [...customers].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
}

function sortTransactions(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

function recalculateDemoCustomer(db: DemoDatabase, customerId: string): Customer {
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer) {
    throw new Error('Customer not found');
  }
  const txs = db.transactions.filter((tx) => tx.customer_id === customerId);
  const balance = txs.reduce(
    (sum, tx) => (tx.type === 'debt' ? sum + Number(tx.amount) : sum - Number(tx.amount)),
    0,
  );
  customer.balance = roundMoney(balance);
  customer.updated_at = new Date().toISOString();
  return { ...customer };
}

function seedDemoData(shop: Shop): DemoDatabase {
  const c1 = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Фарҳод Раҳимов',
    phone: '992901234567',
    notes: 'Хонаи 14, подъезди 2',
    balance: 485,
    created_at: daysAgo(9),
    updated_at: hoursAgo(2),
  };
  const c2 = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Бахтиёр Саидов',
    phone: '992987654321',
    notes: 'Устои мошин, гаражи 3',
    balance: 1420,
    created_at: daysAgo(12),
    updated_at: hoursAgo(6),
  };
  const c3 = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Рустам Ҷӯраев',
    phone: '992927774455',
    notes: 'Ронандаи такси',
    balance: 290,
    created_at: daysAgo(10),
    updated_at: daysAgo(1, -2),
  };
  const c4 = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Мадина Каримова',
    phone: '992935551122',
    notes: 'Ҳамсояи тарафи мактаб',
    balance: 125,
    created_at: daysAgo(7),
    updated_at: daysAgo(2, 1),
  };
  const c5 = {
    id: makeId(),
    shop_id: shop.id,
    name: 'Зуҳро Мирзоева',
    phone: '992918889900',
    notes: 'Дӯзанда, ошёнаи 1',
    balance: 0,
    created_at: daysAgo(14),
    updated_at: daysAgo(3, 3),
  };

  const transactions: Transaction[] = [
    // Фарҳод Раҳимов: 350 + 235 - 100 = 485
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c1.id,
      type: 'debt',
      amount: 350,
      comment: 'Орд, равған, шакар',
      created_at: daysAgo(6),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c1.id,
      type: 'payment',
      amount: 100,
      comment: 'Қисман баргардонд',
      created_at: daysAgo(2),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c1.id,
      type: 'debt',
      amount: 235,
      comment: 'Маҳсулоти хӯрокворӣ, чой',
      created_at: hoursAgo(2),
    },
    // Бахтиёр Саидов: 920 + 500 = 1420
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c2.id,
      type: 'debt',
      amount: 920,
      comment: 'Маҳсулот барои хона',
      created_at: daysAgo(8),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c2.id,
      type: 'debt',
      amount: 500,
      comment: 'Биринҷ, гӯшт, равған',
      created_at: hoursAgo(6),
    },
    // Рустам Ҷӯраев: 490 - 200 = 290
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c3.id,
      type: 'debt',
      amount: 490,
      comment: 'Маҳсулоти ҳаррӯза',
      created_at: daysAgo(5),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c3.id,
      type: 'payment',
      amount: 200,
      comment: 'Нақд баргардонд',
      created_at: daysAgo(1, -2),
    },
    // Мадина Каримова: 85 + 40 = 125
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c4.id,
      type: 'debt',
      amount: 85,
      comment: 'Шакар, шир, тухм',
      created_at: daysAgo(4),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c4.id,
      type: 'debt',
      amount: 40,
      comment: 'Нон ва макарон',
      created_at: daysAgo(2, 1),
    },
    // Зуҳро Мирзоева: 160 - 160 = 0
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c5.id,
      type: 'debt',
      amount: 160,
      comment: 'Равған ва чой',
      created_at: daysAgo(7),
    },
    {
      id: makeId(),
      shop_id: shop.id,
      customer_id: c5.id,
      type: 'payment',
      amount: 160,
      comment: 'Пурра пардохт шуд',
      created_at: daysAgo(3, 3),
    },
  ];

  return {
    shop,
    customers: [c1, c2, c3, c4, c5],
    transactions,
  };
}

function normalizeCustomerRow(row: Record<string, unknown>): Customer {
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    name: String(row.name ?? ''),
    phone: String(row.phone ?? ''),
    balance: roundMoney(Number(row.balance ?? 0)),
    notes: String(row.notes ?? ''),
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

  return {
    id: String(data.id),
    auth_user_id: data.auth_user_id ? String(data.auth_user_id) : null,
    telegram_id: typeof data.telegram_id === 'number' ? data.telegram_id : null,
    name: String(data.name),
    phone: data.phone ? String(data.phone) : null,
    language: data.language === 'ru' ? 'ru' : 'tg',
    created_at: String(data.created_at),
  };
}

export async function createShop(input: {
  name: string;
  language: Language;
  telegramId?: number | null;
}): Promise<Shop> {
  const trimmedName = input.name.trim();
  if (IS_DEMO_MODE) {
    const shop: Shop = {
      id: makeId(),
      telegram_id: input.telegramId ?? null,
      name: trimmedName,
      language: input.language,
      created_at: new Date().toISOString(),
    };
    const seeded = seedDemoData(shop);
    writeDemoDb(seeded);
    return { ...shop };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const userId = await ensureSupabaseSession(input.language);

  const { data, error } = await supabase
    .from('shops')
    .insert({
      auth_user_id: userId,
      telegram_id: input.telegramId ?? null,
      name: trimmedName,
      language: input.language,
    })
    .select('*')
    .single();

  if (error) throw error;
  return {
    id: String(data.id),
    auth_user_id: data.auth_user_id ? String(data.auth_user_id) : null,
    telegram_id: typeof data.telegram_id === 'number' ? data.telegram_id : null,
    name: String(data.name),
    phone: data.phone ? String(data.phone) : null,
    language: data.language === 'ru' ? 'ru' : 'tg',
    created_at: String(data.created_at),
  };
}

export async function updateShop(
  shopId: string,
  patch: { name?: string; language?: Language },
): Promise<Shop> {
  const payload: Record<string, unknown> = {};
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (patch.language !== undefined) payload.language = patch.language;

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    if (!db.shop || db.shop.id !== shopId) {
      throw new Error('Shop not found');
    }
    db.shop = {
      ...db.shop,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.language !== undefined ? { language: patch.language } : {}),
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
  return {
    id: String(data.id),
    auth_user_id: data.auth_user_id ? String(data.auth_user_id) : null,
    telegram_id: typeof data.telegram_id === 'number' ? data.telegram_id : null,
    name: String(data.name),
    phone: data.phone ? String(data.phone) : null,
    language: data.language === 'ru' ? 'ru' : 'tg',
    created_at: String(data.created_at),
  };
}

export async function getCustomers(shopId: string): Promise<Customer[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortCustomers(db.customers.filter((c) => c.shop_id === shopId));
  }

  if (!supabase) return [];
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('shop_id', shopId)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((row) => normalizeCustomerRow(row as Record<string, unknown>));
}

export async function createCustomer(
  shopId: string,
  input: CreateCustomerInput,
  lang: Language = 'tg',
): Promise<{ customer: Customer; initialTransaction: Transaction | null }> {
  const name = input.name.trim();
  const phone = normalizeTajikPhone(input.phone ?? '');
  const notes = (input.notes ?? '').trim();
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
      notes,
      created_at: now,
      updated_at: now,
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
        created_at: now,
      };
      db.transactions.push(initialTransaction);
      recalculateDemoCustomer(db, customer.id);
    }

    writeDemoDb(db);
    return { customer: { ...customer }, initialTransaction };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data: created, error } = await supabase
    .from('customers')
    .insert({
      shop_id: shopId,
      name,
      phone: phone || null,
      notes: notes || null,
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
    });
    customer = added.customer;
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

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const customer = db.customers.find((c) => c.id === customerId && c.shop_id === shopId);
    if (!customer) throw new Error('Customer not found');
    if (patch.name !== undefined) customer.name = patch.name.trim();
    if (normalizedPhone !== undefined) customer.phone = normalizedPhone;
    if (patch.notes !== undefined) customer.notes = patch.notes.trim();
    customer.updated_at = new Date().toISOString();
    writeDemoDb(db);
    return { ...customer };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) payload.name = patch.name.trim();
  if (normalizedPhone !== undefined) payload.phone = normalizedPhone || null;
  if (patch.notes !== undefined) payload.notes = patch.notes.trim() || null;

  const { data, error } = await supabase
    .from('customers')
    .update(payload)
    .eq('id', customerId)
    .eq('shop_id', shopId)
    .select('*')
    .single();

  if (error) throw error;
  return normalizeCustomerRow(data as Record<string, unknown>);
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

export async function getTransactions(customerId: string): Promise<Transaction[]> {
  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    return sortTransactions(db.transactions.filter((tx) => tx.customer_id === customerId));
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

export async function addTransaction(
  shopId: string,
  input: CreateTransactionInput,
): Promise<{ transaction: Transaction; customer: Customer }> {
  const amount = roundMoney(input.amount);
  const comment = (input.comment ?? '').trim();

  if (IS_DEMO_MODE) {
    const db = readDemoDb();
    const transaction: Transaction = {
      id: makeId(),
      shop_id: shopId,
      customer_id: input.customer_id,
      type: input.type,
      amount,
      comment,
      created_at: new Date().toISOString(),
    };
    db.transactions.push(transaction);
    const customer = recalculateDemoCustomer(db, input.customer_id);
    writeDemoDb(db);
    return { transaction, customer };
  }

  if (!supabase) throw new Error('Supabase client is not initialized');
  const { data: txData, error: txError } = await supabase
    .from('transactions')
    .insert({
      shop_id: shopId,
      customer_id: input.customer_id,
      type: input.type,
      amount,
      comment: comment || null,
    })
    .select('*')
    .single();

  if (txError) throw txError;

  // Re-fetch customer so balance reflects the PostgreSQL trigger atomically
  const { data: custData, error: custError } = await supabase
    .from('customers')
    .select('*')
    .eq('id', input.customer_id)
    .eq('shop_id', shopId)
    .single();

  if (custError) throw custError;

  return {
    transaction: normalizeTransactionRow(txData as Record<string, unknown>),
    customer: normalizeCustomerRow(custData as Record<string, unknown>),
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
    const customer = recalculateDemoCustomer(db, customerId);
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

  const { data: custData, error: custError } = await supabase
    .from('customers')
    .select('*')
    .eq('id', customerId)
    .eq('shop_id', shopId)
    .single();

  if (custError) throw custError;
  return normalizeCustomerRow(custData as Record<string, unknown>);
}

export async function resetDemoData(shopName?: string, language?: Language): Promise<Shop> {
  const existing = readDemoDb().shop;
  const shop: Shop = {
    id: existing?.id ?? makeId(),
    telegram_id: existing?.telegram_id ?? null,
    name: (shopName ?? existing?.name ?? 'Мағозаи Баракат').trim(),
    language: language ?? existing?.language ?? 'tg',
    created_at: new Date().toISOString(),
  };
  const seeded = seedDemoData(shop);
  writeDemoDb(seeded);
  return { ...shop };
}
