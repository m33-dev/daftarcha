import { useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';
import { translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticNotification } from '../lib/telegram';
import type { Language } from '../types';
import { ModalSheet } from './ModalSheet';

export type PinModalMode = 'setup' | 'unlock' | 'disable';

interface PinModalProps {
  open: boolean;
  mode: PinModalMode;
  lang: Language;
  onClose: () => void;
  onCompleteSetup?: (pin4: string) => Promise<void>;
  onVerifyPin?: (pin4: string) => Promise<boolean>;
}

const KEYPAD_ROWS: Array<Array<string | null>> = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  [null, '0', 'back'],
];

export function PinModal({
  open,
  mode,
  lang,
  onClose,
  onCompleteSetup,
  onVerifyPin,
}: PinModalProps) {
  const t = translations[lang];

  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDigits('');
    setFirstPin(null);
    setErrorMsg('');
    setIsChecking(false);
  }, [open, mode]);

  const title =
    mode === 'setup'
      ? firstPin
        ? t.pinConfirmTitle
        : t.pinSetupTitle
      : mode === 'disable'
        ? t.pinDisableTitle
        : t.pinUnlockTitle;

  const hint =
    mode === 'setup' ? (firstPin ? t.pinConfirmHint : t.pinEnterHint) : t.pinEnterHint;

  const handleCompleteFourDigits = async (code: string) => {
    if (mode === 'setup') {
      if (!firstPin) {
        triggerHapticImpact('medium');
        setFirstPin(code);
        setDigits('');
        setErrorMsg('');
        return;
      }
      if (code !== firstPin) {
        triggerHapticNotification('error');
        setErrorMsg(t.pinMismatchError);
        setDigits('');
        setFirstPin(null);
        return;
      }
      setIsChecking(true);
      try {
        await onCompleteSetup?.(code);
        triggerHapticNotification('success');
        onClose();
      } finally {
        setIsChecking(false);
      }
      return;
    }

    // unlock or disable
    setIsChecking(true);
    try {
      const ok = (await onVerifyPin?.(code)) ?? false;
      if (!ok) {
        triggerHapticNotification('error');
        setErrorMsg(t.pinWrongError);
        setDigits('');
      } else {
        triggerHapticNotification('success');
        onClose();
      }
    } finally {
      setIsChecking(false);
    }
  };

  const handlePress = (key: string) => {
    if (isChecking) return;
    if (key === 'back') {
      if (!digits) return;
      triggerHapticImpact('light');
      setDigits((prev) => prev.slice(0, -1));
      if (errorMsg) setErrorMsg('');
      return;
    }

    if (digits.length >= 4) return;
    triggerHapticImpact('light');
    if (errorMsg) setErrorMsg('');
    const next = `${digits}${key}`;
    setDigits(next);

    if (next.length === 4) {
      window.setTimeout(() => {
        void handleCompleteFourDigits(next);
      }, 110);
    }
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={title}
      closeLabel={t.close}
      variant="centered"
    >
      <div className="flex flex-col items-center pb-2">
        <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
          {mode === 'setup' ? (
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Lock className="h-6 w-6" aria-hidden="true" />
          )}
        </div>

        <p className="mb-4 text-center text-xs font-medium text-[var(--text-muted)]">{hint}</p>

        {/* 4 iOS PIN Dots */}
        <div
          aria-label={`${digits.length} / 4`}
          className="mb-2 flex items-center justify-center gap-4"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                className={`h-4 w-4 rounded-full border-2 transition-all duration-150 ${
                  errorMsg
                    ? 'border-[var(--danger)] bg-[var(--danger-soft)]'
                    : filled
                      ? 'scale-110 border-[var(--color-accent)] bg-[var(--color-accent)]'
                      : 'border-[var(--border-strong)] bg-transparent'
                }`}
              />
            );
          })}
        </div>

        <div className="mb-4 min-h-[20px] text-center">
          {errorMsg && (
            <p role="alert" className="text-xs font-semibold text-[var(--danger-ink)]">
              {errorMsg}
            </p>
          )}
        </div>

        {/* iOS Numeric Keypad */}
        <div className="grid w-full max-w-[260px] grid-cols-3 gap-3">
          {KEYPAD_ROWS.flat().map((key, idx) => {
            if (key === null) {
              return <div key={`empty-${idx}`} aria-hidden="true" />;
            }
            if (key === 'back') {
              return (
                <button
                  key="back"
                  type="button"
                  onClick={() => handlePress('back')}
                  aria-label={t.back}
                  className="inline-flex h-16 w-full items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] active:scale-90"
                >
                  <Delete className="h-6 w-6" aria-hidden="true" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                onClick={() => handlePress(key)}
                className="inline-flex h-16 w-full items-center justify-center rounded-full bg-[var(--surface-subtle)] text-2xl font-semibold text-[var(--text)] tabular-nums transition-all hover:bg-[var(--surface-hover)] active:scale-90 active:bg-[var(--color-accent-soft)] active:text-[var(--color-accent)]"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>
    </ModalSheet>
  );
}
