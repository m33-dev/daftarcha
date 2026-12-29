import { useCallback, useEffect, useRef, useState } from 'react';
import { formatSomoni, translations } from '../i18n/translations';
import { getTelegramUser, triggerHapticNotification } from '../lib/telegram';
import * as storage from '../services/storage';
import type {
  CreateCustomerInput,
  Customer,
  Language,
  Shop,
  Transaction,
  TransactionType,
  UpdateCustomerInput,
} from '../types';

const LANG_STORAGE_KEY = 'daftarcha_lang';

function readInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'tg' || saved === 'ru') return saved;
  } catch {
    // ignore storage access errors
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

function sortCustomersByUpdated(list: Customer[]): Customer[] {
  return [...list].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );
}

export function useDaftarcha() {
  const [shop, setShop] = useState<Shop | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactionsByCustomer, setTransactionsByCustomer] = useState<
    Record<string, Transaction[]>
  >({});
  const [language, setLanguageState] = useState<Language>(readInitialLanguage);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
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

  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const tgUser = getTelegramUser();
      const existingShop = await storage.getShop(tgUser?.id ?? null, readInitialLanguage());
      if (existingShop) {
        setShop(existingShop);
        setLanguageState(existingShop.language);
        const list = await storage.getCustomers(existingShop.id);
        setCustomers(sortCustomersByUpdated(list));
      } else {
        setShop(null);
        setCustomers([]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : translations[readInitialLanguage()].genericError;
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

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
        const list = await storage.getCustomers(createdShop.id);
        setShop(createdShop);
        setCustomers(sortCustomersByUpdated(list));
        setTransactionsByCustomer({});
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
    [language],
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
        );
        setCustomers((prev) => sortCustomersByUpdated([customer, ...prev]));
        if (initialTransaction) {
          setTransactionsByCustomer((prev) => ({
            ...prev,
            [customer.id]: [initialTransaction],
          }));
        } else {
          setTransactionsByCustomer((prev) => ({
            ...prev,
            [customer.id]: [],
          }));
        }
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
    [shop, language, showToast],
  );

  const editCustomer = useCallback(
    async (customerId: string, patch: UpdateCustomerInput): Promise<Customer | null> => {
      if (!shop) return null;
      setIsSaving(true);
      try {
        const updated = await storage.updateCustomer(shop.id, customerId, patch);
        setCustomers((prev) =>
          sortCustomersByUpdated(prev.map((c) => (c.id === customerId ? updated : c))),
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
    ): Promise<boolean> => {
      if (!shop) return false;
      setIsSaving(true);
      try {
        const { transaction, customer } = await storage.addTransaction(shop.id, {
          customer_id: customerId,
          type,
          amount,
          comment,
        });
        setCustomers((prev) =>
          sortCustomersByUpdated(prev.map((c) => (c.id === customerId ? customer : c))),
        );
        setTransactionsByCustomer((prev) => ({
          ...prev,
          [customerId]: [transaction, ...(prev[customerId] ?? [])],
        }));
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
          sortCustomersByUpdated(prev.map((c) => (c.id === customerId ? updatedCustomer : c))),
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

  const resetDemo = useCallback(async () => {
    setIsSaving(true);
    try {
      const nextShop = await storage.resetDemoData(shop?.name, language);
      const list = await storage.getCustomers(nextShop.id);
      setShop(nextShop);
      setCustomers(sortCustomersByUpdated(list));
      setTransactionsByCustomer({});
      triggerHapticNotification('success');
      showToast(translations[language].settingsResetDemoDone);
    } catch (err) {
      const msg = err instanceof Error ? err.message : translations[language].genericError;
      showToast(msg);
    } finally {
      setIsSaving(false);
    }
  }, [shop?.name, language, showToast]);

  return {
    shop,
    customers,
    transactionsByCustomer,
    language,
    isLoading,
    isSaving,
    error,
    toastMessage,
    showToast,
    retryLoad: loadInitialData,
    setLanguage,
    completeOnboarding,
    updateShopName,
    loadCustomerTransactions,
    addCustomer,
    editCustomer,
    removeCustomer,
    recordTransaction,
    removeTransaction,
    resetDemo,
  };
}
