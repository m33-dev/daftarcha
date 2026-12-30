import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Lock, Pencil, Trash2 } from 'lucide-react';
import { triggerHapticImpact } from '../lib/telegram';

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

const SWIPE_THRESHOLD = 56;
const LEFT_EDGE_GUARD_PX = 24;
const MAX_TRAVEL_PX = 104;

function dampDrag(dx: number): number {
  const abs = Math.abs(dx);
  const sign = dx < 0 ? -1 : 1;
  if (abs <= 76) return dx;
  const extra = abs - 76;
  return sign * Math.min(MAX_TRAVEL_PX, 76 + extra * 0.35);
}

/**
 * Native Pointer-Events iOS-style swipeable list row:
 * - Swipe right (> 56px) -> Edit
 * - Swipe left (< -56px) -> Delete
 * - Protects left 24px viewport edge (iOS/Telegram Back gesture) and locks vertical scrolling cleanly.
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
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const pointerIdRef = useRef<number | null>(null);
  const axisRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const currentDxRef = useRef(0);
  const crossedThresholdRef = useRef<'none' | 'edit' | 'delete'>('none');
  const suppressClickUntilRef = useRef(0);

  const hasRightAction = Boolean(onEdit || onLockedAction);
  const hasLeftAction = Boolean(onDelete || onLockedAction);

  const resetSwipe = useCallback(() => {
    pointerIdRef.current = null;
    axisRef.current = 'none';
    currentDxRef.current = 0;
    crossedThresholdRef.current = 'none';
    setIsDragging(false);
    setOffsetX(0);
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Protect iOS/Telegram edge-swipe Back gesture
    if (e.clientX < LEFT_EDGE_GUARD_PX) return;
    // Do not hijack gestures initiated directly on interactive inner buttons/inputs
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;

    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    axisRef.current = 'none';
    currentDxRef.current = 0;
    crossedThresholdRef.current = 'none';
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const rawDx = e.clientX - startXRef.current;
    const rawDy = e.clientY - startYRef.current;

    if (axisRef.current === 'none') {
      if (Math.abs(rawDx) < 8 && Math.abs(rawDy) < 8) return;
      if (Math.abs(rawDy) > Math.abs(rawDx) * 1.1) {
        axisRef.current = 'vertical';
        return;
      }
      axisRef.current = 'horizontal';
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore if pointer already released
      }
    }

    if (axisRef.current !== 'horizontal') return;

    // Restrict direction if no handler exists on that side
    let allowedDx = rawDx;
    if (allowedDx > 0 && !hasRightAction) allowedDx = 0;
    if (allowedDx < 0 && !hasLeftAction) allowedDx = 0;

    const damped = dampDrag(allowedDx);
    currentDxRef.current = damped;
    setOffsetX(damped);

    if (damped >= SWIPE_THRESHOLD && crossedThresholdRef.current !== 'edit') {
      crossedThresholdRef.current = 'edit';
      triggerHapticImpact('light');
    } else if (damped <= -SWIPE_THRESHOLD && crossedThresholdRef.current !== 'delete') {
      crossedThresholdRef.current = 'delete';
      triggerHapticImpact('light');
    } else if (Math.abs(damped) < SWIPE_THRESHOLD - 8 && crossedThresholdRef.current !== 'none') {
      crossedThresholdRef.current = 'none';
    }
  };

  const finishGesture = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;
    const wasHorizontal = axisRef.current === 'horizontal';
    const finalDx = currentDxRef.current;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    resetSwipe();

    if (wasHorizontal) {
      suppressClickUntilRef.current = Date.now() + 180;
    }

    if (cancelled || !wasHorizontal) return;

    if (finalDx >= SWIPE_THRESHOLD) {
      const action = canEdit && onEdit ? onEdit : onLockedAction;
      if (action) {
        // Defer past the browser's pointerup -> mouseup -> click turn so native
        // <dialog closedby="any"> does not immediately light-dismiss the opened modal.
        window.setTimeout(() => action(), 50);
      }
    } else if (finalDx <= -SWIPE_THRESHOLD) {
      const action = canDelete && onDelete ? onDelete : onLockedAction;
      if (action) {
        window.setTimeout(() => action(), 50);
      }
    }
  };

  const isEditReady = offsetX >= SWIPE_THRESHOLD;
  const isDeleteReady = offsetX <= -SWIPE_THRESHOLD;
  const progress = Math.min(1, Math.abs(offsetX) / SWIPE_THRESHOLD);

  return (
    <div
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
        }
      }}
    >
      {/* Background action tray revealed only while swiping */}
      {offsetX !== 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-between"
        >
          {offsetX > 0 ? (
            <div
              className={`flex h-full w-full items-center justify-start gap-2 pl-4 text-white transition-colors duration-150 ${
                canEdit
                  ? isEditReady
                    ? 'bg-sky-600'
                    : 'bg-sky-500/85'
                  : 'bg-zinc-500/90'
              }`}
              style={{ opacity: Math.max(0.35, progress) }}
            >
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition-transform duration-150 ${
                  isEditReady ? 'scale-110' : 'scale-95'
                }`}
              >
                {canEdit ? <Pencil className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              </span>
              <span className="text-xs font-bold tracking-wide">{editLabel}</span>
            </div>
          ) : (
            <div
              className={`flex h-full w-full items-center justify-end gap-2 pr-4 text-white transition-colors duration-150 ${
                canDelete
                  ? isDeleteReady
                    ? 'bg-rose-600'
                    : 'bg-rose-500/85'
                  : 'bg-zinc-500/90'
              }`}
              style={{ opacity: Math.max(0.35, progress) }}
            >
              <span className="text-xs font-bold tracking-wide">{deleteLabel}</span>
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20 transition-transform duration-150 ${
                  isDeleteReady ? 'scale-110' : 'scale-95'
                }`}
              >
                {canDelete ? <Trash2 className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Sliding foreground content */}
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
