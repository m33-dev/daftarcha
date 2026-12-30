import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  variant?: 'sheet' | 'centered';
  footer?: ReactNode;
  children: ReactNode;
}

export function ModalSheet({
  open,
  onClose,
  title,
  closeLabel,
  variant = 'sheet',
  footer,
  children,
}: ModalSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onCloseRef.current();
    };
    dialog.addEventListener('close', handleClose);

    // Light-dismiss fallback for browsers lacking <dialog closedby="any"> (e.g. Safari)
    let cleanupFallback = () => {};
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupFallback();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`modal-sheet ${variant === 'centered' ? 'modal-centered' : ''}`}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {variant === 'sheet' && (
        <div className="flex shrink-0 justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <div className="h-1.5 w-11 rounded-full bg-[var(--border-strong)]" />
        </div>
      )}

      <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-2">
        <h1
          id={titleId}
          className="text-lg font-bold tracking-tight text-[var(--text)]"
        >
          {title}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1"
        style={
          footer
            ? { paddingBottom: '1rem' }
            : { paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))' }
        }
      >
        {children}
      </div>

      {footer && (
        <div
          className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-5 pt-3"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}
        >
          {footer}
        </div>
      )}
    </dialog>
  );
}
