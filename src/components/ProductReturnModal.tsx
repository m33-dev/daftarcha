import { useId, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Lock, Minus, Package, Plus, Search, Trash2, X } from 'lucide-react';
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
import { CustomerPicker } from './CustomerPicker';
import { ModalSheet } from './ModalSheet';

export interface ProductReturnPrefill {
  sourceType: ReturnSourceType;
  sourceId?: string | null;
  sourceCreatedAt?: string | null;
  customerId?: string | null;
  items?: LineItem[] | null;
}

interface ProductReturnModalProps {
  open?: boolean;
  language: Language;
  products: Product[];
  customers: Customer[];
  prefill?: ProductReturnPrefill | null;
  returnWindowDays?: number | null;
  isSeller?: boolean;
  onRequestUnlockOwner?: (reason?: string) => void;
  onSave: (input: CreateProductReturnInput) => Promise<void>;
  onClose: () => void;
}

export function ProductReturnModal({
  open = true,
  language,
  products,
  customers,
  prefill,
  returnWindowDays = 7,
  isSeller = false,
  onRequestUnlockOwner,
  onSave,
  onClose,
}: ProductReturnModalProps) {
  const t = translations[language];
  const formId = useId();

  const elapsedDays = useMemo(() => {
    if (!prefill?.sourceCreatedAt) return null;
    const ts = Date.parse(prefill.sourceCreatedAt);
    if (!Number.isFinite(ts)) return null;
    return Math.max(0, Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000)));
  }, [prefill?.sourceCreatedAt]);

  const isWindowExpired =
    returnWindowDays !== null &&
    returnWindowDays !== undefined &&
    elapsedDays !== null &&
    elapsedDays > returnWindowDays;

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
  const [productQuery, setProductQuery] = useState('');
  const [condition, setCondition] = useState<ReturnCondition>('restock');
  const [customerId, setCustomerId] = useState<string>(prefill?.customerId ?? '');
  const [refundMethod, setRefundMethod] = useState<RefundMethod>(
    prefill?.sourceType === 'debt' && prefill.customerId ? 'reduce_debt' : 'cash',
  );
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = q ? products.filter((p) => p.name.toLowerCase().includes(q)) : products;
    return list.slice(0, 12);
  }, [products, productQuery]);

  const totalAmount = useMemo(
    () =>
      Math.round(
        selectedItems.reduce((sum, item) => sum + item.qty * item.unit_price, 0) * 100,
      ) / 100,
    [selectedItems],
  );

  const handlePickProduct = (product: Product) => {
    haptics.light();
    setSelectedItems((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product_id === product.id
            ? { ...i, qty: Math.round((i.qty + 1) * 1000) / 1000 }
            : i,
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          unit: product.unit,
          qty: 1,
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
        i === idx ? { ...item, qty: Math.round(nextQty * 1000) / 1000 } : item,
      ),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0 || totalAmount <= 0) return;
    if (isWindowExpired && isSeller) {
      haptics.warning();
      onRequestUnlockOwner?.(
        t.returnWindowExpiredBanner(returnWindowDays as number, elapsedDays as number),
      );
      return;
    }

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
    <ModalSheet
      open={open}
      onClose={onClose}
      title={t.returnModalTitle}
      closeLabel={t.close}
      footer={
        isWindowExpired && isSeller ? (
          <button
            type="button"
            onClick={() => {
              haptics.warning();
              onRequestUnlockOwner?.(
                t.returnWindowExpiredBanner(returnWindowDays as number, elapsedDays as number),
              );
            }}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 text-base font-bold text-white shadow-sm transition-all hover:bg-amber-600 active:scale-[0.98]"
          >
            <Lock className="h-5 w-5" aria-hidden="true" />
            <span>{t.returnWindowSellerPinBtn}</span>
          </button>
        ) : (
          <button
            type="submit"
            form={formId}
            disabled={saving || selectedItems.length === 0 || totalAmount <= 0}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--danger)] px-5 text-base font-bold text-white shadow-sm transition-all hover:bg-[var(--danger-hover)] active:scale-[0.98] disabled:opacity-45"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            <span>
              {saving
                ? t.saving
                : isWindowExpired
                  ? `${t.returnWindowOwnerOverrideBtn}${totalAmount > 0 ? ` • ${formatSomoni(totalAmount, language)}` : ''}`
                  : `${t.save}${totalAmount > 0 ? ` • ${formatSomoni(totalAmount, language)}` : ''}`}
            </span>
          </button>
        )
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-4">
        {isWindowExpired && returnWindowDays !== null && elapsedDays !== null && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/12 p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.returnWindowExpiredBanner(returnWindowDays, elapsedDays)}</span>
          </div>
        )}
        {/* Searchable Warehouse Product Picker (replaces native <select>) */}
        {products.length > 0 && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <Package className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
                {t.returnSelectProduct}
              </span>
              {selectedItems.length > 0 && (
                <span className="rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-text)]">
                  {selectedItems.length}
                </span>
              )}
            </div>

            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                inputMode="search"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder={t.lineItemsSearchPlaceholder}
                className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-9 pr-9 text-xs font-medium text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/75"
              />
              {productQuery && (
                <button
                  type="button"
                  onClick={() => setProductQuery('')}
                  aria-label={t.searchClear}
                  className="absolute right-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
              {filteredProducts.map((p) => {
                const picked = selectedItems.some((i) => i.product_id === p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePickProduct(p)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-transform active:scale-[0.97] ${
                      picked
                        ? 'border-transparent bg-[var(--color-accent)] text-[var(--accent-text)] shadow-sm'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--color-accent)]/40'
                    }`}
                  >
                    <span className="max-w-[130px] truncate">{p.name}</span>
                    <span className={`tabular-nums ${picked ? 'opacity-85' : 'text-[var(--text-muted)]'}`}>
                      {p.sell_price} {t.currencyShort}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected return items */}
        {selectedItems.length > 0 && (
          <div className="space-y-2">
            {selectedItems.map((item, idx) => (
              <div
                key={`${item.product_id || item.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[var(--text)]">{item.name}</p>
                  <p className="text-xs text-[var(--text-muted)] tabular-nums">
                    {item.qty} {t.productUnits[item.unit]} × {item.unit_price} ={' '}
                    <span className="font-bold text-[var(--text)]">
                      {formatSomoni(item.qty * item.unit_price, language)}
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleItemQtyChange(idx, item.qty - 1)}
                    aria-label="-"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] active:scale-95"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="w-8 text-center text-xs font-bold tabular-nums text-[var(--text)]">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleItemQtyChange(idx, item.qty + 1)}
                    aria-label="+"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] active:scale-95"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleItemQtyChange(idx, 0)}
                    aria-label={t.delete}
                    className="ml-0.5 inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--danger-ink)] active:scale-95"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Condition: Restock vs Defect */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.returnConditionLabel}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                haptics.selection();
                setCondition('restock');
              }}
              className={`min-h-11 rounded-2xl border px-3 text-xs font-bold transition-all active:scale-[0.98] ${
                condition === 'restock'
                  ? 'border-transparent bg-[var(--success)] text-white shadow-sm'
                  : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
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
              className={`min-h-11 rounded-2xl border px-3 text-xs font-bold transition-all active:scale-[0.98] ${
                condition === 'defect'
                  ? 'border-transparent bg-[var(--danger)] text-white shadow-sm'
                  : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
              }`}
            >
              {t.returnConditionDefect}
            </button>
          </div>
        </div>

        {/* Custom Searchable Customer Picker */}
        {customers.length > 0 && (
          <CustomerPicker
            language={language}
            customers={customers}
            value={customerId}
            onChange={(nextId) => {
              setCustomerId(nextId);
              if (!nextId && refundMethod === 'reduce_debt') {
                setRefundMethod('cash');
              }
            }}
            label={t.saleCustomerLabel}
            emptyLabel={t.saleCustomerNone}
          />
        )}

        {/* Refund method */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.returnRefundMethodLabel}
          </span>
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
                className={`min-h-11 w-full rounded-2xl border px-3.5 text-left text-xs font-bold transition-all active:scale-[0.99] disabled:opacity-40 ${
                  refundMethod === m.id
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Reason chips + comment */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.returnReasonLabel}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {t.returnReasonChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  haptics.selection();
                  setReason(chip);
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors active:scale-95 ${
                  reason === chip
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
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
            className="min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/75 focus:border-[var(--color-accent)]"
          />
        </div>
      </form>
    </ModalSheet>
  );
}
