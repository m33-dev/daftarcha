import { useTheme } from '../context/ThemeContext';
import { formatSomoni, translations } from '../i18n/translations';
import type { Language } from '../types';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

interface AnimatedAmountProps {
  value: number;
  language: Language;
  /** When true, prefixes '+' for positive and '−' for negative values */
  showSign?: boolean;
  /** Explicit prefix (e.g. '+' or '−') rendered before the absolute formatted amount */
  prefix?: string;
  /** Privacy mode: renders '•••• с.' immediately with zero digit rolling */
  masked?: boolean;
  className?: string;
}

/**
 * 60fps Slot-Roll Odometer for monetary values.
 * - Uses `tabular-nums` so digit widths never jump.
 * - Animates each 0-9 digit via `transform: translate3d(0, -digit*10%, 0)` over 380ms.
 * - Instantly renders static text when `masked` is true or `animationsEnabled` is false.
 */
export function AnimatedAmount({
  value,
  language,
  showSign = false,
  prefix,
  masked = false,
  className = '',
}: AnimatedAmountProps) {
  const { animationsEnabled } = useTheme();
  const t = translations[language];

  if (masked) {
    return <span className={`tabular-nums ${className}`}>{t.maskedAmount}</span>;
  }

  const formatted =
    prefix !== undefined
      ? `${prefix}${formatSomoni(Math.abs(value), language)}`
      : formatSomoni(value, language, showSign);

  if (!animationsEnabled) {
    return <span className={`tabular-nums ${className}`}>{formatted}</span>;
  }

  const chars = Array.from(formatted);
  // Key digits from the right (ones, tens, hundreds...) so adding/removing a leading digit
  // preserves smooth rolling for existing place values.
  const totalLen = chars.length;

  return (
    <span className={`inline-flex items-baseline tabular-nums ${className}`}>
      <span className="sr-only">{formatted}</span>
      {chars.map((ch, idx) => {
        const keyFromRight = totalLen - idx;
        if (ch >= '0' && ch <= '9') {
          const digit = ch.charCodeAt(0) - 48;
          return (
            <span
              key={`d-${keyFromRight}`}
              aria-hidden="true"
              className="inline-block h-[1.12em] overflow-hidden align-bottom leading-[1.12]"
            >
              <span
                className="flex flex-col will-change-transform transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `translate3d(0, -${digit * 10}%, 0)` }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1.12em] leading-[1.12]">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          );
        }
        return (
          <span key={`s-${keyFromRight}-${ch}`} aria-hidden="true" className="whitespace-pre">
            {ch}
          </span>
        );
      })}
    </span>
  );
}
