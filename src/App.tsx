import { useCallback, useEffect, useState } from 'react';
import { AddCustomerModal } from './components/AddCustomerModal';
import { BrandLogo } from './components/BrandLogo';
import { Toast } from './components/Toast';
import { TransactionModal } from './components/TransactionModal';
import { useDaftarcha } from './hooks/useDaftarcha';
import { translations } from './i18n/translations';
import { initTelegramApp, syncTelegramBackButton } from './lib/telegram';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { DashboardPage } from './pages/DashboardPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { SettingsPage } from './pages/SettingsPage';
import type { CreateCustomerInput, Customer, ScreenName, TransactionType } from './types';

export default function App() {
  const {
    shop,
    customers,
    transactionsByCustomer,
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
    resetDemo,
  } = useDaftarcha();

  const [screen, setScreen] = useState<ScreenName>('dashboard');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [txModalState, setTxModalState] = useState<{
    open: boolean;
    type: TransactionType;
  }>({ open: false, type: 'debt' });

  const t = translations[language];

  useEffect(() => {
    return initTelegramApp();
  }, []);

  const selectedCustomer = selectedCustomerId
    ? customers.find((c) => c.id === selectedCustomerId)
    : undefined;

  const handleBackNavigation = useCallback(() => {
    if (txModalState.open) {
      setTxModalState((prev) => ({ ...prev, open: false }));
      return;
    }
    if (customerModalOpen) {
      setCustomerModalOpen(false);
      setEditingCustomer(null);
      return;
    }
    setScreen('dashboard');
    setSelectedCustomerId(null);
  }, [customerModalOpen, txModalState.open]);

  const showTelegramBack =
    Boolean(shop) && (screen !== 'dashboard' || txModalState.open || customerModalOpen);

  useEffect(() => {
    return syncTelegramBackButton(showTelegramBack, handleBackNavigation);
  }, [showTelegramBack, handleBackNavigation]);

  const handleOpenAddCustomer = () => {
    setEditingCustomer(null);
    setCustomerModalOpen(true);
  };

  const handleOpenEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer);
    setCustomerModalOpen(true);
  };

  const handleCustomerModalSubmit = async (input: CreateCustomerInput) => {
    if (editingCustomer) {
      const updated = await editCustomer(editingCustomer.id, {
        name: input.name,
        phone: input.phone,
        notes: input.notes,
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
            setScreen('dashboard');
          }}
        />
        <Toast message={toastMessage} />
      </>
    );
  }

  return (
    <>
      {screen === 'dashboard' && (
        <DashboardPage
          shop={shop}
          customers={customers}
          language={language}
          onSelectCustomer={(id) => {
            setSelectedCustomerId(id);
            setScreen('customer');
            window.scrollTo({ top: 0 });
          }}
          onOpenAddCustomer={handleOpenAddCustomer}
          onOpenSettings={() => {
            setScreen('settings');
            window.scrollTo({ top: 0 });
          }}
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
            setScreen('dashboard');
            setSelectedCustomerId(null);
          }}
          onLoadTransactions={loadCustomerTransactions}
          onOpenTransaction={(type) => setTxModalState({ open: true, type })}
          onEditCustomer={handleOpenEditCustomer}
          onDeleteCustomer={removeCustomer}
          onDeleteTransaction={removeTransaction}
          onCopySuccess={showToast}
        />
      )}

      {screen === 'settings' && (
        <SettingsPage
          shop={shop}
          customers={customers}
          language={language}
          isSaving={isSaving}
          onBack={() => setScreen('dashboard')}
          onLanguageChange={(lang) => void setLanguage(lang)}
          onUpdateShopName={updateShopName}
          onResetDemo={resetDemo}
          onNotify={showToast}
        />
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

      <Toast message={toastMessage} />
    </>
  );
}
