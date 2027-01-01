import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Lock, Pencil, Trash2 } from 'lucide-react';
import { setHorizontalGestureActive } from '../hooks/useScrollDirection';
import { haptics } from '../utils/haptics';

export interface SwipeableExtraAction {
  label: string;
  icon: ReactNode;
  colorClass: string;
  onClick: () => void;
  canPerform?: boolean;
}

interface SwipeableRowProps {
  children: ReactNode;
  extraAction?: SwipeableExtraAction;
  onEdit?: () => void;
  onDelete?: () => void;
  canEdit?: boolean;
  canDelete?: boolean;
  onLockedAction?: () => void;
  editLabel: string;
  deleteLabel: string;
  disabled?: boolean;
  className?: string;
}

const BUTTON_WIDTH = 68;
const OPEN_THRESHOLD_PX = 52;
const LEFT_EDGE_GUARD_PX = 24;
const MAX_OVERDRAG_PX = 24;

// Lightweight single-open-row bus so only one SwipeableRow is open across the viewport
let activeOpenRowId: string | null = null;
const openRowListeners = new Set<(id: string | null) => void>();

function broadcastOpenRow(id: string | null): void {
  if (activeOpenRowId === id) return;
  activeOpenRowId = id;
  for (const listener of openRowListeners) {
    listener(id);
  }
}

function clampLeftSwipe(x: number, trayWidth: number): number {
  if (x > 0) return 0; // Right swipe completely disabled
  if (x >= -trayWidth) return x;
  const extra = Math.abs(x) - trayWidth;
  return -(trayWidth + Math.min(MAX_OVERDRAG_PX, extra * 0.3));
}

/**
 * Classic iOS left-swipe row supporting 2 or 3 action buttons (`68px` each):
 * - Left swipe only (`deltaX < 0`); right swipe is disabled.
 * - Snaps open at `-136px` (2 buttons) or `-204px` (3 buttons).
 * - Never triggers actions automatically on swipe; requires an explicit button tap.
 * - Only one row can be open at a time; tapping outside, tapping the row, or scrolling closes it.
 */
