import { Suspense, useCallback, useEffect, useState } from 'react';
import { AddCustomerModal } from './components/AddCustomerModal';
import { AddSupplierModal } from './components/AddSupplierModal';
import { BottomNav } from './components/BottomNav';
import { BrandLogo } from './components/BrandLogo';
import { CashEntryModal } from './components/CashEntryModal';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary';
import { OfflineBanner } from './components/OfflineBanner';
import type { PinModalMode } from './components/PinModal';
import { DashboardSkeleton, ListRowsSkeleton, ReportsSkeleton } from './components/Skeletons';
import { SupplierTransactionModal } from './components/SupplierTransactionModal';
import { Toast } from './components/Toast';
import { TransactionModal } from './components/TransactionModal';
import type { ConfirmedVoiceAction } from './components/VoiceInputModal';
import { useSecurity } from './context/SecurityContext';
import { useDaftarcha } from './hooks/useDaftarcha';
import { translations } from './i18n/translations';
import { IS_DEMO_MODE } from './lib/supabase';
import {
  initTelegramApp,
  syncTelegramBackButton,
  triggerHapticNotification,
} from './lib/telegram';
import { DashboardPage } from './pages/DashboardPage';
import { OnboardingPage } from './pages/OnboardingPage';
import type {
  CashEntry,
  CashEntryType,
  CreateCashEntryInput,
  CreateCustomerInput,
  CreateSupplierInput,
  Customer,
  CustomerFilter,
  MainTab,
  ProcurementSubTab,
  ScreenName,
  SellerEditPolicy,
  Supplier,
  SupplierTransaction,
  SupplierTransactionType,
  Transaction,
  TransactionType,
} from './types';
import { lazyNamedWithRetry, scheduleIdlePrefetch } from './utils/lazyWithRetry';

// Chunk loaders (reused by Smart Idle Prefetch)
const loadCashboxPage = () => import('./pages/CashboxPage');
const loadProcurementPage = () => import('./pages/ProcurementPage');

// Lazy-loaded secondary screens (3G-resilient with automatic retries)
const AllCustomersPage = lazyNamedWithRetry(
  () => import('./pages/AllCustomersPage'),
  'AllCustomersPage',
);
const CashboxPage = lazyNamedWithRetry(loadCashboxPage, 'CashboxPage');
const CustomerDetailPage = lazyNamedWithRetry(
  () => import('./pages/CustomerDetailPage'),
  'CustomerDetailPage',
);
const ProcurementPage = lazyNamedWithRetry(loadProcurementPage, 'ProcurementPage');
const PublicCustomerCabinet = lazyNamedWithRetry(
  () => import('./pages/PublicCustomerCabinet'),
  'PublicCustomerCabinet',
);
const ReportsPage = lazyNamedWithRetry(() => import('./pages/ReportsPage'), 'ReportsPage');
const SettingsPage = lazyNamedWithRetry(() => import('./pages/SettingsPage'), 'SettingsPage');
const SupplierDetailPage = lazyNamedWithRetry(
  () => import('./pages/SupplierDetailPage'),
  'SupplierDetailPage',
);

// Lazy-loaded heavy modals (fetched only on demand)
const PinModal = lazyNamedWithRetry(() => import('./components/PinModal'), 'PinModal');
const QuickQrModal = lazyNamedWithRetry(() => import('./components/QuickQrModal'), 'QuickQrModal');
const VoiceInputModal = lazyNamedWithRetry(
  () => import('./components/VoiceInputModal'),
  'VoiceInputModal',
);

function ScreenSkeletonShell({ variant }: { variant: 'list' | 'reports' }) {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pt-6 pb-28 safe-top">
      {variant === 'reports' ? <ReportsSkeleton /> : <ListRowsSkeleton count={5} />}
    </div>
  );
}

function isMainTab(screen: ScreenName): screen is MainTab {
  return (
    screen === 'debts' ||
    screen === 'cashbox' ||
    screen === 'procurement' ||
    screen === 'reports'
  );
}

