import { useCallback, useEffect, useState } from 'react';
import { AddCustomerModal } from './components/AddCustomerModal';
import { AddSupplierModal } from './components/AddSupplierModal';
import { BottomNav } from './components/BottomNav';
import { BrandLogo } from './components/BrandLogo';
import { CashEntryModal } from './components/CashEntryModal';
import { SupplierTransactionModal } from './components/SupplierTransactionModal';
import { Toast } from './components/Toast';
import { TransactionModal } from './components/TransactionModal';
import { useDaftarcha } from './hooks/useDaftarcha';
import { translations } from './i18n/translations';
import { initTelegramApp, syncTelegramBackButton } from './lib/telegram';
import { CashboxPage } from './pages/CashboxPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { DashboardPage } from './pages/DashboardPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProcurementPage } from './pages/ProcurementPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SupplierDetailPage } from './pages/SupplierDetailPage';
import type {
  CashEntryType,
  CreateCashEntryInput,
  CreateCustomerInput,
  CreateSupplierInput,
  Customer,
  MainTab,
  ProcurementSubTab,
  ScreenName,
  Supplier,
  SupplierTransactionType,
  TransactionType,
} from './types';

function isMainTab(screen: ScreenName): screen is MainTab {
  return (
    screen === 'debts' ||
    screen === 'cashbox' ||
    screen === 'procurement' ||
    screen === 'reports'
  );
}

