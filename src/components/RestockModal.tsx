import { useState, type FormEvent } from 'react';
import { PackagePlus, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { useTheme } from '../context/ThemeContext';
import { formatSomoni, translations } from '../i18n/translations';
import type {
  Language,
  PaymentMethod,
  Product,
  RestockPaymentMode,
  RestockProductInput,
  Supplier,
} from '../types';
import { haptics } from '../utils/haptics';

interface RestockModalProps {
  language: Language;
  product: Product;
  suppliers: Supplier[];
  onRestock: (input: RestockProductInput) => Promise<void>;
  onClose: () => void;
}

export function RestockModal({
  language,
  product,
  suppliers,
  onRestock,
  onClose,
}: RestockModalProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const { isSeller } = useSecurity();
  const isOwner = !isSeller;

  const [qty, setQty] = useState('10');
  const [unitPrice, setUnitPrice] = useState(
    product.buy_price != null ? String(product.buy_price) : String(product.sell_price)
  );
  const [updateBasePrice, setUpdateBasePrice] = useState(true);
  const [paymentMode, setPaymentMode] = useState<RestockPaymentMode>('cash');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [supplierId, setSupplierId] = useState<string>(product.supplier_id ?? suppliers[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const qtyNum = Number.parseFloat(qty.replace(',', '.'));
  const priceNum = Number.parseFloat(unitPrice.replace(',', '.'));
  const totalAmount =
    Number.isFinite(qtyNum) && qtyNum > 0 && Number.isFinite(priceNum) && priceNum >= 0
      ? Math.round(qtyNum * priceNum * 100) / 100
      : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) return;
    if (paymentMode === 'supplier_debt' && !supplierId) {
      setError(t.restockSelectSupplierError);
      haptics.error();
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onRestock({
        product_id: product.id,
        qty: qtyNum,
        unit_buy_price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : product.buy_price ?? 0,
        update_base_buy_price: isOwner && updateBasePrice,
        supplier_id: paymentMode === 'supplier_debt' ? supplierId : product.supplier_id,
        payment_mode: paymentMode,
        payment_method: paymentMethod,
      });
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
        <div
          className={`flex items-center justify-between px-5 py-4 border-b shrink-0 ${
            isDark ? 'border-zinc-800' : 'border-zinc-100'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">{t.restockModalTitle}</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {product.name} • {product.stock} {t.productUnits[product.unit]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-full ${isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-zinc-100 text-zinc-500'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.restockQtyLabel} ({t.productUnits[product.unit]})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step={product.unit === 'kg' || product.unit === 'l' ? '0.1' : '1'}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  required
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-bold tabular-nums border outline-none ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                />
              </div>

              {isOwner && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                    {t.restockUnitPriceLabel}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-bold tabular-nums border outline-none ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                </div>
              )}
            </div>

            {isOwner && (
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={updateBasePrice}
                  onChange={(e) => setUpdateBasePrice(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>
                  {t.restockUpdateBasePrice}
                </span>
              </label>
            )}

            {/* Payment mode */}
            <div>
              <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.restockPaymentModeLabel}
              </label>
              <div className="space-y-1.5">
                {(
                  [
                    { id: 'cash', label: t.restockModeCash },
                    { id: 'supplier_debt', label: t.restockModeSupplierDebt },
                    { id: 'stock_only', label: t.restockModeStockOnly },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setPaymentMode(mode.id);
                      setError(null);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                      paymentMode === mode.id
                        ? 'text-white border-transparent'
                        : isDark
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                    style={paymentMode === mode.id ? { backgroundColor: 'var(--color-accent)' } : undefined}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {paymentMode === 'cash' && (
              <div className="grid grid-cols-2 gap-2">
                {(['cash', 'qr_card'] as PaymentMethod[]).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setPaymentMethod(pm);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      paymentMethod === pm
                        ? 'bg-emerald-600 text-white border-transparent'
                        : isDark
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                  >
                    {pm === 'cash' ? t.cashMethodCash : t.cashMethodQr}
                  </button>
                ))}
              </div>
            )}

            {paymentMode === 'supplier_debt' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.productSupplierLabel}
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => {
                    setSupplierId(e.target.value);
                    setError(null);
                  }}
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

            {error && (
              <p className="text-xs font-semibold text-rose-500">{error}</p>
            )}

            {isOwner && paymentMode !== 'stock_only' && totalAmount > 0 && (
              <div
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200'
                }`}
              >
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {t.restockTotalLabel}
                </span>
                <span className="text-sm font-bold tabular-nums">
                  {formatSomoni(totalAmount, language)}
                </span>
              </div>
            )}
          </div>

          <div
            className={`sticky bottom-0 px-5 py-3.5 border-t shrink-0 ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-100'
            }`}
          >
            <button
              type="submit"
              disabled={saving || !Number.isFinite(qtyNum) || qtyNum <= 0}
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
