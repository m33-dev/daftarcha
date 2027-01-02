import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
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
  MessageCircle,
  Phone,
  RefreshCw,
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
import {
  formatTajikLocalPhoneInput,
  formatTajikPhoneDisplay,
  normalizeTajikPhone,
  phoneToAuthEmail,
} from '../utils/phone';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset';
type AuthMethod = 'whatsapp' | 'email';

interface AuthPageProps {
  language: Language;
  initialMode?: AuthMode;
  onLanguageChange: (lang: Language) => void;
  onAuthSuccess: (shop?: Shop | null) => Promise<void> | void;
  onEnterDemo: () => void;
}

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SEC = 60;

export function AuthPage({
  language,
  initialMode = 'login',
  onLanguageChange,
  onAuthSuccess,
  onEnterDemo,
}: AuthPageProps) {
  const t = translations[language];
  const emailId = useId();
  const phoneId = useId();
  const passwordId = useId();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [method, setMethod] = useState<AuthMethod>('whatsapp');

  // Shared credentials
  const [email, setEmail] = useState('');
  const [localPhone, setLocalPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration fields
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [city, setCity] = useState('');
  const [optionalPhone, setOptionalPhone] = useState('');

  // WhatsApp 2-step OTP state
  const [otpStep, setOtpStep] = useState<'form' | 'verify'>('form');
  const [otpDigits, setOtpDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendSec, setResendSec] = useState(0);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (resendSec <= 0) return;
    const timer = window.setInterval(() => {
      setResendSec((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSec]);

  const mapEdgeError = (codeOrMsg: string): string => {
    const upper = codeOrMsg.toUpperCase();
    if (upper.includes('PHONE_ALREADY_EXISTS')) return t.authErrorPhoneExists;
    if (upper.includes('PHONE_NOT_FOUND')) return t.authErrorPhoneNotFound;
    if (upper.includes('INVALID_CODE')) return t.authErrorInvalidCode;
    if (upper.includes('CODE_EXPIRED')) return t.authErrorCodeExpired;
    if (upper.includes('RATE_LIMITED')) return t.authErrorRateLimited;
    if (upper.includes('INVALID_PHONE')) return t.authInvalidPhone;
    if (upper.includes('PASSWORD_TOO_SHORT')) return t.authPasswordTooShort;
    if (upper.includes('SHOP_NAME_REQUIRED')) return t.onboardingShopError;
    return codeOrMsg || t.genericError;
  };

  const resetOtpState = () => {
    setOtpStep('form');
    setOtpDigits(Array(OTP_LENGTH).fill(''));
    setDevCode(null);
    setResendSec(0);
  };

  const switchMode = (next: AuthMode) => {
    triggerHapticImpact('light');
    setMode(next);
    setErrorMsg('');
    setInfoMsg('');
    resetOtpState();
  };

  const switchMethod = (next: AuthMethod) => {
    if (method === next) return;
    triggerHapticImpact('light');
    setMethod(next);
    setErrorMsg('');
    setInfoMsg('');
    resetOtpState();
  };

  const invokeWhatsappOtp = async (
    payload: Record<string, unknown>,
  ): Promise<Record<string, unknown>> => {
    if (IS_DEMO_MODE || !supabase) {
      // Allow testing full 6-cell OTP flow locally in Demo Mode
      if (payload.action === 'send_otp') {
        return { ok: true, dev_code: '123456', expiresInSec: 300 };
      }
      if (payload.action === 'verify_register' || payload.action === 'verify_reset') {
        if (String(payload.code ?? '') !== '123456') {
          throw new Error('INVALID_CODE');
        }
        return { ok: true, demo: true };
      }
      return { ok: true };
    }

    const { data, error } = await supabase.functions.invoke('whatsapp-otp', {
      body: payload,
    });

    if (error) {
      // Extract JSON error code if Edge Function returned non-2xx JSON
      const ctx = (error as unknown as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const parsed = (await ctx.json()) as { error?: string };
          if (parsed?.error) throw new Error(parsed.error);
        } catch (inner) {
          if (inner instanceof Error && inner.message) throw inner;
        }
      }
      throw new Error(error.message || 'EDGE_ERROR');
    }

    if (data && typeof data === 'object' && 'error' in data && data.error) {
      throw new Error(String((data as { error: unknown }).error));
    }

    return (data as Record<string, unknown>) ?? { ok: true };
  };

  // --- OTP 6-cell handlers ---
  const setOtpFromString = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, OTP_LENGTH);
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < clean.length; i += 1) {
      next[i] = clean[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(clean.length, OTP_LENGTH - 1);
    window.setTimeout(() => otpInputRefs.current[focusIdx]?.focus(), 10);
  };

  const handleOtpChange = (index: number, rawVal: string) => {
    const digits = rawVal.replace(/\D/g, '');
    if (digits.length > 1) {
      setOtpFromString(digits);
      return;
    }
    const next = [...otpDigits];
    next[index] = digits;
    setOtpDigits(next);
    if (digits && index < OTP_LENGTH - 1) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted) {
      e.preventDefault();
      setOtpFromString(pasted);
    }
  };

  const otpCodeString = otpDigits.join('');
  const normalizedPhone = normalizeTajikPhone(localPhone);
  const formattedPhoneDisplay = normalizedPhone
    ? formatTajikPhoneDisplay(normalizedPhone)
    : `+992 ${localPhone}`;

  // --- Action Handlers ---
  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (method === 'whatsapp') {
      const authEmail = phoneToAuthEmail(localPhone);
      if (!authEmail) {
        setErrorMsg(t.authInvalidPhone);
        triggerHapticNotification('error');
        return;
      }
      if (password.length < 6) {
        setErrorMsg(t.authPasswordTooShort);
        triggerHapticNotification('error');
        return;
      }
      if (IS_DEMO_MODE || !supabase) {
        setInfoMsg(t.authDemoNotice);
        triggerHapticNotification('warning');
        return;
      }
      setBusy(true);
      try {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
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
      return;
    }

    // Email login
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

  const handleSendWhatsappOtp = async (purpose: 'register' | 'reset') => {
    setErrorMsg('');
    setInfoMsg('');

    const norm = normalizeTajikPhone(localPhone);
    if (!norm) {
      setErrorMsg(t.authInvalidPhone);
      triggerHapticNotification('error');
      return;
    }

    if (purpose === 'register') {
      if (!shopName.trim()) {
        setErrorMsg(t.onboardingShopError);
        triggerHapticNotification('error');
        return;
      }
      if (password.length < 6) {
        setErrorMsg(t.authPasswordTooShort);
        triggerHapticNotification('error');
        return;
      }
    }

    setBusy(true);
    try {
      const res = await invokeWhatsappOtp({
        action: 'send_otp',
        phone: norm,
        purpose,
        lang: language,
      });
      setOtpStep('verify');
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setResendSec(RESEND_COOLDOWN_SEC);
      setDevCode(typeof res.dev_code === 'string' ? res.dev_code : null);
      triggerHapticNotification('success');
      window.setTimeout(() => otpInputRefs.current[0]?.focus(), 80);
    } catch (err) {
      setErrorMsg(mapEdgeError(err instanceof Error ? err.message : ''));
      triggerHapticNotification('error');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (method === 'whatsapp') {
      if (otpStep === 'form') {
        await handleSendWhatsappOtp('register');
        return;
      }

      const norm = normalizeTajikPhone(localPhone);
      if (!norm) {
        setErrorMsg(t.authInvalidPhone);
        return;
      }
      if (otpCodeString.length !== OTP_LENGTH) {
        setErrorMsg(t.authErrorInvalidCode);
        triggerHapticNotification('error');
        return;
      }

      setBusy(true);
      try {
        const res = await invokeWhatsappOtp({
          action: 'verify_register',
          phone: norm,
          code: otpCodeString,
          password,
          ownerName: ownerName.trim(),
          shopName: shopName.trim(),
          city: city.trim(),
          lang: language,
        });

        if (IS_DEMO_MODE || !supabase || res.demo) {
          const created = await storage.createShop({
            name: shopName.trim(),
            language,
            owner_name: ownerName.trim() || null,
            city: city.trim() || null,
            phone: `+${norm}`,
          });
          triggerHapticNotification('success');
          await onAuthSuccess(created);
          return;
        }

        const authEmail =
          typeof res.authEmail === 'string' ? res.authEmail : phoneToAuthEmail(norm)!;
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password,
        });
        if (signInErr) throw signInErr;

        triggerHapticNotification('success');
        await onAuthSuccess();
      } catch (err) {
        setErrorMsg(mapEdgeError(err instanceof Error ? err.message : ''));
        triggerHapticNotification('error');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Email registration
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
            phone: optionalPhone.trim() || null,
            language,
          },
        },
      });
      if (error) throw error;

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
        phone: optionalPhone.trim() || null,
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

    if (method === 'whatsapp') {
      if (otpStep === 'form') {
        await handleSendWhatsappOtp('reset');
        return;
      }

      const norm = normalizeTajikPhone(localPhone);
      if (!norm) {
        setErrorMsg(t.authInvalidPhone);
        return;
      }
      if (otpCodeString.length !== OTP_LENGTH) {
        setErrorMsg(t.authErrorInvalidCode);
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
        const res = await invokeWhatsappOtp({
          action: 'verify_reset',
          phone: norm,
          code: otpCodeString,
          newPassword: password,
        });

        if (IS_DEMO_MODE || !supabase || res.demo) {
          triggerHapticNotification('success');
          setInfoMsg(t.authResetSuccess);
          setMode('login');
          resetOtpState();
          return;
        }

        const authEmail =
          typeof res.authEmail === 'string' ? res.authEmail : phoneToAuthEmail(norm)!;
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password,
        });
        if (signInErr) {
          setInfoMsg(t.authResetSuccess);
          setMode('login');
          resetOtpState();
          return;
        }
        triggerHapticNotification('success');
        await onAuthSuccess();
      } catch (err) {
        setErrorMsg(mapEdgeError(err instanceof Error ? err.message : ''));
        triggerHapticNotification('error');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Email forgot password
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

  const isWhatsappOtpVerifyStep =
    method === 'whatsapp' && (mode === 'register' || mode === 'forgot') && otpStep === 'verify';

  const submitLabel =
    mode === 'login'
      ? t.authLoginBtn
      : mode === 'register'
        ? method === 'whatsapp'
          ? otpStep === 'form'
            ? t.authGetWhatsappCodeBtn
            : t.authConfirmAndCreateBtn
          : t.authRegisterBtn
        : mode === 'forgot'
          ? method === 'whatsapp'
            ? otpStep === 'form'
              ? t.authGetWhatsappCodeBtn
              : t.authResetBtn
            : t.authForgotBtn
          : t.authResetBtn;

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

      <main className="my-5 flex flex-col gap-5">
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

          {/* iOS Segmented Control: WhatsApp (default) | Email */}
          {mode !== 'reset' && (
            <div
              role="tablist"
              aria-label="Auth method"
              className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={method === 'whatsapp'}
                onClick={() => switchMethod('whatsapp')}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all ${
                  method === 'whatsapp'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t.authMethodWhatsapp}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={method === 'email'}
                onClick={() => switchMethod('email')}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all ${
                  method === 'email'
                    ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm ring-1 ring-[var(--border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>{t.authMethodEmail}</span>
              </button>
            </div>
          )}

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
            {/* Step 2: WhatsApp 6-cell OTP verification */}
            {isWhatsappOtpVerifyStep ? (
              <div className="space-y-3.5">
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {t.authOtpSentHint(formattedPhoneDisplay)}
                </p>

                {devCode && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('light');
                      setOtpFromString(devCode);
                    }}
                    className="w-full rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-left text-xs font-bold text-emerald-700 dark:text-emerald-300 active:scale-[0.98]"
                  >
                    {t.authDevCodeHint(devCode)}
                  </button>
                )}

                {/* 6 OTP cells */}
                <div className="grid grid-cols-6 gap-2">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      aria-label={`Digit ${idx + 1}`}
                      className="h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] text-center text-lg font-extrabold tabular-nums text-[var(--text)] outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  ))}
                </div>

                {/* New password field on WhatsApp forgot-password step 2 */}
                {mode === 'forgot' && (
                  <div className="space-y-1">
                    <label
                      htmlFor={passwordId}
                      className="text-xs font-semibold text-[var(--text-muted)]"
                    >
                      {t.authNewPasswordLabel}
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                      <input
                        id={passwordId}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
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

                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('light');
                      resetOtpState();
                      setErrorMsg('');
                    }}
                    className="font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    {t.authChangePhoneBtn}
                  </button>

                  {resendSec > 0 ? (
                    <span className="font-semibold text-[var(--text-muted)] tabular-nums">
                      {t.authOtpResendTimer(resendSec)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void handleSendWhatsappOtp(mode === 'forgot' ? 'reset' : 'register')
                      }
                      className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 hover:underline disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.authOtpResendBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Registration shop profile fields */}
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

                    <div
                      className={method === 'email' ? 'grid grid-cols-2 gap-2.5' : 'space-y-1'}
                    >
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[var(--text-muted)]">
                          {t.authCityLabel}
                        </label>
                        <div className="relative flex items-center">
                          <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                          <input
                            type="text"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder={t.authCityPlaceholder}
                            className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-9 pr-3 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                          />
                        </div>
                      </div>
                      {method === 'email' && (
                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-[var(--text-muted)]">
                            {t.authPhoneLabel}
                          </label>
                          <div className="relative flex items-center">
                            <Phone className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                            <input
                              type="tel"
                              value={optionalPhone}
                              onChange={(e) => setOptionalPhone(e.target.value)}
                              placeholder={t.authPhonePlaceholder}
                              className="min-h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] pl-9 pr-3 text-sm text-[var(--text)] outline-none focus:border-[var(--color-accent)]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* WhatsApp Phone Input (+992 prefix + mask) */}
                {mode !== 'reset' && method === 'whatsapp' && (
                  <div className="space-y-1">
                    <label
                      htmlFor={phoneId}
                      className="text-xs font-semibold text-[var(--text-muted)]"
                    >
                      {t.authWhatsappPhoneLabel}
                    </label>
                    <div className="flex items-center overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] focus-within:border-emerald-500">
                      <span className="inline-flex min-h-12 items-center gap-1.5 border-r border-[var(--border)] bg-[var(--surface)]/60 px-3 text-sm font-extrabold tabular-nums text-[var(--text)]">
                        <MessageCircle
                          className="h-4 w-4 text-emerald-500"
                          aria-hidden="true"
                        />
                        +992
                      </span>
                      <input
                        id={phoneId}
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        required
                        value={localPhone}
                        onChange={(e) => setLocalPhone(formatTajikLocalPhoneInput(e.target.value))}
                        placeholder={t.authWhatsappPhonePlaceholder}
                        className="min-h-12 w-full bg-transparent px-3.5 text-sm font-bold tabular-nums text-[var(--text)] outline-none placeholder:font-normal"
                      />
                    </div>
                  </div>
                )}

                {/* Email Input */}
                {mode !== 'reset' && method === 'email' && (
                  <div className="space-y-1">
                    <label
                      htmlFor={emailId}
                      className="text-xs font-semibold text-[var(--text-muted)]"
                    >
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

                {/* Password Input (login, register, reset) */}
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
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`mt-1 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-white shadow-sm transition-transform active:scale-[0.98] disabled:opacity-55 ${
                method === 'whatsapp' && mode !== 'reset' ? 'bg-emerald-600 hover:bg-emerald-700' : ''
              }`}
              style={
                method === 'whatsapp' && mode !== 'reset'
                  ? undefined
                  : { backgroundColor: 'var(--color-accent)' }
              }
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin keep-motion" aria-hidden="true" />}
              <span>{submitLabel}</span>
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

          {mode === 'register' && otpStep === 'form' && (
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
