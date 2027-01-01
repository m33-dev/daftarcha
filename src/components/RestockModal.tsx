import { useId, useMemo, useState, type FormEvent } from 'react';
import { Calendar, Check, X } from 'lucide-react';
import { useSecurity } from '../context/SecurityContext';
import { formatSomoni, translations } from '../i18n/translations';
import type {
  Language,
  PaymentMethod,
  Product,
  RestockPaymentMode,
  RestockProductInput,
  Supplier,
} from '../types';
import { addDaysDateString, formatDueDateLabel, toLocalDateString } from '../utils/finance';
import { haptics } from '../utils/haptics';
import { ModalSheet } from './ModalSheet';
import { NativeDatePickerButton } from './NativeDatePickerButton';
import { SupplierPicker } from './SupplierPicker';

interface RestockModalProps {
  open?: boolean;
  language: Language;
  product: Product;
  suppliers: Supplier[];
  onRestock: (input: RestockProductInput) => Promise<void>;
  onClose: () => void;
}

export function RestockModal({
  open = true,
  language,
  product,
  suppliers,
  onRestock,
  onClose,
}: RestockModalProps) {
  const t = translations[language];
  const formId = useId();
  const { isSeller } = useSecurity();
  const isOwner = !isSeller;

  const todayStr = useMemo(() => toLocalDateString(), []);
  const quickDates = useMemo(
    () => [
      { key: '7d', label: t.dueDateInWeek, value: addDaysDateString(7) },
      { key: '14d', label: t.dueDateIn14Days, value: addDaysDateString(14) },
    ],
    [t.dueDateInWeek, t.dueDateIn14Days],
  );

  const [qty, setQty] = useState('10');
  const [unitPrice, setUnitPrice] = useState(
    product.buy_price != null ? String(product.buy_price) : String(product.sell_price),
  );
  const [updateBasePrice, setUpdateBasePrice] = useState(true);
  const [paymentMode, setPaymentMode] = useState<RestockPaymentMode>('cash');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [supplierId, setSupplierId] = useState<string>(
    product.supplier_id ?? suppliers[0]?.id ?? '',
  );
  const [dueDate, setDueDate] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const qtyNum = Number.parseFloat(qty.replace(',', '.'));
  const priceNum = Number.parseFloat(unitPrice.replace(',', '.'));
  const totalAmount =
    Number.isFinite(qtyNum) && qtyNum > 0 && Number.isFinite(priceNum) && priceNum >= 0
      ? Math.round(qtyNum * priceNum * 100) / 100
      : 0;

  const isCustomDueDateSelected =
    Boolean(dueDate) && !quickDates.some((qd) => qd.value === dueDate);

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
        unit_buy_price:
          Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : product.buy_price ?? 0,
        update_base_buy_price: isOwner && updateBasePrice,
        supplier_id: supplierId || product.supplier_id || null,
        payment_mode: paymentMode,
        payment_method: paymentMethod,
        due_date: paymentMode === 'supplier_debt' ? dueDate || null : null,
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
      title={t.restockModalTitle}
      closeLabel={t.close}
      footer={
        <button
          type="submit"
          form={formId}
          disabled={saving || !Number.isFinite(qtyNum) || qtyNum <= 0}
          className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-5 text-base font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--color-accent-hover)] active:scale-[0.98] disabled:opacity-45"
        >
          <Check className="h-5 w-5" aria-hidden="true" />
          <span>{saving ? t.saving : t.save}</span>
        </button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Product summary line */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/65 px-3.5 py-2.5">
          <span className="truncate text-sm font-bold text-[var(--text)]">{product.name}</span>
          <span className="shrink-0 text-xs font-semibold text-[var(--text-muted)] tabular-nums">
            {product.stock} {t.productUnits[product.unit]}
          </span>
        </div>

        {/* Qty & Unit Buy Price strictly aligned on one horizontal baseline */}
        <div className={`grid gap-3 items-end ${isOwner ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div>
            <label className="mb-1.5 block truncate text-xs font-semibold text-[var(--text-muted)]">
              {t.restockQtyShortLabel(t.productUnits[product.unit])}
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step={product.unit === 'kg' || product.unit === 'l' ? '0.1' : '1'}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              required
              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-sm font-bold tabular-nums text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
            />
          </div>

          {isOwner && (
            <div>
              <label className="mb-1.5 block truncate text-xs font-semibold text-[var(--text-muted)]">
                {t.restockUnitPriceShortLabel}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-sm font-bold tabular-nums text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
              />
            </div>
          )}
        </div>

        {isOwner && (
          <label className="flex cursor-pointer select-none items-center gap-2.5">
            <input
              type="checkbox"
              checked={updateBasePrice}
              onChange={(e) => setUpdateBasePrice(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--color-accent)]"
            />
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {t.restockUpdateBasePrice}
            </span>
          </label>
        )}

        {/* Supplier Picker (custom searchable iOS picker) */}
        {suppliers.length > 0 && (
          <SupplierPicker
            language={language}
            suppliers={suppliers}
            value={supplierId}
            onChange={(id) => {
              setSupplierId(id);
              setError(null);
            }}
            label={t.productSupplierLabel}
            required={paymentMode === 'supplier_debt'}
          />
        )}

        {/* Payment mode */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.restockPaymentModeLabel}
          </span>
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
                className={`min-h-11 w-full rounded-2xl border px-3.5 text-left text-xs font-bold transition-all active:scale-[0.99] ${
                  paymentMode === mode.id
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
                }`}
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
                className={`min-h-11 rounded-2xl border text-xs font-bold transition-all active:scale-[0.98] ${
                  paymentMethod === pm
                    ? 'border-transparent bg-[var(--success)] text-white shadow-sm'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
                }`}
              >
                {pm === 'cash' ? t.cashMethodCash : t.cashMethodQr}
              </button>
            ))}
          </div>
        )}

        {/* Due date chips when paying via supplier debt */}
        {paymentMode === 'supplier_debt' && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {t.supplierDueDateLabel}
              </span>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => {
                    haptics.light();
                    setDueDate('');
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]"
                >
                  <span>{formatDueDateLabel(dueDate, language)}</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              {quickDates.map((qd) => {
                const active = dueDate === qd.value;
                return (
                  <button
                    key={qd.key}
                    type="button"
                    onClick={() => {
                      haptics.selection();
                      setDueDate(active ? '' : qd.value);
                    }}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {qd.label}
                  </button>
                );
              })}
              <NativeDatePickerButton
                value={dueDate}
                min={todayStr}
                active={isCustomDueDateSelected}
                label={
                  isCustomDueDateSelected
                    ? formatDueDateLabel(dueDate, language)
                    : t.dueDatePickCustom
                }
                ariaLabel={t.dueDatePickCustom}
                onChange={(val) => {
                  haptics.light();
                  setDueDate(val);
                }}
              />
            </div>
          </div>
        )}

        {error && <p className="text-xs font-semibold text-[var(--danger-ink)]">{error}</p>}

        {isOwner && paymentMode !== 'stock_only' && totalAmount > 0 && (
          <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/65 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              {t.restockTotalLabel}
            </span>
            <span className="text-sm font-extrabold tabular-nums text-[var(--text)]">
              {formatSomoni(totalAmount, language)}
            </span>
          </div>
        )}
      </form>
    </ModalSheet>
  );
}
