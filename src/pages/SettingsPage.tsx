import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Database,
  Download,
  Globe,
  RotateCcw,
  Sparkles,
  Store,
} from 'lucide-react';
import { AppearanceSettings } from '../components/AppearanceSettings';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { Customer, Language, Shop } from '../types';
import { downloadCustomersCsv } from '../utils/exportCsv';

interface SettingsPageProps {
  shop: Shop;
  customers: Customer[];
  language: Language;
  isSaving: boolean;
  onBack: () => void;
  onLanguageChange: (lang: Language) => void;
  onUpdateShopName: (name: string) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onNotify: (message: string) => void;
}

export function SettingsPage({
  shop,
  customers,
  language,
  isSaving,
  onBack,
  onLanguageChange,
  onUpdateShopName,
  onResetDemo,
  onNotify,
}: SettingsPageProps) {
  const t = translations[language];
  const shopNameId = useId();
  const shopNameErrId = useId();

  const [shopName, setShopName] = useState(shop.name);
  const [nameError, setNameError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setShopName(shop.name);
  }, [shop.name]);

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = shopName.trim();
    if (!trimmed) {
      setNameError(t.onboardingShopError);
      triggerHapticNotification('error');
      return;
    }
    setNameError('');
    await onUpdateShopName(trimmed);
  };

  const handleExportCsv = () => {
    if (customers.length === 0) {
      onNotify(t.settingsBackupEmpty);
      triggerHapticNotification('warning');
      return;
    }
    downloadCustomersCsv(customers, shop.name, language);
    triggerHapticNotification('success');
    onNotify(t.settingsBackupDone(customers.length));
  };

  return (
    <div className="screen-enter mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col px-4 pb-10 safe-top">
      <header className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            triggerHapticImpact('light');
            onBack();
          }}
          aria-label={t.back}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="text-xl font-extrabold tracking-tight text-[var(--text)]">
          {t.settingsTitle}
        </h1>
      </header>

      <main className="flex flex-col gap-4">
        {/* Appearance & Theme Engine */}
        <AppearanceSettings language={language} shopName={shop.name} />

        {/* Language */}
        <section className="app-card rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Globe className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">
                {t.settingsLanguageSection}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">{t.settingsLanguageHint}</p>
            </div>
          </div>

          <LanguageSwitch
            value={language}
            onChange={onLanguageChange}
            ariaLabel={t.langSwitchAria}
          />
        </section>

        {/* Shop Name */}
        <section className="app-card rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Store className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-[var(--text)]">
              {t.settingsShopSection}
            </h2>
          </div>

          <form onSubmit={handleSaveName} noValidate className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={shopNameId}
                className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
              >
                {t.settingsShopNameLabel}
              </label>
              <input
                id={shopNameId}
                name="shop_name"
                type="text"
                maxLength={60}
                value={shopName}
                onChange={(e) => {
                  setShopName(e.target.value);
                  if (nameError) setNameError('');
                }}
                aria-invalid={nameError ? 'true' : undefined}
                aria-describedby={nameError ? shopNameErrId : undefined}
                className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[var(--text)]"
              />
              {nameError && (
                <p id={shopNameErrId} role="alert" className="text-xs font-medium text-[var(--danger-ink)]">
                  {nameError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSaving || shopName.trim() === shop.name}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-50"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              {isSaving ? t.saving : t.save}
            </button>
          </form>
        </section>

        {/* Backup CSV */}
        <section className="app-card rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success-ink)]">
              <Download className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">
                {t.settingsBackupSection}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {t.settingsBackupCount(customers.length)}
              </p>
            </div>
          </div>

          <p className="mb-3.5 text-xs leading-relaxed text-[var(--text-muted)]">
            {t.settingsBackupHint}
          </p>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--success)] px-4 text-sm font-bold text-white transition-all hover:bg-[var(--success-hover)] active:scale-[0.98]"
          >
            <Download className="h-5 w-5" aria-hidden="true" />
            <span>{t.settingsBackupBtn}</span>
          </button>
        </section>

        {/* Connection Mode */}
        <section className="app-card rounded-3xl p-5">
          <div className="flex items-start gap-3">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                IS_DEMO_MODE
                  ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                  : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
              }`}
            >
              {IS_DEMO_MODE ? (
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Database className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--text)]">
                  {t.settingsModeSection}
                </h2>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    IS_DEMO_MODE
                      ? 'bg-[var(--warning-soft)] text-[var(--warning-ink)]'
                      : 'bg-[var(--success-soft)] text-[var(--success-ink)]'
                  }`}
                >
                  {IS_DEMO_MODE ? t.settingsModeDemoTitle : t.settingsModeSupabaseTitle}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                {IS_DEMO_MODE ? t.settingsModeDemoDesc : t.settingsModeSupabaseDesc}
              </p>
            </div>
          </div>

          {IS_DEMO_MODE && (
            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setConfirmReset(true);
              }}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t.settingsResetDemoBtn}</span>
            </button>
          )}
        </section>
      </main>

      <ConfirmDialog
        open={confirmReset}
        title={t.settingsResetDemoTitle}
        body={t.settingsResetDemoBody}
        confirmLabel={t.settingsResetDemoBtn}
        cancelLabel={t.cancel}
        closeLabel={t.close}
        isBusy={isSaving}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          void onResetDemo().then(() => setConfirmReset(false));
        }}
      />
    </div>
  );
}
