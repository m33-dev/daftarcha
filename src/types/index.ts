export type Language = 'tg' | 'ru';

export type TransactionType = 'debt' | 'payment';

export type CustomerFilter = 'all' | 'debt' | 'paid';

export type ScreenName = 'dashboard' | 'customer' | 'settings';

export interface Shop {
  id: string;
  auth_user_id?: string | null;
  telegram_id?: number | null;
  name: string;
  phone?: string | null;
  language: Language;
  created_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  phone: string;
  balance: number;
  notes: string;
  updated_at: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  shop_id: string;
  customer_id: string;
  type: TransactionType;
  amount: number;
  comment: string;
  created_at: string;
}

export interface CreateCustomerInput {
  name: string;
  phone?: string;
  notes?: string;
  initialDebt?: number;
}

export interface UpdateCustomerInput {
  name?: string;
  phone?: string;
  notes?: string;
}

export interface CreateTransactionInput {
  customer_id: string;
  type: TransactionType;
  amount: number;
  comment?: string;
}

export interface TelegramUserInfo {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}
