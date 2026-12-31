import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Package, Percent, Plus, Search, Trash2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { formatSomoni, translations } from '../i18n/translations';
import type { Language, LineItem, Product } from '../types';
import { haptics } from '../utils/haptics';

export type DiscountMode = 'percent' | 'amount' | 'custom';

export interface LineItemsResult {
  items: LineItem[];
  subtotal: number;
  discountAmount: number;
  discountPercent: number | null;
  total: number;
  costTotal: number | null;
  autoComment: string;
}

interface LineItemsPickerProps {
  language: Language;
  products: Product[];
  value: LineItem[];
  discountAmount: number;
  discountPercent: number | null;
  onChange: (result: LineItemsResult) => void;
  defaultExpanded?: boolean;
}

function formatQty(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : Number(qty.toFixed(3)).toString();
}

export function computeLineItemsResult(
  items: LineItem[],
  discountAmountRaw: number,
  discountPercentRaw: number | null,
  language: Language
): LineItemsResult {
  const t = translations[language];
  const subtotal = Math.round(
    items.reduce((sum, item) => sum + item.qty * item.unit_price, 0) * 100
  ) / 100;
  const clampedDiscount = Math.max(0, Math.min(subtotal, Math.round(discountAmountRaw * 100) / 100));
  const total = Math.max(0, Math.round((subtotal - clampedDiscount) * 100) / 100);

  let hasBuyPrice = false;
  let costSum = 0;
  for (const item of items) {
    if (typeof item.buy_price === 'number' && Number.isFinite(item.buy_price)) {
      hasBuyPrice = true;
      costSum += item.qty * item.buy_price;
    }
  }
  const costTotal = hasBuyPrice ? Math.round(costSum * 100) / 100 : null;

  const autoComment = items
    .map((i) => `${i.name} × ${formatQty(i.qty)} ${t.productUnits[i.unit]}`)
    .join(', ');

  return {
    items,
    subtotal,
    discountAmount: clampedDiscount,
    discountPercent: discountPercentRaw,
    total,
    costTotal,
    autoComment,
  };
}