function getPublicTokenFromUrl(): string | null {
  try {
    const pathMatch = window.location.pathname.match(/^\/c\/([^/?#]+)\/?$/);
    if (pathMatch?.[1]) {
      return decodeURIComponent(pathMatch[1]).trim() || null;
    }
    const params = new URLSearchParams(window.location.search);
    const queryToken = params.get('c')?.trim();
    return queryToken || null;
  } catch {
    return null;
  }
}

export default function App() {
  const [publicToken, setPublicToken] = useState<string | null>(() => getPublicTokenFromUrl());

  useEffect(() => {
    const handlePopState = () => {
      setPublicToken(getPublicTokenFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleOpenPublicPreview = useCallback((token: string) => {
    const clean = token.trim();
    if (!clean) return;
    try {
      window.history.pushState({}, '', `/c/${encodeURIComponent(clean)}`);
    } catch {
      // ignore restricted history environments
    }
    setPublicToken(clean);
    window.scrollTo({ top: 0 });
  }, []);

  const handleExitPublicCabinet = useCallback(() => {
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // ignore restricted history environments
    }
    setPublicToken(null);
    window.scrollTo({ top: 0 });
  }, []);

  // Intercept /c/:token (and ?c=token) BEFORE Telegram Auth, Onboarding, PIN lock, and BottomNav
  if (publicToken) {
    return (
      <ChunkErrorBoundary resetKey={publicToken}>
        <Suspense fallback={<ScreenSkeletonShell variant="list" />}>
          <PublicCustomerCabinet token={publicToken} onExitToApp={handleExitPublicCabinet} />
        </Suspense>
      </ChunkErrorBoundary>
    );
  }

  return <MainShopApp onOpenPublicPreview={handleOpenPublicPreview} />;
}

interface MainShopAppProps {
  onOpenPublicPreview: (token: string) => void;
}

function MainShopApp({ onOpenPublicPreview }: MainShopAppProps) {
  const {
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
    language,
    isLoading,
    isSaving,
    isOnline,
    isSyncing,
    pendingSyncCount,
    error,
    toastMessage,
    showToast,
    retryLoad,
    setLanguage,
    completeOnboarding,
    updateShopName,
    updateShopSecurity,
    updateShopPayment,
    loadCustomerTransactions,
    loadMoreCustomerTransactions,
    addCustomer,
    editCustomer,
    removeCustomer,
    toggleCustomerShare,
    regenerateCustomerShareLink,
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
    resetDemo,
  } = useDaftarcha();

  const {
    isSeller,
    canModifyRecord,
    setupPin,
    setupPinAndSwitchToSeller,
    clearPin,
    verifyPin,
    switchToSeller,
    unlockOwner,
    setPrivacyMode,
    setSellerEditPolicy,
    setSellerStrictPrivacy,
  } = useSecurity();

  const [screen, setScreen] = useState<ScreenName>('debts');
  const [returnTab, setReturnTab] = useState<MainTab>('debts');
  const [customerOriginScreen, setCustomerOriginScreen] = useState<
    'debts' | 'all_customers' | 'reports'
  >('debts');
  const [allCustomersFilter, setAllCustomersFilter] = useState<CustomerFilter>('all');
  const [procurementSubTab, setProcurementSubTab] = useState<ProcurementSubTab>('shopping');

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [txModalState, setTxModalState] = useState<{
    open: boolean;
    type: TransactionType;
    editingTx: Transaction | null;
  }>({ open: false, type: 'debt', editingTx: null });

  const [cashModalState, setCashModalState] = useState<{
    open: boolean;
    type: CashEntryType;
    editingEntry: CashEntry | null;
  }>({ open: false, type: 'income', editingEntry: null });

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [supplierTxModalState, setSupplierTxModalState] = useState<{
    open: boolean;
    type: SupplierTransactionType;
    editingTx: SupplierTransaction | null;
  }>({ open: false, type: 'goods_received', editingTx: null });

  const [pinModalState, setPinModalState] = useState<{
    open: boolean;
    mode: PinModalMode;
    reason?: string;
  }>({ open: false, mode: 'unlock' });

  const [quickQrOpen, setQuickQrOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  const t = translations[language];

  useEffect(() => {
    return initTelegramApp();
  }, []);

  // Smart Idle Prefetch: silently warm Cashbox & Procurement chunks on 3G+/Wi-Fi after 2.5s
  useEffect(() => {
    if (!shop || isLoading) return;
    return scheduleIdlePrefetch([loadCashboxPage, loadProcurementPage]);
  }, [shop, isLoading]);

  const selectedCustomer = selectedCustomerId
    ? customers.find((c) => c.id === selectedCustomerId)
    : undefined;

  const selectedSupplier = selectedSupplierId
    ? suppliers.find((s) => s.id === selectedSupplierId)
    : undefined;

  const handleBackNavigation = useCallback(() => {
    if (voiceModalOpen) {
      setVoiceModalOpen(false);
      return;
    }
    if (quickQrOpen) {
      setQuickQrOpen(false);
      return;
    }
    if (pinModalState.open) {
      setPinModalState((prev) => ({ ...prev, open: false }));
      return;
    }
    if (txModalState.open) {
      setTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
      return;
    }
    if (cashModalState.open) {
      setCashModalState((prev) => ({ ...prev, open: false, editingEntry: null }));
      return;
    }
    if (supplierTxModalState.open) {
      setSupplierTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
      return;
    }
    if (customerModalOpen) {
      setCustomerModalOpen(false);
      setEditingCustomer(null);
      return;
    }
    if (supplierModalOpen) {
      setSupplierModalOpen(false);
      setEditingSupplier(null);
      return;
    }
    if (screen === 'customer') {
      setScreen(customerOriginScreen);
      setSelectedCustomerId(null);
      return;
    }
    if (screen === 'all_customers') {
      setScreen('debts');
      return;
    }
    setScreen(returnTab);
    setSelectedCustomerId(null);
    setSelectedSupplierId(null);
  }, [
    voiceModalOpen,
    quickQrOpen,
    pinModalState.open,
    txModalState.open,
    cashModalState.open,
    supplierTxModalState.open,
    customerModalOpen,
    supplierModalOpen,
    screen,
    customerOriginScreen,
    returnTab,
  ]);

  const showTelegramBack =
    Boolean(shop) &&
    (!isMainTab(screen) ||
      voiceModalOpen ||
      quickQrOpen ||
      pinModalState.open ||
      txModalState.open ||
      cashModalState.open ||
      supplierTxModalState.open ||
      customerModalOpen ||
      supplierModalOpen);

  useEffect(() => {
    return syncTelegramBackButton(showTelegramBack, handleBackNavigation);
  }, [showTelegramBack, handleBackNavigation]);

  const handleConfirmVoiceAction = async (action: ConfirmedVoiceAction): Promise<boolean> => {
    if (action.kind === 'cash_income' || action.kind === 'cash_expense') {
      return recordCashEntry({
        type: action.kind === 'cash_income' ? 'income' : 'expense',
        payment_method: action.paymentMethod,
        category: action.category,
        amount: action.amount,
        comment: action.comment,
      });
    }

    if (action.kind === 'debt' || action.kind === 'payment') {
      if (action.customerId) {
        return recordTransaction(action.customerId, action.kind, action.amount, action.comment);
      }

      if (action.newCustomerName) {
        const created = await addCustomer({
          name: action.newCustomerName,
          phone: '',
          notes: '',
          initialDebt: 0,
        });
        if (!created) return false;
        return recordTransaction(created.id, action.kind, action.amount, action.comment);
      }
    }

    return false;
  };

  const handleSelectTab = (tab: MainTab) => {
    setScreen(tab);
    setReturnTab(tab);
    setSelectedCustomerId(null);
    setSelectedSupplierId(null);
    window.scrollTo({ top: 0 });
  };

  const handleOpenSettings = () => {
    if (isMainTab(screen)) setReturnTab(screen);
    setScreen('settings');
    window.scrollTo({ top: 0 });
  };

  const handleOpenAllCustomers = (initialFilter: CustomerFilter = 'all') => {
    setReturnTab('debts');
    setAllCustomersFilter(initialFilter);
    setScreen('all_customers');
    window.scrollTo({ top: 0 });
  };

  const handleOpenCustomerDetail = (
    customerId: string,
    originScreen: 'debts' | 'all_customers' | 'reports',
  ) => {
    setCustomerOriginScreen(originScreen);
    if (originScreen === 'debts' || originScreen === 'reports') {
      setReturnTab(originScreen);
    }
    setSelectedCustomerId(customerId);
    setScreen('customer');
    window.scrollTo({ top: 0 });
  };

  const handleOpenSupplierDetail = (supplierId: string) => {
    if (isSeller) {
      handleRequestUnlockOwner(t.ownerOnlyHint);
      return;
    }
    setReturnTab('procurement');
    setProcurementSubTab('suppliers');
    setSelectedSupplierId(supplierId);
    setScreen('supplier');
    window.scrollTo({ top: 0 });
  };

  const handleCustomerModalSubmit = async (input: CreateCustomerInput) => {
    if (editingCustomer) {
      const updated = await editCustomer(editingCustomer.id, {
        name: input.name,
        phone: input.phone,
        notes: input.notes,
        credit_limit: input.credit_limit,
      });
      if (updated) {
        setCustomerModalOpen(false);
        setEditingCustomer(null);
      }
      return;
    }

    const created = await addCustomer(input);
    if (created) {
      setCustomerModalOpen(false);
    }
  };

  const handleTransactionSubmit = async (
    amount: number,
    comment: string,
    dueDate: string | null,
    createdAt: string,
  ) => {
    if (!selectedCustomer) return;
    if (txModalState.editingTx) {
      const ok = await editTransaction(selectedCustomer.id, txModalState.editingTx.id, {
        amount,
        comment,
        due_date: txModalState.editingTx.type === 'debt' ? dueDate : null,
        created_at: createdAt,
      });
      if (ok) {
        setTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
      }
      return;
    }

    const ok = await recordTransaction(
      selectedCustomer.id,
      txModalState.type,
      amount,
      comment,
      dueDate,
      createdAt,
    );
    if (ok) {
      setTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
    }
  };

  const handleCashModalSubmit = async (input: CreateCashEntryInput) => {
    if (cashModalState.editingEntry) {
      const ok = await editCashEntry(cashModalState.editingEntry.id, {
        amount: input.amount,
        payment_method: input.payment_method,
        category: input.category,
        comment: input.comment,
        created_at: input.created_at,
      });
      if (ok) {
        setCashModalState((prev) => ({ ...prev, open: false, editingEntry: null }));
      }
      return;
    }

    const ok = await recordCashEntry(input);
    if (ok) {
      setCashModalState((prev) => ({ ...prev, open: false, editingEntry: null }));
    }
  };

  const handleSupplierModalSubmit = async (input: CreateSupplierInput) => {
    if (editingSupplier) {
      const updated = await editSupplier(editingSupplier.id, {
        name: input.name,
        phone: input.phone,
        notes: input.notes,
      });
      if (updated) {
        setSupplierModalOpen(false);
        setEditingSupplier(null);
      }
      return;
    }

    const created = await addSupplier(input);
    if (created) {
      setSupplierModalOpen(false);
    }
  };

  const handleSupplierTxSubmit = async (
    amount: number,
    comment: string,
    dueDate: string | null,
    createdAt: string,
  ) => {
    if (!selectedSupplier) return;
    if (supplierTxModalState.editingTx) {
      const ok = await editSupplierTransaction(
        selectedSupplier.id,
        supplierTxModalState.editingTx.id,
        {
          amount,
          comment,
          due_date:
            supplierTxModalState.editingTx.type === 'goods_received' ? dueDate : null,
          created_at: createdAt,
        },
      );
      if (ok) {
        setSupplierTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
      }
      return;
    }

    const ok = await recordSupplierTransaction(
      selectedSupplier.id,
      supplierTxModalState.type,
      amount,
      comment,
      dueDate,
      createdAt,
    );
    if (ok) {
      setSupplierTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
    }
  };

  const handleRequestUnlockOwner = (reason?: string) => {
    setPinModalState({ open: true, mode: 'unlock', reason });
  };

  const handlePinSetupComplete = async (pin4: string, switchToSellerAfter: boolean) => {
    if (switchToSellerAfter) {
      const hashed = await setupPinAndSwitchToSeller(pin4);
      await updateShopSecurity({ owner_pin_hash: hashed });
      showToast(t.switchedToSellerToast);
      return;
    }

    const hashed = await setupPin(pin4);
    await updateShopSecurity({ owner_pin_hash: hashed });
    showToast(t.pinSetSuccessToast);
  };

  const handlePinVerify = async (pin4: string): Promise<boolean> => {
    if (pinModalState.mode === 'unlock') {
      const ok = await unlockOwner(pin4);
      if (ok) {
        showToast(t.switchedToOwnerToast);
      }
      return ok;
    }

    const ok = await verifyPin(pin4);
    if (ok) {
      clearPin();
      await updateShopSecurity({ owner_pin_hash: null });
      showToast(t.pinRemovedToast);
    }
    return ok;
  };

  const handleSwitchToSeller = () => {
    if (switchToSeller()) {
      triggerHapticNotification('success');
      showToast(t.switchedToSellerToast);
    }
  };

  const handleTogglePrivacyDefault = async (enabled: boolean) => {
    setPrivacyMode(enabled);
    await updateShopSecurity({ privacy_mode_default: enabled });
  };

  const handleChangeSellerEditPolicy = async (policy: SellerEditPolicy) => {
    setSellerEditPolicy(policy);
    await updateShopSecurity({ seller_edit_policy: policy });
    showToast(t.sellerPolicySavedToast);
  };

  const handleToggleSellerStrictPrivacy = async (strict: boolean) => {
    setSellerStrictPrivacy(strict);
    await updateShopSecurity({ seller_strict_privacy: strict });
    showToast(t.sellerPolicySavedToast);
  };

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (!shop && error && customers.length === 0) {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <BrandLogo size={64} />
        <p className="text-sm font-medium text-[var(--danger-ink)]">{error}</p>
        <button
          type="button"
          onClick={() => void retryLoad()}
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[var(--color-accent)] px-6 text-sm font-bold text-[var(--accent-text)]"
        >
          {t.retry}
        </button>
      </main>
    );
  }

  if (!shop) {
    return (
      <>
        <OnboardingPage
          language={language}
          isSaving={isSaving}
          error={error}
          onLanguageChange={(lang) => void setLanguage(lang)}
          onComplete={async (name) => {
            await completeOnboarding(name);
            setScreen('debts');
            setReturnTab('debts');
          }}
        />
        <Toast message={toastMessage} />
      </>
    );
  }

  return (
    <>
      {!IS_DEMO_MODE && (
        <OfflineBanner
          isOnline={isOnline}
          pendingCount={pendingSyncCount}
          isSyncing={isSyncing}
          language={language}
        />
      )}

      {screen === 'debts' && (
        <DashboardPage
          shop={shop}
          customers={customers}
          allTransactions={allTransactions}
          language={language}
          onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'debts')}
          onOpenAllCustomers={handleOpenAllCustomers}
          onOpenAddCustomer={() => {
            setEditingCustomer(null);
            setCustomerModalOpen(true);
          }}
          onOpenVoiceInput={() => setVoiceModalOpen(true)}
          onOpenQuickQr={() => setQuickQrOpen(true)}
          onOpenSettings={handleOpenSettings}
          onRequestUnlockOwner={handleRequestUnlockOwner}
        />
      )}

      {screen !== 'debts' && (
        <ChunkErrorBoundary language={language} resetKey={screen}>
          <Suspense
            fallback={<ScreenSkeletonShell variant={screen === 'reports' ? 'reports' : 'list'} />}
          >
      {screen === 'all_customers' && (
        <AllCustomersPage
          customers={customers}
          language={language}
          initialFilter={allCustomersFilter}
          onBack={() => {
            setScreen('debts');
            window.scrollTo({ top: 0 });
          }}
          onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'all_customers')}
          onOpenAddCustomer={() => {
            setEditingCustomer(null);
            setCustomerModalOpen(true);
          }}
          onOpenVoiceInput={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === 'cashbox' && (
        <CashboxPage
          shop={shop}
          cashEntries={cashEntries}
          cashFeed={cashFeed}
          cashFeedMeta={cashFeedMeta}
          language={language}
          isSaving={isSaving}
          onLoadCashFeed={loadCashFeed}
          onLoadMoreCashFeed={loadMoreCashFeed}
          onOpenAddEntry={(type) =>
            setCashModalState({ open: true, type, editingEntry: null })
          }
          onEditEntry={(entry) => {
            if (!canModifyRecord(entry)) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return;
            }
            setCashModalState({ open: true, type: entry.type, editingEntry: entry });
          }}
          onDeleteEntry={async (entryId) => {
            const target = cashEntries.find((e) => e.id === entryId);
            if (target && !canModifyRecord(target)) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return false;
            }
            return removeCashEntry(entryId);
          }}
          onOpenVoiceInput={() => setVoiceModalOpen(true)}
          onOpenQuickQr={() => setQuickQrOpen(true)}
          onOpenSettings={handleOpenSettings}
          onRequestUnlockOwner={handleRequestUnlockOwner}
        />
      )}

      {screen === 'procurement' && (
        <ProcurementPage
          shop={shop}
          shoppingList={shoppingList}
          suppliers={suppliers}
          allSupplierTransactions={allSupplierTransactions}
          language={language}
          subTab={procurementSubTab}
          isSaving={isSaving}
          onSubTabChange={setProcurementSubTab}
          onAddShoppingItem={addShoppingItem}
          onToggleShoppingItem={toggleShoppingItem}
          onDeleteShoppingItem={removeShoppingItem}
          onClearBought={clearBoughtShopping}
          onSelectSupplier={handleOpenSupplierDetail}
          onOpenAddSupplier={() => {
            if (isSeller) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return;
            }
            setEditingSupplier(null);
            setSupplierModalOpen(true);
          }}
          onOpenSettings={handleOpenSettings}
          onRequestUnlockOwner={handleRequestUnlockOwner}
          onNotify={showToast}
        />
      )}

      {screen === 'reports' && (
        <ReportsPage
          shop={shop}
          customers={customers}
          suppliers={suppliers}
          cashEntries={cashEntries}
          allTransactions={allTransactions}
          language={language}
          onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'reports')}
          onOpenSettings={handleOpenSettings}
          onRequestUnlockOwner={handleRequestUnlockOwner}
          onNotify={showToast}
        />
      )}

      {screen === 'customer' && (
        <CustomerDetailPage
          shop={shop}
          customer={selectedCustomer}
          transactions={selectedCustomerId ? transactionsByCustomer[selectedCustomerId] ?? [] : []}
          txMeta={selectedCustomerId ? customerTxMeta[selectedCustomerId] : undefined}
          language={language}
          isSaving={isSaving}
          onBack={() => {
            setScreen(customerOriginScreen);
            setSelectedCustomerId(null);
          }}
          onLoadTransactions={loadCustomerTransactions}
          onLoadMoreTransactions={loadMoreCustomerTransactions}
          onOpenTransaction={(type) =>
            setTxModalState({ open: true, type, editingTx: null })
          }
          onEditTransaction={(tx) => {
            if (!canModifyRecord(tx)) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return;
            }
            setTxModalState({ open: true, type: tx.type, editingTx: tx });
          }}
          onEditCustomer={(cust) => {
            if (isSeller) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return;
            }
            setEditingCustomer(cust);
            setCustomerModalOpen(true);
          }}
          onDeleteCustomer={async (id) => {
            if (isSeller) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return false;
            }
            return removeCustomer(id);
          }}
          onDeleteTransaction={async (custId, txId) => {
            const target = (transactionsByCustomer[custId] ?? []).find((tx) => tx.id === txId);
            if (target && !canModifyRecord(target)) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return false;
            }
            return removeTransaction(custId, txId);
          }}
          onToggleCustomerShare={async (customerId, enabled) => {
            if (isSeller) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return false;
            }
            return Boolean(await toggleCustomerShare(customerId, enabled));
          }}
          onRotateShareToken={async (customerId) => {
            if (isSeller) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return false;
            }
            return Boolean(await regenerateCustomerShareLink(customerId));
          }}
          onPreviewPublicCabinet={onOpenPublicPreview}
          onRequestUnlockOwner={handleRequestUnlockOwner}
          onCopySuccess={showToast}
        />
      )}

      {screen === 'supplier' && (
        <SupplierDetailPage
          supplier={selectedSupplier}
          transactions={selectedSupplierId ? transactionsBySupplier[selectedSupplierId] ?? [] : []}
          txMeta={selectedSupplierId ? supplierTxMeta[selectedSupplierId] : undefined}
          language={language}
          isSaving={isSaving}
          onBack={() => {
            setScreen('procurement');
            setProcurementSubTab('suppliers');
            setSelectedSupplierId(null);
          }}
          onLoadTransactions={loadSupplierTransactions}
          onLoadMoreTransactions={loadMoreSupplierTransactions}
          onOpenTransaction={(type) =>
            setSupplierTxModalState({ open: true, type, editingTx: null })
          }
          onEditTransaction={(tx) => {
            if (!canModifyRecord(tx)) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return;
            }
            setSupplierTxModalState({ open: true, type: tx.type, editingTx: tx });
          }}
          onEditSupplier={(sup) => {
            if (isSeller) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return;
            }
            setEditingSupplier(sup);
            setSupplierModalOpen(true);
          }}
          onDeleteSupplier={async (id) => {
            if (isSeller) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return false;
            }
            return removeSupplier(id);
          }}
          onDeleteTransaction={async (supId, txId) => {
            const target = (transactionsBySupplier[supId] ?? []).find((tx) => tx.id === txId);
            if (target && !canModifyRecord(target)) {
              handleRequestUnlockOwner(t.ownerOnlyHint);
              return false;
            }
            return removeSupplierTransaction(supId, txId);
          }}
          onRequestUnlockOwner={handleRequestUnlockOwner}
        />
      )}

      {screen === 'settings' && (
        <SettingsPage
          shop={shop}
          customers={customers}
          language={language}
          isSaving={isSaving}
          onBack={() => setScreen(returnTab)}
          onLanguageChange={(lang) => void setLanguage(lang)}
          onUpdateShopName={updateShopName}
          onUpdateShopPayment={updateShopPayment}
          onResetDemo={resetDemo}
          onOpenPinModal={(mode) => setPinModalState({ open: true, mode, reason: undefined })}
          onSwitchToSeller={handleSwitchToSeller}
          onTogglePrivacyDefault={handleTogglePrivacyDefault}
          onChangeSellerEditPolicy={handleChangeSellerEditPolicy}
          onToggleSellerStrictPrivacy={handleToggleSellerStrictPrivacy}
          onNotify={showToast}
        />
      )}
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {isMainTab(screen) && (
        <BottomNav activeTab={screen} language={language} onSelectTab={handleSelectTab} />
      )}

      <AddCustomerModal
        open={customerModalOpen}
        lang={language}
        isSaving={isSaving}
        customer={editingCustomer}
        onClose={() => {
          setCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
        onSubmit={handleCustomerModalSubmit}
      />

      {selectedCustomer && (
        <TransactionModal
          open={txModalState.open}
          type={txModalState.type}
          editingTransaction={txModalState.editingTx}
          customerName={selectedCustomer.name}
          customerBalance={selectedCustomer.balance}
          initialDueDate={selectedCustomer.due_date}
          lang={language}
          isSaving={isSaving}
          onClose={() => setTxModalState((prev) => ({ ...prev, open: false, editingTx: null }))}
          onSubmit={handleTransactionSubmit}
        />
      )}

      <CashEntryModal
        open={cashModalState.open}
        type={cashModalState.type}
        editingEntry={cashModalState.editingEntry}
        lang={language}
        isSaving={isSaving}
        onClose={() => setCashModalState((prev) => ({ ...prev, open: false, editingEntry: null }))}
        onSubmit={handleCashModalSubmit}
      />

      <AddSupplierModal
        open={supplierModalOpen}
        lang={language}
        isSaving={isSaving}
        supplier={editingSupplier}
        onClose={() => {
          setSupplierModalOpen(false);
          setEditingSupplier(null);
        }}
        onSubmit={handleSupplierModalSubmit}
      />

      {selectedSupplier && (
        <SupplierTransactionModal
          open={supplierTxModalState.open}
          type={supplierTxModalState.type}
          editingTransaction={supplierTxModalState.editingTx}
          supplierName={selectedSupplier.name}
          supplierBalance={selectedSupplier.balance}
          initialDueDate={selectedSupplier.due_date}
          lang={language}
          isSaving={isSaving}
          onClose={() =>
            setSupplierTxModalState((prev) => ({ ...prev, open: false, editingTx: null }))
          }
          onSubmit={handleSupplierTxSubmit}
        />
      )}

      {pinModalState.open && (
        <ChunkErrorBoundary language={language} resetKey="pin-modal">
          <Suspense fallback={null}>
            <PinModal
              open={pinModalState.open}
              mode={pinModalState.mode}
              reason={pinModalState.reason}
              lang={language}
              onClose={() =>
                setPinModalState((prev) => ({ ...prev, open: false, reason: undefined }))
              }
              onCompleteSetup={handlePinSetupComplete}
              onVerifyPin={handlePinVerify}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {quickQrOpen && (
        <ChunkErrorBoundary language={language} resetKey="quick-qr">
          <Suspense fallback={null}>
            <QuickQrModal
              open={quickQrOpen}
              shop={shop}
              lang={language}
              onClose={() => setQuickQrOpen(false)}
              onNotify={showToast}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {voiceModalOpen && (
        <ChunkErrorBoundary language={language} resetKey="voice-modal">
          <Suspense fallback={null}>
            <VoiceInputModal
              open={voiceModalOpen}
              customers={customers}
              lang={language}
              isSaving={isSaving}
              onClose={() => setVoiceModalOpen(false)}
              onConfirm={handleConfirmVoiceAction}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      <Toast message={toastMessage} />
    </>
  );
}
