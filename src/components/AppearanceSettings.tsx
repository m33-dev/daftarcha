import {
  BarChart3,
  Check,
  MonitorSmartphone,
  Moon,
  Palette,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Sun,
  Type,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  useTheme,
  type FontScale,
  type ThemeMode,
} from '../context/ThemeContext';
import { formatSomoni, translations } from '../i18n/translations';
import type { Language } from '../types';
import { haptics } from '../utils/haptics';

interface AppearanceSettingsProps {
  language: Language;
  shopName: string;
}

export function AppearanceSettings({ language, shopName }: AppearanceSettingsProps) {
  const t = translations[language];
  const {
    mode,
    accent,
    fontScale,
    animationsEnabled,
    hapticsEnabled,
    systemTheme,
    setMode,
    setAccent,
    setFontScale,
    setAnimationsEnabled,
    setHapticsEnabled,
  } = useTheme();

  const themeOptions: Array<{ id: ThemeMode; label: string; Icon: typeof Sun }> = [
    { id: 'light', label: t.settingsThemeLight, Icon: Sun },
    { id: 'dark', label: t.settingsThemeDark, Icon: Moon },
    { id: 'auto', label: t.settingsThemeAuto, Icon: MonitorSmartphone },
  ];

  const themeIndex = Math.max(
    0,
    themeOptions.findIndex((o) => o.id === mode),
  );

  const fontOptions: Array<{ id: FontScale; label: string; previewClass: string }> = [
    { id: 'normal', label: t.settingsFontNormal, previewClass: 'text-xs' },
    { id: 'large', label: t.settingsFontLarge, previewClass: 'text-sm' },
    { id: 'xlarge', label: t.settingsFontXLarge, previewClass: 'text-base' },
  ];

  const systemStateLabel =
    systemTheme === 'dark' ? t.settingsThemeDark : t.settingsThemeLight;

  return (
    <section className="app-card rounded-3xl p-5">
      {/* Header */}
      <div className="mb-4 flex items-center gap-2.5">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          <Palette className="h-4.5 w-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[var(--text)]">
            {t.settingsAppearanceSection}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">{t.settingsAppearanceHint}</p>
        </div>
      </div>

      {/* Live Preview Mini-Card */}
      <div className="mb-5 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          <span>{t.settingsPreviewLabel}</span>
          <span className="max-w-[140px] truncate font-medium normal-case">{shopName}</span>
        </div>

        {/* Mini KPI + Sample Row */}
        <div className="hero-kpi mb-2.5 flex items-center justify-between rounded-2xl px-3.5 py-2.5">
          <div>
            <p className="text-[10px] font-medium text-white/80">{t.kpiTotalDebtLabel}</p>
            <p className="text-base font-extrabold tabular-nums">
              {formatSomoni(2320, language)}
            </p>
          </div>
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold text-white">
            + {t.settingsPreviewSampleAction}
          </span>
        </div>

        <div className="mb-2.5 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[var(--text)]">
              {t.settingsPreviewSampleName}
            </p>
            <p className="text-[10px] text-[var(--text-muted)]">+992 90 123-45-67</p>
          </div>
          <span className="shrink-0 text-xs font-extrabold text-[var(--danger-ink)] tabular-nums">
            {formatSomoni(485, language)}
          </span>
        </div>

        {/* Mini Floating Liquid Glass Dock Preview */}
        <div className="mx-2 rounded-full border border-black/10 bg-white/75 p-1 shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-zinc-900/75">
          <div className="grid grid-cols-4 gap-1">
            {[
              { Icon: Users, active: true },
              { Icon: Wallet, active: false },
              { Icon: ShoppingBag, active: false },
              { Icon: BarChart3, active: false },
            ].map(({ Icon, active }, idx) => (
              <div
                key={idx}
                className={`flex h-7 items-center justify-center rounded-full ${
                  active
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                <Icon size={15} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 1. Theme Mode (iOS Segmented Control) */}
      <div className="mb-5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.settingsThemeModeLabel}
          </span>
          {mode === 'auto' && (
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {t.settingsThemeAutoCurrent(systemStateLabel)}
            </span>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label={t.settingsThemeModeLabel}
          className="relative grid grid-cols-3 rounded-2xl bg-[var(--surface-subtle)] p-1"
        >
          {/* Sliding Thumb */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ transform: `translateX(${themeIndex * 100}%)` }}
          >
            <div className="h-full w-full rounded-xl bg-[var(--surface)] shadow-sm ring-1 ring-[var(--border)]" />
          </div>

          {themeOptions.map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  if (!active) {
                    haptics.selection();
                    setMode(id);
                  }
                }}
                className={`relative z-10 inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-bold transition-colors active:scale-95 ${
                  active
                    ? 'text-[var(--color-accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Accent Color (5 Presets) */}
      <div className="mb-5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.settingsAccentLabel}
          </span>
          <span className="text-xs font-semibold text-[var(--color-accent)]">
            {t.settingsAccentNames[accent]}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label={t.settingsAccentLabel}
          className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--surface-subtle)] px-3 py-2.5"
        >
          {ACCENT_PRESETS.map((preset) => {
            const active = accent === preset.id;
            const label = t.settingsAccentNames[preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={label}
                title={label}
                onClick={() => {
                  if (!active) {
                    haptics.selection();
                    setAccent(preset.id);
                  }
                }}
                className={`relative inline-flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-90 ${
                  active
                    ? 'scale-105 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface-subtle)]'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: preset.swatch }}
              >
                {active && (
                  <Check
                    className="h-5 w-5 text-white drop-shadow-sm"
                    strokeWidth={3}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

        {/* 3. Font Size */}
        <div className="mb-5 flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <Type className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {t.settingsFontSizeLabel}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label={t.settingsFontSizeLabel}
            className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
          >
            {fontOptions.map((opt) => {
              const active = fontScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    if (!active) {
                      haptics.selection();
                      setFontScale(opt.id);
                    }
                  }}
                  className={`inline-flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 transition-all active:scale-95 ${
                    active
                      ? 'bg-[var(--surface)] text-[var(--color-accent)] shadow-sm ring-1 ring-[var(--border)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <span className={`font-extrabold leading-none ${opt.previewClass}`}>Аа</span>
                  <span className="text-center text-[10px] font-semibold leading-tight">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Performance & Haptics Toggles */}
        <div className="flex flex-col divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/55 px-3.5">
          {/* Smooth Animations Toggle */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <Sparkles
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text)]">{t.settingsAnimationsLabel}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                  {t.settingsAnimationsHint}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={animationsEnabled}
              aria-label={t.settingsAnimationsLabel}
              onClick={() => {
                haptics.selection();
                setAnimationsEnabled(!animationsEnabled);
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                animationsEnabled
                  ? 'bg-[var(--color-accent)]'
                  : 'bg-[var(--border-strong)]'
              }`}
            >
              <span
                className={`inline-block h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-transform ${
                  animationsEnabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                }`}
              />
            </button>
          </div>

          {/* Haptics Toggle */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <Smartphone
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text)]">{t.settingsHapticsLabel}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                  {t.settingsHapticsHint}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={hapticsEnabled}
              aria-label={t.settingsHapticsLabel}
              onClick={() => {
                const next = !hapticsEnabled;
                setHapticsEnabled(next);
                if (next) haptics.selection();
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                hapticsEnabled
                  ? 'bg-[var(--color-accent)]'
                  : 'bg-[var(--border-strong)]'
              }`}
            >
              <span
                className={`inline-block h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-transform ${
                  hapticsEnabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                }`}
              />
            </button>
          </div>
        </div>
      </section>
    );
  }
