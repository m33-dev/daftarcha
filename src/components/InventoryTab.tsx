import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Package,
  PackagePlus,
  RotateCcw,
  Search,
  ShoppingBasket,
} from 'lucide-react';
import { AnimatedAmount } from './AnimatedAmount';
import { FloatingOrbs } from './FloatingOrbs';
import { KpiCarousel } from './KpiCarousel';
import { SwipeableRow } from './SwipeableRow';
import { useSecurity } from '../context/SecurityContext';
import { useTheme } from '../context/ThemeContext';
import { formatSomoni, translations } from '../i18n/translations';
import type { Language, Product, ProductCategory, ProductReturn, Shop } from '../types';
import { haptics } from '../utils/haptics';

interface InventoryTabProps {
  language: Language;
  shop: Shop | null;
  products: Product[];
  productReturns: ProductReturn[];
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onRestockProduct: (product: Product) => void;
  onAddToShopping: (product: Product) => void;
  onOpenReturns: () => void;
  onRequestUnlockOwner?: (reason?: string) => void;
}

const CATEGORIES: ProductCategory[] = [
  'groceries',
  'drinks',
  'bakery_dairy',
  'household',
  'sweets',
  'other',
];

function formatQty(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : Number(qty.toFixed(3)).toString();
}

export function InventoryTab({
  language,
  shop,
  products,
  productReturns,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onRestockProduct,
  onAddToShopping,
  onOpenReturns,
  onRequestUnlockOwner,
}: InventoryTabProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { isSeller, isPrivacyLocked } = useSecurity();
  const isOwner = !isSeller;

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'low' | ProductCategory>('all');
  const [visibleCount, setVisibleCount] = useState(30);

  const maxProducts = shop?.max_products ?? 500;
  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.min_stock),
    [products]
  );

  const totalStockValueSell = useMemo(
    () => Math.round(products.reduce((s, p) => s + p.stock * p.sell_price, 0) * 100) / 100,
    [products]
  );
  const totalStockValueCost = useMemo(
    () =>
      Math.round(
        products.reduce((s, p) => s + p.stock * (p.buy_price ?? 0), 0) * 100
      ) / 100,
    [products]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === 'low' && p.stock > p.min_stock) return false;
      if (filter !== 'all' && filter !== 'low' && p.category !== filter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, query, filter]);

  const visibleProducts = filtered.slice(0, visibleCount);
  const hideTotals = isSeller || isPrivacyLocked;

  const kpiSlides = useMemo(
    () => [
      {
        id: 'stock-summary',
        content: (
          <div
            className="relative overflow-hidden rounded-3xl p-5 text-white shadow-lg"
            style={{
              background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 55%, #14b8a6 100%)',
            }}
          >
            <FloatingOrbs />
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                  {t.homeKpiInventoryTitle}
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/20 tabular-nums">
                  {products.length} / {maxProducts}
                </span>
              </div>
              <div className="text-3xl font-extrabold tracking-tight my-1.5">
                <AnimatedAmount
                  value={totalStockValueSell}
                  language={language}
                  masked={hideTotals}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/20">
                  {t.homeKpiInventoryLow(lowStockProducts.length)}
                </span>
                {isOwner && !hideTotals && totalStockValueCost > 0 && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-black/20">
                    {t.homeKpiInventoryCost(formatSomoni(totalStockValueCost, language))}
                  </span>
                )}
              </div>
            </div>
          </div>
        ),
      },
    ],
    [
      t,
      products.length,
      maxProducts,
      totalStockValueSell,
      totalStockValueCost,
      lowStockProducts.length,
      language,
      hideTotals,
      isOwner,
    ]
  );

  return (
    <div className="space-y-4 pb-28">
      {/* KPI Card */}
      <KpiCarousel slides={kpiSlides} language={language} ariaLabel={t.inventoryTitle} />

      {/* Search + Returns button */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.inventorySearchPlaceholder}
            className={`w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-sm border outline-none ${
              isDark
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100 placeholder:text-zinc-500'
                : 'bg-white border-zinc-200/80 text-zinc-900 placeholder:text-zinc-400'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            haptics.light();
            onOpenReturns();
          }}
          className={`flex items-center gap-1.5 px-3 py-2.5 rounded-2xl text-xs font-bold border shrink-0 active:scale-[0.97] transition-transform ${
            isDark
              ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
              : 'bg-white border-zinc-200/80 text-zinc-800'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
          <span>{t.inventoryReturnsBtn(productReturns.length)}</span>
        </button>
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setFilter('all');
          }}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
            filter === 'all'
              ? 'text-white'
              : isDark
                ? 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                : 'bg-white text-zinc-600 border border-zinc-200/80'
          }`}
          style={filter === 'all' ? { backgroundColor: 'var(--color-accent)' } : undefined}
        >
          {t.inventoryFilterAll} ({products.length})
        </button>
        <button
          type="button"
          onClick={() => {
            haptics.selection();
            setFilter('low');
          }}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
            filter === 'low'
              ? 'bg-amber-500 text-white'
              : isDark
                ? 'bg-zinc-900 text-amber-400 border border-zinc-800'
                : 'bg-amber-50 text-amber-700 border border-amber-200/80'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>
            {t.inventoryFilterLow} ({lowStockProducts.length})
          </span>
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              haptics.selection();
              setFilter(cat);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
              filter === cat
                ? 'text-white'
                : isDark
                  ? 'bg-zinc-900 text-zinc-400 border border-zinc-800'
                  : 'bg-white text-zinc-600 border border-zinc-200/80'
            }`}
            style={filter === cat ? { backgroundColor: 'var(--color-accent)' } : undefined}
          >
            {t.inventoryCategories[cat]}
          </button>
        ))}
      </div>

      {/* Product list */}
      {filtered.length === 0 ? (
        <div
          className={`rounded-3xl p-8 text-center border ${
            isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-white border-zinc-200/80'
          }`}
        >
          <Package className="w-10 h-10 mx-auto text-zinc-400 mb-2.5" />
          <p className="text-sm font-bold mb-1">{t.inventoryEmptyTitle}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
            {t.inventoryEmptyHint}
          </p>
          <button
            type="button"
            onClick={onAddProduct}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white active:scale-[0.97]"
            style={{ backgroundColor: 'var(--color-accent)' }}
          >
            {t.inventoryAddBtn}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleProducts.map((product) => {
            const isLow = product.stock <= product.min_stock;
            const unitLabel = t.productUnits[product.unit];

            return (
              <SwipeableRow
                key={product.id}
                canEdit={isOwner}
                canDelete={isOwner}
                onEdit={() => onEditProduct(product)}
                onDelete={() => onDeleteProduct(product)}
                onLockedAction={() => onRequestUnlockOwner?.(t.ownerOnlyHint)}
                editLabel={t.edit}
                deleteLabel={t.delete}
              >
                <div
                  className={`p-3.5 rounded-2xl border ${
                    isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-sm font-bold truncate">{product.name}</p>
                        {isLow && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            {t.inventoryLowBadge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <span
                          className={`font-bold tabular-nums ${
                            isLow
                              ? 'text-amber-600 dark:text-amber-400'
                              : isDark
                                ? 'text-zinc-200'
                                : 'text-zinc-700'
                          }`}
                        >
                          {formatQty(product.stock)} {unitLabel}
                        </span>
                        <span>•</span>
                        <span>{t.inventoryCategories[product.category]}</span>
                        {isOwner && product.buy_price != null && (
                          <>
                            <span>•</span>
                            <span className="tabular-nums text-zinc-400">
                              {product.buy_price} → {product.sell_price} {t.currencyShort}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold tabular-nums">
                        {formatSomoni(product.sell_price, language)}
                      </p>
                      <p className="text-[11px] text-zinc-400">/ {unitLabel}</p>
                    </div>
                  </div>

                  {/* Quick row actions */}
                  <div className="flex items-center justify-end gap-2 mt-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                    {isLow && (
                      <button
                        type="button"
                        onClick={() => {
                          haptics.light();
                          onAddToShopping(product);
                        }}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold active:scale-[0.97] ${
                          isDark
                            ? 'bg-amber-950/50 text-amber-300'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        <ShoppingBasket className="w-3.5 h-3.5" />
                        <span>{t.inventoryToShoppingBtn}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        haptics.light();
                        onRestockProduct(product);
                      }}
                      className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold active:scale-[0.97] ${
                        isDark
                          ? 'bg-emerald-950/50 text-emerald-300'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>{t.inventoryRestockBtn}</span>
                    </button>
                  </div>
                </div>
              </SwipeableRow>
            );
          })}

          {filtered.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 30)}
              className={`w-full py-3 rounded-2xl text-xs font-bold border active:scale-[0.98] ${
                isDark
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
                  : 'bg-white border-zinc-200 text-zinc-700'
              }`}
            >
              {t.allCustomersLoadMore(filtered.length - visibleCount)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