export function LineItemsPicker({
  language,
  products,
  value,
  discountAmount,
  discountPercent,
  onChange,
  defaultExpanded = false,
}: LineItemsPickerProps) {
  const t = translations[language];
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const [expanded, setExpanded] = useState(defaultExpanded || value.length > 0);
  const [query, setQuery] = useState('');
  const [discountMode, setDiscountMode] = useState<DiscountMode>(
    discountPercent ? 'percent' : discountAmount > 0 ? 'amount' : 'percent'
  );
  const [discountInput, setDiscountInput] = useState<string>(
    discountPercent ? String(discountPercent) : discountAmount > 0 ? String(discountAmount) : ''
  );

  const subtotal = useMemo(
    () => Math.round(value.reduce((s, i) => s + i.qty * i.unit_price, 0) * 100) / 100,
    [value]
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? products.filter((p) => p.name.toLowerCase().includes(q))
      : products;
    return list.slice(0, 12);
  }, [products, query]);

  const emitWithDiscount = (
    nextItems: LineItem[],
    mode: DiscountMode,
    rawInput: string
  ) => {
    const nextSub =
      Math.round(nextItems.reduce((s, i) => s + i.qty * i.unit_price, 0) * 100) / 100;
    const parsed = Number.parseFloat(rawInput.replace(',', '.'));
    let nextDiscAmt = 0;
    let nextDiscPct: number | null = null;

    if (Number.isFinite(parsed) && parsed > 0 && nextSub > 0) {
      if (mode === 'percent') {
        const pct = Math.min(100, Math.max(0, parsed));
        nextDiscPct = Math.round(pct * 100) / 100;
        nextDiscAmt = Math.round(((nextSub * pct) / 100) * 100) / 100;
      } else if (mode === 'amount') {
        nextDiscAmt = Math.min(nextSub, parsed);
        nextDiscPct = nextSub > 0 ? Math.round((nextDiscAmt / nextSub) * 10000) / 100 : null;
      } else {
        // custom final total
        const customTotal = Math.max(0, Math.min(nextSub, parsed));
        nextDiscAmt = Math.round((nextSub - customTotal) * 100) / 100;
        nextDiscPct = nextSub > 0 ? Math.round((nextDiscAmt / nextSub) * 10000) / 100 : null;
      }
    }

    onChange(computeLineItemsResult(nextItems, nextDiscAmt, nextDiscPct, language));
  };

  const handleAddProduct = (product: Product) => {
    haptics.light();
    const existing = value.find((i) => i.product_id === product.id);
    const step = product.unit === 'kg' || product.unit === 'l' ? 1 : 1;
    let nextItems: LineItem[];
    if (existing) {
      nextItems = value.map((i) =>
        i.product_id === product.id ? { ...i, qty: Math.round((i.qty + step) * 1000) / 1000 } : i
      );
    } else {
      nextItems = [
        ...value,
        {
          product_id: product.id,
          name: product.name,
          unit: product.unit,
          qty: 1,
          base_price: product.sell_price,
          unit_price: product.sell_price,
          buy_price: product.buy_price,
        },
      ];
    }
    emitWithDiscount(nextItems, discountMode, discountInput);
  };

  const handleUpdateQty = (idx: number, nextQty: number) => {
    if (nextQty <= 0) {
      haptics.light();
      const nextItems = value.filter((_, i) => i !== idx);
      emitWithDiscount(nextItems, discountMode, discountInput);
      return;
    }
    const nextItems = value.map((item, i) =>
      i === idx ? { ...item, qty: Math.round(nextQty * 1000) / 1000 } : item
    );
    emitWithDiscount(nextItems, discountMode, discountInput);
  };

  const handleUpdateUnitPrice = (idx: number, raw: string) => {
    const parsed = Number.parseFloat(raw.replace(',', '.'));
    const nextPrice = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    const nextItems = value.map((item, i) =>
      i === idx ? { ...item, unit_price: nextPrice } : item
    );
    emitWithDiscount(nextItems, discountMode, discountInput);
  };

  const handleQuickPct = (pct: number) => {
    haptics.selection();
    setDiscountMode('percent');
    const str = pct === 0 ? '' : String(pct);
    setDiscountInput(str);
    emitWithDiscount(value, 'percent', str);
  };

  const handleModeChange = (mode: DiscountMode) => {
    haptics.selection();
    setDiscountMode(mode);
    setDiscountInput('');
    emitWithDiscount(value, mode, '');
  };

  const handleDiscountInput = (raw: string) => {
    setDiscountInput(raw);
    emitWithDiscount(value, discountMode, raw);
  };

  if (products.length === 0) return null;

  const finalTotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);

  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-colors ${
        isDark ? 'bg-zinc-900/70 border-zinc-800' : 'bg-zinc-50 border-zinc-200/80'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          haptics.light();
          setExpanded((v) => !v);
        }}
        className="w-full flex items-center justify-between px-3.5 py-2.5 text-left active:opacity-75"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Package className="w-4 h-4 shrink-0" style={{ color: 'var(--color-accent)' }} />
          <span className={`text-sm font-semibold truncate ${isDark ? 'text-zinc-100' : 'text-zinc-800'}`}>
            {t.lineItemsAddToggle}
          </span>
          {value.length > 0 && (
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white shrink-0"
              style={{ backgroundColor: 'var(--color-accent)' }}
            >
              {value.length}
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className={`px-3 pb-3 space-y-2.5 border-t ${isDark ? 'border-zinc-800' : 'border-zinc-200/70'}`}>
          {/* Search input */}
          <div className="relative pt-2.5">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-[1.15rem]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.lineItemsSearchPlaceholder}
              className={`w-full pl-9 pr-3 py-2 rounded-xl text-sm outline-none border ${
                isDark
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500'
                  : 'bg-white border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
              }`}
            />
          </div>

          {/* Product quick-add pills */}
          <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-0.5">
            {filteredProducts.map((p) => {
              const selected = value.find((i) => i.product_id === p.id);
              const isLow = p.stock <= p.min_stock;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleAddProduct(p)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-transform active:scale-[0.97] ${
                    selected
                      ? 'border-transparent text-white shadow-sm'
                      : isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:border-zinc-700'
                        : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-300'
                  }`}
                  style={selected ? { backgroundColor: 'var(--color-accent)' } : undefined}
                >
                  <span className="truncate max-w-[130px]">{p.name}</span>
                  <span className={`tabular-nums ${selected ? 'text-white/85' : 'text-zinc-400'}`}>
                    {p.sell_price} {t.currencyShort}
                  </span>
                  {isLow && !selected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Selected line items with qty & flexible unit price */}
          {value.length > 0 && (
            <div className="space-y-2 pt-1">
              {value.map((item, idx) => {
                const lineTotal = Math.round(item.qty * item.unit_price * 100) / 100;
                const priceChanged = item.unit_price !== item.base_price;
                return (
                  <div
                    key={`${item.product_id || item.name}-${idx}`}
                    className={`rounded-xl p-2.5 border ${
                      isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-white border-zinc-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold truncate ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                          {item.name}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          {formatQty(item.qty)} {t.productUnits[item.unit]} × {item.unit_price} {t.currencyShort} ={' '}
                          <span className={`font-semibold tabular-nums ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                            {formatSomoni(lineTotal, language)}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(idx, 0)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 active:scale-95"
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {/* Qty controls */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            haptics.light();
                            handleUpdateQty(idx, item.qty - 1);
                          }}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center active:scale-95 ${
                            isDark ? 'bg-zinc-800 text-zinc-200' : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          inputMode="decimal"
                          step={item.unit === 'kg' || item.unit === 'l' ? '0.1' : '1'}
                          min="0.01"
                          value={item.qty}
                          onChange={(e) => {
                            const v = Number.parseFloat(e.target.value);
                            if (Number.isFinite(v) && v > 0) handleUpdateQty(idx, v);
                          }}
                          className={`w-14 text-center py-1 rounded-lg text-xs font-bold tabular-nums border outline-none ${
                            isDark
                              ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            haptics.light();
                            handleUpdateQty(idx, item.qty + 1);
                          }}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center active:scale-95 ${
                            isDark ? 'bg-zinc-800 text-zinc-200' : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] text-zinc-400 ml-0.5">{t.productUnits[item.unit]}</span>
                      </div>

                      {/* Editable unit price */}
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-zinc-400">{t.lineItemsPricePerUnit}:</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          value={item.unit_price}
                          onChange={(e) => handleUpdateUnitPrice(idx, e.target.value)}
                          className={`w-16 text-right px-2 py-1 rounded-lg text-xs font-bold tabular-nums border outline-none ${
                            priceChanged
                              ? isDark
                                ? 'bg-amber-950/40 border-amber-700 text-amber-300'
                                : 'bg-amber-50 border-amber-300 text-amber-800'
                              : isDark
                                ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                                : 'bg-zinc-50 border-zinc-200 text-zinc-900'
                          }`}
                        />
                        <span className="text-[11px] text-zinc-400">{t.currencyShort}</span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Flexible Discount Panel */}
              <div
                className={`rounded-xl p-2.5 border space-y-2 ${
                  isDark ? 'bg-zinc-950/80 border-zinc-800' : 'bg-white border-zinc-200/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                    <Percent className="w-3.5 h-3.5" />
                    {t.lineItemsDiscountLabel}
                  </span>
                  <div className="flex gap-1">
                    {(['percent', 'amount', 'custom'] as DiscountMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleModeChange(mode)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-colors ${
                          discountMode === mode
                            ? 'text-white'
                            : isDark
                              ? 'bg-zinc-800 text-zinc-400'
                              : 'bg-zinc-100 text-zinc-600'
                        }`}
                        style={discountMode === mode ? { backgroundColor: 'var(--color-accent)' } : undefined}
                      >
                        {mode === 'percent'
                          ? t.lineItemsDiscountModePct
                          : mode === 'amount'
                            ? t.lineItemsDiscountModeSum
                            : t.lineItemsDiscountModeCustom}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {discountMode === 'percent' && (
                    <div className="flex gap-1">
                      {[5, 10, 15].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleQuickPct(pct)}
                          className={`px-2 py-1.5 rounded-lg text-xs font-bold tabular-nums active:scale-95 ${
                            discountPercent === pct
                              ? 'bg-emerald-500 text-white'
                              : isDark
                                ? 'bg-zinc-800 text-zinc-300'
                                : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          −{pct}%
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={discountInput}
                    onChange={(e) => handleDiscountInput(e.target.value)}
                    placeholder={
                      discountMode === 'percent'
                        ? '0%'
                        : discountMode === 'amount'
                          ? '0'
                          : t.lineItemsCustomTotalPlaceholder
                    }
                    className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-xs font-semibold tabular-nums border outline-none ${
                      isDark
                        ? 'bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500'
                        : 'bg-zinc-50 border-zinc-200 text-zinc-900 placeholder:text-zinc-400'
                    }`}
                  />
                  {discountAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleQuickPct(0)}
                      className="text-[11px] font-semibold text-rose-500 px-1.5 py-1"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Subtotal / Discount / Total summary */}
                <div className="pt-1 border-t border-zinc-200/60 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <div className="text-zinc-500 dark:text-zinc-400">
                    {discountAmount > 0 ? (
                      <>
                        <span>{t.lineItemsSubtotal}: {formatSomoni(subtotal, language)}</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold ml-1.5">
                          −{formatSomoni(discountAmount, language)}
                        </span>
                      </>
                    ) : (
                      <span>{t.lineItemsSelectedCount(value.length)}</span>
                    )}
                  </div>
                  <div className={`font-bold tabular-nums ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                    {t.lineItemsTotal}: {formatSomoni(finalTotal, language)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