export default function App() {
  const {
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
    error,
    toastMessage,
    showToast,
    retryLoad,
    setLanguage,
    completeOnboarding,
    updateShopName,
    loadCustomerTransactions,
    addCustomer,
    editCustomer,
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
  } = useDaftarcha();

  const [screen, setScreen] = useState<ScreenName>('debts');
  const [returnTab, setReturnTab] = useState<MainTab>('debts');
  const [procurementSubTab, setProcurementSubTab] = useState<ProcurementSubTab>('shopping');

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [txModalState, setTxModalState] = useState<{
    open: boolean;
    type: TransactionType;
  }>({ open: false, type: 'debt' });

  const [cashModalState, setCashModalState] = useState<{
    open: boolean;
    type: CashEntryType;
  }>({ open: false, type: 'income' });

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  const [supplierTxModalState, setSupplierTxModalState] = useState<{
    open: boolean;
    type: SupplierTransactionType;
  }>({ open: false, type: 'goods_received' });

  const t = translations[language];

  useEffect(() => {
    return initTelegramApp();
  }, []);

  const selectedCustomer = selectedCustomerId
    ? customers.find((c) => c.id === selectedCustomerId)
    : undefined;

  const selectedSupplier = selectedSupplierId
    ? suppliers.find((s) => s.id === selectedSupplierId)
    : undefined;

  const handleBackNavigation = useCallback(() => {
    if (txModalState.open) {
      setTxModalState((prev) => ({ ...prev, open: false }));
      return;
    }
    if (cashModalState.open) {
      setCashModalState((prev) => ({ ...prev, open: false }));
      return;
    }
    if (supplierTxModalState.open) {
      setSupplierTxModalState((prev) => ({ ...prev, open: false }));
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
    setScreen(returnTab);
    setSelectedCustomerId(null);
    setSelectedSupplierId(null);
  }, [
    txModalState.open,
    cashModalState.open,
    supplierTxModalState.open,
    customerModalOpen,
    supplierModalOpen,
    returnTab,
  ]);

  const showTelegramBack =
    Boolean(shop) &&
    (!isMainTab(screen) ||
      txModalState.open ||
      cashModalState.open ||
      supplierTxModalState.open ||
      customerModalOpen ||
      supplierModalOpen);

  useEffect(() => {
    return syncTelegramBackButton(showTelegramBack, handleBackNavigation);
  }, [showTelegramBack, handleBackNavigation]);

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

  const handleOpenCustomerDetail = (customerId: string, originTab: MainTab) => {
    setReturnTab(originTab);
    setSelectedCustomerId(customerId);
    setScreen('customer');
    window.scrollTo({ top: 0 });
  };

  const handleOpenSupplierDetail = (supplierId: string) => {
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

  const handleTransactionSubmit = async (amount: number, comment: string) => {
    if (!selectedCustomer) return;
    const ok = await recordTransaction(selectedCustomer.id, txModalState.type, amount, comment);
    if (ok) {
      setTxModalState((prev) => ({ ...prev, open: false }));
    }
  };

  const handleCashModalSubmit = async (input: CreateCashEntryInput) => {
    const ok = await recordCashEntry(input);
    if (ok) {
      setCashModalState((prev) => ({ ...prev, open: false }));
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

  const handleSupplierTxSubmit = async (amount: number, comment: string) => {
    if (!selectedSupplier) return;
    const ok = await recordSupplierTransaction(
      selectedSupplier.id,
      supplierTxModalState.type,
      amount,
      comment,
    );
    if (ok) {
      setSupplierTxModalState((prev) => ({ ...prev, open: false }));
    }
  };

  if (isLoading) {
    return (
      <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-6 text-center">
        <BrandLogo size={64} />
        <p className="text-sm font-semibold text-[var(--text-muted)]">{t.loading}</p>
      </main>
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
          className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[var(--accent)] px-6 text-sm font-bold text-[var(--accent-text)]"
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
      {screen === 'debts' && (
        <DashboardPage
          shop={shop}
          customers={customers}
          language={language}
          onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'debts')}
          onOpenAddCustomer={() => {
            setEditingCustomer(null);
            setCustomerModalOpen(true);
          }}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {screen === 'cashbox' && (
        <CashboxPage
          shop={shop}
          cashEntries={cashEntries}
          language={language}
          isSaving={isSaving}
          onOpenAddEntry={(type) => setCashModalState({ open: true, type })}
          onDeleteEntry={removeCashEntry}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {screen === 'procurement' && (
        <ProcurementPage
          shop={shop}
          shoppingList={shoppingList}
          suppliers={suppliers}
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
            setEditingSupplier(null);
            setSupplierModalOpen(true);
          }}
          onOpenSettings={handleOpenSettings}
          onNotify={showToast}
        />
      )}

      {screen === 'reports' && (
        <ReportsPage
          shop={shop}
          customers={customers}
          suppliers={suppliers}
          cashEntries={cashEntries}
          language={language}
          onSelectCustomer={(id) => handleOpenCustomerDetail(id, 'reports')}
          onOpenSettings={handleOpenSettings}
          onNotify={showToast}
        />
      )}

      {screen === 'customer' && (
        <CustomerDetailPage
          shop={shop}
          customer={selectedCustomer}
          transactions={selectedCustomerId ? transactionsByCustomer[selectedCustomerId] ?? [] : []}
          language={language}
          isSaving={isSaving}
          onBack={() => {
            setScreen(returnTab);
            setSelectedCustomerId(null);
          }}
          onLoadTransactions={loadCustomerTransactions}
          onOpenTransaction={(type) => setTxModalState({ open: true, type })}
          onEditCustomer={(cust) => {
            setEditingCustomer(cust);
            setCustomerModalOpen(true);
          }}
          onDeleteCustomer={removeCustomer}
          onDeleteTransaction={removeTransaction}
          onCopySuccess={showToast}
        />
      )}

      {screen === 'supplier' && (
        <SupplierDetailPage
          supplier={selectedSupplier}
          transactions={selectedSupplierId ? transactionsBySupplier[selectedSupplierId] ?? [] : []}
          language={language}
          isSaving={isSaving}
          onBack={() => {
            setScreen('procurement');
            setProcurementSubTab('suppliers');
            setSelectedSupplierId(null);
          }}
          onLoadTransactions={loadSupplierTransactions}
          onOpenTransaction={(type) => setSupplierTxModalState({ open: true, type })}
          onEditSupplier={(sup) => {
            setEditingSupplier(sup);
            setSupplierModalOpen(true);
          }}
          onDeleteSupplier={removeSupplier}
          onDeleteTransaction={removeSupplierTransaction}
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
          onResetDemo={resetDemo}
          onNotify={showToast}
        />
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
          customerName={selectedCustomer.name}
          customerBalance={selectedCustomer.balance}
          lang={language}
          isSaving={isSaving}
          onClose={() => setTxModalState((prev) => ({ ...prev, open: false }))}
          onSubmit={handleTransactionSubmit}
        />
      )}

      <CashEntryModal
        open={cashModalState.open}
        type={cashModalState.type}
        lang={language}
        isSaving={isSaving}
        onClose={() => setCashModalState((prev) => ({ ...prev, open: false }))}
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
          supplierName={selectedSupplier.name}
          supplierBalance={selectedSupplier.balance}
          lang={language}
          isSaving={isSaving}
          onClose={() => setSupplierTxModalState((prev) => ({ ...prev, open: false }))}
          onSubmit={handleSupplierTxSubmit}
        />
      )}

      <Toast message={toastMessage} />
    </>
  );
}
