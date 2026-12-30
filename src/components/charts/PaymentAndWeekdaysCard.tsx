import { useState } from 'react';
import { Banknote, QrCode, Sparkles } from 'lucide-react';
import { formatSomoni, translations } from '../../i18n/translations';
import { triggerHapticSelection } from '../../lib/telegram';
import type { Language } from '../../types';
import type { WeekdayAverageSeries } from '../../utils/analytics';

interface PaymentAndWeekdaysCardProps {
  cashIncome: number;
  qrIncome: number;
  weekdaySeries: WeekdayAverageSeries;
  language: Language;
  privacyMode: boolean;
}

export function PaymentAndWeekdaysCard({
  cashIncome,
  qrIncome,
  weekdaySeries,
  language,
  privacyMode,
}: PaymentAndWeekdaysCardProps) {
  const t = translations[language];
  const [selectedDayIdx, setSelectedDayIdx] = useState<number | null>(null);

  const totalIncome = cashIncome + qrIncome;
  const cashPct = totalIncome > 0 ? Math.round((cashIncome / totalIncome) * 100) : 0;
  const qrPct = totalIncome > 0 ? Math.max(0, 100 - cashPct) : 0;

  const bestDay =
    weekdaySeries.bestIndex >= 0 ? weekdaySeries.days[weekdaySeries.bestIndex] : null;
  const activeDay =
    selectedDayIdx !== null ? weekdaySeries.days[selectedDayIdx] ?? null : null;

  return (
    <section className="app-card flex flex-col gap-4 rounded-3xl p-4">
      {/* Block 1: Cash vs QR horizontal progress bar */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--text)]">{t.chartPaymentMixTitle}</h2>
          <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
            {privacyMode ? t.maskedAmount : formatSomoni(totalIncome, language)}
          </span>
        </div>

        <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
          {totalIncome > 0 && (
            <div className="flex h-full w-full">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${privacyMode ? 50 : cashPct}%` }}
              />
              <div
                className="h-full bg-sky-500 transition-all duration-300"
                style={{ width: `${privacyMode ? 50 : qrPct}%` }}
              />
            </div>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <div className="inline-flex items-center gap-1.5">
            <Banknote className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span className="font-semibold text-[var(--text-muted)]">{t.cashMethodCash}</span>
            <span className="font-extrabold text-[var(--text)]">
              {privacyMode ? '••%' : `${cashPct}%`}
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              ({privacyMode ? t.maskedAmount : formatSomoni(cashIncome, language)})
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <QrCode className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span className="font-semibold text-[var(--text-muted)]">{t.cashMethodQr}</span>
            <span className="font-extrabold text-[var(--text)]">
              {privacyMode ? '••%' : `${qrPct}%`}
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              ({privacyMode ? t.maskedAmount : formatSomoni(qrIncome, language)})
            </span>
          </div>
        </div>
      </div>

      <div className="h-px w-full bg-[var(--border)]" />

      {/* Block 2: Best Days of Week (Mon-Sun average over 30 days) */}
      <div>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text)]">{t.chartBestDaysTitle}</h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              {activeDay
                ? `${activeDay.label}: ${privacyMode ? t.maskedAmount : formatSomoni(activeDay.avgIncome, language)}`
                : t.chartBestDaysSubtitle}
            </p>
          </div>
          {bestDay && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-accent)]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {t.chartBestDayBadge(bestDay.label)}
            </span>
          )}
        </div>

        <div
          className={`grid h-28 grid-cols-7 items-end gap-1.5 pt-3 transition-all duration-200 ${
            privacyMode ? 'blur-[5px] select-none' : ''
          }`}
        >
          {weekdaySeries.days.map((day) => {
            const isBest = day.orderIndex === weekdaySeries.bestIndex;
            const isSelected = selectedDayIdx === day.orderIndex;
            const ratio = weekdaySeries.maxAvg > 0 ? day.avgIncome / weekdaySeries.maxAvg : 0;
            const barPct = day.avgIncome > 0 ? Math.max(12, Math.round(ratio * 100)) : 6;

            return (
              <button
                key={day.orderIndex}
                type="button"
                onClick={() => {
                  triggerHapticSelection();
                  setSelectedDayIdx((prev) =>
                    prev === day.orderIndex ? null : day.orderIndex,
                  );
                }}
                aria-label={`${day.label}: ${formatSomoni(day.avgIncome, language)}`}
                className="flex h-full flex-col items-center justify-end gap-1.5 focus-visible:outline-2"
              >
                <div className="flex h-20 w-full items-end justify-center">
                  <div
                    className={`chart-bar-html-enter w-full max-w-[26px] rounded-t-lg transition-colors duration-200 ${
                      isBest
                        ? 'bg-[var(--color-accent)] shadow-sm'
                        : isSelected
                          ? 'bg-[var(--color-accent)]/70'
                          : 'bg-[var(--surface-subtle)] dark:bg-white/15'
                    }`}
                    style={{ height: `${barPct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] font-bold ${
                    isBest || isSelected
                      ? 'text-[var(--color-accent)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {day.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
