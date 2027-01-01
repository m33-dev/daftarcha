import { Mic, RotateCcw, Users, Wallet } from 'lucide-react';
import { AppHeader } from '../components/AppHeader';
import { ReturnsTab } from '../components/ReturnsTab';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { translations } from '../i18n/translations';
import type { CashFeedMeta } from '../hooks/useDaftarcha';
import type {
  CashEntry,
  CashEntryType,
  CashPeriod,
  Customer,
  CustomerFilter,
  FinanceSubTab,
  Language,
  ProductReturn,
  Shop,
  Transaction,
} from '../types';
import { haptics } from '../utils/haptics';
import { CashboxPage } from './CashboxPage';
import { DashboardPage } from './DashboardPage';

interface FinancePageProps {
  shop: Shop;
  language: Language;
  subTab: FinanceSubTab;
  onSubTabChange: (tab: FinanceSubTab) => void;
  // Cashbox props
  cashEntries: CashEntry[];
  cashFeed: CashEntry[];
  cashFeedMeta: CashFeedMeta;
  isSaving: boolean;
  productReturns: ProductReturn[];
  onLoadCashFeed: (opts?: { period?: CashPeriod; search?: string }) => void | Promise<void>;
  onLoadMoreCashFeed: () => void | Promise<void>;
  onOpenAddCashEntry: (type: CashEntryType) => void;
  onEditCashEntry: (entry: CashEntry) => void;
  onDeleteCashEntry: (entryId: string) => Promise<boolean>;
  onCreateReturn: () => void;
  onReturnSale: (entry: CashEntry) => void;
  // Debts props
  customers: Customer[];
  allTransactions: Transaction[];
  onSelectCustomer: (customerId: string) => void;
  onOpenAllCustomers: (initialFilter?: CustomerFilter) => void;
  onOpenAddCustomer: () => void;
  // Shared header & FAB actions
  onOpenVoiceInput?: () => void;
  onOpenQuickQr?: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
}

export function FinancePage({
  shop,
  language,
  subTab,
  onSubTabChange,
  cashEntries,
  cashFeed,
  cashFeedMeta,
  isSaving,
  productReturns,
  onLoadCashFeed,
  onLoadMoreCashFeed,
  onOpenAddCashEntry,
  onEditCashEntry,
  onDeleteCashEntry,
  onCreateReturn,
  onReturnSale,
  customers,
  allTransactions,
  onSelectCustomer,
  onOpenAllCustomers,
  onOpenAddCustomer,
  onOpenVoiceInput,
  onOpenQuickQr,
  onOpenProfile,
  onOpenSettings,
  onRequestUnlockOwner,
}: FinancePageProps) {
  const t = translations[language];
  const { isVisible: fabVisible } = useScrollDirection();
  const activeDebtors = customers.filter((c) => c.balance > 0).length;

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-32 safe-top">
      <AppHeader
        shop={shop}
        language={language}
        title={t.navFinance}
        onOpenProfile={onOpenProfile}
        onOpenQuickQr={onOpenQuickQr}
        onRequestUnlockOwner={onRequestUnlockOwner}
      />

      {/* iOS Segmented Control: Касса | Долги | Возвраты */}
      <div
        role="tablist"
        aria-label={t.navFinance}
        className="mb-4 flex gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'cashbox'}
          onClick={() => {
            if (subTab !== 'cashbox') {
              haptics.selection();
              onSubTabChange('cashbox');
            }
          }}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-bold transition-all active:scale-[0.98] sm:text-xs ${
            subTab === 'cashbox'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <Wallet className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
          <span>{t.navCashbox}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'debts'}
          onClick={() => {
            if (subTab !== 'debts') {
              haptics.selection();
              onSubTabChange('debts');
            }
          }}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-bold transition-all active:scale-[0.98] sm:text-xs ${
            subTab === 'debts'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <Users className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
          <span>{t.navDebts}</span>
          {activeDebtors > 0 && (
            <span className="rounded-full bg-[var(--danger-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--danger-ink)] tabular-nums">
              {activeDebtors}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'returns'}
          onClick={() => {
            if (subTab !== 'returns') {
              haptics.selection();
              onSubTabChange('returns');
            }
          }}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-bold transition-all active:scale-[0.98] sm:text-xs ${
            subTab === 'returns'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <RotateCcw className="hidden h-3.5 w-3.5 shrink-0 sm:inline" aria-hidden="true" />
          <span>{t.navFinanceReturns}</span>
          {productReturns.length > 0 && (
            <span className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
              {productReturns.length}
            </span>
          )}
        </button>
      </div>

      {subTab === 'cashbox' && (
        <CashboxPage
          embedded
          shop={shop}
          customers={customers}
          cashEntries={cashEntries}
          cashFeed={cashFeed}
          cashFeedMeta={cashFeedMeta}
          language={language}
          isSaving={isSaving}
          onLoadCashFeed={onLoadCashFeed}
          onLoadMoreCashFeed={onLoadMoreCashFeed}
          onOpenAddEntry={onOpenAddCashEntry}
          onEditEntry={onEditCashEntry}
          onDeleteEntry={onDeleteCashEntry}
          onReturnSale={onReturnSale}
          onOpenSettings={onOpenSettings}
          onRequestUnlockOwner={onRequestUnlockOwner}
        />
      )}

      {subTab === 'debts' && (
        <DashboardPage
          embedded
          shop={shop}
          customers={customers}
          allTransactions={allTransactions}
          language={language}
          onSelectCustomer={onSelectCustomer}
          onOpenAllCustomers={onOpenAllCustomers}
          onOpenAddCustomer={onOpenAddCustomer}
          onOpenSettings={onOpenSettings}
          onRequestUnlockOwner={onRequestUnlockOwner}
        />
      )}

      {subTab === 'returns' && (
        <ReturnsTab
          language={language}
          returns={productReturns}
          customers={customers}
          onCreateNew={onCreateReturn}
        />
      )}

      {/* Single Voice AI FAB anchored to app container (max-1-FAB rule) */}
      {onOpenVoiceInput && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
          style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="flex w-full max-w-lg justify-end">
            <button
              type="button"
              onClick={() => {
                haptics.medium();
                onOpenVoiceInput();
              }}
              aria-label={t.voiceButtonAria}
              aria-hidden={!fabVisible}
              tabIndex={fabVisible ? 0 : -1}
              className={`fab-shadow inline-flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--accent-text)] transition-all duration-300 ease-out hover:bg-[var(--accent-hover)] active:scale-95 ${
                fabVisible
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none translate-y-24 opacity-0'
              }`}
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
