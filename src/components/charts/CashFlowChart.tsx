import { useMemo, useState } from 'react';
import { formatSomoni, translations } from '../../i18n/translations';
import { triggerHapticSelection } from '../../lib/telegram';
import type { Language } from '../../types';
import type { CashFlowSeries } from '../../utils/analytics';

interface CashFlowChartProps {
  series: CashFlowSeries;
  language: Language;
  privacyMode: boolean;
}

export function CashFlowChart({ series, language, privacyMode }: CashFlowChartProps) {
  const t = translations[language];
  const [showIncome, setShowIncome] = useState(true);
  const [showExpense, setShowExpense] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedBucket = useMemo(
    () => series.buckets.find((b) => b.id === selectedId) ?? null,
    [series.buckets, selectedId],
  );

  const maxVal = useMemo(() => {
    let m = 0;
    for (const b of series.buckets) {
      if (showIncome && b.income > m) m = b.income;
      if (showExpense && b.expense > m) m = b.expense;
    }
    if (showIncome && series.avgIncome > m) m = series.avgIncome;
    return m;
  }, [series.buckets, series.avgIncome, showIncome, showExpense]);

  const toggleIncome = () => {
    triggerHapticSelection();
    setShowIncome((prev) => (prev && !showExpense ? true : !prev));
  };

  const toggleExpense = () => {
    triggerHapticSelection();
    setShowExpense((prev) => (prev && !showIncome ? true : !prev));
  };

  const chartTop = 18;
  const chartBottom = 142;
  const chartHeight = chartBottom - chartTop;
  const plotLeft = 36;
  const plotRight = 346;
  const plotWidth = plotRight - plotLeft;

  const avgY =
    showIncome && maxVal > 0 && series.avgIncome > 0
      ? chartBottom - (series.avgIncome / maxVal) * chartHeight
      : null;

  return (
    <section className="app-card rounded-3xl p-4">
      {/* Header + Clickable Legend */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">{t.chartCashFlowTitle}</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            {selectedBucket ? selectedBucket.tooltipLabel : t.chartTapHint}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={toggleIncome}
            aria-pressed={showIncome}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-all active:scale-95 ${
              showIncome
                ? 'border-emerald-500/35 bg-[var(--success-soft)] text-[var(--success-ink)]'
                : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] opacity-55'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[var(--success)]" aria-hidden="true" />
            {t.cashIncomeLabel}
          </button>
          <button
            type="button"
            onClick={toggleExpense}
            aria-pressed={showExpense}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-all active:scale-95 ${
              showExpense
                ? 'border-red-500/35 bg-[var(--danger-soft)] text-[var(--danger-ink)]'
                : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] opacity-55'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[var(--danger)]" aria-hidden="true" />
            {t.cashExpenseLabel}
          </button>
        </div>
      </div>

      {/* Interactive Tooltip Banner (always fits cleanly within card bounds) */}
      {selectedBucket && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-2xl bg-[var(--surface-subtle)] px-3 py-2 text-[11px] font-semibold tabular-nums">
          <span className="font-bold text-[var(--text)]">{selectedBucket.tooltipLabel}</span>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[var(--success-ink)]">
              +{privacyMode ? t.maskedAmount : formatSomoni(selectedBucket.income, language)}
            </span>
            <span className="text-[var(--danger-ink)]">
              −{privacyMode ? t.maskedAmount : formatSomoni(selectedBucket.expense, language)}
            </span>
            <span
              className={`font-extrabold ${
                selectedBucket.net >= 0 ? 'text-[var(--color-accent)]' : 'text-[var(--danger-ink)]'
              }`}
            >
              {t.chartNetShort}:{' '}
              {privacyMode
                ? t.maskedAmount
                : formatSomoni(selectedBucket.net, language, true)}
            </span>
          </div>
        </div>
      )}

      {maxVal <= 0 ? (
        <div className="py-8 text-center text-xs text-[var(--text-muted)]">
          {t.reportsChartNoData}
        </div>
      ) : (
        <div className="w-full">
          <svg
            viewBox="0 0 354 182"
            role="img"
            aria-label={t.chartCashFlowTitle}
            className={`h-48 w-full overflow-visible transition-all duration-200 ${
              privacyMode ? 'blur-[6px] select-none' : ''
            }`}
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = chartBottom - ratio * chartHeight;
              const labelVal = Math.round(maxVal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={plotLeft}
                    x2={plotRight}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.1"
                    strokeDasharray={ratio === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={plotLeft - 4}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--text-muted)"
                    fontSize="9.5"
                  >
                    {labelVal >= 1000
                      ? `${(labelVal / 1000).toFixed(1).replace('.0', '')}k`
                      : labelVal}
                  </text>
                </g>
              );
            })}

            {/* Bars per bucket */}
            {series.buckets.map((bucket, idx) => {
              const count = series.buckets.length;
              const slotW = plotWidth / count;
              const slotX = plotLeft + idx * slotW;
              const isSelected = selectedBucket?.id === bucket.id;
              const bothVisible = showIncome && showExpense;
              const barW = bothVisible ? Math.min(15, Math.max(10, slotW * 0.28)) : Math.min(24, slotW * 0.44);
              const gap = bothVisible ? 3 : 0;
              const totalBarsW = bothVisible ? barW * 2 + gap : barW;
              const startX = slotX + (slotW - totalBarsW) / 2;
              const centerX = slotX + slotW / 2;

              const incH =
                showIncome && bucket.income > 0
                  ? Math.max(4, (bucket.income / maxVal) * chartHeight)
                  : 0;
              const expH =
                showExpense && bucket.expense > 0
                  ? Math.max(4, (bucket.expense / maxVal) * chartHeight)
                  : 0;

              return (
                <g
                  key={bucket.id}
                  onClick={() => {
                    triggerHapticSelection();
                    setSelectedId((prev) => (prev === bucket.id ? null : bucket.id));
                  }}
                  onMouseEnter={() => setSelectedId(bucket.id)}
                  className="cursor-pointer"
                >
                  {/* Tap/hover hit area & highlight column */}
                  <rect
                    x={slotX + 2}
                    y={chartTop - 4}
                    width={slotW - 4}
                    height={chartHeight + 38}
                    rx="8"
                    fill="var(--color-accent)"
                    fillOpacity={isSelected ? 0.1 : 0}
                  />

                  {showIncome && (
                    <rect
                      x={startX}
                      y={chartBottom - incH}
                      width={barW}
                      height={incH}
                      rx="4"
                      fill="var(--success)"
                      fillOpacity={selectedBucket && !isSelected ? 0.45 : 1}
                      className="chart-bar-enter"
                    />
                  )}

                  {showExpense && (
                    <rect
                      x={showIncome ? startX + barW + gap : startX}
                      y={chartBottom - expH}
                      width={barW}
                      height={expH}
                      rx="4"
                      fill="var(--danger)"
                      fillOpacity={selectedBucket && !isSelected ? 0.45 : 1}
                      className="chart-bar-enter"
                    />
                  )}

                  <text
                    x={centerX}
                    y={chartBottom + 16}
                    textAnchor="middle"
                    fill={isSelected ? 'var(--color-accent)' : 'var(--text-muted)'}
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '600'}
                  >
                    {bucket.shortLabel}
                  </text>
                  {bucket.subLabel && (
                    <text
                      x={centerX}
                      y={chartBottom + 29}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="9"
                      opacity="0.75"
                    >
                      {bucket.subLabel}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Dashed Average Income Line */}
            {avgY !== null && (
              <g pointerEvents="none">
                <line
                  x1={plotLeft}
                  x2={plotRight}
                  y1={avgY}
                  y2={avgY}
                  stroke="var(--color-accent)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  strokeOpacity="0.85"
                />
                <rect
                  x={plotRight - 102}
                  y={Math.max(2, avgY - 15)}
                  width="102"
                  height="15"
                  rx="7.5"
                  fill="var(--surface)"
                  stroke="var(--color-accent)"
                  strokeOpacity="0.4"
                />
                <text
                  x={plotRight - 51}
                  y={Math.max(12, avgY - 4.5)}
                  textAnchor="middle"
                  fill="var(--color-accent)"
                  fontSize="8.5"
                  fontWeight="700"
                >
                  {t.chartAvgIncome(
                    privacyMode ? '•••' : formatSomoni(Math.round(series.avgIncome), language),
                  )}
                </text>
              </g>
            )}
          </svg>
        </div>
      )}
    </section>
  );
}
