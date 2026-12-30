import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Minus } from 'lucide-react';
import { formatSomoni, translations } from '../../i18n/translations';
import { triggerHapticSelection } from '../../lib/telegram';
import type { Language } from '../../types';
import type { DebtFlowSeries } from '../../utils/analytics';

interface DebtFlowChartProps {
  series: DebtFlowSeries;
  language: Language;
  privacyMode: boolean;
}

export function DebtFlowChart({ series, language, privacyMode }: DebtFlowChartProps) {
  const t = translations[language];
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedBucket = useMemo(
    () => series.buckets.find((b) => b.id === selectedId) ?? null,
    [series.buckets, selectedId],
  );

  const chartTop = 14;
  const chartBottom = 132;
  const chartHeight = chartBottom - chartTop;
  const plotLeft = 36;
  const plotRight = 346;
  const plotWidth = plotRight - plotLeft;

  return (
    <section className="app-card rounded-3xl p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">{t.chartDebtFlowTitle}</h2>
          <p className="text-[11px] text-[var(--text-muted)]">
            {selectedBucket ? selectedBucket.tooltipLabel : t.chartTapHint}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-orange-500" aria-hidden="true" />
            {t.chartDebtIssued}
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--success-ink)]">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
            {t.chartDebtReturned}
          </span>
        </div>
      </div>

      {/* Tap Tooltip Banner */}
      {selectedBucket && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-2xl bg-[var(--surface-subtle)] px-3 py-2 text-[11px] font-semibold tabular-nums">
          <span className="font-bold text-[var(--text)]">{selectedBucket.tooltipLabel}</span>
          <div className="flex items-center gap-3">
            <span className="text-amber-600 dark:text-amber-400">
              {t.chartDebtIssued}:{' '}
              {privacyMode ? t.maskedAmount : formatSomoni(selectedBucket.issued, language)}
            </span>
            <span className="text-[var(--success-ink)]">
              {t.chartDebtReturned}:{' '}
              {privacyMode ? t.maskedAmount : formatSomoni(selectedBucket.returned, language)}
            </span>
          </div>
        </div>
      )}

      {series.maxVal <= 0 ? (
        <div className="py-6 text-center text-xs text-[var(--text-muted)]">
          {t.chartDebtNoData}
        </div>
      ) : (
        <div className="w-full">
          <svg
            viewBox="0 0 354 170"
            role="img"
            aria-label={t.chartDebtFlowTitle}
            className={`h-44 w-full overflow-visible transition-all duration-200 ${
              privacyMode ? 'blur-[6px] select-none' : ''
            }`}
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = chartBottom - ratio * chartHeight;
              const labelVal = Math.round(series.maxVal * ratio);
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

            {series.buckets.map((bucket, idx) => {
              const count = series.buckets.length;
              const slotW = plotWidth / count;
              const slotX = plotLeft + idx * slotW;
              const isSelected = selectedBucket?.id === bucket.id;
              const barW = Math.min(15, Math.max(10, slotW * 0.28));
              const gap = 3;
              const startX = slotX + (slotW - (barW * 2 + gap)) / 2;
              const centerX = slotX + slotW / 2;

              const issuedH =
                bucket.issued > 0 ? Math.max(4, (bucket.issued / series.maxVal) * chartHeight) : 0;
              const returnedH =
                bucket.returned > 0
                  ? Math.max(4, (bucket.returned / series.maxVal) * chartHeight)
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
                  <rect
                    x={slotX + 2}
                    y={chartTop - 4}
                    width={slotW - 4}
                    height={chartHeight + 36}
                    rx="8"
                    fill="var(--color-accent)"
                    fillOpacity={isSelected ? 0.1 : 0}
                  />
                  <rect
                    x={startX}
                    y={chartBottom - issuedH}
                    width={barW}
                    height={issuedH}
                    rx="4"
                    fill="#f97316"
                    fillOpacity={selectedBucket && !isSelected ? 0.45 : 1}
                    className="chart-bar-enter"
                  />
                  <rect
                    x={startX + barW + gap}
                    y={chartBottom - returnedH}
                    width={barW}
                    height={returnedH}
                    rx="4"
                    fill="#10b981"
                    fillOpacity={selectedBucket && !isSelected ? 0.45 : 1}
                    className="chart-bar-enter"
                  />
                  <text
                    x={centerX}
                    y={chartBottom + 15}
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
                      y={chartBottom + 28}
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
          </svg>
        </div>
      )}

      {/* 1-Line Insight */}
      {series.maxVal > 0 && (
        <div
          className={`mt-2.5 flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold tabular-nums ${
            series.netDelta > 0
              ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
              : series.netDelta < 0
                ? 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]'
          }`}
        >
          {series.netDelta > 0 ? (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : series.netDelta < 0 ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Minus className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {series.netDelta > 0
              ? t.chartDebtGrowing(
                  privacyMode ? t.maskedAmount : formatSomoni(series.netDelta, language),
                )
              : series.netDelta < 0
                ? t.chartDebtShrinking(
                    privacyMode
                      ? t.maskedAmount
                      : formatSomoni(Math.abs(series.netDelta), language),
                  )
                : t.chartDebtBalanced}
          </span>
        </div>
      )}
    </section>
  );
}
