import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Banknote,
  Check,
  Loader2,
  Mic,
  QrCode,
  RotateCcw,
  Sparkles,
  Square,
  UserPlus,
} from 'lucide-react';
import { parseDecimalInput, translations } from '../i18n/translations';
import { IS_DEMO_MODE } from '../lib/supabase';
import {
  triggerHapticImpact,
  triggerHapticNotification,
  triggerHapticSelection,
} from '../lib/telegram';
import type {
  CashCategory,
  Customer,
  Language,
  LineItem,
  ParsedVoiceResult,
  PaymentMethod,
  Product,
  ReturnCondition,
} from '../types';
import {
  inferCashCategory,
  parseVoiceAudioRemote,
  parseVoiceTextLocally,
  selectSupportedAudioMimeType,
} from '../utils/voiceParser';
import { ModalSheet } from './ModalSheet';

export type ConfirmedVoiceAction =
  | {
      kind: 'debt' | 'payment';
      customerId: string | null;
      newCustomerName: string | null;
      amount: number;
      comment: string;
      items?: LineItem[] | null;
    }
  | {
      kind: 'sale';
      customerId: string | null;
      amount: number;
      paymentMethod: PaymentMethod;
      comment: string;
      items?: LineItem[] | null;
      discountPercent?: number | null;
    }
  | {
      kind: 'cash_income' | 'cash_expense';
      amount: number;
      paymentMethod: PaymentMethod;
      category: CashCategory;
      comment: string;
    }
  | {
      kind: 'shopping_list';
      itemName: string;
    }
  | {
      kind: 'product_return';
      customerId: string | null;
      amount: number;
      condition: ReturnCondition;
      paymentMethod: PaymentMethod;
      comment: string;
      items?: LineItem[] | null;
    };

interface VoiceInputModalProps {
  open: boolean;
  customers: Customer[];
  products?: Product[];
  lang: Language;
  isSaving: boolean;
  onClose: () => void;
  onConfirm: (action: ConfirmedVoiceAction) => Promise<boolean>;
}

type ModalPhase = 'idle' | 'recording' | 'processing' | 'confirm';
type EditableIntent =
  | 'sale'
  | 'debt'
  | 'payment'
  | 'cash_income'
  | 'cash_expense'
  | 'shopping_list'
  | 'product_return';

const MAX_RECORDING_SECONDS = 15;
const NEW_CUSTOMER_VALUE = '__new_customer__';

