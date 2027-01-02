import { useId, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE, supabase } from '../lib/supabase';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import * as storage from '../services/storage';
import type { Language, Shop } from '../types';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthPageProps {
  language: Language;
  initialMode?: AuthMode;
  onLanguageChange: (lang: Language) => void;
  onAuthSuccess: (shop?: Shop | null) => Promise<void> | void;
  onEnterDemo: () => void;
}

export function AuthPage({
  language,
  initialMode = 'login',
  onLanguageChange,
  onAuthSuccess,
  onEnterDemo,
}: AuthPageProps) {
  const t = translations[language];
  const emailId = useId();
  const passwordId = useId();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration fields
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const switchMode = (next: AuthMode) => {
    triggerHapticImpact('light');
    setMode(next);
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (IS_DEMO_MODE || !supabase) {
      setInfoMsg(t.authDemoNotice);
      triggerHapticNotification('warning');
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg(t.authInvalidEmail);
      triggerHapticNotification('error');
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t.authPasswordTooShort);
      triggerHapticNotification('error');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw error;
      triggerHapticNotification('success');
      await onAuthSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.genericError);
      triggerHapticNotification('error');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (IS_DEMO_MODE || !supabase) {
      setInfoMsg(t.authDemoNotice);
      triggerHapticNotification('warning');
      return;
    }

    const cleanEmail = email.trim();
    const cleanShop = shopName.trim();
    if (!cleanShop) {
      setErrorMsg(t.onboardingShopError);
      triggerHapticNotification('error');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg(t.authInvalidEmail);
      triggerHapticNotification('error');
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t.authPasswordTooShort);
      triggerHapticNotification('error');
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            owner_name: ownerName.trim() || null,
            shop_name: cleanShop,
            city: city.trim() || null,
            phone: phone.trim() || null,
            language,
          },
        },
      });
      if (error) throw error;

      // If email confirmation is required, session is null
      if (!data.session) {
        triggerHapticNotification('success');
        setInfoMsg(t.authRegisterConfirmEmail);
        return;
      }

      const createdShop = await storage.createShop({
        name: cleanShop,
        language,
        owner_name: ownerName.trim() || null,
        city: city.trim() || null,
        phone: phone.trim() || null,
      });
      triggerHapticNotification('success');
      await onAuthSuccess(createdShop);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.genericError);
      triggerHapticNotification('error');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (IS_DEMO_MODE || !supabase) {
      setInfoMsg(t.authDemoNotice);
      triggerHapticNotification('warning');
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg(t.authInvalidEmail);
      triggerHapticNotification('error');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      triggerHapticNotification('success');
      setInfoMsg(t.authForgotSent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.genericError);
      triggerHapticNotification('error');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (IS_DEMO_MODE || !supabase) {
      setInfoMsg(t.authDemoNotice);
      return;
    }

    if (password.length < 6) {
      setErrorMsg(t.authPasswordTooShort);
      triggerHapticNotification('error');
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      triggerHapticNotification('success');
      setInfoMsg(t.authResetSuccess);
      await onAuthSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.genericError);
      triggerHapticNotification('error');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit =
    mode === 'login'
      ? handleLogin
      : mode === 'register'
        ? handleRegister
        : mode === 'forgot'
          ? handleForgot
          : handleResetPassword;

  const title =
    mode === 'login'
      ? t.authLoginTitle
      : mode === 'register'
        ? t.authRegisterTitle
        : mode === 'forgot'
          ? t.authForgotTitle
          : t.authResetTitle;

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between px-4 py-6 safe-top safe-bottom">
      <div className="flex items-center justify-between">
        {mode !== 'login' ? (
          <button
            type="button"
            onClick={() => switchMode('login')}
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--text)] active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t.authBackToLogin}</span>
          </button>
        ) : (
          <div />
        )}
        <LanguageSwitch
          value={language}
          onChange={onLanguageChange}
          ariaLabel={t.settingsLanguageSection}
        />
      </div>

      <main className="my-6 flex flex-col gap-5">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center">
          <div
            className="mb-3 inline-flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-lg"
            style={{ backgroundColor: 'var(--color-accent)' }}
          >
            <BookOpen className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)]">
            {t.appName}
          </h1>
          <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">{t.appSubtitleV8}</p>
        </div>

        {/* Auth Card */}
        <section className="app-card rounded-3xl p-5 space-y-4">
          <h2 className="text-lg font-extrabold text-[var(--text)]">{title}</h2>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    {t.authOwnerNameLabel}
                  </label>
                  <div className="relative flex items-center">
                    <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder={t.authOwnerNamePlaceholder}
                      className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-10 pr-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    {t.authShopNameLabel} *
                  </label>
                  <div className="relative flex items-center">
                    <Store className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder={t.authShopNamePlaceholder}
                      className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-10 pr-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-muted)]">
                      {t.authCityLabel}
                    </label>
                    <div className="relative flex items-center">
                      <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder={t.authCityPlaceholder}
                        className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-9 pr-3 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-muted)]">
                      {t.authPhoneLabel}
                    </label>
                    <div className="relative flex items-center">
                      <Phone className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={t.authPhonePlaceholder}
                        className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-9 pr-3 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {mode !== 'reset' && (
              <div className="space-y-1">
                <label htmlFor={emailId} className="text-xs font-semibold text-[var(--text-muted)]">
                  {t.authEmailLabel}
                </label>
                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    id={emailId}
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.authEmailPlaceholder}
                    className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-10 pr-3.5 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
              </div>
            )}

            {(mode === 'login' || mode === 'register' || mode === 'reset') && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor={passwordId}
                    className="text-xs font-semibold text-[var(--text-muted)]"
                  >
                    {mode === 'reset' ? t.authNewPasswordLabel : t.authPasswordLabel}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-[var(--color-accent)] hover:underline"
                    >
                      {t.authForgotLink}
                    </button>
                  )}
                </div>
                <div className="relative flex items-center">
                  <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                  <input
                    id={passwordId}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.authPasswordPlaceholder}
                    className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-10 pr-11 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-55"
              style={{ backgroundColor: 'var(--color-accent)' }}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin keep-motion" aria-hidden="true" />}
              <span>
                {mode === 'login'
                  ? t.authLoginBtn
                  : mode === 'register'
                    ? t.authRegisterBtn
                    : mode === 'forgot'
                      ? t.authForgotBtn
                      : t.authResetBtn}
              </span>
            </button>
          </form>

          {mode === 'login' && (
            <p className="pt-1 text-center text-xs text-[var(--text-muted)]">
              {t.authNoAccount}{' '}
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="font-bold text-[var(--color-accent)] hover:underline"
              >
                {t.authGoRegister}
              </button>
            </p>
          )}

          {mode === 'register' && (
            <p className="pt-1 text-center text-xs text-[var(--text-muted)]">
              {t.authHaveAccount}{' '}
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-bold text-[var(--color-accent)] hover:underline"
              >
                {t.authGoLogin}
              </button>
            </p>
          )}
        </section>
      </main>

      {/* Subtle Demo Mode CTA */}
      <footer className="pb-2 text-center">
        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('light');
            onEnterDemo();
          }}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--text)] active:scale-[0.98]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" aria-hidden="true" />
          <span>{t.authTryDemoBtn}</span>
        </button>
      </footer>
    </div>
  );
}
