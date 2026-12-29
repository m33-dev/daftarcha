import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Database, Sparkles } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import { getTelegramUser, triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { Language } from '../types';

interface OnboardingPageProps {
  language: Language;
  isSaving: boolean;
  error: string | null;
  onLanguageChange: (lang: Language) => void;
  onComplete: (shopName: string) => Promise<void>;
}

export function OnboardingPage({
  language,
  isSaving,
  error,
  onLanguageChange,
  onComplete,
}: OnboardingPageProps) {
  const t = translations[language];
  const shopInputId = useId();
  const shopErrId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [shopName, setShopName] = useState('');
  const [nameError, setNameError] = useState('');

  const telegramLabel = useMemo(() => {
    const tgUser = getTelegramUser();
    if (!tgUser) return null;
    const fullName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim();
    return fullName ? `${fullName} (#${tgUser.id})` : `ID ${tgUser.id}`;
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = shopName.trim();
    if (!trimmed) {
      setNameError(t.onboardingShopError);
      triggerHapticNotification('error');
      inputRef.current?.focus();
      return;
    }
    setNameError('');
    await onComplete(trimmed);
  };

  return (
    <main className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-5 py-8 safe-top safe-bottom-bar">
      <div className="mb-7 flex flex-col items-center text-center">
        <div className="mb-4">
          <BrandLogo size={76} />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text)]">
          {t.appName}
        </h1>
        <p className="mt-1.5 max-w-[30ch] text-sm leading-relaxed text-[var(--text-muted)]">
          {t.onboardingSubtitle}
        </p>

        {telegramLabel && (
          <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent)]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.onboardingTelegramDetected(telegramLabel)}</span>
          </div>
        )}
      </div>

      <section className="app-card rounded-3xl p-5">
        <div className="mb-5 flex flex-col gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t.onboardingLangLabel}
          </span>
          <LanguageSwitch
            value={language}
            onChange={onLanguageChange}
            ariaLabel={t.langSwitchAria}
          />
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={shopInputId}
              className="text-sm font-semibold text-[var(--text)]"
            >
              {t.onboardingShopLabel}
            </label>
            <input
              ref={inputRef}
              id={shopInputId}
              name="shop_name"
              type="text"
              enterKeyHint="done"
              autoComplete="organization"
              required
              maxLength={60}
              placeholder={t.onboardingShopPlaceholder}
              value={shopName}
              onChange={(e) => {
                setShopName(e.target.value);
                if (nameError) setNameError('');
              }}
              aria-invalid={nameError ? 'true' : undefined}
              aria-describedby={nameError ? shopErrId : undefined}
              className="min-h-[52px] w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-base font-medium text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
            />
            {nameError && (
              <p
                id={shopErrId}
                role="alert"
                className="text-sm font-medium text-[var(--danger-ink)]"
              >
                {nameError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {t.onboardingShopExamples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  triggerHapticImpact('light');
                  setShopName(example);
                  setNameError('');
                }}
                className="inline-flex min-h-9 items-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)] active:scale-95"
              >
                {example}
              </button>
            ))}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="mt-1 inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-5 text-base font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-60"
          >
            <span>{isSaving ? t.saving : t.onboardingStartBtn}</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
      </section>

      <div className="mt-5 flex items-start justify-center gap-2 px-2 text-center text-xs text-[var(--text-muted)]">
        {IS_DEMO_MODE ? (
          <>
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <p>{t.onboardingDemoNote}</p>
          </>
        ) : (
          <>
            <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success-ink)]" aria-hidden="true" />
            <p>{t.settingsModeSupabaseDesc}</p>
          </>
        )}
      </div>
    </main>
  );
}
