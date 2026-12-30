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
import { haptics } from '../utils/haptics';

interface SwipeableRowProps {
  children: ReactNode;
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

const ACTION_TRAY_WIDTH = 144; // 72px Edit + 72px Delete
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

function clampLeftSwipe(x: number): number {
  if (x > 0) return 0; // Right swipe completely disabled
  if (x >= -ACTION_TRAY_WIDTH) return x;
  const extra = Math.abs(x) - ACTION_TRAY_WIDTH;
  return -(ACTION_TRAY_WIDTH + Math.min(MAX_OVERDRAG_PX, extra * 0.3));
}

/**
 * Classic iOS left-swipe row:
 * - Left swipe only (`deltaX < 0`); right swipe is disabled.
 * - Snaps open at `-144px` to reveal side-by-side Edit (blue) and Delete (red) buttons.
 * - Never triggers edit/delete automatically on swipe; requires an explicit button tap.
 * - Only one row can be open at a time; tapping outside, tapping the row, or scrolling closes it.
 */
export function SwipeableRow({
  children,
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
    setOffsetX(-ACTION_TRAY_WIDTH);
    currentXRef.current = -ACTION_TRAY_WIDTH;
    broadcastOpenRow(rowId);
    if (!wasOpen) {
      haptics.light();
    }
  }, [rowId]);

  // Close when another SwipeableRow opens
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

  // Close automatically on vertical scroll or pointerdown outside this row while open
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

    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
    };
  }, [isOpen, closeRow]);

  const hasAnyAction = Boolean(onEdit || onDelete || onLockedAction);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || !hasAnyAction) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.clientX < LEFT_EDGE_GUARD_PX) return;

    const target = e.target as HTMLElement | null;
    // Allow action tray buttons and inner inputs/links to handle their own clicks
    if (target?.closest('[data-swipe-action="true"], a, input, select, textarea')) return;
    if (!isOpen && target?.closest('button')) return;

    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    baseOffsetRef.current = isOpen ? -ACTION_TRAY_WIDTH : 0;
    currentXRef.current = baseOffsetRef.current;
    axisRef.current = 'none';
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const rawDx = e.clientX - startXRef.current;
    const rawDy = e.clientY - startYRef.current;

    if (axisRef.current === 'none') {
      if (Math.abs(rawDx) < 8 && Math.abs(rawDy) < 8) return;
      if (Math.abs(rawDy) > Math.abs(rawDx) * 1.1) {
        axisRef.current = 'vertical';
        if (isOpen) closeRow();
        return;
      }
      // If closed and user tries to swipe right, ignore completely
      if (!isOpen && rawDx > 0) {
        axisRef.current = 'vertical';
        return;
      }
      axisRef.current = 'horizontal';
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    if (axisRef.current !== 'horizontal') return;

    const nextX = clampLeftSwipe(baseOffsetRef.current + rawDx);
    currentXRef.current = nextX;
    setOffsetX(nextX);
  };

  const finishGesture = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const wasHorizontal = axisRef.current === 'horizontal';
    const finalX = currentXRef.current;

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

    if (wasHorizontal) {
      suppressClickUntilRef.current = Date.now() + 180;
    }

    if (cancelled || !wasHorizontal) {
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
      // Already open: close if dragged right past half-way
      if (finalX > -(ACTION_TRAY_WIDTH - 40)) {
        closeRow();
      } else {
        openRow();
      }
    }
  };

  const handleEditClick = () => {
    closeRow();
    const action = canEdit && onEdit ? onEdit : onLockedAction;
    if (action) {
      // Defer past click turn so native <dialog closedby="any"> does not light-dismiss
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
        // Tapping the foreground content of an open row closes it cleanly
        const target = e.target as HTMLElement | null;
        if (isOpen && !target?.closest('[data-swipe-action="true"]')) {
          e.stopPropagation();
          e.preventDefault();
          closeRow();
        }
      }}
    >
      {/* Right-side Action Buttons Tray (revealed only on left swipe) */}
      {trayVisible && (
        <div
          className="absolute inset-y-0 right-0 z-0 flex w-[144px] items-stretch"
          aria-hidden={!isOpen}
        >
          <button
            type="button"
            data-swipe-action="true"
            tabIndex={isOpen ? 0 : -1}
            onClick={handleEditClick}
            className={`flex w-[72px] flex-col items-center justify-center gap-1 px-1 text-white transition-colors active:opacity-85 ${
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
            className={`flex w-[72px] flex-col items-center justify-center gap-1 px-1 text-white transition-colors active:opacity-85 ${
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
