import { useCallback, useEffect, useRef, useState } from 'react';
import { useSecurity } from '../context/SecurityContext';
import { formatSomoni, translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import { getTelegramUser, triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import * as storage from '../services/storage';
import type {
  CashEntry,
  CreateCashEntryInput,
  CreateCustomerInput,
  CreateShoppingItemInput,
  CreateSupplierInput,
  Customer,
  Language,
  Shop,
  ShoppingItem,
  Supplier,
  SupplierTransaction,
  SupplierTransactionType,
  Transaction,
  TransactionType,
  UpdateCustomerInput,
  UpdateSupplierInput,
} from '../types';
import { roundMoney } from '../utils/finance';
import { useNetworkStatus } from './useNetworkStatus';

const LANG_STORAGE_KEY = 'daftarcha_lang';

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
  const [transactionsByCustomer, setTransactionsByCustomer] = useState<
    Record<string, Transaction[]>
  >({});
  const [cashEntries, setCashEntries] = useState<CashEntry[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [transactionsBySupplier, setTransactionsBySupplier] = useState<
    Record<string, SupplierTransaction[]>
  >({});
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);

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
    const [custList, cashList, supList, shopItems] = await Promise.all([
      storage.getCustomers(shopId),
      storage.getCashEntries(shopId),
      storage.getSuppliers(shopId),
      storage.getShoppingList(shopId),
    ]);
    setCustomers(sortByUpdatedDesc(custList));
    setCashEntries(cashList);
    setSuppliers(sortByUpdatedDesc(supList));
    setShoppingList(sortShoppingItems(shopItems));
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
        setCashEntries([]);
        setSuppliers([]);
        setShoppingList([]);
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
        setTransactionsBySupplier({});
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
    async (patch: { owner_pin_hash?: string | null; privacy_mode_default?: boolean }) => {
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

  // --- Customers & Transactions ---

  const loadCustomerTransactions = useCallback(
    async (customerId: string) => {
      try {
        const txs = await storage.getTransactions(customerId);
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: txs,
        }));
      } catch {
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
        setCustomers((prev) => sortByUpdatedDesc([customer, ...prev]));
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customer.id]: initialTransaction ? [initialTransaction] : [],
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
        });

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

        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: [transaction, ...(prev[customerId] ?? [])],
        }));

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
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: (prev[customerId] ?? []).filter((tx) => tx.id !== transactionId),
        }));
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

  // --- Cashbox ---

  const recordCashEntry = useCallback(
    async (input: CreateCashEntryInput): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { entry, queued } = await storage.addCashEntry(shop.id, {
          ...input,
          created_by_role: input.created_by_role ?? role,
        });
        setCashEntries((prev) => [entry, ...prev]);
        if (queued) {
          setPendingSyncCount(storage.getOfflineQueueCount());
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
    [shop, language, showToast, role],
  );

  const removeCashEntry = useCallback(
    async (entryId: string): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        await storage.deleteCashEntry(shop.id, entryId);
        setCashEntries((prev) => prev.filter((e) => e.id !== entryId));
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

  // --- Suppliers & Supplier Transactions ---

  const loadSupplierTransactions = useCallback(
    async (supplierId: string) => {
      try {
        const txs = await storage.getSupplierTransactions(supplierId);
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: txs,
        }));
      } catch {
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
    ): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { transaction, supplier } = await storage.addSupplierTransaction(shop.id, {
          supplier_id: supplierId,
          type,
          amount,
          comment,
          created_by_role: role,
          due_date: type === 'goods_received' ? dueDate : undefined,
        });
        setSuppliers((prev) =>
          sortByUpdatedDesc(prev.map((s) => (s.id === supplierId ? supplier : s))),
        );
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: [transaction, ...(prev[supplierId] ?? [])],
        }));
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
        setTransactionsBySupplier((prev) => ({
          ...prev,
          [supplierId]: (prev[supplierId] ?? []).filter((tx) => tx.id !== transactionId),
        }));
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

  const resetDemo = useCallback(async () => {
    setIsSaving(true);
    try {
      const nextShop = await storage.resetDemoData(shop?.name, language);
      setShop(nextShop);
      await loadShopCollections(nextShop.id);
      setTransactionsByCustomer({});
      setTransactionsBySupplier({});
      triggerHapticNotification('success');
      showToast(translations[language].settingsResetDemoDone);
    } catch (err) {
      const msg = err instanceof Error ? err.message : translations[language].genericError;
      showToast(msg);
    } finally {
      setIsSaving(false);
    }
  }, [shop, language, showToast, loadShopCollections]);

  return {
    shop,
    customers,
    transactionsByCustomer,
    cashEntries,
    suppliers,
    transactionsBySupplier,
    shoppingList,
    language,
    isLoading,
    isSaving,
    isOnline,
    isSyncing,
    pendingSyncCount,
    error,
    toastMessage,
    showToast,
    retryLoad: loadInitialData,
    setLanguage,
    completeOnboarding,
    updateShopName,
    updateShopSecurity,
    updateShopPayment,
    loadCustomerTransactions,
    addCustomer,
    editCustomer,
    toggleCustomerShare,
    regenerateCustomerShareLink,
    removeCustomer,
    recordTransaction,
    removeTransaction,
    recordCashEntry,
    removeCashEntry,
    addShoppingItem,
    toggleShoppingItem,
    removeShoppingItem,
    clearBoughtShopping,
    loadSupplierTransactions,
    addSupplier,
    editSupplier,
    removeSupplier,
    recordSupplierTransaction,
    removeSupplierTransaction,
    resetDemo,
  };
}
