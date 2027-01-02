import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Database,
  Download,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Package,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
} from 'lucide-react';
import { AppearanceSettings } from '../components/AppearanceSettings';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { PaymentQrSettings } from '../components/PaymentQrSettings';
import type { PinModalMode } from '../components/PinModal';
import { useSecurity } from '../context/SecurityContext';
import { translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import {
  triggerHapticImpact,
  triggerHapticNotification,
  triggerHapticSelection,
} from '../lib/telegram';
import type {
  Customer,
  Language,
  SellerEditPolicy,
  Shop,
  ShopPaymentSettings,
} from '../types';
import { downloadCustomersCsv } from '../utils/exportCsv';
import { getPlanLimits, type PaywallFeatureReason } from '../utils/planLimits';

interface SettingsPageProps {
  shop: Shop;
  customers: Customer[];
  language: Language;
  isSaving: boolean;
  onBack: () => void;
  onLanguageChange: (lang: Language) => void;
  onUpdateShopName: (name: string) => Promise<void>;
  onUpdateShopPayment: (patch: Partial<ShopPaymentSettings>) => Promise<boolean>;
  onToggleInventory?: (enabled: boolean) => Promise<void>;
  onUpdateReturnWindow?: (days: number | null) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onOpenPinModal: (mode: PinModalMode) => void;
  onSwitchToSeller: () => void;
  onTogglePrivacyDefault: (enabled: boolean) => Promise<void>;
  onChangeSellerEditPolicy: (policy: SellerEditPolicy) => Promise<void>;
  onToggleSellerStrictPrivacy: (strict: boolean) => Promise<void>;
  onToggleSellerAllowReturns?: (allow: boolean) => Promise<void>;
  onPaywall?: (reason: PaywallFeatureReason) => void;
  onNotify: (message: string) => void;
}

const PRESET_RETURN_DAYS = [3, 7, 14] as const;

export function SettingsPage({
  shop,
  customers,
  language,
  isSaving,
  onBack,
  onLanguageChange,
  onUpdateShopName,
  onUpdateShopPayment,
  onToggleInventory,
  onUpdateReturnWindow,
  onResetDemo,
  onOpenPinModal,
  onSwitchToSeller,
  onTogglePrivacyDefault,
  onChangeSellerEditPolicy,
  onToggleSellerStrictPrivacy,
  onToggleSellerAllowReturns,
  onPaywall,
  onNotify,
}: SettingsPageProps) {
  const t = translations[language];
  const { hasPin, isSeller, sellerEditPolicy, sellerStrictPrivacy, sellerAllowReturns } = useSecurity();
  const planLimits = getPlanLimits(shop);
  const shopNameId = useId();
  const shopNameErrId = useId();

  const [shopName, setShopName] = useState(shop.name);
  const [nameError, setNameError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const currentReturnWindow =
    shop.return_window_days === undefined ? 7 : shop.return_window_days;
  const isCustomReturnWindow =
    currentReturnWindow !== null &&
    !(PRESET_RETURN_DAYS as readonly number[]).includes(currentReturnWindow);
  const [showCustomReturnInput, setShowCustomReturnInput] = useState(isCustomReturnWindow);
  const [customReturnDaysRaw, setCustomReturnDaysRaw] = useState(
    currentReturnWindow !== null ? String(currentReturnWindow) : '30',
  );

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
    if (!planLimits.allowCsvExport) {
      triggerHapticNotification('warning');
      onPaywall?.('csv_export');
      return;
    }
    if (customers.length === 0) {
      onNotify(t.settingsBackupEmpty);
      triggerHapticNotification('warning');
      return;
    }
    downloadCustomersCsv(customers, shop.name, language);
    triggerHapticNotification('success');
    onNotify(t.settingsBackupDone(customers.length));
  };

  const privacyDefaultOn = Boolean(shop.privacy_mode_default);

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
        {/* Security & Access (Owner / Seller PIN & Privacy Mode) */}
        <section className="app-card rounded-3xl p-5">
          <div className="mb-3.5 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  isSeller
                    ? 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300'
                    : 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                }`}
              >
                {isSeller ? (
                  <Lock className="h-4.5 w-4.5" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                )}
              </span>
              <div>
                <h2 className="text-sm font-bold text-[var(--text)]">
                  {t.securitySectionTitle}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">{t.securitySectionHint}</p>
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${
                isSeller
                  ? 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300'
                  : 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
              }`}
            >
              {isSeller ? t.roleSeller : t.roleOwner}
            </span>
          </div>

          {isSeller ? (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-amber-500/30 bg-[var(--warning-soft)] p-3.5">
                <p className="text-sm font-bold text-[var(--warning-ink)]">
                  {t.securitySellerBannerTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  {t.securitySellerBannerHint}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHapticImpact('medium');
                  onOpenPinModal('unlock');
                }}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-4 text-sm font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98]"
              >
                <KeyRound className="h-4.5 w-4.5" aria-hidden="true" />
                <span>{t.enterOwnerPinBtn}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between rounded-2xl bg-[var(--surface-subtle)] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[var(--text-muted)]">PIN</span>
                <span
                  className={`text-xs font-bold ${
                    hasPin ? 'text-[var(--success-ink)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {hasPin ? t.securityPinEnabled : t.securityPinDisabled}
                </span>
              </div>

              {!hasPin ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('medium');
                      onOpenPinModal('setup_and_switch');
                    }}
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 px-4 text-sm font-bold text-white shadow-sm transition-all hover:bg-amber-700 active:scale-[0.98]"
                  >
                    <UserCheck className="h-5 w-5" aria-hidden="true" />
                    <span>{t.switchToSellerBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('light');
                      onOpenPinModal('setup');
                    }}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-sm font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
                  >
                    <ShieldCheck className="h-4.5 w-4.5 text-[var(--color-accent)]" aria-hidden="true" />
                    <span>{t.securitySetPinBtn}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHapticImpact('medium');
                      onSwitchToSeller();
                    }}
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 px-4 text-sm font-bold text-white shadow-sm transition-all hover:bg-amber-700 active:scale-[0.98]"
                  >
                    <UserCheck className="h-5 w-5" aria-hidden="true" />
                    <span>{t.switchToSellerBtn}</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticImpact('light');
                        onOpenPinModal('setup');
                      }}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
                    >
                      {t.securityChangePinBtn}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticImpact('light');
                        onOpenPinModal('disable');
                      }}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-bold text-[var(--danger-ink)] transition-colors hover:bg-[var(--danger-soft)] active:scale-[0.98]"
                    >
                      {t.securityRemovePinBtn}
                    </button>
                  </div>
                </>
              )}

              {/* Default Privacy Mode Toggle */}
              <div className="mt-1 flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <EyeOff
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--text)]">
                      {t.securityPrivacyDefaultLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                      {t.securityPrivacyDefaultHint}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={privacyDefaultOn}
                  aria-label={t.securityPrivacyDefaultLabel}
                  onClick={() => {
                    triggerHapticSelection();
                    void onTogglePrivacyDefault(!privacyDefaultOn);
                  }}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    privacyDefaultOn ? 'bg-[var(--color-accent)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      privacyDefaultOn ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Seller Edit / Delete Policy (3-way segmented selector) */}
              <div className="flex flex-col gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5">
                <div>
                  <p className="text-xs font-bold text-[var(--text)]">
                    {t.sellerEditPolicyLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                    {t.sellerEditPolicyHint}
                  </p>
                </div>
                <div
                  role="radiogroup"
                  aria-label={t.sellerEditPolicyLabel}
                  className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--surface)] p-1 ring-1 ring-[var(--border)]"
                >
                  {(
                    [
                      { id: 'none', label: t.sellerEditPolicyNone },
                      { id: 'own_15m', label: t.sellerEditPolicyOwn15m },
                      { id: 'all', label: t.sellerEditPolicyAll },
                    ] as Array<{ id: SellerEditPolicy; label: string }>
                  ).map((opt) => {
                    const active = sellerEditPolicy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          if (!active) {
                            triggerHapticSelection();
                            void onChangeSellerEditPolicy(opt.id);
                          }
                        }}
                        className={`min-h-10 rounded-lg px-1.5 py-1 text-[11px] font-bold leading-tight transition-all active:scale-[0.98] ${
                          active
                            ? 'bg-[var(--color-accent)] text-[var(--accent-text)] shadow-sm'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Seller Strict Privacy Toggle (hides even individual customer debts in Seller mode) */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <Lock
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--text)]">
                      {t.sellerStrictPrivacyLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                      {t.sellerStrictPrivacyHint}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={sellerStrictPrivacy}
                  aria-label={t.sellerStrictPrivacyLabel}
                  onClick={() => {
                    triggerHapticSelection();
                    void onToggleSellerStrictPrivacy(!sellerStrictPrivacy);
                  }}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    sellerStrictPrivacy ? 'bg-[var(--color-accent)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5.5 w-5.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      sellerStrictPrivacy ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Appearance & Theme Engine */}
        <AppearanceSettings language={language} shopName={shop.name} />

        {/* Language */}
        <section className="app-card rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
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

        {/* Owner-only Payment QR, Shop Settings & Backup */}
        {!isSeller && (
          <>
            {/* Payment QR & Bank Transfer Details */}
            <PaymentQrSettings
              shop={shop}
              language={language}
              isSaving={isSaving}
              onSavePayment={onUpdateShopPayment}
            />

            {/* Shop Name */}
            <section className="app-card rounded-3xl p-5">
              <div className="mb-3 flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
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
                    <p
                      id={shopNameErrId}
                      role="alert"
                      className="text-xs font-medium text-[var(--danger-ink)]"
                    >
                      {nameError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSaving || shopName.trim() === shop.name}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-4 text-sm font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {isSaving ? t.saving : t.save}
                </button>
              </form>
            </section>

            {/* Store Modules (Inventory toggle & Seller Returns toggle) */}
            <section className="app-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
                  <Package className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-bold text-[var(--text)]">
                  {t.settingsModulesSection}
                </h2>
              </div>

              {onToggleInventory && (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text)]">
                      {t.settingsInventoryToggle}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t.settingsInventoryHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={shop.inventory_enabled !== false}
                    onClick={() => {
                      triggerHapticSelection();
                      void onToggleInventory(shop.inventory_enabled === false);
                    }}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      shop.inventory_enabled !== false
                        ? 'bg-[var(--color-accent)]'
                        : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        shop.inventory_enabled !== false ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              )}

              {onToggleSellerAllowReturns && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text)]">
                      {t.settingsSellerAllowReturns}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t.settingsSellerAllowReturnsHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sellerAllowReturns}
                    onClick={() => {
                      triggerHapticSelection();
                      void onToggleSellerAllowReturns(!sellerAllowReturns);
                    }}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      sellerAllowReturns
                        ? 'bg-[var(--color-accent)]'
                        : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        sellerAllowReturns ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              )}

              {onUpdateReturnWindow && (
                <div className="space-y-2.5 pt-3 border-t border-[var(--border)]">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text)]">
                      {t.returnWindowTitle}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t.returnWindowHint}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_RETURN_DAYS.map((days) => {
                      const active = !showCustomReturnInput && currentReturnWindow === days;
                      return (
                        <button
                          key={days}
                          type="button"
                          onClick={() => {
                            triggerHapticSelection();
                            setShowCustomReturnInput(false);
                            void onUpdateReturnWindow(days);
                          }}
                          className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors active:scale-95 ${
                            active
                              ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                              : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                          {t.returnWindowDaysChip(days)}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticSelection();
                        setShowCustomReturnInput(false);
                        void onUpdateReturnWindow(null);
                      }}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors active:scale-95 ${
                        !showCustomReturnInput && currentReturnWindow === null
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
                      }`}
                    >
                      {!showCustomReturnInput && currentReturnWindow === null && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {t.returnWindowUnlimited}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHapticSelection();
                        setShowCustomReturnInput(true);
                      }}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-bold transition-colors active:scale-95 ${
                        showCustomReturnInput || isCustomReturnWindow
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                          : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]'
                      }`}
                    >
                      {(showCustomReturnInput || isCustomReturnWindow) && (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {t.returnWindowCustom}
                    </button>
                  </div>

                  {(showCustomReturnInput || isCustomReturnWindow) && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={365}
                        value={customReturnDaysRaw}
                        onChange={(e) => setCustomReturnDaysRaw(e.target.value)}
                        placeholder={t.returnWindowCustomPlaceholder}
                        className="min-h-10 w-36 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-sm font-bold tabular-nums text-[var(--text)] outline-none"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => {
                          const parsed = Number.parseInt(customReturnDaysRaw, 10);
                          if (!Number.isFinite(parsed) || parsed < 1 || parsed > 365) {
                            triggerHapticNotification('error');
                            return;
                          }
                          triggerHapticImpact('light');
                          void onUpdateReturnWindow(parsed);
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--color-accent)] px-3.5 text-xs font-bold text-[var(--accent-text)] active:scale-95 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.save}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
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
          </>
        )}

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

          {IS_DEMO_MODE && !isSeller && (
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
