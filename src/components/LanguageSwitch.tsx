import { triggerHapticImpact } from '../lib/telegram';
import { translations } from '../i18n/translations';
import type { Language } from '../types';

interface LanguageSwitchProps {
  value: Language;
  onChange: (lang: Language) => void;
  ariaLabel: string;
}

export function LanguageSwitch({ value, onChange, ariaLabel }: LanguageSwitchProps) {
  const options: Array<{ code: Language; label: string }> = [
    { code: 'tg', label: translations.tg.langLabelTg },
    { code: 'ru', label: translations.ru.langLabelRu },
  ];

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
    >
      {options.map((opt) => {
        const active = value === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              if (!active) {
                triggerHapticImpact('light');
                onChange(opt.code);
              }
            }}
            className={`min-h-12 rounded-xl px-4 text-sm font-bold transition-all active:scale-[0.98] ${
              active
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-sm ring-1 ring-[var(--border)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
