export type Language = 'tg' | 'ru';

export type UserRole = 'owner' | 'seller';

export type SellerEditPolicy = 'none' | 'own_15m' | 'all';

export interface PagedResult<T> {
  items: T[];
  total: number;
  hasMore: boolean;
}

export type TransactionType = 'debt' | 'payment';

export type CustomerFilter = 'all' | 'debt' | 'due_today' | 'overdue' | 'paid';

export type CustomerSort = 'debt_desc' | 'updated_desc' | 'name_asc';

export type MainTab = 'debts' | 'cashbox' | 'procurement' | 'reports';

export type ScreenName = MainTab | 'all_customers' | 'customer' | 'supplier' | 'settings';

export type CashEntryType = 'income' | 'expense';

export type PaymentMethod = 'cash' | 'qr_card';

export type CashCategory =
  | 'sales'
  | 'debt_return'
  | 'wholesale'
  | 'rent'
  | 'utilities'
  | 'salary'
  | 'personal'
  | 'other';

export type CashPeriod = 'today' | 'week' | 'month';

export type SupplierTransactionType = 'goods_received' | 'paid';

export type ProcurementSubTab = 'shopping' | 'suppliers';

export type ReportPeriod = 7 | 30 | 180;

export type PaymentBank = 'alif' | 'dc' | 'eskhata' | 'korti_milli' | 'other';

export interface ShopPaymentSettings {
  payment_bank: PaymentBank | null;
  payment_phone: string | null;
  payment_card: string | null;
  payment_qr_image: string | null;
  include_payment_in_receipt: boolean;
}

export interface Shop {
  id: string;
  auth_user_id?: string | null;
  telegram_id?: number | null;
  name: string;
  phone?: string | null;
  language: Language;
  owner_pin_hash?: string | null;
  privacy_mode_default?: boolean;
  seller_edit_policy?: SellerEditPolicy;
  seller_strict_privacy?: boolean;
  payment_bank?: PaymentBank | null;
  payment_phone?: string | null;
  payment_card?: string | null;
  payment_qr_image?: string | null;
  include_payment_in_receipt?: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  phone: string;
  balance: number;
  credit_limit: number | null;
  due_date: string | null;
  notes: string;
  share_token: string | null;
  is_share_enabled: boolean;
  updated_at: string;
  created_at: string;
  /** Computed from transactions: latest payment ISO date, or null if never paid */
  last_payment_at?: string | null;
  /** Computed from transactions: earliest debt ISO date */
  oldest_debt_at?: string | null;
}

export interface Transaction {
  id: string;
  shop_id: string;
  customer_id: string;
  type: TransactionType;
  amount: number;
  comment: string;
  due_date?: string | null;
  created_by_role: UserRole;
  created_at: string;
  /** True when waiting in offline queue to sync to Supabase */
  pending_sync?: boolean;
}

export interface CreateCustomerInput {
  name: string;
  phone?: string;
  notes?: string;
  credit_limit?: number | null;
  due_date?: string | null;
  initialDebt?: number;
}

export interface UpdateCustomerInput {
  name?: string;
  phone?: string;
  notes?: string;
  credit_limit?: number | null;
  due_date?: string | null;
  is_share_enabled?: boolean;
}

export type VoiceIntent = 'debt' | 'payment' | 'cash_income' | 'cash_expense' | 'unknown';

export interface ParsedVoiceResult {
  transcript: string;
  intent: VoiceIntent;
  matched_customer_id: string | null;
  customer_name: string | null;
  amount: number | null;
  payment_method: PaymentMethod;
  comment: string;
  usedFallback?: boolean;
}

export interface PublicCabinetShop {
  name: string;
  phone?: string | null;
  language: Language;
  payment_bank?: PaymentBank | null;
  payment_phone?: string | null;
  payment_card?: string | null;
  payment_qr_image?: string | null;
}

export interface PublicCabinetCustomer {
  name: string;
  balance: number;
  due_date: string | null;
  updated_at: string;
}

export interface PublicCabinetTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  comment: string;
  created_at: string;
}

export interface PublicCabinetData {
  shop: PublicCabinetShop;
  customer: PublicCabinetCustomer;
  transactions: PublicCabinetTransaction[];
}

export interface CreateTransactionInput {
  customer_id: string;
  type: TransactionType;
  amount: number;
  comment?: string;
  created_by_role?: UserRole;
  due_date?: string | null;
  created_at?: string;
}

export interface UpdateTransactionInput {
  amount?: number;
  comment?: string;
  due_date?: string | null;
  created_at?: string;
}

export interface CashEntry {
  id: string;
  shop_id: string;
  type: CashEntryType;
  payment_method: PaymentMethod;
  category: CashCategory;
  amount: number;
  comment: string;
  created_by_role: UserRole;
  created_at: string;
  pending_sync?: boolean;
}

export interface CreateCashEntryInput {
  type: CashEntryType;
  payment_method: PaymentMethod;
  category: CashCategory;
  amount: number;
  comment?: string;
  created_by_role?: UserRole;
  created_at?: string;
}

export interface UpdateCashEntryInput {
  amount?: number;
  payment_method?: PaymentMethod;
  category?: CashCategory;
  comment?: string;
  created_at?: string;
}

export interface Supplier {
  id: string;
  shop_id: string;
  name: string;
  phone: string;
  balance: number;
  due_date: string | null;
  notes: string;
  updated_at: string;
  created_at: string;
}

export interface SupplierTransaction {
  id: string;
  shop_id: string;
  supplier_id: string;
  type: SupplierTransactionType;
  amount: number;
  comment: string;
  due_date?: string | null;
  created_by_role: UserRole;
  created_at: string;
}

export interface CreateSupplierInput {
  name: string;
  phone?: string;
  notes?: string;
  due_date?: string | null;
  initialDebt?: number;
}

export interface UpdateSupplierInput {
  name?: string;
  phone?: string;
  notes?: string;
  due_date?: string | null;
}

export interface CreateSupplierTransactionInput {
  supplier_id: string;
  type: SupplierTransactionType;
  amount: number;
  comment?: string;
  created_by_role?: UserRole;
  due_date?: string | null;
  created_at?: string;
}

export interface UpdateSupplierTransactionInput {
  amount?: number;
  comment?: string;
  due_date?: string | null;
  created_at?: string;
}

export interface ShoppingItem {
  id: string;
  shop_id: string;
  item_name: string;
  quantity: string;
  is_bought: boolean;
  created_at: string;
}

export interface CreateShoppingItemInput {
  item_name: string;
  quantity?: string;
}

export interface TelegramUserInfo {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}
