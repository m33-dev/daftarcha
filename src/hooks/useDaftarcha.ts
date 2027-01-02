import { useCallback, useEffect, useRef, useState } from 'react';
import { markSellerCreatedRecord, useSecurity } from '../context/SecurityContext';
import { formatSomoni, translations } from '../i18n/translations';
import { IS_DEMO_MODE, supabase } from '../lib/supabase';
import { getTelegramUser, triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import * as storage from '../services/storage';
import type {
  CashEntry,
  CashPeriod,
  CreateCashEntryInput,
  CreateCustomerInput,
  CreateProductInput,
  CreateProductReturnInput,
  CreateShoppingItemInput,
  CreateSupplierInput,
  Customer,
  Language,
  LineItem,
  Product,
  ProductReturn,
  RestockProductInput,
  SellerEditPolicy,
  Shop,
  ShoppingItem,
  ShopProfileUpdate,
  Supplier,
  SupplierTransaction,
  SupplierTransactionType,
  Transaction,
  TransactionType,
  UpdateCashEntryInput,
  UpdateCustomerInput,
  UpdateProductInput,
  UpdateSupplierInput,
  UpdateSupplierTransactionInput,
  UpdateTransactionInput,
} from '../types';
import { roundMoney } from '../utils/finance';
import { useNetworkStatus } from './useNetworkStatus';

const LANG_STORAGE_KEY = 'daftarcha_lang';
export const TX_PAGE_SIZE = 15;
export const CASH_PAGE_SIZE = 20;

export interface ListPageMeta {
  total: number;
  hasMore: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  search: string;
}

export interface CashFeedMeta extends ListPageMeta {
  period: CashPeriod;
}

function readInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'tg' || saved === 'ru') return saved;
  } catch {
    // ignore
  }
  return 'tg';
}

function persistLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore
  }
}

function sortByUpdatedDesc<T extends { updated_at: string }>(list: T[]): T[] {
  return [...list].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
}

