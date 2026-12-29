import { Trash2 } from 'lucide-react';
import { ModalSheet } from './ModalSheet';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  closeLabel,
  isBusy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <ModalSheet
      open={open}
      onClose={onCancel}
      title={title}
      closeLabel={closeLabel}
      variant="centered"
    >
      <p className="mb-5 text-sm leading-relaxed text-[var(--text-muted)]">{body}</p>
      <div className="flex gap-2.5">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          disabled={isBusy}
          className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isBusy}
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--danger)] px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--danger-hover)] active:scale-[0.98] disabled:opacity-60"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {confirmLabel}
        </button>
      </div>
    </ModalSheet>
  );
}
