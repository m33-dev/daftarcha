import { Suspense } from 'react';
import { ClipboardList, Lock, Package, Plus, Truck } from 'lucide-react';
import { AppHeader } from '../components/AppHeader';
import { ListRowsSkeleton } from '../components/Skeletons';
import { useSecurity } from '../context/SecurityContext';
import { useScrollDirection } from '../hooks/useScrollDirection';
import { translations } from '../i18n/translations';
import type {
  CreateShoppingItemInput,
  GoodsSubTab,
  Language,
  Product,
  ProductReturn,
  Shop,
  ShoppingItem,
  Supplier,
  SupplierTransaction,
} from '../types';
import { haptics } from '../utils/haptics';
import { lazyNamedWithRetry } from '../utils/lazyWithRetry';
import { ProcurementPage } from './ProcurementPage';

const InventoryTab = lazyNamedWithRetry(
  () => import('../components/InventoryTab'),
  'InventoryTab'
);

interface GoodsPageProps {
  shop: Shop;
  language: Language;
  subTab: GoodsSubTab;
  onSubTabChange: (tab: GoodsSubTab) => void;
  // Inventory props
  products: Product[];
  productReturns: ProductReturn[];
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onRestockProduct: (product: Product) => void;
  onAddProductToShopping: (product: Product) => void;
  onOpenReturns: () => void;
  // Procurement props
  shoppingList: ShoppingItem[];
  suppliers: Supplier[];
  allSupplierTransactions: SupplierTransaction[];
  isSaving: boolean;
  onAddShoppingItem: (input: CreateShoppingItemInput) => Promise<boolean>;
  onToggleShoppingItem: (itemId: string, isBought: boolean) => Promise<void>;
  onDeleteShoppingItem: (itemId: string) => Promise<void>;
  onClearBought: () => Promise<void>;
  onSelectSupplier: (supplierId: string) => void;
  onOpenAddSupplier: () => void;
  // Shared header props
  onOpenProfile: () => void;
  onOpenQuickQr?: () => void;
  onOpenSettings: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
  onNotify: (message: string) => void;
}

export function GoodsPage({
  shop,
  language,
  subTab,
  onSubTabChange,
  products,
  productReturns,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onRestockProduct,
  onAddProductToShopping,
  onOpenReturns,
  shoppingList,
  suppliers,
  allSupplierTransactions,
  isSaving,
  onAddShoppingItem,
  onToggleShoppingItem,
  onDeleteShoppingItem,
  onClearBought,
  onSelectSupplier,
  onOpenAddSupplier,
  onOpenProfile,
  onOpenQuickQr,
  onOpenSettings,
  onRequestUnlockOwner,
  onNotify,
}: GoodsPageProps) {
  const t = translations[language];
  const { isSeller } = useSecurity();
  const { isVisible: fabVisible } = useScrollDirection();
  const inventoryEnabled = shop.inventory_enabled !== false;

  const effectiveTab: GoodsSubTab =
    !inventoryEnabled && subTab === 'inventory' ? 'shopping' : subTab;

  const lowStockCount = products.filter((p) => p.stock <= p.min_stock).length;
  const unboughtCount = shoppingList.filter((i) => !i.is_bought).length;

  const handleContextualFab = () => {
    haptics.medium();
    if (effectiveTab === 'inventory') {
      onAddProduct();
    } else if (effectiveTab === 'suppliers') {
      onOpenAddSupplier();
    } else {
      // Focus shopping list quick-add input
      const input = document.querySelector<HTMLInputElement>('main form input[type="text"]');
      if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
      }
    }
  };

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-32 safe-top">
      <AppHeader
        shop={shop}
        language={language}
        title={t.navGoods}
        onOpenProfile={onOpenProfile}
        onOpenQuickQr={onOpenQuickQr}
        onRequestUnlockOwner={onRequestUnlockOwner}
      />

      {/* iOS Segmented Control: Склад (if enabled) | На базар | Поставщики */}
      <div
        role="tablist"
        aria-label={t.navGoods}
        className="mb-4 flex gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
      >
        {inventoryEnabled && (
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'inventory'}
            onClick={() => {
              if (effectiveTab !== 'inventory') {
                haptics.selection();
                onSubTabChange('inventory');
              }
            }}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-bold transition-all active:scale-[0.98] sm:text-xs ${
              effectiveTab === 'inventory'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <Package className="h-3.5 w-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
            <span>{t.goodsTabInventory}</span>
            {lowStockCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {lowStockCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          role="tab"
          aria-selected={effectiveTab === 'shopping'}
          onClick={() => {
            if (effectiveTab !== 'shopping') {
              haptics.selection();
              onSubTabChange('shopping');
            }
          }}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-bold transition-all active:scale-[0.98] sm:text-xs ${
            effectiveTab === 'shopping'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
          <span>{t.goodsTabShopping}</span>
          {unboughtCount > 0 && (
            <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--accent)] tabular-nums">
              {unboughtCount}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={effectiveTab === 'suppliers'}
          onClick={() => {
            if (effectiveTab !== 'suppliers') {
              haptics.selection();
              onSubTabChange('suppliers');
            }
          }}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[11px] font-bold transition-all active:scale-[0.98] sm:text-xs ${
            effectiveTab === 'suppliers'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          {isSeller ? (
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
          ) : (
            <Truck className="h-3.5 w-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
          )}
          <span>{t.goodsTabSuppliers}</span>
        </button>
      </div>

      {effectiveTab === 'inventory' ? (
        <Suspense fallback={<ListRowsSkeleton count={5} />}>
          <InventoryTab
            language={language}
            shop={shop}
            products={products}
            productReturns={productReturns}
            onAddProduct={onAddProduct}
            onEditProduct={onEditProduct}
            onDeleteProduct={onDeleteProduct}
            onRestockProduct={onRestockProduct}
            onAddToShopping={onAddProductToShopping}
            onOpenReturns={onOpenReturns}
            onRequestUnlockOwner={onRequestUnlockOwner}
          />
        </Suspense>
      ) : (
        <ProcurementPage
          embedded
          shop={shop}
          shoppingList={shoppingList}
          suppliers={suppliers}
          allSupplierTransactions={allSupplierTransactions}
          language={language}
          subTab={effectiveTab === 'suppliers' ? 'suppliers' : 'shopping'}
          isSaving={isSaving}
          onSubTabChange={(next) => onSubTabChange(next)}
          onAddShoppingItem={onAddShoppingItem}
          onToggleShoppingItem={onToggleShoppingItem}
          onDeleteShoppingItem={onDeleteShoppingItem}
          onClearBought={onClearBought}
          onSelectSupplier={onSelectSupplier}
          onOpenAddSupplier={onOpenAddSupplier}
          onOpenSettings={onOpenSettings}
          onRequestUnlockOwner={onRequestUnlockOwner}
          onNotify={onNotify}
        />
      )}

      {/* Single contextual "+" FAB (max-1-FAB rule) */}
      <div
        className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
        style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex w-full max-w-lg justify-end">
          <button
            type="button"
            onClick={handleContextualFab}
            aria-label={
              effectiveTab === 'inventory'
                ? t.inventoryAddBtn
                : effectiveTab === 'suppliers'
                  ? t.addSupplierFab
                  : t.goodsTabShopping
            }
            aria-hidden={!fabVisible}
            tabIndex={fabVisible ? 0 : -1}
            className={`fab-shadow inline-flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--accent-text)] transition-all duration-300 ease-out hover:bg-[var(--accent-hover)] active:scale-95 ${
              fabVisible
                ? 'pointer-events-auto translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-24 opacity-0'
            }`}
          >
            <Plus className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
