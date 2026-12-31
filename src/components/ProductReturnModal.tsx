import { useMemo, useState, type FormEvent } from 'react';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { formatSomoni, translations } from '../i18n/translations';
import type {
  CreateProductReturnInput,
  Customer,
  Language,
  LineItem,
  Product,
  ProductReturnItem,
  RefundMethod,
  ReturnCondition,
  ReturnSourceType,
} from '../types';
import { haptics } from '../utils/haptics';

export interface ProductReturnPrefill {
  sourceType: ReturnSourceType;
  sourceId?: string | null;
  customerId?: string | null;
  items?: LineItem[] | null;
}

interface ProductReturnModalProps {
  language: Language;
  products: Product[];
  customers: Customer[];
  prefill?: ProductReturnPrefill | null;
  onSave: (input: CreateProductReturnInput) => Promise<void>;
  onClose: () => void;
}

export function ProductReturnModal({
  language,
  products,
  customers,
  prefill,
  onSave,
  onClose,
}: ProductReturnModalProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const initialItems: ProductReturnItem[] = useMemo(() => {
    if (prefill?.items && prefill.items.length > 0) {
      return prefill.items.map((item) => ({
        product_id: item.product_id ?? null,
        name: item.name,
        unit: item.unit,
        qty: item.qty,
        unit_price: item.unit_price,
        condition: 'restock' as ReturnCondition,
      }));
    }
    return [];
  }, [prefill]);

  const [selectedItems, setSelectedItems] = useState<ProductReturnItem[]>(initialItems);
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? '');
  const [manualQty, setManualQty] = useState('1');
  const [condition, setCondition] = useState<ReturnCondition>('restock');
  const [customerId, setCustomerId] = useState<string>(prefill?.customerId ?? '');
  const [refundMethod, setRefundMethod] = useState<RefundMethod>(
    prefill?.sourceType === 'debt' && prefill.customerId ? 'reduce_debt' : 'cash'
  );
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const totalAmount = useMemo(
    () =>
      Math.round(
        selectedItems.reduce((sum, item) => sum + item.qty * item.unit_price, 0) * 100
      ) / 100,
    [selectedItems]
  );

  const handleAddManualItem = () => {
    const product = products.find((p) => p.id === selectedProductId);
    const qtyNum = Number.parseFloat(manualQty.replace(',', '.'));
    if (!product || !Number.isFinite(qtyNum) || qtyNum <= 0) return;

    haptics.light();
    setSelectedItems((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product_id === product.id
            ? { ...i, qty: Math.round((i.qty + qtyNum) * 1000) / 1000 }
            : i
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          unit: product.unit,
          qty: qtyNum,
          unit_price: product.sell_price,
          condition,
        },
      ];
    });
  };

  const handleItemQtyChange = (idx: number, nextQty: number) => {
    haptics.light();
    if (nextQty <= 0) {
      setSelectedItems((prev) => prev.filter((_, i) => i !== idx));
      return;
    }
    setSelectedItems((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, qty: Math.round(nextQty * 1000) / 1000 } : item
      )
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0 || totalAmount <= 0) return;

    setSaving(true);
    try {
      const normalizedItems = selectedItems.map((item) => ({
        ...item,
        condition,
      }));
      const effectiveMethod: RefundMethod =
        refundMethod === 'reduce_debt' && !customerId ? 'cash' : refundMethod;

      await onSave({
        customer_id: customerId || null,
        source_type: prefill?.sourceType ?? 'manual',
        source_id: prefill?.sourceId ?? null,
        items: normalizedItems,
        total_amount: totalAmount,
        refund_method: effectiveMethod,
        reason: reason.trim() || null,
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
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
              <RotateCcw className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold">{t.returnModalTitle}</h2>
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
            {/* Add product row (always available for manual or adding extra item) */}
            {products.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.returnSelectProduct}
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className={`flex-1 min-w-0 px-3 py-2.5 rounded-xl text-sm border outline-none ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sell_price} {t.currencyShort})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.1"
                    step="1"
                    value={manualQty}
                    onChange={(e) => setManualQty(e.target.value)}
                    className={`w-16 text-center py-2.5 rounded-xl text-sm font-bold tabular-nums border outline-none ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleAddManualItem}
                    className="px-3 py-2.5 rounded-xl text-xs font-bold text-white shrink-0 active:scale-95"
                    style={{ backgroundColor: 'var(--color-accent)' }}
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {/* Selected return items */}
            {selectedItems.length > 0 && (
              <div className="space-y-2">
                {selectedItems.map((item, idx) => (
                  <div
                    key={`${item.product_id || item.name}-${idx}`}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border ${
                      isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-zinc-50 border-zinc-200/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{item.name}</p>
                      <p className="text-xs text-zinc-500 tabular-nums">
                        {item.qty} {t.productUnits[item.unit]} × {item.unit_price} ={' '}
                        {formatSomoni(item.qty * item.unit_price, language)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleItemQtyChange(idx, item.qty - 1)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                          isDark ? 'bg-zinc-800' : 'bg-white border border-zinc-200'
                        }`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleItemQtyChange(idx, item.qty + 1)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                          isDark ? 'bg-zinc-800' : 'bg-white border border-zinc-200'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Condition: Restock vs Defect */}
            <div>
              <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.returnConditionLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setCondition('restock');
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                    condition === 'restock'
                      ? 'bg-emerald-600 text-white border-transparent'
                      : isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                  }`}
                >
                  {t.returnConditionRestock}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptics.selection();
                    setCondition('defect');
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                    condition === 'defect'
                      ? 'bg-rose-600 text-white border-transparent'
                      : isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                  }`}
                >
                  {t.returnConditionDefect}
                </button>
              </div>
            </div>

            {/* Optional customer selector */}
            {customers.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                  {t.saleCustomerLabel}
                </label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border outline-none ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                      : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                  }`}
                >
                  <option value="">{t.saleCustomerNone}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Refund method */}
            <div>
              <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.returnRefundMethodLabel}
              </label>
              <div className="space-y-1.5">
                {(
                  [
                    { id: 'cash', label: t.returnRefundCash, disabled: false },
                    { id: 'qr_card', label: t.returnRefundQr, disabled: false },
                    {
                      id: 'reduce_debt',
                      label: t.returnRefundReduceDebt,
                      disabled: !customerId,
                    },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={m.disabled}
                    onClick={() => {
                      haptics.selection();
                      setRefundMethod(m.id);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold border disabled:opacity-40 ${
                      refundMethod === m.id
                        ? 'text-white border-transparent'
                        : isDark
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                    }`}
                    style={refundMethod === m.id ? { backgroundColor: 'var(--color-accent)' } : undefined}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reason chips + comment */}
            <div>
              <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t.returnReasonLabel}
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {t.returnReasonChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setReason(chip);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold border ${
                      reason === chip
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-transparent'
                        : isDark
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-400'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t.txCommentPlaceholder}
                className={`w-full px-3.5 py-2 rounded-xl text-sm border outline-none ${
                  isDark
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
                }`}
              />
            </div>
          </div>

          <div
            className={`sticky bottom-0 px-5 py-3.5 border-t shrink-0 ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-zinc-100'
            }`}
          >
            <button
              type="submit"
              disabled={saving || selectedItems.length === 0 || totalAmount <= 0}
              className="w-full py-3.5 rounded-2xl text-sm font-bold text-white bg-rose-600 shadow-lg disabled:opacity-40 active:scale-[0.98] transition-transform"
            >
              {saving
                ? t.loading
                : `${t.save}${totalAmount > 0 ? ` • ${formatSomoni(totalAmount, language)}` : ''}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