function sortByCreatedDesc<T extends { created_at: string }>(list: T[]): T[] {
  return [...list].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

function mergeUniqueById<T extends { id: string; created_at: string }>(
  existing: T[],
  incoming: T[],
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return sortByCreatedDesc(Array.from(map.values()));
}

function sortShoppingItems(items: ShoppingItem[]): ShoppingItem[] {
  return [...items].sort((a, b) => {
    if (a.is_bought !== b.is_bought) return a.is_bought ? 1 : -1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export function useDaftarcha() {
  const isOnline = useNetworkStatus();
  const { role, hydrateFromShop } = useSecurity();

  const [shop, setShop] = useState<Shop | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [transactionsByCustomer, setTransactionsByCustomer] = useState<
    Record<string, Transaction[]>
  >({});
  const [customerTxMeta, setCustomerTxMeta] = useState<Record<string, ListPageMeta>>({});
  const [cashEntries, setCashEntries] = useState<CashEntry[]>([]);
  const [cashFeed, setCashFeed] = useState<CashEntry[]>([]);
  const [cashFeedMeta, setCashFeedMeta] = useState<CashFeedMeta>({
    total: 0,
    hasMore: false,
    isLoading: false,
    isLoadingMore: false,
    search: '',
    period: 'today',
  });
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [allSupplierTransactions, setAllSupplierTransactions] = useState<SupplierTransaction[]>(
    [],
  );
  const [transactionsBySupplier, setTransactionsBySupplier] = useState<
    Record<string, SupplierTransaction[]>
  >({});
  const [supplierTxMeta, setSupplierTxMeta] = useState<Record<string, ListPageMeta>>({});
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productReturns, setProductReturns] = useState<ProductReturn[]>([]);

  const [language, setLanguageState] = useState<Language>(readInitialLanguage);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() =>
    storage.getOfflineQueueCount(),
  );
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const cashFeedQueryRef = useRef<{ period: CashPeriod; search: string }>({
    period: 'today',
    search: '',
  });
  const customerTxMetaRef = useRef<Record<string, ListPageMeta>>({});
  const supplierTxMetaRef = useRef<Record<string, ListPageMeta>>({});
  const transactionsByCustomerRef = useRef<Record<string, Transaction[]>>({});
  const transactionsBySupplierRef = useRef<Record<string, SupplierTransaction[]>>({});
  const cashFeedRef = useRef<CashEntry[]>([]);

  useEffect(() => {
    customerTxMetaRef.current = customerTxMeta;
    supplierTxMetaRef.current = supplierTxMeta;
    transactionsByCustomerRef.current = transactionsByCustomer;
    transactionsBySupplierRef.current = transactionsBySupplier;
    cashFeedRef.current = cashFeed;
  }, [
    customerTxMeta,
    supplierTxMeta,
    transactionsByCustomer,
    transactionsBySupplier,
    cashFeed,
  ]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    persistLanguage(language);
  }, [language]);

  const loadShopCollections = useCallback(async (shopId: string) => {
    const [
      custList,
      cashList,
      supList,
      shopItems,
      firstCashPage,
      allTx,
      allSupTx,
      productList,
      returnList,
    ] = await Promise.all([
      storage.getCustomers(shopId),
      storage.getCashEntries(shopId),
      storage.getSuppliers(shopId),
      storage.getShoppingList(shopId),
      storage.getCashEntriesPage(shopId, {
        limit: CASH_PAGE_SIZE,
        offset: 0,
        period: cashFeedQueryRef.current.period,
        search: cashFeedQueryRef.current.search,
      }),
      storage.getAllTransactions(shopId),
      storage.getAllSupplierTransactions(shopId),
      storage.getProducts(shopId),
      storage.getProductReturns(shopId),
    ]);
    setCustomers(sortByUpdatedDesc(custList));
    setAllTransactions(sortByCreatedDesc(allTx));
    setCashEntries(sortByCreatedDesc(cashList));
    setCashFeed(firstCashPage.items);
    setCashFeedMeta({
      total: firstCashPage.total,
      hasMore: firstCashPage.hasMore,
      isLoading: false,
      isLoadingMore: false,
      period: cashFeedQueryRef.current.period,
      search: cashFeedQueryRef.current.search,
    });
    setSuppliers(sortByUpdatedDesc(supList));
    setAllSupplierTransactions(sortByCreatedDesc(allSupTx));
    setShoppingList(sortShoppingItems(shopItems));
    setProducts(productList);
    setProductReturns(sortByCreatedDesc(returnList));
  }, []);

  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const tgUser = getTelegramUser();
      const existingShop = await storage.getShop(tgUser?.id ?? null, readInitialLanguage());
      if (existingShop) {
        setShop(existingShop);
        setLanguageState(existingShop.language);
        hydrateFromShop(existingShop);
        await loadShopCollections(existingShop.id);
      } else {
        setShop(null);
        setCustomers([]);
        setAllTransactions([]);
        setCashEntries([]);
        setCashFeed([]);
        setSuppliers([]);
        setAllSupplierTransactions([]);
        setShoppingList([]);
        setProducts([]);
        setProductReturns([]);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : translations[readInitialLanguage()].genericError;
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [loadShopCollections, hydrateFromShop]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  // Automatic flush of offline queue when connection returns in Supabase mode
  useEffect(() => {
    if (IS_DEMO_MODE || !isOnline || !shop || pendingSyncCount === 0) return;

    let cancelled = false;
    setIsSyncing(true);
    void storage
      .flushOfflineQueue(shop.id)
      .then(async (synced) => {
        if (cancelled) return;
        setPendingSyncCount(storage.getOfflineQueueCount());
        if (synced > 0) {
          await loadShopCollections(shop.id);
          setTransactionsByCustomer({});
          setCustomerTxMeta({});
          triggerHapticNotification('success');
          showToast(translations[language].offlineSyncedToast);
        }
      })
      .finally(() => {
        if (!cancelled) setIsSyncing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOnline, shop, pendingSyncCount, language, loadShopCollections, showToast]);

  const setLanguage = useCallback(
    async (nextLang: Language) => {
      setLanguageState(nextLang);
      persistLanguage(nextLang);
      if (!shop) return;
      try {
        const updated = await storage.updateShop(shop.id, { language: nextLang });
        setShop(updated);
      } catch {
        showToast(translations[nextLang].genericError);
      }
    },
    [shop, showToast],
  );

  const completeOnboarding = useCallback(
    async (shopName: string) => {
      setIsSaving(true);
      setError(null);
      try {
        const tgUser = getTelegramUser();
        const createdShop = await storage.createShop({
          name: shopName,
          language,
          telegramId: tgUser?.id ?? null,
        });
        setShop(createdShop);
        hydrateFromShop(createdShop);
        await loadShopCollections(createdShop.id);
        setTransactionsByCustomer({});
        setCustomerTxMeta({});
        setTransactionsBySupplier({});
        setSupplierTxMeta({});
        triggerHapticNotification('success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        setError(msg);
        triggerHapticNotification('error');
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    [language, loadShopCollections, hydrateFromShop],
  );

  const updateShopName = useCallback(
    async (name: string) => {
      if (!shop) return;
      setIsSaving(true);
      try {
        const updated = await storage.updateShop(shop.id, { name });
        setShop(updated);
        triggerHapticNotification('success');
        showToast(translations[language].settingsShopSaved);
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const updateShopSecurity = useCallback(
    async (patch: {
      owner_pin_hash?: string | null;
      privacy_mode_default?: boolean;
      seller_edit_policy?: SellerEditPolicy;
      seller_strict_privacy?: boolean;
    }) => {
      if (!shop) return;
      try {
        const updated = await storage.updateShop(shop.id, patch);
        setShop(updated);
      } catch {
        // Local security state already saved; non-fatal if offline
      }
    },
    [shop],
  );

  const updateShopPayment = useCallback(
    async (patch: {
      payment_bank?: Shop['payment_bank'];
      payment_phone?: string | null;
      payment_card?: string | null;
      payment_qr_image?: string | null;
      include_payment_in_receipt?: boolean;
    }): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const updated = await storage.updateShop(shop.id, patch);
        setShop(updated);
        triggerHapticNotification('success');
        showToast(translations[language].paymentSavedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  // --- Customers & Paginated Transactions ---

  const loadCustomerTransactions = useCallback(
    async (customerId: string, options?: { search?: string }) => {
      const search = options?.search ?? '';
      setCustomerTxMeta((prev) => ({
        ...prev,
        [customerId]: {
          total: prev[customerId]?.total ?? 0,
          hasMore: prev[customerId]?.hasMore ?? false,
          isLoading: true,
          isLoadingMore: false,
          search,
        },
      }));
      try {
        const page = await storage.getTransactionsPage(customerId, {
          limit: TX_PAGE_SIZE,
          offset: 0,
          search,
        });
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: page.items,
        }));
        setCustomerTxMeta((prev) => ({
          ...prev,
          [customerId]: {
            total: page.total,
            hasMore: page.hasMore,
            isLoading: false,
            isLoadingMore: false,
            search,
          },
        }));
      } catch {
        setCustomerTxMeta((prev) => ({
          ...prev,
          [customerId]: {
            ...(prev[customerId] ?? {
              total: 0,
              hasMore: false,
              isLoadingMore: false,
              search,
            }),
            isLoading: false,
          },
        }));
        showToast(translations[language].genericError);
      }
    },
    [language, showToast],
  );

  const loadMoreCustomerTransactions = useCallback(
    async (customerId: string) => {
      const currentMeta = customerTxMetaRef.current[customerId];
      if (!currentMeta || !currentMeta.hasMore || currentMeta.isLoadingMore) return;
      const currentList = transactionsByCustomerRef.current[customerId] ?? [];

      setCustomerTxMeta((prev) => ({
        ...prev,
        [customerId]: { ...currentMeta, isLoadingMore: true },
      }));
      try {
        const page = await storage.getTransactionsPage(customerId, {
          limit: TX_PAGE_SIZE,
          offset: currentList.length,
          search: currentMeta.search,
        });
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: mergeUniqueById(prev[customerId] ?? [], page.items),
        }));
        setCustomerTxMeta((prev) => ({
          ...prev,
          [customerId]: {
            total: page.total,
            hasMore: page.hasMore,
            isLoading: false,
            isLoadingMore: false,
            search: currentMeta.search,
          },
        }));
      } catch {
        setCustomerTxMeta((prev) => ({
          ...prev,
          [customerId]: { ...currentMeta, isLoadingMore: false },
        }));
        showToast(translations[language].genericError);
      }
    },
    [language, showToast],
  );

  const addCustomer = useCallback(
    async (input: CreateCustomerInput): Promise<Customer | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const { customer, initialTransaction } = await storage.createCustomer(
          shop.id,
          input,
          language,
          role,
        );
        if (initialTransaction && role === 'seller') {
          markSellerCreatedRecord(initialTransaction.id);
        }
        setCustomers((prev) => sortByUpdatedDesc([customer, ...prev]));
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customer.id]: initialTransaction ? [initialTransaction] : [],
        }));
        setCustomerTxMeta((prev) => ({
          ...prev,
          [customer.id]: {
            total: initialTransaction ? 1 : 0,
            hasMore: false,
            isLoading: false,
            isLoadingMore: false,
            search: '',
          },
        }));
        triggerHapticNotification('success');
        showToast(translations[language].customerCreatedToast);
        return customer;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, role, showToast],
  );

  const editCustomer = useCallback(
    async (customerId: string, patch: UpdateCustomerInput): Promise<Customer | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const updated = await storage.updateCustomer(shop.id, customerId, patch);
        setCustomers((prev) =>
          sortByUpdatedDesc(prev.map((c) => (c.id === customerId ? updated : c))),
        );
        triggerHapticNotification('success');
        showToast(translations[language].customerUpdatedToast);
        return updated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const toggleCustomerShare = useCallback(
    async (customerId: string, enabled: boolean): Promise<Customer | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const updated = await storage.updateCustomer(shop.id, customerId, {
          is_share_enabled: enabled,
        });
        setCustomers((prev) => prev.map((c) => (c.id === customerId ? updated : c)));
        triggerHapticNotification('success');
        showToast(
          enabled
            ? translations[language].shareLinkEnabledToast
            : translations[language].shareLinkDisabledToast,
        );
        return updated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const regenerateCustomerShareLink = useCallback(
    async (customerId: string): Promise<Customer | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const updated = await storage.rotateCustomerShareToken(shop.id, customerId);
        setCustomers((prev) => prev.map((c) => (c.id === customerId ? updated : c)));
        triggerHapticNotification('success');
        showToast(translations[language].shareLinkRotatedToast);
        return updated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const removeCustomer = useCallback(
    async (customerId: string): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        await storage.deleteCustomer(shop.id, customerId);
        setCustomers((prev) => prev.filter((c) => c.id !== customerId));
        setTransactionsByCustomer((prev) => {
          const next = { ...prev };
          delete next[customerId];
          return next;
        });
        setCustomerTxMeta((prev) => {
          const next = { ...prev };
          delete next[customerId];
          return next;
        });
        triggerHapticNotification('success');
        showToast(translations[language].customerDeletedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const recordTransaction = useCallback(
    async (
      customerId: string,
      type: TransactionType,
      amount: number,
      comment: string,
      dueDate?: string | null,
      createdAt?: string,
      extra?: {
        items?: LineItem[] | null;
        discount_amount?: number;
        discount_percent?: number | null;
        cost_total?: number | null;
      },
    ): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { transaction, customer, queued } = await storage.addTransaction(shop.id, {
          customer_id: customerId,
          type,
          amount,
          comment,
          created_by_role: role,
          due_date: dueDate ?? null,
          created_at: createdAt,
          items: extra?.items ?? null,
          discount_amount: extra?.discount_amount ?? 0,
          discount_percent: extra?.discount_percent ?? null,
          cost_total: extra?.cost_total ?? null,
        });

        if (type === 'debt' && extra?.items && extra.items.length > 0) {
          const deducted = new Map<string, number>();
          for (const it of extra.items) {
            if (it.product_id) {
              deducted.set(it.product_id, (deducted.get(it.product_id) ?? 0) + it.qty);
            }
          }
          if (deducted.size > 0) {
            setProducts((prev) =>
              prev.map((p) => {
                const d = deducted.get(p.id);
                if (!d) return p;
                return {
                  ...p,
                  stock: Math.max(0, Math.round((p.stock - d) * 1000) / 1000),
                };
              }),
            );
          }
        }

        if (role === 'seller') {
          markSellerCreatedRecord(transaction.id);
        }

        if (customer) {
          setCustomers((prev) =>
            sortByUpdatedDesc(prev.map((c) => (c.id === customerId ? customer : c))),
          );
        } else {
          // Optimistic local cache update when queued offline
          setCustomers((prev) =>
            sortByUpdatedDesc(
              prev.map((c) => {
                if (c.id !== customerId) return c;
                const nextBal = roundMoney(
                  type === 'debt' ? c.balance + amount : c.balance - amount,
                );
                return {
                  ...c,
                  balance: nextBal,
                  due_date: nextBal <= 0 ? null : dueDate ?? c.due_date,
                  updated_at: transaction.created_at,
                };
              }),
            ),
          );
        }

        setAllTransactions((prev) => sortByCreatedDesc([transaction, ...prev]));
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: sortByCreatedDesc([transaction, ...(prev[customerId] ?? [])]),
        }));
        setCustomerTxMeta((prev) => {
          const cur = prev[customerId];
          if (!cur) return prev;
          return {
            ...prev,
            [customerId]: { ...cur, total: cur.total + 1 },
          };
        });

        if (queued) {
          setPendingSyncCount(storage.getOfflineQueueCount());
        }

        triggerHapticNotification('success');
        const t = translations[language];
        const formatted = formatSomoni(amount, language);
        showToast(type === 'debt' ? t.txSavedDebt(formatted) : t.txSavedPayment(formatted));
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, role, showToast],
  );

  const editTransaction = useCallback(
    async (
      customerId: string,
      transactionId: string,
      patch: UpdateTransactionInput,
    ): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { transaction, customer } = await storage.updateTransaction(
          shop.id,
          customerId,
          transactionId,
          patch,
        );
        setCustomers((prev) =>
          sortByUpdatedDesc(prev.map((c) => (c.id === customerId ? customer : c))),
        );
        setAllTransactions((prev) =>
          sortByCreatedDesc(prev.map((tx) => (tx.id === transactionId ? transaction : tx))),
        );
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: sortByCreatedDesc(
            (prev[customerId] ?? []).map((tx) => (tx.id === transactionId ? transaction : tx)),
          ),
        }));
        triggerHapticNotification('success');
        showToast(translations[language].txUpdatedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const removeTransaction = useCallback(
    async (customerId: string, transactionId: string): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const updatedCustomer = await storage.deleteTransaction(
          shop.id,
          customerId,
          transactionId,
        );
        setCustomers((prev) =>
          sortByUpdatedDesc(prev.map((c) => (c.id === customerId ? updatedCustomer : c))),
        );
        setAllTransactions((prev) => prev.filter((tx) => tx.id !== transactionId));
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: (prev[customerId] ?? []).filter((tx) => tx.id !== transactionId),
        }));
        setCustomerTxMeta((prev) => {
          const cur = prev[customerId];
          if (!cur) return prev;
          return {
            ...prev,
            [customerId]: { ...cur, total: Math.max(0, cur.total - 1) },
          };
        });
        triggerHapticNotification('warning');
        showToast(translations[language].txDeletedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  // --- Cashbox (Full period KPIs + Paginated Feed) ---

  const loadCashFeed = useCallback(
    async (options?: { period?: CashPeriod; search?: string }) => {
      const nextPeriod = options?.period ?? cashFeedQueryRef.current.period;
      const nextSearch = options?.search ?? cashFeedQueryRef.current.search;
      cashFeedQueryRef.current = { period: nextPeriod, search: nextSearch };

      if (!shop) return;
      setCashFeedMeta((prev) => ({
        ...prev,
        period: nextPeriod,
        search: nextSearch,
        isLoading: true,
        isLoadingMore: false,
      }));
      try {
        const page = await storage.getCashEntriesPage(shop.id, {
          limit: CASH_PAGE_SIZE,
          offset: 0,
          period: nextPeriod,
          search: nextSearch,
        });
        setCashFeed(page.items);
        setCashFeedMeta({
          total: page.total,
          hasMore: page.hasMore,
          isLoading: false,
          isLoadingMore: false,
          period: nextPeriod,
          search: nextSearch,
        });
      } catch {
        setCashFeedMeta((prev) => ({ ...prev, isLoading: false }));
        showToast(translations[language].genericError);
      }
    },
    [shop, language, showToast],
  );

  const loadMoreCashFeed = useCallback(async () => {
    if (!shop || !cashFeedMeta.hasMore || cashFeedMeta.isLoadingMore) return;
    const { period, search } = cashFeedQueryRef.current;
    const offset = cashFeedRef.current.length;

    setCashFeedMeta((prev) => ({ ...prev, isLoadingMore: true }));
    try {
      const page = await storage.getCashEntriesPage(shop.id, {
        limit: CASH_PAGE_SIZE,
        offset,
        period,
        search,
      });
      setCashFeed((prev) => mergeUniqueById(prev, page.items));
      setCashFeedMeta({
        total: page.total,
        hasMore: page.hasMore,
        isLoading: false,
        isLoadingMore: false,
        period,
        search,
      });
    } catch {
      setCashFeedMeta((prev) => ({ ...prev, isLoadingMore: false }));
      showToast(translations[language].genericError);
    }
  }, [shop, cashFeedMeta.hasMore, cashFeedMeta.isLoadingMore, language, showToast]);

  const recordCashEntry = useCallback(
    async (input: CreateCashEntryInput): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { entry, queued } = await storage.addCashEntry(shop.id, {
          ...input,
          created_by_role: input.created_by_role ?? role,
        });
        if (role === 'seller') {
          markSellerCreatedRecord(entry.id);
        }
        if (input.type === 'income' && input.items && input.items.length > 0) {
          const deducted = new Map<string, number>();
          for (const it of input.items) {
            if (it.product_id) {
              deducted.set(it.product_id, (deducted.get(it.product_id) ?? 0) + it.qty);
            }
          }
          if (deducted.size > 0) {
            setProducts((prev) =>
              prev.map((p) => {
                const d = deducted.get(p.id);
                if (!d) return p;
                return {
                  ...p,
                  stock: Math.max(0, Math.round((p.stock - d) * 1000) / 1000),
                };
              }),
            );
          }
        }
        setCashEntries((prev) => sortByCreatedDesc([entry, ...prev]));
        if (queued) {
          setPendingSyncCount(storage.getOfflineQueueCount());
          setCashFeed((prev) => sortByCreatedDesc([entry, ...prev]));
          setCashFeedMeta((prev) => ({ ...prev, total: prev.total + 1 }));
        } else {
          void loadCashFeed(cashFeedQueryRef.current);
        }
        triggerHapticNotification('success');
        const t = translations[language];
        const formatted = formatSomoni(input.amount, language);
        showToast(
          input.type === 'income' ? t.cashSavedIncome(formatted) : t.cashSavedExpense(formatted),
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast, role, loadCashFeed],
  );

  const editCashEntry = useCallback(
    async (entryId: string, patch: UpdateCashEntryInput): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const updated = await storage.updateCashEntry(shop.id, entryId, patch);
        setCashEntries((prev) =>
          sortByCreatedDesc(prev.map((e) => (e.id === entryId ? updated : e))),
        );
        void loadCashFeed(cashFeedQueryRef.current);
        triggerHapticNotification('success');
        showToast(translations[language].cashUpdatedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast, loadCashFeed],
  );

  const removeCashEntry = useCallback(
    async (entryId: string): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        await storage.deleteCashEntry(shop.id, entryId);
        setCashEntries((prev) => prev.filter((e) => e.id !== entryId));
        setCashFeed((prev) => prev.filter((e) => e.id !== entryId));
        setCashFeedMeta((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
        triggerHapticNotification('warning');
        showToast(translations[language].cashDeletedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  // --- Shopping List ---

  const addShoppingItem = useCallback(
    async (input: CreateShoppingItemInput): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const created = await storage.addShoppingItem(shop.id, input);
        setShoppingList((prev) => sortShoppingItems([created, ...prev]));
        triggerHapticNotification('success');
        showToast(translations[language].shoppingAddedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const toggleShoppingItem = useCallback(
    async (itemId: string, isBought: boolean): Promise<void> => {
      if (!shop) return;
      triggerHapticImpact('light');
      setShoppingList((prev) =>
        sortShoppingItems(prev.map((i) => (i.id === itemId ? { ...i, is_bought: isBought } : i))),
      );
      try {
        await storage.toggleShoppingItem(shop.id, itemId, isBought);
      } catch (err) {
        setShoppingList((prev) =>
          sortShoppingItems(
            prev.map((i) => (i.id === itemId ? { ...i, is_bought: !isBought } : i)),
          ),
        );
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
      }
    },
    [shop, language, showToast],
  );

  const removeShoppingItem = useCallback(
    async (itemId: string): Promise<void> => {
      if (!shop) return;
      try {
        await storage.deleteShoppingItem(shop.id, itemId);
        setShoppingList((prev) => prev.filter((i) => i.id !== itemId));
        triggerHapticImpact('light');
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
      }
    },
    [shop, language, showToast],
  );

  const clearBoughtShopping = useCallback(async (): Promise<void> => {
    if (!shop) return;
    setIsSaving(true);
    try {
      await storage.clearBoughtShoppingItems(shop.id);
      setShoppingList((prev) => prev.filter((i) => !i.is_bought));
      triggerHapticNotification('success');
      showToast(translations[language].shoppingClearedToast);
    } catch (err) {
      const msg = err instanceof Error ? err.message : translations[language].genericError;
      showToast(msg);
    } finally {
      setIsSaving(false);
    }
  }, [shop, language, showToast]);

  // --- Suppliers & Paginated Supplier Transactions ---

  const loadSupplierTransactions = useCallback(
    async (supplierId: string, options?: { search?: string }) => {
      const search = options?.search ?? '';
      setSupplierTxMeta((prev) => ({
        ...prev,
        [supplierId]: {
          total: prev[supplierId]?.total ?? 0,
          hasMore: prev[supplierId]?.hasMore ?? false,
          isLoading: true,
          isLoadingMore: false,
          search,
        },
      }));
      try {
        const page = await storage.getSupplierTransactionsPage(supplierId, {
          limit: TX_PAGE_SIZE,
          offset: 0,
          search,
        });
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: page.items,
        }));
        setSupplierTxMeta((prev) => ({
          ...prev,
          [supplierId]: {
            total: page.total,
            hasMore: page.hasMore,
            isLoading: false,
            isLoadingMore: false,
            search,
          },
        }));
      } catch {
        setSupplierTxMeta((prev) => ({
          ...prev,
          [supplierId]: {
            ...(prev[supplierId] ?? {
              total: 0,
              hasMore: false,
              isLoadingMore: false,
              search,
            }),
            isLoading: false,
          },
        }));
        showToast(translations[language].genericError);
      }
    },
    [language, showToast],
  );

  const loadMoreSupplierTransactions = useCallback(
    async (supplierId: string) => {
      const currentMeta = supplierTxMetaRef.current[supplierId];
      if (!currentMeta || !currentMeta.hasMore || currentMeta.isLoadingMore) return;
      const currentList = transactionsBySupplierRef.current[supplierId] ?? [];

      setSupplierTxMeta((prev) => ({
        ...prev,
        [supplierId]: { ...currentMeta, isLoadingMore: true },
      }));
      try {
        const page = await storage.getSupplierTransactionsPage(supplierId, {
          limit: TX_PAGE_SIZE,
          offset: currentList.length,
          search: currentMeta.search,
        });
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: mergeUniqueById(prev[supplierId] ?? [], page.items),
        }));
        setSupplierTxMeta((prev) => ({
          ...prev,
          [supplierId]: {
            total: page.total,
            hasMore: page.hasMore,
            isLoading: false,
            isLoadingMore: false,
            search: currentMeta.search,
          },
        }));
      } catch {
        setSupplierTxMeta((prev) => ({
          ...prev,
          [supplierId]: { ...currentMeta, isLoadingMore: false },
        }));
        showToast(translations[language].genericError);
      }
    },
    [language, showToast],
  );

  const addSupplier = useCallback(
    async (input: CreateSupplierInput): Promise<Supplier | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const { supplier, initialTransaction } = await storage.createSupplier(
          shop.id,
          input,
          language,
        );
        setSuppliers((prev) => sortByUpdatedDesc([supplier, ...prev]));
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplier.id]: initialTransaction ? [initialTransaction] : [],
        }));
        setSupplierTxMeta((prev) => ({
          ...prev,
          [supplier.id]: {
            total: initialTransaction ? 1 : 0,
            hasMore: false,
            isLoading: false,
            isLoadingMore: false,
            search: '',
          },
        }));
        triggerHapticNotification('success');
        showToast(translations[language].supplierCreatedToast);
        return supplier;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const editSupplier = useCallback(
    async (supplierId: string, patch: UpdateSupplierInput): Promise<Supplier | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const updated = await storage.updateSupplier(shop.id, supplierId, patch);
        setSuppliers((prev) =>
          sortByUpdatedDesc(prev.map((s) => (s.id === supplierId ? updated : s))),
        );
        triggerHapticNotification('success');
        showToast(translations[language].supplierUpdatedToast);
        return updated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const removeSupplier = useCallback(
    async (supplierId: string): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        await storage.deleteSupplier(shop.id, supplierId);
        setSuppliers((prev) => prev.filter((s) => s.id !== supplierId));
        setTransactionsBySupplier((prev) => {
          const next = { ...prev };
          delete next[supplierId];
          return next;
        });
        setSupplierTxMeta((prev) => {
          const next = { ...prev };
          delete next[supplierId];
          return next;
        });
        triggerHapticNotification('success');
        showToast(translations[language].supplierDeletedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const recordSupplierTransaction = useCallback(
    async (
      supplierId: string,
      type: SupplierTransactionType,
      amount: number,
      comment: string,
      dueDate?: string | null,
      createdAt?: string,
      items?: LineItem[] | null,
    ): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { transaction, supplier } = await storage.addSupplierTransaction(shop.id, {
          supplier_id: supplierId,
          type,
          amount,
          comment,
          items: items && items.length > 0 ? items : null,
          created_by_role: role,
          due_date: type === 'goods_received' ? dueDate : undefined,
          created_at: createdAt,
        });
        if (type === 'goods_received' && items && items.length > 0) {
          const deltas = items
            .filter((it) => Boolean(it.product_id) && it.qty > 0)
            .map((it) => ({ product_id: it.product_id as string, delta: it.qty }));
          if (deltas.length > 0) {
            await storage.adjustProductStocks(shop.id, deltas);
            const refreshedProducts = await storage.getProducts(shop.id);
            setProducts(refreshedProducts);
          }
        }
        if (role === 'seller') {
          markSellerCreatedRecord(transaction.id);
        }
        setSuppliers((prev) =>
          sortByUpdatedDesc(prev.map((s) => (s.id === supplierId ? supplier : s))),
        );
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: sortByCreatedDesc([transaction, ...(prev[supplierId] ?? [])]),
        }));
        setAllSupplierTransactions((prev) => sortByCreatedDesc([transaction, ...prev]));
        setSupplierTxMeta((prev) => {
          const cur = prev[supplierId];
          if (!cur) return prev;
          return {
            ...prev,
            [supplierId]: { ...cur, total: cur.total + 1 },
          };
        });
        triggerHapticNotification('success');
        const t = translations[language];
        const formatted = formatSomoni(amount, language);
        showToast(
          type === 'goods_received'
            ? t.supplierSavedGoods(formatted)
            : t.supplierSavedPaid(formatted),
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast, role],
  );

  const editSupplierTransaction = useCallback(
    async (
      supplierId: string,
      transactionId: string,
      patch: UpdateSupplierTransactionInput,
    ): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { transaction, supplier } = await storage.updateSupplierTransaction(
          shop.id,
          supplierId,
          transactionId,
          patch,
        );
        setSuppliers((prev) =>
          sortByUpdatedDesc(prev.map((s) => (s.id === supplierId ? supplier : s))),
        );
        setAllSupplierTransactions((prev) =>
          sortByCreatedDesc(prev.map((tx) => (tx.id === transactionId ? transaction : tx))),
        );
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: sortByCreatedDesc(
            (prev[supplierId] ?? []).map((tx) => (tx.id === transactionId ? transaction : tx)),
          ),
        }));
        triggerHapticNotification('success');
        showToast(translations[language].supplierTxUpdatedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const removeSupplierTransaction = useCallback(
    async (supplierId: string, transactionId: string): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const updatedSupplier = await storage.deleteSupplierTransaction(
          shop.id,
          supplierId,
          transactionId,
        );
        setSuppliers((prev) =>
          sortByUpdatedDesc(prev.map((s) => (s.id === supplierId ? updatedSupplier : s))),
        );
        setAllSupplierTransactions((prev) => prev.filter((tx) => tx.id !== transactionId));
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: (prev[supplierId] ?? []).filter((tx) => tx.id !== transactionId),
        }));
        setSupplierTxMeta((prev) => {
          const cur = prev[supplierId];
          if (!cur) return prev;
          return {
            ...prev,
            [supplierId]: { ...cur, total: Math.max(0, cur.total - 1) },
          };
        });
        triggerHapticNotification('warning');
        showToast(translations[language].supplierTxDeletedToast);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const updateShopProfile = useCallback(
    async (patch: ShopProfileUpdate): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const updated = await storage.updateShop(shop.id, patch);
        setShop(updated);
        hydrateFromShop(updated);
        triggerHapticNotification('success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast, hydrateFromShop],
  );

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!shop) return false;
    setIsSyncing(true);
    try {
      if (!IS_DEMO_MODE && isOnline) {
        await storage.flushOfflineQueue(shop.id);
        setPendingSyncCount(storage.getOfflineQueueCount());
      }
      await loadShopCollections(shop.id);
      triggerHapticNotification('success');
      showToast(translations[language].offlineSyncedToast);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : translations[language].genericError;
      showToast(msg);
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, [shop, isOnline, loadShopCollections, language, showToast]);

  const addProduct = useCallback(
    async (input: CreateProductInput): Promise<Product | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const created = await storage.createProduct(shop.id, input);
        setProducts((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
        triggerHapticNotification('success');
        return created;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const editProduct = useCallback(
    async (productId: string, patch: UpdateProductInput): Promise<Product | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const updated = await storage.updateProduct(shop.id, productId, patch);
        setProducts((prev) =>
          prev
            .map((p) => (p.id === productId ? updated : p))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
        triggerHapticNotification('success');
        return updated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return null;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const removeProduct = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        await storage.deleteProduct(shop.id, productId);
        setProducts((prev) => prev.filter((p) => p.id !== productId));
        triggerHapticNotification('warning');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, language, showToast],
  );

  const restockProduct = useCallback(
    async (input: RestockProductInput): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const res = await storage.restockProduct(shop.id, input, role);
        setProducts((prev) =>
          prev
            .map((p) => (p.id === res.product.id ? res.product : p))
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
        if (res.cashEntry || res.supplierTransaction) {
          await loadShopCollections(shop.id);
        }
        triggerHapticNotification('success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, role, language, showToast, loadShopCollections],
  );

  const recordProductReturn = useCallback(
    async (input: CreateProductReturnInput): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const res = await storage.createProductReturn(shop.id, {
          ...input,
          created_by_role: input.created_by_role ?? role,
        });
        setProductReturns((prev) => sortByCreatedDesc([res.productReturn, ...prev]));
        await loadShopCollections(shop.id);
        if (input.customer_id) {
          setTransactionsByCustomer((prev) => {
            const copy = { ...prev };
            delete copy[input.customer_id!];
            return copy;
          });
        }
        triggerHapticNotification('success');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].genericError;
        showToast(msg);
        triggerHapticNotification('error');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [shop, role, language, showToast, loadShopCollections],
  );

  const resetDemo = useCallback(async () => {
    setIsSaving(true);
    try {
      const nextShop = await storage.resetDemoData(shop?.name, language);
      setShop(nextShop);
      hydrateFromShop(nextShop);
      await loadShopCollections(nextShop.id);
      setTransactionsByCustomer({});
      setCustomerTxMeta({});
      setTransactionsBySupplier({});
      setSupplierTxMeta({});
      triggerHapticNotification('success');
      showToast(translations[language].settingsResetDemoDone);
    } catch (err) {
      const msg = err instanceof Error ? err.message : translations[language].genericError;
      showToast(msg);
    } finally {
      setIsSaving(false);
    }
  }, [shop, language, showToast, loadShopCollections, hydrateFromShop]);

  const [passwordRecoveryPending, setPasswordRecoveryPending] = useState(false);

  useEffect(() => {
    if (IS_DEMO_MODE || !supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryPending(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setPasswordRecoveryPending(false);
  }, []);

  const recordVoiceUsage = useCallback(async (): Promise<void> => {
    if (!shop) return;
    try {
      const updated = await storage.incrementShopVoiceUsage(shop);
      setShop(updated);
    } catch {
      // Non-blocking telemetry counter
    }
  }, [shop]);

  const signOutSession = useCallback(async (): Promise<void> => {
    try {
      if (!IS_DEMO_MODE && supabase) {
        await supabase.auth.signOut();
      }
      // Clear offline queue & session-only caches while keeping theme & language intact
      try {
        window.localStorage.removeItem('daftarcha_offline_queue_v1');
      } catch {
        // ignore storage errors
      }
      setShop(null);
      setCustomers([]);
      setAllTransactions([]);
      setTransactionsByCustomer({});
      setCustomerTxMeta({});
      setCashEntries([]);
      setCashFeed([]);
      setSuppliers([]);
      setAllSupplierTransactions([]);
      setTransactionsBySupplier({});
      setSupplierTxMeta({});
      setShoppingList([]);
      setProducts([]);
      setProductReturns([]);
      setPendingSyncCount(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : translations[language].genericError;
      showToast(msg);
    }
  }, [language, showToast]);

  return {
    shop,
    customers,
    allTransactions,
    transactionsByCustomer,
    customerTxMeta,
    cashEntries,
    cashFeed,
    cashFeedMeta,
    suppliers,
    allSupplierTransactions,
    transactionsBySupplier,
    supplierTxMeta,
    shoppingList,
    products,
    productReturns,
    language,
    isLoading,
    isSaving,
    isOnline,
    isSyncing,
    pendingSyncCount,
    passwordRecoveryPending,
    clearPasswordRecovery,
    error,
    toastMessage,
    showToast,
    retryLoad: loadInitialData,
    setLanguage,
    completeOnboarding,
    updateShopName,
    updateShopProfile,
    updateShopSecurity,
    updateShopPayment,
    recordVoiceUsage,
    signOutSession,
    syncNow,
    loadCustomerTransactions,
    loadMoreCustomerTransactions,
    addCustomer,
    editCustomer,
    toggleCustomerShare,
    regenerateCustomerShareLink,
    removeCustomer,
    recordTransaction,
    editTransaction,
    removeTransaction,
    loadCashFeed,
    loadMoreCashFeed,
    recordCashEntry,
    editCashEntry,
    removeCashEntry,
    addShoppingItem,
    toggleShoppingItem,
    removeShoppingItem,
    clearBoughtShopping,
    loadSupplierTransactions,
    loadMoreSupplierTransactions,
    addSupplier,
    editSupplier,
    removeSupplier,
    recordSupplierTransaction,
    editSupplierTransaction,
    removeSupplierTransaction,
    addProduct,
    editProduct,
    removeProduct,
    restockProduct,
    recordProductReturn,
    resetDemo,
  };
}
