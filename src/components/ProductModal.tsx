import { useState, type FormEvent } from 'react';
import { Lock, Package, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { useTheme } from '../context/ThemeContext';
import { formatSomoni, translations } from '../i18n/translations';
import type {
  CreateProductInput,
  Language,
  Product,
  ProductCategory,
  ProductUnit,
  Supplier,
  UpdateProductInput,
} from '../types';
import { haptics } from '../utils/haptics';

interface ProductModalProps {
  language: Language;
  suppliers: Supplier[];
  product?: Product | null;
  onSave: (input: CreateProductInput) => Promise<void>;
  onUpdate?: (productId: string, input: UpdateProductInput) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: ProductCategory[] = [
  'groceries',
  'drinks',
  'bakery_dairy',
  'household',
  'sweets',
  'other',
];

const UNITS: ProductUnit[] = ['pcs', 'kg', 'l', 'pack'];

export function ProductModal({
  language,
  suppliers,
  product,
  onSave,
  onUpdate,
  onClose,
}: ProductModalProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { isSeller } = useSecurity();
  const isOwner = !isSeller;
  const isEditing = Boolean(product);

  const [name, setName] = useState(product?.name ?? '');
  const [sellPrice, setSellPrice] = useState(product ? String(product.sell_price) : '');
  const [buyPrice, setBuyPrice] = useState(
    product?.buy_price != null ? String(product.buy_price) : ''
  );
  const [stock, setStock] = useState(product ? String(product.stock) : '0');
  const [minStock, setMinStock] = useState(product ? String(product.min_stock) : '5');
  const [unit, setUnit] = useState<ProductUnit>(product?.unit ?? 'pcs');
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? 'groceries');
  const [supplierId, setSupplierId] = useState<string>(product?.supplier_id ?? '');
  const [saving, setSaving] = useState(false);

  const sellNum = Number.parseFloat(sellPrice.replace(',', '.'));
  const buyNum = Number.parseFloat(buyPrice.replace(',', '.'));
  const hasMarginPreview =
    isOwner &&
    Number.isFinite(sellNum) &&
    sellNum > 0 &&
    Number.isFinite(buyNum) &&
    buyNum > 0;
  const marginSomoni = hasMarginPreview ? Math.round((sellNum - buyNum) * 100) / 100 : 0;
  const marginPct = hasMarginPreview ? Math.round(((sellNum - buyNum) / buyNum) * 100) : 0;

  const canSubmit = name.trim().length > 0 && Number.isFinite(sellNum) && sellNum >= 0 && !saving;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const stockNum = Number.parseFloat(stock.replace(',', '.'));
      const minStockNum = Number.parseFloat(minStock.replace(',', '.'));
      const parsedBuy =
        isOwner && buyPrice.trim() !== '' && Number.isFinite(buyNum) && buyNum >= 0
          ? buyNum
          : product?.buy_price ?? null;

      if (isEditing && product && onUpdate) {
        await onUpdate(product.id, {
          name: name.trim(),
          sell_price: sellNum,
          buy_price: isOwner ? parsedBuy : undefined,
          stock: Number.isFinite(stockNum) ? Math.max(0, stockNum) : product.stock,
          min_stock: Number.isFinite(minStockNum) ? Math.max(0, minStockNum) : product.min_stock,
          unit,
          category,
          supplier_id: supplierId || null,
        });
      } else {
        await onSave({
          name: name.trim(),
          sell_price: sellNum,
          buy_price: isOwner ? parsedBuy : null,
          stock: Number.isFinite(stockNum) ? Math.max(0, stockNum) : 0,
          min_stock: Number.isFinite(minStockNum) ? Math.max(0, minStockNum) : 5,
          unit,
          category,
          supplier_id: supplierId || null,
        });
      }
      haptics.success();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm sheet-backdrop"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl sheet-content ${
          isDark ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-zinc-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b shrink-0 ${
            isDark ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-2xl flex items-center justify-center text-white"
              style={{ backgroundColor: 'var(--color-accent)' }}
            >
              <Package className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold">
              {isEditing ? t.productModalEditTitle : t.productModalAddTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-full ${isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-zinc-100 text-zinc-500'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Name */}
            <div>
              <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.productNameLabel} *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.productNamePlaceholder}
                required
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none ${
                  isDark
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
                }`}
              />
            </div>

            {/* Prices */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.productSellPriceLabel} *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  placeholder="0"
                  required
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-bold tabular-nums border outline-none ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.productBuyPriceLabel}
                </label>
                {isOwner ? (
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={buyPrice}
                    onChange={(e) => setBuyPrice(e.target.value)}
                    placeholder="0"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-bold tabular-nums border outline-none ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                ) : (
                  <div
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                      isDark
                        ? 'bg-zinc-950/60 border-zinc-800 text-zinc-500'
                        : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t.inventoryBuyPriceHidden}</span>
                  </div>
                )}
              </div>
            </div>

            {hasMarginPreview && (
              <div
                className={`px-3 py-2 rounded-xl text-xs font-semibold ${
                  marginSomoni >= 0
                    ? isDark
                      ? 'bg-emerald-950/50 text-emerald-300'
                      : 'bg-emerald-50 text-emerald-700'
                    : isDark
                      ? 'bg-rose-950/50 text-rose-300'
                      : 'bg-rose-50 text-rose-700'
                }`}
              >
                {t.productMarginPreview(formatSomoni(marginSomoni, language), marginPct)}
              </div>
            )}

            {/* Unit */}
            <div>
              <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.productUnitLabel}
              </label>
              <div className="grid grid-cols-4 gap-2">
                {UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setUnit(u);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border transition-transform active:scale-[0.97] ${
                      unit === u
                        ? 'text-white border-transparent'
                        : isDark
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                    style={unit === u ? { backgroundColor: 'var(--color-accent)' } : undefined}
                  >
                    {t.productUnits[u]}
                  </button>
                ))}
              </div>
            </div>

            {/* Stock & Min stock */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.productStockLabel}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step={unit === 'kg' || unit === 'l' ? '0.1' : '1'}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-bold tabular-nums border outline-none ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.productMinStockLabel}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-bold tabular-nums border outline-none ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.productCategoryLabel}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setCategory(cat);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-transform active:scale-[0.97] ${
                      category === cat
                        ? 'text-white border-transparent'
                        : isDark
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                    style={category === cat ? { backgroundColor: 'var(--color-accent)' } : undefined}
                  >
                    {t.inventoryCategories[cat]}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional supplier */}
            {suppliers.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.productSupplierLabel}
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                >
                  <option value="">{t.productSupplierNone}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Sticky footer */}
          <div
            className={`sticky bottom-0 px-5 py-3.5 border-t shrink-0 ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-100'
            }`}
          >
            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full py-3.5 rounded-2xl text-sm font-bold text-white shadow-lg disabled:opacity-40 active:scale-[0.98] transition-transform"
              style={{ backgroundColor: 'var(--color-accent)' }}
            >
              {saving ? t.loading : t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