export function VoiceInputModal({
  open,
  customers,
  products = [],
  lang,
  isSaving,
  onClose,
  onConfirm,
}: VoiceInputModalProps) {
  const t = translations[lang];
  const textInputId = useId();
  const customerSelectId = useId();
  const newCustomerId = useId();
  const amountId = useId();
  const commentId = useId();

  const [phase, setPhase] = useState<ModalPhase>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [showTextFallback, setShowTextFallback] = useState(IS_DEMO_MODE);
  const [manualPhrase, setManualPhrase] = useState('');

  // Editable confirmation state
  const [transcript, setTranscript] = useState('');
  const [wasUnknownIntent, setWasUnknownIntent] = useState(false);
  const [intent, setIntent] = useState<EditableIntent>('sale');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [returnCondition, setReturnCondition] = useState<ReturnCondition>('restock');
  const [parsedItems, setParsedItems] = useState<LineItem[]>([]);
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  const stopMediaResources = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const resetModal = useCallback(() => {
    stopMediaResources();
    setPhase('idle');
    setElapsedSec(0);
    setErrorMsg('');
    setShowTextFallback(IS_DEMO_MODE);
    setManualPhrase('');
    setTranscript('');
    setWasUnknownIntent(false);
    setIntent('debt');
    setSelectedCustomerId('');
    setNewCustomerName('');
    setAmountRaw('');
    setPaymentMethod('cash');
    setComment('');
    setFormError('');
  }, [stopMediaResources]);

  useEffect(() => {
    if (!open) {
      stopMediaResources();
      return;
    }
    resetModal();
  }, [open, resetModal, stopMediaResources]);

  const applyParsedResult = useCallback(
    (parsed: ParsedVoiceResult) => {
      setTranscript(parsed.transcript);
      const isUnknown = parsed.intent === 'unknown';
      setWasUnknownIntent(isUnknown);
      const mappedIntent: EditableIntent =
        parsed.intent === 'unknown' || parsed.intent === 'restock'
          ? 'sale'
          : parsed.intent;
      setIntent(mappedIntent);
      setAmountRaw(parsed.amount !== null ? String(parsed.amount).replace('.', ',') : '');
      setPaymentMethod(parsed.payment_method);
      setReturnCondition(parsed.return_condition ?? 'restock');
      setParsedItems(
        (parsed.items ?? []).map((it) => {
          const prod = products.find((p) => p.id === it.product_id);
          const unitPrice = it.unit_price ?? prod?.sell_price ?? 0;
          return {
            product_id: it.product_id ?? null,
            name: it.name,
            unit: it.unit ?? prod?.unit ?? 'pcs',
            qty: it.qty,
            base_price: prod?.sell_price ?? unitPrice,
            unit_price: unitPrice,
            buy_price: prod?.buy_price ?? null,
          };
        }),
      );
      setComment((parsed.items ?? []).length > 0 ? '' : parsed.comment);
      setFormError('');

      if (parsed.matched_customer_id) {
        setSelectedCustomerId(parsed.matched_customer_id);
        setNewCustomerName('');
      } else if (parsed.customer_name) {
        setSelectedCustomerId(NEW_CUSTOMER_VALUE);
        setNewCustomerName(parsed.customer_name);
      } else {
        setSelectedCustomerId(
          mappedIntent === 'sale' || mappedIntent === 'product_return'
            ? ''
            : customers[0]?.id ?? NEW_CUSTOMER_VALUE,
        );
        setNewCustomerName('');
      }

      setPhase('confirm');
      triggerHapticNotification('success');
    },
    [customers, products],
  );

  const handleAnalyzeText = (phrase: string) => {
    const clean = phrase.trim();
    if (!clean) return;
    triggerHapticImpact('light');
    setErrorMsg('');
    const parsed = parseVoiceTextLocally(clean, customers, products);
    applyParsedResult(parsed);
  };

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === 'recording') {
      triggerHapticImpact('light');
      recorder.stop();
    }
  }, []);

  const startRecording = async () => {
    setErrorMsg('');

    if (IS_DEMO_MODE) {
      triggerHapticSelection();
      setShowTextFallback(true);
      setErrorMsg(t.voiceDemoModeNotice);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setShowTextFallback(true);
      setErrorMsg(t.voiceNotSupported);
      triggerHapticNotification('warning');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = selectSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const durationMs = Date.now() - startedAtRef.current;
        const resolvedMime = recorder.mimeType || mimeType || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: resolvedMime });
        stopMediaResources();

        if (audioBlob.size < 400 || durationMs < 350) {
          setPhase('idle');
          setErrorMsg(t.voiceEmptyRecording);
          triggerHapticNotification('warning');
          return;
        }

        setPhase('processing');
        try {
          const parsed = await parseVoiceAudioRemote({
            audioBlob,
            mimeType: resolvedMime,
            customers,
            products,
            language: lang,
          });
          applyParsedResult(parsed);
        } catch {
          setPhase('idle');
          setShowTextFallback(true);
          setErrorMsg(t.voiceServerUnavailable);
          triggerHapticNotification('error');
        }
      };

      startedAtRef.current = Date.now();
      setElapsedSec(0);
      setPhase('recording');
      triggerHapticImpact('medium');
      recorder.start();

      timerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setElapsedSec(sec);
        if (sec >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch {
      stopMediaResources();
      setPhase('idle');
      setShowTextFallback(true);
      setErrorMsg(t.voicePermissionDenied);
      triggerHapticNotification('error');
    }
  };

  const handleConfirmSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (intent === 'shopping_list') {
      const itemName = comment.trim() || transcript.trim();
      if (!itemName) return;
      setFormError('');
      const ok = await onConfirm({ kind: 'shopping_list', itemName });
      if (ok) onClose();
      return;
    }

    const parsedAmount = parseDecimalInput(amountRaw);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError(t.txAmountError);
      triggerHapticNotification('error');
      return;
    }

    if (intent === 'debt' || intent === 'payment') {
      const isNew = selectedCustomerId === NEW_CUSTOMER_VALUE;
      const trimmedNewName = newCustomerName.trim();
      if (isNew && !trimmedNewName) {
        setFormError(t.voiceCustomerRequiredError);
        triggerHapticNotification('error');
        return;
      }
      if (!isNew && !selectedCustomerId) {
        setFormError(t.voiceCustomerRequiredError);
        triggerHapticNotification('error');
        return;
      }

      setFormError('');
      const ok = await onConfirm({
        kind: intent,
        customerId: isNew ? null : selectedCustomerId,
        newCustomerName: isNew ? trimmedNewName : null,
        amount: parsedAmount,
        comment: comment.trim(),
        items: parsedItems.length > 0 ? parsedItems : null,
      });
      if (ok) onClose();
      return;
    }

    if (intent === 'sale') {
      setFormError('');
      const ok = await onConfirm({
        kind: 'sale',
        customerId:
          selectedCustomerId && selectedCustomerId !== NEW_CUSTOMER_VALUE
            ? selectedCustomerId
            : null,
        amount: parsedAmount,
        paymentMethod,
        comment: comment.trim(),
        items: parsedItems.length > 0 ? parsedItems : null,
      });
      if (ok) onClose();
      return;
    }

    if (intent === 'product_return') {
      setFormError('');
      const ok = await onConfirm({
        kind: 'product_return',
        customerId:
          selectedCustomerId && selectedCustomerId !== NEW_CUSTOMER_VALUE
            ? selectedCustomerId
            : null,
        amount: parsedAmount,
        condition: returnCondition,
        paymentMethod,
        comment: comment.trim(),
        items: parsedItems.length > 0 ? parsedItems : null,
      });
      if (ok) onClose();
      return;
    }

    setFormError('');
    const ok = await onConfirm({
      kind: intent,
      amount: parsedAmount,
      paymentMethod,
      category: inferCashCategory(intent, comment),
      comment: comment.trim(),
    });
    if (ok) onClose();
  };

  const isCustomerIntent =
    intent === 'debt' || intent === 'payment' || intent === 'sale' || intent === 'product_return';
  const intentOptions: Array<{ id: EditableIntent; label: string }> = [
    { id: 'sale', label: t.voiceIntentSale },
    { id: 'debt', label: t.voiceIntentDebt },
    { id: 'payment', label: t.voiceIntentPayment },
    { id: 'cash_expense', label: t.voiceIntentCashExpense },
    { id: 'product_return', label: t.voiceIntentReturn },
    { id: 'shopping_list', label: t.voiceIntentShopping },
  ];

  const formattedTimer = `00:${String(Math.min(MAX_RECORDING_SECONDS, elapsedSec)).padStart(2, '0')}`;

  return (
    <ModalSheet
      open={open}
      onClose={() => {
        stopMediaResources();
        onClose();
      }}
      title={t.voiceModalTitle}
      closeLabel={t.close}
    >
      {phase !== 'confirm' ? (
        <div className="flex flex-col items-center gap-4 pb-1">
          {/* Microphone Capture Trigger */}
          <div className="relative mt-1 flex flex-col items-center">
            {phase === 'recording' && (
              <span
                aria-hidden="true"
                className="absolute inset-0 h-24 w-24 animate-ping rounded-full bg-red-500/30"
              />
            )}

            <button
              type="button"
              disabled={phase === 'processing'}
              onClick={() => {
                if (phase === 'recording') {
                  stopRecording();
                } else {
                  void startRecording();
                }
              }}
              aria-label={phase === 'recording' ? t.voiceTapToStop : t.voiceTapToStart}
              className={`relative z-10 inline-flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-all active:scale-95 disabled:opacity-70 ${
                phase === 'recording'
                  ? 'bg-[var(--danger)] ring-4 ring-red-500/25'
                  : 'bg-[var(--color-accent)] ring-4 ring-[var(--color-accent-soft)] hover:bg-[var(--accent-hover)]'
              }`}
            >
              {phase === 'processing' ? (
                <Loader2 className="h-9 w-9 animate-spin keep-motion" aria-hidden="true" />
              ) : phase === 'recording' ? (
                <Square className="h-8 w-8 fill-current" aria-hidden="true" />
              ) : (
                <Mic className="h-9 w-9" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="text-center">
            <p className="text-sm font-extrabold text-[var(--text)]">
              {phase === 'processing'
                ? t.voiceProcessingText
                : phase === 'recording'
                  ? `${t.voiceTapToStop} · ${formattedTimer}`
                  : t.voiceTapToStart}
            </p>
            <p className="mt-1 max-w-[34ch] text-xs leading-relaxed text-[var(--text-muted)]">
              {phase === 'recording' ? t.voiceAutoStopHint : t.voiceListeningHint}
            </p>
          </div>

          {errorMsg && (
            <div
              role="status"
              className="flex w-full items-start gap-2 rounded-2xl border border-amber-500/30 bg-[var(--warning-soft)] p-3 text-xs font-medium text-[var(--warning-ink)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Demo Mode / Fallback Quick Sample Phrases + Text Tester */}
          {showTextFallback && phase === 'idle' && (
            <div className="flex w-full flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]/70 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-accent)]">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.voiceDemoTryExamplesLabel}</span>
              </div>

              <div className="flex flex-col gap-1.5">
                {t.voiceSampleV8.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => handleAnalyzeText(phrase)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-left text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] active:scale-[0.99]"
                  >
                    «{phrase}»
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-1.5 pt-1">
                <label
                  htmlFor={textInputId}
                  className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]"
                >
                  {t.voiceTextFallbackLabel}
                </label>
                <div className="flex gap-2">
                  <input
                    id={textInputId}
                    type="text"
                    value={manualPhrase}
                    onChange={(e) => setManualPhrase(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAnalyzeText(manualPhrase);
                      }
                    }}
                    placeholder={t.voiceTextFallbackPlaceholder}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]/70"
                  />
                  <button
                    type="button"
                    disabled={!manualPhrase.trim()}
                    onClick={() => handleAnalyzeText(manualPhrase)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent)] px-3.5 text-xs font-bold text-[var(--accent-text)] transition-all hover:bg-[var(--accent-hover)] active:scale-95 disabled:opacity-45"
                  >
                    {t.voiceTextAnalyzeBtn}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Confirmation Screen — Always verify before saving */
        <form onSubmit={handleConfirmSubmit} noValidate className="flex flex-col gap-3.5">
          {transcript && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                {t.voiceTranscriptLabel}
              </p>
              <p className="mt-1 text-sm font-semibold text-[var(--text)]">«{transcript}»</p>
            </div>
          )}

          {wasUnknownIntent && (
            <p className="rounded-xl bg-[var(--warning-soft)] px-3 py-2 text-xs font-semibold text-[var(--warning-ink)]">
              {t.voiceUnknownIntentHint}
            </p>
          )}

          {/* Operation Type Switcher */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {t.voiceIntentLabel}
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {intentOptions.map((opt) => {
                const active = intent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      triggerHapticSelection();
                      setIntent(opt.id);
                    }}
                    className={`min-h-10 rounded-xl border px-2 text-xs font-bold transition-all active:scale-95 ${
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer Selector (for debt / payment) */}
          {isCustomerIntent && (
            <div className="flex flex-col gap-2">
              <label
                htmlFor={customerSelectId}
                className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
              >
                {t.voiceCustomerLabel}
              </label>
              <select
                id={customerSelectId}
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  if (formError) setFormError('');
                }}
                className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)]"
              >
                <option value="" disabled>
                  {t.voiceSelectCustomerPlaceholder}
                </option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={NEW_CUSTOMER_VALUE}>
                  {t.voiceCreateNewCustomerOption(
                    newCustomerName.trim() || t.voiceNewCustomerNamePlaceholder,
                  )}
                </option>
              </select>

              {selectedCustomerId === NEW_CUSTOMER_VALUE && (
                <div className="relative flex items-center">
                  <UserPlus
                    className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--color-accent)]"
                    aria-hidden="true"
                  />
                  <input
                    id={newCustomerId}
                    type="text"
                    maxLength={80}
                    value={newCustomerName}
                    onChange={(e) => {
                      setNewCustomerName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder={t.voiceNewCustomerNamePlaceholder}
                    className="min-h-11 w-full rounded-xl border border-[var(--color-accent)]/50 bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--text)]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Payment Method (for cash_income / cash_expense) */}
          {!isCustomerIntent && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={paymentMethod === 'cash'}
                onClick={() => {
                  triggerHapticSelection();
                  setPaymentMethod('cash');
                }}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${
                  paymentMethod === 'cash'
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                }`}
              >
                <Banknote className="h-4 w-4" aria-hidden="true" />
                {t.cashMethodCash}
              </button>
              <button
                type="button"
                aria-pressed={paymentMethod === 'qr_card'}
                onClick={() => {
                  triggerHapticSelection();
                  setPaymentMethod('qr_card');
                }}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${
                  paymentMethod === 'qr_card'
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]'
                }`}
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                {t.cashMethodQrFull}
              </button>
            </div>
          )}

          {/* Editable Amount & Comment */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor={amountId} className="text-xs font-semibold text-[var(--text)]">
                {t.txAmountLabel}
              </label>
              <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3">
                <input
                  id={amountId}
                  type="text"
                  inputMode="decimal"
                  value={amountRaw}
                  onChange={(e) => {
                    setAmountRaw(e.target.value.replace(/[^\d.,]/g, ''));
                    if (formError) setFormError('');
                  }}
                  placeholder="0"
                  className="min-h-12 w-full bg-transparent text-xl font-extrabold text-[var(--text)] tabular-nums focus:outline-none"
                />
                <span className="ml-1 text-sm font-bold text-[var(--text-muted)]">
                  {t.currencyShort}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor={commentId} className="text-xs font-semibold text-[var(--text)]">
                {t.txCommentLabel}
              </label>
              <input
                id={commentId}
                type="text"
                maxLength={140}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t.txCommentPlaceholder}
                className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-semibold text-[var(--danger-ink)]">
              {formError}
            </p>
          )}

          {/* Confirm & Retry Actions */}
          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-accent)] px-4 text-sm font-bold text-[var(--accent-text)] shadow-sm transition-all hover:bg-[var(--accent-hover)] active:scale-[0.98] disabled:opacity-60"
            >
              <Check className="h-5 w-5" aria-hidden="true" />
              <span>{isSaving ? t.saving : t.voiceConfirmSaveBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHapticImpact('light');
                setPhase('idle');
                setFormError('');
              }}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-xs font-bold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.voiceRecordAgainBtn}</span>
            </button>
          </div>
        </form>
      )}
    </ModalSheet>
  );
}
