import { Suspense, useCallback, useEffect, useState } from 'react';
import { AddCustomerModal } from './components/AddCustomerModal';
import { AddSupplierModal } from './components/AddSupplierModal';
import { BottomNav } from './components/BottomNav';
import { BrandLogo } from './components/BrandLogo';
import { CashEntryModal, type CashModalMode } from './components/CashEntryModal';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary';
import { ConfirmDialog } from './components/ConfirmDialog';
import { OfflineBanner } from './components/OfflineBanner';
import type { PinModalMode } from './components/PinModal';
import type { ProductReturnPrefill } from './components/ProductReturnModal';
import { QuickCustomerPickerModal } from './components/QuickCustomerPickerModal';
import { DashboardSkeleton, ListRowsSkeleton, ReportsSkeleton } from './components/Skeletons';
import { SupplierTransactionModal } from './components/SupplierTransactionModal';
import { Toast } from './components/Toast';
import { TransactionModal, type TransactionSubmitExtras } from './components/TransactionModal';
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
import { HomePage } from './pages/HomePage';
import { OnboardingPage } from './pages/OnboardingPage';
import type {
  CashEntry,
  CashEntryType,
  CreateCashEntryInput,
  CreateCustomerInput,
  CreateSupplierInput,
  Customer,
  CustomerFilter,
  FinanceSubTab,
  GoodsSubTab,
  LineItem,
  MainTab,
  Product,
  ScreenName,
  SellerEditPolicy,
  Supplier,
  SupplierTransaction,
  SupplierTransactionType,
  Transaction,
  TransactionType,
} from './types';
import { downloadCustomersCsv } from './utils/exportCsv';
import { lazyNamedWithRetry, scheduleIdlePrefetch } from './utils/lazyWithRetry';
import {
  checkVoiceQuota,
  getPlanLimits,
  type PaywallFeatureReason,
} from './utils/planLimits';

// Chunk loaders (reused by Smart Idle Prefetch)
const loadFinancePage = () => import('./pages/FinancePage');
const loadGoodsPage = () => import('./pages/GoodsPage');

