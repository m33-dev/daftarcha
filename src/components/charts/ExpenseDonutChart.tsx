import { useMemo, useState } from 'react';
import { formatSomoni, translations } from '../../i18n/translations';
import { triggerHapticSelection } from '../../lib/telegram';
import type { CashCategory, Language } from '../../types';
import type { ExpenseBreakdown } from '../../utils/analytics';

interface ExpenseDonutChartProps {
  breakdown: ExpenseBreakdown;
  language: Language;
  privacyMode: boolean;
}

export function ExpenseDonutChart({
  breakdown,
  language,
  privacyMode,
}: ExpenseDonutChartProps) {
  const t = translations[language];
  const [selectedCat, setSelectedCat] = useState<CashCategory | null>(null);

  const activeSegment = useMemo(
    () => breakdown.segments.find((s) => s.category === selectedCat) ?? null,
    [breakdown.segments, selectedCat],
  );

  const radius = 50;
  const circumference = 2 * Math.PI * radius;

  const arcs = useMemo(() => {
    if (breakdown.total <= 0) return [];
    let offset = 0;
    return breakdown.segments.map((seg) => {
      const fraction = seg.amount / breakdown.total;
      const rawLen = fraction * circumference;
      // Leave tiny visual gap between slices when multiple categories exist
      const gap = breakdown.segments.length > 1 ? 2.5 : 0;
      const dashLen = Math.max(2, rawLen - gap);
      const dashOffset = -offset;
      offset += rawLen;
      return {
        ...seg,
        dashLen,
        dashOffset,
      };
    });
  }, [breakdown, circumference]);

  const handleSelect = (cat: CashCategory) => {
    triggerHapticSelection();
    setSelectedCat((prev) => (prev === cat ? null : cat));
  };

  return (
    <section className="app-card rounded-3xl p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--text)]">{t.chartExpenseDonutTitle}</h2>
        <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
          {privacyMode ? t.maskedAmount : formatSomoni(breakdown.total, language)}
        </span>
      </div>

      {breakdown.total <= 0 ? (
        <div className="py-6 text-center text-xs text-[var(--text-muted)]">
          {t.chartExpenseDonutEmpty}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          {/* Pure SVG Donut */}
          <div className="relative h-40 w-40 shrink-0">
            <svg
              viewBox="0 0 140 140"
              role="img"
              aria-label={t.chartExpenseDonutTitle}
              className="h-full w-full -rotate-90"
            >
              {/* Track */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="var(--surface-subtle)"
                strokeWidth="16"
              />
              {arcs.map((arc) => {
                const isSelected = activeSegment?.category === arc.category;
                const dimmed = activeSegment !== null && !isSelected;
                return (
                  <circle
                    key={arc.category}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={isSelected ? 19 : 16}
                    strokeDasharray={`${arc.dashLen} ${circumference}`}
                    strokeDashoffset={arc.dashOffset}
                    strokeLinecap="butt"
                    opacity={dimmed ? 0.32 : 1}
                    onClick={() => handleSelect(arc.category)}
                    className="cursor-pointer transition-[stroke-dashoffset,stroke-width,opacity] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                );
              })}
            </svg>

            {/* Center Label */}
            <button
              type="button"
              onClick={() => setSelectedCat(null)}
              className="absolute inset-6 flex flex-col items-center justify-center rounded-full text-center"
            >
              <span className="max-w-[78px] truncate text-[10px] font-semibold text-[var(--text-muted)]">
                {activeSegment
                  ? t.cashCategories[activeSegment.category]
                  : t.chartAllExpenses}
              </span>
              <span className="mt-0.5 text-sm font-extrabold text-[var(--text)] tabular-nums">
                {privacyMode
                  ? t.maskedAmount
                  : formatSomoni(activeSegment ? activeSegment.amount : breakdown.total, language)}
              </span>
              {activeSegment && !privacyMode && (
                <span className="text-[10px] font-bold text-[var(--color-accent)] tabular-nums">
                  {activeSegment.percent}%
                </span>
              )}
            </button>
          </div>

          {/* Interactive Legend */}
          <div className="grid w-full flex-1 grid-cols-1 gap-1.5">
            {breakdown.segments.map((seg) => {
              const isSelected = activeSegment?.category === seg.category;
              return (
                <button
                  key={seg.category}
                  type="button"
                  onClick={() => handleSelect(seg.category)}
                  aria-pressed={isSelected}
                  className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition-all active:scale-[0.99] ${
                    isSelected
                      ? 'bg-[var(--surface-subtle)] ring-1 ring-[var(--color-accent)]/50'
                      : 'hover:bg-[var(--surface-subtle)]/60'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-[var(--text)]">
                      {t.cashCategories[seg.category]}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs tabular-nums">
                    <span className="font-bold text-[var(--text)]">
                      {privacyMode ? t.maskedAmount : formatSomoni(seg.amount, language)}
                    </span>
                    <span className="w-8 text-right text-[11px] font-semibold text-[var(--text-muted)]">
                      {privacyMode ? '••%' : `${seg.percent}%`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
