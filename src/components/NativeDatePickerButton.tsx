import { Calendar, Check } from 'lucide-react';
import { triggerHapticImpact } from '../lib/telegram';

interface NativeDatePickerButtonProps {
  value: string;
  label: string;
  ariaLabel?: string;
  active?: boolean;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  onChange: (nextDate: string) => void;
}

/**
 * Cross-browser native date picker button.
 * Stretches a transparent <input type="date"> directly over the visual pill
 * and triggers showPicker() when supported (Chrome/Edge/Safari/Telegram WebView).
 * Never relies on display:none + .click().
 */
export function NativeDatePickerButton({
  value,
  label,
  ariaLabel,
  active = false,
  min,
  max,
  disabled = false,
  className = '',
  onChange,
}: NativeDatePickerButtonProps) {
  return (
    <div
      className={`relative inline-flex min-h-10 shrink-0 items-center gap-1.5 overflow-hidden rounded-full border px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
        active
          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-subtle)]'
      } ${disabled ? 'pointer-events-none opacity-50' : ''} ${className}`}
    >
      {active ? (
        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span className="whitespace-nowrap">{label}</span>
      <input
        type="date"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        onClick={(e) => {
          triggerHapticImpact('light');
          try {
            const input = e.currentTarget as HTMLInputElement & { showPicker?: () => void };
            input.showPicker?.();
          } catch {
            // Native click opens picker on Safari/iOS/Android WebView
          }
        }}
        onChange={(e) => {
          triggerHapticImpact('light');
          onChange(e.target.value);
        }}
        className="native-date-overlay absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}