// Lazy-loaded secondary screens (3G-resilient with automatic retries)
const AuthPage = lazyNamedWithRetry(() => import('./pages/AuthPage'), 'AuthPage');
const FinancePage = lazyNamedWithRetry(loadFinancePage, 'FinancePage');
const GoodsPage = lazyNamedWithRetry(loadGoodsPage, 'GoodsPage');
const AllCustomersPage = lazyNamedWithRetry(
  () => import('./pages/AllCustomersPage'),
  'AllCustomersPage',
);
const CustomerDetailPage = lazyNamedWithRetry(
  () => import('./pages/CustomerDetailPage'),
  'CustomerDetailPage',
);
const PublicCustomerCabinet = lazyNamedWithRetry(
  () => import('./pages/PublicCustomerCabinet'),
  'PublicCustomerCabinet',
);
const ReportsPage = lazyNamedWithRetry(() => import('./pages/ReportsPage'), 'ReportsPage');
const ProfilePage = lazyNamedWithRetry(() => import('./pages/ProfilePage'), 'ProfilePage');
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
const ProductModal = lazyNamedWithRetry(() => import('./components/ProductModal'), 'ProductModal');
const RestockModal = lazyNamedWithRetry(() => import('./components/RestockModal'), 'RestockModal');
const ProductReturnModal = lazyNamedWithRetry(
  () => import('./components/ProductReturnModal'),
  'ProductReturnModal',
);
const SubscriptionModal = lazyNamedWithRetry(
  () => import('./components/SubscriptionModal'),
  'SubscriptionModal',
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
    screen === 'home' ||
    screen === 'finance' ||
    screen === 'goods' ||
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
    retryLoad,
    syncNow,
    setLanguage,
    completeOnboarding,
    updateShopName,
    updateShopProfile,
    updateShopSecurity,
    updateShopPayment,
    recordVoiceUsage,
    signOutSession,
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
    addProduct,
    editProduct,
    removeProduct,
    restockProduct,
    recordProductReturn,
    resetDemo,
  } = useDaftarcha();

  const {
    isSeller,
    canModifyRecord,
    canCreateReturn,
    setupPin,
    setupPinAndSwitchToSeller,
    clearPin,
    verifyPin,
    switchToSeller,
    unlockOwner,
    setPrivacyMode,
    setSellerEditPolicy,
    setSellerStrictPrivacy,
    setSellerAllowReturns,
  } = useSecurity();

  const [screen, setScreen] = useState<ScreenName>('home');
  const [returnTab, setReturnTab] = useState<MainTab>('home');
  const [financeSubTab, setFinanceSubTab] = useState<FinanceSubTab>('cashbox');
  const [goodsSubTab, setGoodsSubTab] = useState<GoodsSubTab>('inventory');
  const [customerOriginScreen, setCustomerOriginScreen] = useState<
    'home' | 'finance' | 'all_customers' | 'reports'
  >('finance');
  const [allCustomersFilter, setAllCustomersFilter] = useState<CustomerFilter>('all');

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [quickPickState, setQuickPickState] = useState<{
    open: boolean;
    type: TransactionType;
  }>({ open: false, type: 'debt' });

  const [txModalState, setTxModalState] = useState<{
    open: boolean;
    type: TransactionType;
    editingTx: Transaction | null;
  }>({ open: false, type: 'debt', editingTx: null });

  const [cashModalState, setCashModalState] = useState<{
    open: boolean;
    type: CashEntryType;
    mode?: CashModalMode;
    editingEntry: CashEntry | null;
  }>({ open: false, type: 'income', mode: 'income', editingEntry: null });

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [supplierTxModalState, setSupplierTxModalState] = useState<{
    open: boolean;
    type: SupplierTransactionType;
    editingTx: SupplierTransaction | null;
  }>({ open: false, type: 'goods_received', editingTx: null });

  // Inventory & Returns modal state
  const [productModalState, setProductModalState] = useState<{
    open: boolean;
    editingProduct: Product | null;
  }>({ open: false, editingProduct: null });
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [returnModalState, setReturnModalState] = useState<{
    open: boolean;
    prefill: ProductReturnPrefill | null;
  }>({ open: false, prefill: null });

  const [pinModalState, setPinModalState] = useState<{
    open: boolean;
    mode: PinModalMode;
    reason?: string;
  }>({ open: false, mode: 'unlock' });

  const [quickQrOpen, setQuickQrOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [authScreenActive, setAuthScreenActive] = useState(false);
  const [subscriptionModalState, setSubscriptionModalState] = useState<{
    open: boolean;
    reason: PaywallFeatureReason;
  }>({ open: false, reason: 'general' });

  const t = translations[language];
  const inventoryEnabled = shop?.inventory_enabled !== false;
  const planLimits = getPlanLimits(shop);

  const openPaywall = (reason: PaywallFeatureReason = 'general') => {
    setSubscriptionModalState({ open: true, reason });
  };

  const openVoiceWithQuota = () => {
    const quota = checkVoiceQuota(shop);
    if (!quota.allowed) {
      triggerHapticNotification('warning');
      openPaywall('voice_limit');
      return;
    }
    setVoiceModalOpen(true);
  };

  const openAddCustomerWithLimit = () => {
    if (planLimits.maxCustomers !== null && customers.length >= planLimits.maxCustomers) {
      triggerHapticNotification('warning');
      openPaywall('customers_limit');
      return;
    }
    setEditingCustomer(null);
    setCustomerModalOpen(true);
  };

  const openAddProductWithLimit = () => {
    if (products.length >= planLimits.maxProducts) {
      triggerHapticNotification('warning');
      openPaywall('products_limit');
      return;
    }
    setProductModalState({ open: true, editingProduct: null });
  };

  const openAddSupplierWithLimit = () => {
    if (isSeller) {
      handleRequestUnlockOwner(t.ownerOnlyHint);
      return;
    }
    if (planLimits.maxSuppliers !== null && suppliers.length >= planLimits.maxSuppliers) {
      triggerHapticNotification('warning');
      openPaywall('suppliers_limit');
      return;
    }
    setEditingSupplier(null);
    setSupplierModalOpen(true);
  };

  useEffect(() => {
    return initTelegramApp();
  }, []);

  // Smart Idle Prefetch: silently warm Finance & Goods chunks on 3G+/Wi-Fi after 2.5s
  useEffect(() => {
    if (!shop || isLoading) return;
    return scheduleIdlePrefetch([loadFinancePage, loadGoodsPage]);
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
    if (returnModalState.open) {
      setReturnModalState({ open: false, prefill: null });
      return;
    }
    if (restockTarget) {
      setRestockTarget(null);
      return;
    }
    if (productModalState.open) {
      setProductModalState({ open: false, editingProduct: null });
      return;
    }
    if (quickPickState.open) {
      setQuickPickState((prev) => ({ ...prev, open: false }));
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
      setScreen('finance');
      setFinanceSubTab('debts');
      return;
    }
    if (screen === 'settings') {
      setScreen('profile');
      return;
    }
    setScreen(returnTab);
    setSelectedCustomerId(null);
    setSelectedSupplierId(null);
  }, [
    voiceModalOpen,
    quickQrOpen,
    pinModalState.open,
    returnModalState.open,
    restockTarget,
    productModalState.open,
    quickPickState.open,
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
      returnModalState.open ||
      Boolean(restockTarget) ||
      productModalState.open ||
      quickPickState.open ||
      txModalState.open ||
      cashModalState.open ||
      supplierTxModalState.open ||
      customerModalOpen ||
      supplierModalOpen);

  useEffect(() => {
    return syncTelegramBackButton(showTelegramBack, handleBackNavigation);
  }, [showTelegramBack, handleBackNavigation]);

  const handleRequestUnlockOwner = (reason?: string) => {
    setPinModalState({ open: true, mode: 'unlock', reason });
  };

  const openReturnModalWithGuard = (prefill: ProductReturnPrefill | null) => {
    if (!canCreateReturn) {
      handleRequestUnlockOwner(t.returnSellerLockedHint);
      return;
    }
    setReturnModalState({ open: true, prefill });
  };

  const handleConfirmVoiceAction = async (action: ConfirmedVoiceAction): Promise<boolean> => {
    if (action.kind === 'shopping_list') {
      return addShoppingItem({ item_name: action.itemName });
    }

    if (action.kind === 'sale') {
      return recordCashEntry({
        customer_id: action.customerId,
        type: 'income',
        payment_method: action.paymentMethod,
        category: 'sales',
        amount: action.amount,
        comment: action.comment,
        items: action.items ?? null,
        discount_percent: action.discountPercent ?? null,
      });
    }

    if (action.kind === 'product_return') {
      if (!canCreateReturn) {
        handleRequestUnlockOwner(t.returnSellerLockedHint);
        return false;
      }
      const items =
        action.items && action.items.length > 0
          ? action.items.map((i) => ({
              product_id: i.product_id ?? null,
              name: i.name,
              unit: i.unit,
              qty: i.qty,
              unit_price: i.unit_price,
              condition: action.condition,
            }))
          : [
              {
                product_id: null,
                name: action.comment || t.returnModalTitle,
                unit: 'pcs' as const,
                qty: 1,
                unit_price: action.amount,
                condition: action.condition,
              },
            ];
      return recordProductReturn({
        customer_id: action.customerId,
        source_type: 'manual',
        items,
        total_amount: action.amount,
        refund_method: action.paymentMethod,
        reason: action.comment || null,
      });
    }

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
        return recordTransaction(
          action.customerId,
          action.kind,
          action.amount,
          action.comment,
          null,
          undefined,
          action.items ? { items: action.items } : undefined,
        );
      }

      if (action.newCustomerName) {
        const created = await addCustomer({
          name: action.newCustomerName,
          phone: '',
          notes: '',
          initialDebt: 0,
        });
        if (!created) return false;
        return recordTransaction(
          created.id,
          action.kind,
          action.amount,
          action.comment,
          null,
          undefined,
          action.items ? { items: action.items } : undefined,
        );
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

  const handleOpenProfile = () => {
    if (isMainTab(screen)) setReturnTab(screen);
    setScreen('profile');
    window.scrollTo({ top: 0 });
  };

  const handleOpenSettings = () => {
    if (isMainTab(screen)) setReturnTab(screen);
    setScreen('settings');
    window.scrollTo({ top: 0 });
  };

  const handleOpenAllCustomers = (initialFilter: CustomerFilter = 'all') => {
    setReturnTab('finance');
    setFinanceSubTab('debts');
    setAllCustomersFilter(initialFilter);
    setScreen('all_customers');
    window.scrollTo({ top: 0 });
  };

  const handleOpenCustomerDetail = (
    customerId: string,
    originScreen: 'home' | 'finance' | 'all_customers' | 'reports',
  ) => {
    setCustomerOriginScreen(originScreen);
    if (originScreen === 'home' || originScreen === 'finance' || originScreen === 'reports') {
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
    setReturnTab('goods');
    setGoodsSubTab('suppliers');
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
    extras?: TransactionSubmitExtras,
  ) => {
    if (!selectedCustomer) return;
    if (txModalState.editingTx) {
      const ok = await editTransaction(selectedCustomer.id, txModalState.editingTx.id, {
        amount,
        comment,
        due_date: txModalState.editingTx.type === 'debt' ? dueDate : null,
        created_at: createdAt,
        items: extras?.items,
        discount_amount: extras?.discountAmount,
        discount_percent: extras?.discountPercent,
        cost_total: extras?.costTotal,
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
      extras
        ? {
            items: extras.items,
            discount_amount: extras.discountAmount,
            discount_percent: extras.discountPercent,
            cost_total: extras.costTotal,
          }
        : undefined,
    );
    if (ok) {
      setTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
    }
  };

  const handleCashModalSubmit = async (input: CreateCashEntryInput) => {
    if (cashModalState.editingEntry) {
      const ok = await editCashEntry(cashModalState.editingEntry.id, {
        customer_id: input.customer_id,
        amount: input.amount,
        payment_method: input.payment_method,
        category: input.category,
        comment: input.comment,
        items: input.items,
        discount_amount: input.discount_amount,
        discount_percent: input.discount_percent,
        cost_total: input.cost_total,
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
    items?: LineItem[] | null,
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
      items,
    );
    if (ok) {
      setSupplierTxModalState((prev) => ({ ...prev, open: false, editingTx: null }));
    }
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
    if (!planLimits.allowSellerMode) {
      triggerHapticNotification('warning');
      openPaywall('seller_mode');
      return;
    }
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

  const handleToggleSellerAllowReturns = async (allow: boolean) => {
    setSellerAllowReturns(allow);
    await updateShopProfile({ seller_allow_returns: allow });
    showToast(t.sellerPolicySavedToast);
  };

  const handleUpdateReturnWindow = async (days: number | null) => {
    await updateShopProfile({ return_window_days: days });
    showToast(t.sellerPolicySavedToast);
  };

  const handleToggleInventory = async (enabled: boolean) => {
    await updateShopProfile({ inventory_enabled: enabled });
    if (!enabled && goodsSubTab === 'inventory') {
      setGoodsSubTab('shopping');
    }
  };

  const handleLogout = async () => {
    await signOutSession();
    setSelectedCustomerId(null);
    setSelectedSupplierId(null);
    setScreen('home');
    setReturnTab('home');
    setAuthScreenActive(true);
  };

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (passwordRecoveryPending || authScreenActive) {
    return (
      <>
        <ChunkErrorBoundary language={language} resetKey="auth-page">
          <Suspense fallback={<DashboardSkeleton />}>
            <AuthPage
              language={language}
              initialMode={passwordRecoveryPending ? 'reset' : 'login'}
              onLanguageChange={(lang) => void setLanguage(lang)}
              onAuthSuccess={async () => {
                clearPasswordRecovery();
                setAuthScreenActive(false);
                await retryLoad();
                setScreen('home');
                setReturnTab('home');
              }}
              onEnterDemo={() => {
                clearPasswordRecovery();
                setAuthScreenActive(false);
                void retryLoad();
                setScreen('home');
                setReturnTab('home');
              }}
            />
          </Suspense>
        </ChunkErrorBoundary>
        <Toast message={toastMessage} />
      </>
    );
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
            setScreen('home');
            setReturnTab('home');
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

      {/* Eager Home Screen (fast cold start) */}
      {screen === 'home' && (
        <HomePage
          shop={shop}
          customers={customers}
          suppliers={suppliers}
          products={products}
          cashEntries={cashEntries}
          allTransactions={allTransactions}
          language={language}
          onQuickSale={() =>
            setCashModalState({ open: true, type: 'income', mode: 'sale', editingEntry: null })
          }
          onQuickDebt={() => setQuickPickState({ open: true, type: 'debt' })}
          onQuickPayDebt={() => setQuickPickState({ open: true, type: 'payment' })}
          onQuickExpense={() =>
            setCashModalState({ open: true, type: 'expense', mode: 'expense', editingEntry: null })
          }
          onOpenVoiceInput={openVoiceWithQuota}
          onOpenQuickQr={() => setQuickQrOpen(true)}
          onOpenProfile={handleOpenProfile}
          onOpenDueCustomers={() => handleOpenAllCustomers('due_today')}
          onOpenDueSuppliers={() => {
            setGoodsSubTab('suppliers');
            handleSelectTab('goods');
          }}
          onOpenLowStock={() => {
            setGoodsSubTab('inventory');
            handleSelectTab('goods');
          }}
          onOpenAllCash={() => {
            setFinanceSubTab('cashbox');
            handleSelectTab('finance');
          }}
          onRequestUnlockOwner={handleRequestUnlockOwner}
        />
      )}

      {/* Lazy-loaded secondary screens */}
      {screen !== 'home' && (
        <ChunkErrorBoundary language={language} resetKey={screen}>
          <Suspense
            fallback={<ScreenSkeletonShell variant={screen === 'reports' ? 'reports' : 'list'} />}
          >
            {screen === 'finance' && (
              <FinancePage
                shop={shop}
                language={language}
                subTab={financeSubTab}
                onSubTabChange={setFinanceSubTab}
                cashEntries={cashEntries}
                cashFeed={cashFeed}
                cashFeedMeta={cashFeedMeta}
                isSaving={isSaving}
                productReturns={productReturns}
                onLoadCashFeed={loadCashFeed}
                onLoadMoreCashFeed={loadMoreCashFeed}
                onOpenAddCashEntry={(type) =>
                  setCashModalState({ open: true, type, mode: type, editingEntry: null })
                }
                onEditCashEntry={(entry) => {
                  if (!canModifyRecord(entry)) {
                    handleRequestUnlockOwner(t.ownerOnlyHint);
                    return;
                  }
                  setCashModalState({ open: true, type: entry.type, editingEntry: entry });
                }}
                onDeleteCashEntry={async (entryId) => {
                  const target = cashEntries.find((e) => e.id === entryId);
                  if (target && !canModifyRecord(target)) {
                    handleRequestUnlockOwner(t.ownerOnlyHint);
                    return false;
                  }
                  return removeCashEntry(entryId);
                }}
                onCreateReturn={() => openReturnModalWithGuard(null)}
                onReturnSale={(entry) =>
                  openReturnModalWithGuard({
                    sourceType: 'cash_sale',
                    sourceId: entry.id,
                    sourceCreatedAt: entry.created_at,
                    customerId: entry.customer_id ?? null,
                    items: entry.items ?? null,
                  })
                }
                customers={customers}
                allTransactions={allTransactions}
                onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'finance')}
                onOpenAllCustomers={handleOpenAllCustomers}
                onOpenAddCustomer={openAddCustomerWithLimit}
                onOpenVoiceInput={openVoiceWithQuota}
                onOpenQuickQr={() => setQuickQrOpen(true)}
                onOpenProfile={handleOpenProfile}
                onOpenSettings={handleOpenSettings}
                onRequestUnlockOwner={handleRequestUnlockOwner}
              />
            )}

            {screen === 'goods' && (
              <GoodsPage
                shop={shop}
                language={language}
                subTab={goodsSubTab}
                onSubTabChange={setGoodsSubTab}
                products={products}
                productReturns={productReturns}
                onAddProduct={openAddProductWithLimit}
                onEditProduct={(prod) => {
                  if (isSeller) {
                    handleRequestUnlockOwner(t.ownerOnlyHint);
                    return;
                  }
                  setProductModalState({ open: true, editingProduct: prod });
                }}
                onDeleteProduct={(prod) => {
                  if (isSeller) {
                    handleRequestUnlockOwner(t.ownerOnlyHint);
                    return;
                  }
                  setProductToDelete(prod);
                }}
                onRestockProduct={(prod) => setRestockTarget(prod)}
                onAddProductToShopping={(prod) => {
                  void addShoppingItem({
                    item_name: prod.name,
                    quantity: `${Math.max(1, prod.min_stock)} ${t.productUnits[prod.unit]}`,
                  }).then((ok) => {
                    if (ok) showToast(t.inventoryAddedToShoppingToast(prod.name));
                  });
                }}
                onOpenReturns={() => {
                  setFinanceSubTab('returns');
                  handleSelectTab('finance');
                }}
                shoppingList={shoppingList}
                suppliers={suppliers}
                allSupplierTransactions={allSupplierTransactions}
                isSaving={isSaving}
                onAddShoppingItem={addShoppingItem}
                onToggleShoppingItem={toggleShoppingItem}
                onDeleteShoppingItem={removeShoppingItem}
                onClearBought={clearBoughtShopping}
                onSelectSupplier={handleOpenSupplierDetail}
                onOpenAddSupplier={openAddSupplierWithLimit}
                onOpenQuickQr={() => setQuickQrOpen(true)}
                onOpenProfile={handleOpenProfile}
                onOpenSettings={handleOpenSettings}
                onRequestUnlockOwner={handleRequestUnlockOwner}
                onNotify={showToast}
              />
            )}

            {screen === 'all_customers' && (
              <AllCustomersPage
                customers={customers}
                language={language}
                initialFilter={allCustomersFilter}
                onBack={() => {
                  setScreen('finance');
                  setFinanceSubTab('debts');
                  window.scrollTo({ top: 0 });
                }}
                onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'all_customers')}
                onOpenAddCustomer={openAddCustomerWithLimit}
                onOpenVoiceInput={openVoiceWithQuota}
              />
            )}

            {screen === 'reports' && (
              <ReportsPage
                shop={shop}
                customers={customers}
                suppliers={suppliers}
                cashEntries={cashEntries}
                allTransactions={allTransactions}
                productReturns={productReturns}
                language={language}
                onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'reports')}
                onOpenQuickQr={() => setQuickQrOpen(true)}
                onOpenProfile={handleOpenProfile}
                onOpenSettings={handleOpenSettings}
                onRequestUnlockOwner={handleRequestUnlockOwner}
                onPaywall={openPaywall}
                onNotify={showToast}
              />
            )}

            {screen === 'profile' && (
              <ProfilePage
                shop={shop}
                language={language}
                productsCount={products.length}
                customersCount={customers.length}
                pendingSyncCount={pendingSyncCount}
                onBack={() => setScreen(returnTab)}
                onOpenSettings={handleOpenSettings}
                onOpenSubscription={() => openPaywall('general')}
                onUpdateProfile={updateShopProfile}
                onSyncNow={async () => {
                  await syncNow();
                }}
                onExportCsv={() => {
                  if (!planLimits.allowCsvExport) {
                    triggerHapticNotification('warning');
                    openPaywall('csv_export');
                    return;
                  }
                  if (customers.length === 0) {
                    showToast(t.settingsBackupEmpty);
                    return;
                  }
                  downloadCustomersCsv(customers, shop.name, language);
                  showToast(t.settingsBackupDone(customers.length));
                }}
                onLogout={handleLogout}
                onRequestUnlockOwner={handleRequestUnlockOwner}
                onNotify={showToast}
              />
            )}

            {screen === 'customer' && (
              <CustomerDetailPage
                shop={shop}
                customer={selectedCustomer}
                transactions={
                  selectedCustomerId ? transactionsByCustomer[selectedCustomerId] ?? [] : []
                }
                paidSales={
                  selectedCustomerId
                    ? cashEntries.filter(
                        (e) => e.customer_id === selectedCustomerId && e.type === 'income',
                      )
                    : []
                }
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
                  const target = (transactionsByCustomer[custId] ?? []).find(
                    (tx) => tx.id === txId,
                  );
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
                onReturnSale={(entry) =>
                  openReturnModalWithGuard({
                    sourceType: 'cash_sale',
                    sourceId: entry.id,
                    sourceCreatedAt: entry.created_at,
                    customerId: entry.customer_id ?? selectedCustomerId,
                    items: entry.items ?? null,
                  })
                }
                onReturnDebt={(tx) =>
                  openReturnModalWithGuard({
                    sourceType: 'debt',
                    sourceId: tx.id,
                    sourceCreatedAt: tx.created_at,
                    customerId: tx.customer_id,
                    items: tx.items ?? null,
                  })
                }
                onRequestUnlockOwner={handleRequestUnlockOwner}
                onCopySuccess={showToast}
              />
            )}

            {screen === 'supplier' && (
              <SupplierDetailPage
                supplier={selectedSupplier}
                transactions={
                  selectedSupplierId ? transactionsBySupplier[selectedSupplierId] ?? [] : []
                }
                txMeta={selectedSupplierId ? supplierTxMeta[selectedSupplierId] : undefined}
                language={language}
                isSaving={isSaving}
                onBack={() => {
                  setScreen('goods');
                  setGoodsSubTab('suppliers');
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
                  const target = (transactionsBySupplier[supId] ?? []).find(
                    (tx) => tx.id === txId,
                  );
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
                onBack={() => setScreen('profile')}
                onLanguageChange={(lang) => void setLanguage(lang)}
                onUpdateShopName={updateShopName}
                onUpdateShopPayment={updateShopPayment}
                onToggleInventory={handleToggleInventory}
                onUpdateReturnWindow={handleUpdateReturnWindow}
                onResetDemo={resetDemo}
                onOpenPinModal={(mode) => {
                  if (!planLimits.allowSellerMode && mode === 'setup_and_switch') {
                    triggerHapticNotification('warning');
                    openPaywall('seller_mode');
                    return;
                  }
                  setPinModalState({ open: true, mode, reason: undefined });
                }}
                onSwitchToSeller={handleSwitchToSeller}
                onTogglePrivacyDefault={handleTogglePrivacyDefault}
                onChangeSellerEditPolicy={handleChangeSellerEditPolicy}
                onToggleSellerStrictPrivacy={handleToggleSellerStrictPrivacy}
                onToggleSellerAllowReturns={handleToggleSellerAllowReturns}
                onPaywall={openPaywall}
                onNotify={showToast}
              />
            )}
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {isMainTab(screen) && (
        <BottomNav activeTab={screen} language={language} onSelectTab={handleSelectTab} />
      )}

      {/* Quick Customer Picker for HomePage "В долг" / "Оплата долга" */}
      <QuickCustomerPickerModal
        open={quickPickState.open}
        type={quickPickState.type}
        customers={customers}
        language={language}
        onClose={() => setQuickPickState((prev) => ({ ...prev, open: false }))}
        onSelect={(customer) => {
          setQuickPickState((prev) => ({ ...prev, open: false }));
          setSelectedCustomerId(customer.id);
          setTxModalState({ open: true, type: quickPickState.type, editingTx: null });
        }}
      />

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
          products={products}
          inventoryEnabled={inventoryEnabled}
          lang={language}
          isSaving={isSaving}
          onClose={() => setTxModalState((prev) => ({ ...prev, open: false, editingTx: null }))}
          onSubmit={handleTransactionSubmit}
        />
      )}

      <CashEntryModal
        open={cashModalState.open}
        type={cashModalState.type}
        mode={cashModalState.mode}
        editingEntry={cashModalState.editingEntry}
        customers={customers}
        products={products}
        inventoryEnabled={inventoryEnabled}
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
          products={products}
          inventoryEnabled={shop.inventory_enabled !== false}
          lang={language}
          isSaving={isSaving}
          onClose={() =>
            setSupplierTxModalState((prev) => ({ ...prev, open: false, editingTx: null }))
          }
          onSubmit={handleSupplierTxSubmit}
        />
      )}

      {/* Lazy-loaded Inventory & Returns Modals */}
      {productModalState.open && (
        <ChunkErrorBoundary language={language} resetKey="product-modal">
          <Suspense fallback={null}>
            <ProductModal
              language={language}
              suppliers={suppliers}
              product={productModalState.editingProduct}
              onSave={async (input) => {
                await addProduct(input);
              }}
              onUpdate={async (id, input) => {
                await editProduct(id, input);
              }}
              onClose={() => setProductModalState({ open: false, editingProduct: null })}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {restockTarget && (
        <ChunkErrorBoundary language={language} resetKey="restock-modal">
          <Suspense fallback={null}>
            <RestockModal
              language={language}
              product={restockTarget}
              suppliers={suppliers}
              onRestock={async (input) => {
                await restockProduct(input);
              }}
              onClose={() => setRestockTarget(null)}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {returnModalState.open && (
        <ChunkErrorBoundary language={language} resetKey="return-modal">
          <Suspense fallback={null}>
            <ProductReturnModal
              language={language}
              products={products}
              customers={customers}
              prefill={returnModalState.prefill}
              returnWindowDays={shop.return_window_days}
              isSeller={isSeller}
              onRequestUnlockOwner={handleRequestUnlockOwner}
              onSave={async (input) => {
                await recordProductReturn(input);
              }}
              onClose={() => setReturnModalState({ open: false, prefill: null })}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {subscriptionModalState.open && (
        <ChunkErrorBoundary language={language} resetKey="subscription-modal">
          <Suspense fallback={null}>
            <SubscriptionModal
              open={subscriptionModalState.open}
              shop={shop}
              language={language}
              reason={subscriptionModalState.reason}
              onClose={() => setSubscriptionModalState((prev) => ({ ...prev, open: false }))}
              onNotify={showToast}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      <ConfirmDialog
        open={Boolean(productToDelete)}
        title={t.productDeleteTitle}
        body={productToDelete ? t.productDeleteBody(productToDelete.name) : ''}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        closeLabel={t.close}
        isBusy={isSaving}
        onCancel={() => setProductToDelete(null)}
        onConfirm={() => {
          if (!productToDelete) return;
          void removeProduct(productToDelete.id).then((ok) => {
            if (ok) setProductToDelete(null);
          });
        }}
      />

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
              products={products}
              lang={language}
              isSaving={isSaving}
              onClose={() => setVoiceModalOpen(false)}
              onConfirm={async (action) => {
                const ok = await handleConfirmVoiceAction(action);
                if (ok) void recordVoiceUsage();
                return ok;
              }}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      <Toast message={toastMessage} />
    </>
  );
}
