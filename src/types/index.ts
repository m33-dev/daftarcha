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

/** v8.0 Store OS 4-tab navigation */
export type MainTab = 'home' | 'finance' | 'goods' | 'reports';

export type FinanceSubTab = 'cashbox' | 'debts' | 'returns';

export type GoodsSubTab = 'inventory' | 'shopping' | 'suppliers';

export type ScreenName =
  | MainTab
  | 'all_customers'
  | 'customer'
  | 'supplier'
  | 'profile'
  | 'settings';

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

export type ProductCategory =
  | 'groceries'
  | 'drinks'
  | 'bakery_dairy'
  | 'household'
  | 'sweets'
  | 'other';

export type ProductUnit = 'pcs' | 'kg' | 'l' | 'pack';

export interface LineItem {
  product_id?: string | null;
  name: string;
  unit: ProductUnit;
  qty: number;
  base_price: number;
  unit_price: number;
  buy_price?: number | null;
}

export type ReturnCondition = 'restock' | 'defect';

export type RefundMethod = 'cash' | 'qr_card' | 'reduce_debt';

export type ReturnSourceType = 'cash_sale' | 'debt' | 'manual';

export interface ProductReturnItem {
  product_id?: string | null;
  name: string;
  unit: ProductUnit;
  qty: number;
  unit_price: number;
  condition: ReturnCondition;
}

export interface Product {
  id: string;
  shop_id: string;
  name: string;
  category: ProductCategory;
  unit: ProductUnit;
  stock: number;
  min_stock: number;
  buy_price: number | null;
  sell_price: number;
  supplier_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateProductInput {
  name: string;
  category: ProductCategory;
  unit: ProductUnit;
  stock: number;
  min_stock: number;
  buy_price?: number | null;
  sell_price: number;
  supplier_id?: string | null;
}

export interface UpdateProductInput {
  name?: string;
  category?: ProductCategory;
  unit?: ProductUnit;
  stock?: number;
  min_stock?: number;
  buy_price?: number | null;
  sell_price?: number;
  supplier_id?: string | null;
}

export type RestockPaymentMode = 'cash' | 'supplier_debt' | 'stock_only';

export interface RestockProductInput {
  product_id: string;
  qty: number;
  unit_buy_price: number;
  update_base_buy_price: boolean;
  supplier_id?: string | null;
  payment_mode: RestockPaymentMode;
  payment_method?: PaymentMethod;
  comment?: string;
  due_date?: string | null;
}

export interface ProductReturn {
  id: string;
  shop_id: string;
  customer_id: string | null;
  source_type: ReturnSourceType;
  source_id: string | null;
  items: ProductReturnItem[];
  total_amount: number;
  refund_method: RefundMethod;
  reason: string | null;
  created_by_role: UserRole;
  created_at: string;
}

export interface CreateProductReturnInput {
  customer_id?: string | null;
  source_type: ReturnSourceType;
  source_id?: string | null;
  items: ProductReturnItem[];
  total_amount: number;
  refund_method: RefundMethod;
  reason?: string | null;
  created_by_role?: UserRole;
}

export interface ShopPaymentSettings {
  payment_bank: PaymentBank | null;
  payment_phone: string | null;
  payment_card: string | null;
  payment_qr_image: string | null;
  include_payment_in_receipt: boolean;
}

export type ShopPlan = 'free' | 'trial' | 'pro';

export interface ShopProfileUpdate {
  name?: string;
  owner_name?: string | null;
  phone?: string | null;
  city?: string | null;
  inventory_enabled?: boolean;
  seller_allow_returns?: boolean;
  return_window_days?: number | null;
  plan?: ShopPlan;
  trial_ends_at?: string | null;
  plan_expires_at?: string | null;
}

export interface Shop {
  id: string;
  auth_user_id?: string | null;
  telegram_id?: number | null;
  name: string;
  owner_name?: string | null;
  phone?: string | null;
  city?: string | null;
  language: Language;
  owner_pin_hash?: string | null;
  privacy_mode_default?: boolean;
  seller_edit_policy?: SellerEditPolicy;
  seller_strict_privacy?: boolean;
  seller_allow_returns?: boolean;
  return_window_days?: number | null;
  inventory_enabled?: boolean;
  max_products?: number;
  plan?: ShopPlan;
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
  items?: LineItem[] | null;
  discount_amount?: number;
  discount_percent?: number | null;
  cost_total?: number | null;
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

export type VoiceIntent =
  | 'sale'
  | 'debt'
  | 'payment'
  | 'cash_income'
  | 'cash_expense'
  | 'restock'
  | 'shopping_list'
  | 'product_return'
  | 'unknown';

export interface ParsedVoiceItem {
  product_id?: string | null;
  name: string;
  qty: number;
  unit?: ProductUnit;
  unit_price?: number | null;
  condition?: ReturnCondition;
}

export interface ParsedVoiceResult {
  transcript: string;
  intent: VoiceIntent;
  matched_customer_id: string | null;
  customer_name: string | null;
  supplier_name?: string | null;
  amount: number | null;
  discount_percent?: number | null;
  discount_amount?: number | null;
  payment_method: PaymentMethod;
  items?: ParsedVoiceItem[];
  return_condition?: ReturnCondition;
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
  items?: LineItem[] | null;
  discount_amount?: number;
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
  items?: LineItem[] | null;
  discount_amount?: number;
  discount_percent?: number | null;
  cost_total?: number | null;
}

export interface UpdateTransactionInput {
  amount?: number;
  comment?: string;
  due_date?: string | null;
  created_at?: string;
  items?: LineItem[] | null;
  discount_amount?: number;
  discount_percent?: number | null;
  cost_total?: number | null;
}

export interface CashEntry {
  id: string;
  shop_id: string;
  customer_id?: string | null;
  type: CashEntryType;
  payment_method: PaymentMethod;
  category: CashCategory;
  amount: number;
  comment: string;
  items?: LineItem[] | null;
  discount_amount?: number;
  discount_percent?: number | null;
  cost_total?: number | null;
  created_by_role: UserRole;
  created_at: string;
  pending_sync?: boolean;
}

export interface CreateCashEntryInput {
  customer_id?: string | null;
  type: CashEntryType;
  payment_method: PaymentMethod;
  category: CashCategory;
  amount: number;
  comment?: string;
  items?: LineItem[] | null;
  discount_amount?: number;
  discount_percent?: number | null;
  cost_total?: number | null;
  created_by_role?: UserRole;
  created_at?: string;
}

export interface UpdateCashEntryInput {
  customer_id?: string | null;
  amount?: number;
  payment_method?: PaymentMethod;
  category?: CashCategory;
  comment?: string;
  items?: LineItem[] | null;
  discount_amount?: number;
  discount_percent?: number | null;
  cost_total?: number | null;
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
  items?: LineItem[] | null;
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
  items?: LineItem[] | null;
}

export interface UpdateSupplierTransactionInput {
  amount?: number;
  comment?: string;
  due_date?: string | null;
  created_at?: string;
  items?: LineItem[] | null;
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