export function SwipeableRow({
  children,
  extraAction,
  onEdit,
  onDelete,
  canEdit = true,
  canDelete = true,
  onLockedAction,
  editLabel,
  deleteLabel,
  disabled = false,
  className = '',
}: SwipeableRowProps) {
  const rowId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trayWidth = extraAction ? BUTTON_WIDTH * 3 : BUTTON_WIDTH * 2;

  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const baseOffsetRef = useRef(0);
  const currentXRef = useRef(0);
  const pointerIdRef = useRef<number | null>(null);
  const axisRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const suppressClickUntilRef = useRef(0);

  const closeRow = useCallback(() => {
    setIsOpen(false);
    setIsDragging(false);
    setOffsetX(0);
    currentXRef.current = 0;
    if (activeOpenRowId === rowId) {
      broadcastOpenRow(null);
    }
  }, [rowId]);

  const openRow = useCallback(() => {
    const wasOpen = activeOpenRowId === rowId;
    setIsOpen(true);
    setIsDragging(false);
    setOffsetX(-trayWidth);
    currentXRef.current = -trayWidth;
    broadcastOpenRow(rowId);
    if (!wasOpen) {
      haptics.light();
    }
  }, [rowId, trayWidth]);

  useEffect(() => {
    const listener = (openId: string | null) => {
      if (openId !== rowId) {
        setIsOpen(false);
        setOffsetX(0);
        currentXRef.current = 0;
      }
    };
    openRowListeners.add(listener);
    return () => {
      openRowListeners.delete(listener);
      if (activeOpenRowId === rowId) {
        activeOpenRowId = null;
      }
    };
  }, [rowId]);

  useEffect(() => {
    if (!isOpen) return;

    const handleScroll = () => {
      closeRow();
    };
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        closeRow();
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
    };
  }, [isOpen, closeRow]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-swipe-action="true"]')) return;
    if (target?.closest('button, a, input, textarea, select')) return;

    if (!isOpen && e.clientX < LEFT_EDGE_GUARD_PX) return;

    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    baseOffsetRef.current = isOpen ? -trayWidth : 0;
    currentXRef.current = baseOffsetRef.current;
    axisRef.current = 'none';
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (axisRef.current === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        axisRef.current = 'vertical';
        return;
      }
      if (!isOpen && dx > 0) {
        axisRef.current = 'vertical';
        return;
      }
      axisRef.current = 'horizontal';
      setHorizontalGestureActive(true);
      setIsDragging(true);
      if (activeOpenRowId && activeOpenRowId !== rowId) {
        broadcastOpenRow(null);
      }
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    if (axisRef.current !== 'horizontal') return;

    const nextX = clampLeftSwipe(baseOffsetRef.current + dx, trayWidth);
    currentXRef.current = nextX;
    setOffsetX(nextX);
  };

  const finishGesture = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const wasHorizontal = axisRef.current === 'horizontal';
    const finalX = currentXRef.current;

    if (wasHorizontal) {
      setHorizontalGestureActive(false);
    }

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    pointerIdRef.current = null;
    axisRef.current = 'none';
    setIsDragging(false);

    if (!wasHorizontal) return;

    suppressClickUntilRef.current = Date.now() + 260;

    if (cancelled) {
      if (isOpen) openRow();
      else closeRow();
      return;
    }

    if (!isOpen) {
      if (finalX <= -OPEN_THRESHOLD_PX) {
        openRow();
      } else {
        closeRow();
      }
    } else {
      if (finalX > -(trayWidth - 40)) {
        closeRow();
      } else {
        openRow();
      }
    }
  };

  const handleExtraClick = () => {
    closeRow();
    if (!extraAction) return;
    const allowed = extraAction.canPerform !== false;
    const action = allowed ? extraAction.onClick : onLockedAction;
    if (action) {
      window.setTimeout(() => action(), 50);
    }
  };

  const handleEditClick = () => {
    closeRow();
    const action = canEdit && onEdit ? onEdit : onLockedAction;
    if (action) {
      window.setTimeout(() => action(), 50);
    }
  };

  const handleDeleteClick = () => {
    closeRow();
    const action = canDelete && onDelete ? onDelete : onLockedAction;
    if (action) {
      window.setTimeout(() => action(), 50);
    }
  };

  const trayVisible = isOpen || offsetX < -2;

  return (
    <div
      ref={rootRef}
      className={`relative overflow-hidden select-none touch-pan-y ${className}`}
      onDragStart={(e) => e.preventDefault()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishGesture(e, false)}
      onPointerCancel={(e) => finishGesture(e, true)}
      onClickCapture={(e) => {
        if (Date.now() < suppressClickUntilRef.current) {
          e.stopPropagation();
          e.preventDefault();
          return;
        }
        const target = e.target as HTMLElement | null;
        if (isOpen && !target?.closest('[data-swipe-action="true"]')) {
          e.stopPropagation();
          e.preventDefault();
          closeRow();
        }
      }}
    >
      {/* Right-side Action Buttons Tray (2 or 3 buttons, 68px each) */}
      {trayVisible && (
        <div
          className="absolute inset-y-0 right-0 z-0 flex items-stretch"
          style={{ width: `${trayWidth}px` }}
          aria-hidden={!isOpen}
        >
          {extraAction && (
            <button
              type="button"
              data-swipe-action="true"
              tabIndex={isOpen ? 0 : -1}
              onClick={handleExtraClick}
              style={{ width: `${BUTTON_WIDTH}px` }}
              className={`flex flex-col items-center justify-center gap-1 px-1 text-white transition-colors active:opacity-85 ${
                extraAction.canPerform !== false
                  ? extraAction.colorClass
                  : 'bg-zinc-500 hover:bg-zinc-600'
              }`}
            >
              {extraAction.canPerform !== false ? (
                extraAction.icon
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="text-[11px] font-bold leading-none">{extraAction.label}</span>
            </button>
          )}

          <button
            type="button"
            data-swipe-action="true"
            tabIndex={isOpen ? 0 : -1}
            onClick={handleEditClick}
            style={{ width: `${BUTTON_WIDTH}px` }}
            className={`flex flex-col items-center justify-center gap-1 px-1 text-white transition-colors active:opacity-85 ${
              canEdit ? 'bg-sky-600 hover:bg-sky-700' : 'bg-zinc-500 hover:bg-zinc-600'
            }`}
          >
            {canEdit ? (
              <Pencil className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="text-[11px] font-bold leading-none">{editLabel}</span>
          </button>

          <button
            type="button"
            data-swipe-action="true"
            tabIndex={isOpen ? 0 : -1}
            onClick={handleDeleteClick}
            style={{ width: `${BUTTON_WIDTH}px` }}
            className={`flex flex-col items-center justify-center gap-1 px-1 text-white transition-colors active:opacity-85 ${
              canDelete ? 'bg-rose-600 hover:bg-rose-700' : 'bg-zinc-600 hover:bg-zinc-700'
            }`}
          >
            {canDelete ? (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="text-[11px] font-bold leading-none">{deleteLabel}</span>
          </button>
        </div>
      )}

      {/* Sliding Foreground Content */}
      <div
        className={
          isDragging
            ? 'relative z-10 will-change-transform'
            : 'relative z-10 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]'
        }
        style={{ transform: `translate3d(${offsetX}px, 0, 0)` }}
      >
        {children}
      </div>
    </div>
  );
}
