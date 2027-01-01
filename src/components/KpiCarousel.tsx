import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { setHorizontalGestureActive } from '../hooks/useScrollDirection';
import { translations } from '../i18n/translations';
import type { Language } from '../types';
import { haptics } from '../utils/haptics';

export interface KpiCarouselProps {
  slides: Array<{ id: string; content: ReactNode }>;
  language: Language;
  ariaLabel?: string;
  className?: string;
}

const SWIPE_THRESHOLD_PX = 65;
const FLICK_VELOCITY_PX_MS = 0.45;

/**
 * Apple Wallet–style 60fps GPU Card Deck (Pointer Events, transform + opacity only).
 * - Top card drags 1:1 horizontally with subtle tilt (`rotate(dragX * 0.02deg)`).
 * - Cards underneath peek out by 12px / 22px and spring up smoothly on swipe.
 * - Preserves vertical page scrolling via `touch-pan-y` and axis locking.
 */
export function KpiCarousel({
  slides,
  language,
  ariaLabel,
  className = '',
}: KpiCarouselProps) {
  const t = translations[language];
  const count = slides.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exiting, setExiting] = useState<{ index: number; dir: -1 | 1 } | null>(null);

  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startTimeRef = useRef(0);
  const axisRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const dragXRef = useRef(0);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  const safeActiveIndex = count > 0 ? activeIndex % count : 0;

  const advanceDeck = useCallback(
    (dir: -1 | 1) => {
      if (count <= 1) return;
      const leavingIndex = safeActiveIndex;
      const nextIndex = dir === -1 ? (leavingIndex + 1) % count : (leavingIndex - 1 + count) % count;

      setExiting({ index: leavingIndex, dir });
      setActiveIndex(nextIndex);
      haptics.selection();

      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      exitTimerRef.current = window.setTimeout(() => {
        setExiting(null);
        exitTimerRef.current = null;
      }, 260);
    },
    [count, safeActiveIndex],
  );

  const jumpToSlide = useCallback(
    (targetIdx: number) => {
      if (targetIdx === safeActiveIndex || count <= 1) return;
      const dir: -1 | 1 = targetIdx > safeActiveIndex ? -1 : 1;
      setExiting({ index: safeActiveIndex, dir });
      setActiveIndex(targetIdx);
      haptics.selection();

      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      exitTimerRef.current = window.setTimeout(() => {
        setExiting(null);
        exitTimerRef.current = null;
      }, 260);
    },
    [count, safeActiveIndex],
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input')) return;

    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    startTimeRef.current = performance.now();
    axisRef.current = 'none';
    dragXRef.current = 0;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (axisRef.current === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.1) {
        axisRef.current = 'vertical';
        return;
      }
      axisRef.current = 'horizontal';
      setHorizontalGestureActive(true);
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    if (axisRef.current !== 'horizontal') return;
    dragXRef.current = dx;
    setDragX(dx);
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (pointerIdRef.current !== e.pointerId) return;

    const wasHorizontal = axisRef.current === 'horizontal';
    const finalDx = dragXRef.current;
    const elapsed = Math.max(1, performance.now() - startTimeRef.current);
    const velocity = finalDx / elapsed;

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
    dragXRef.current = 0;
    setIsDragging(false);
    setDragX(0);

    if (cancelled || !wasHorizontal) return;

    const triggered =
      Math.abs(finalDx) > SWIPE_THRESHOLD_PX || Math.abs(velocity) > FLICK_VELOCITY_PX_MS;
    if (triggered) {
      advanceDeck(finalDx < 0 ? -1 : 1);
    }
  };

  if (count === 0) return null;

  const dragProgress = Math.min(1, Math.abs(dragX) / 140);
  const deckBottomPad = count >= 3 ? 'pb-6' : count === 2 ? 'pb-3.5' : '';

  return (
    <section aria-label={ariaLabel} className={`mb-3.5 overflow-x-clip ${className}`}>
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
        onDragStart={(e) => e.preventDefault()}
        className={`relative select-none touch-pan-y ${deckBottomPad}`}
      >
        {/* Invisible spacer to give the absolute deck natural height matching the active card */}
        <div aria-hidden="true" className="invisible pointer-events-none">
          {slides[safeActiveIndex]?.content}
        </div>

        {/* Stacked Wallet Cards */}
        {slides.map((slide, idx) => {
          const isExiting = exiting?.index === idx;
          const rel = (idx - safeActiveIndex + count) % count;

          let zClass = 'z-0';
          let transform = 'translate3d(0, 24px, 0) scale(0.88)';
          let opacity = 0;
          let pointerClass = 'pointer-events-none';

          if (isExiting && exiting) {
            zClass = 'z-40';
            transform = `translate3d(${exiting.dir * 112}%, -6px, 0) rotate(${exiting.dir * 7}deg) scale(0.96)`;
            opacity = 0;
            pointerClass = 'pointer-events-none';
          } else if (rel === 0) {
            zClass = 'z-30';
            const tilt = isDragging ? dragX * 0.02 : 0;
            transform = `translate3d(${dragX}px, 0, 0) rotate(${tilt}deg) scale(1)`;
            opacity = 1;
            pointerClass = 'pointer-events-auto cursor-grab active:cursor-grabbing';
          } else if (rel === 1) {
            zClass = 'z-20';
            const y = 12 - dragProgress * 6;
            const scale = 0.95 + dragProgress * 0.03;
            transform = `translate3d(0, ${y}px, 0) scale(${scale})`;
            opacity = 0.78 + dragProgress * 0.14;
            pointerClass = 'pointer-events-none';
          } else if (rel === 2) {
            zClass = 'z-10';
            const y = 22 - dragProgress * 5;
            const scale = 0.9 + dragProgress * 0.025;
            transform = `translate3d(0, ${y}px, 0) scale(${scale})`;
            opacity = 0.45 + dragProgress * 0.15;
            pointerClass = 'pointer-events-none';
          }

          const transitionClass =
            isDragging && rel === 0
              ? 'transition-none'
              : 'transition-[transform,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)]';

          return (
            <div
              key={slide.id}
              aria-hidden={rel !== 0}
              className={`absolute inset-x-0 top-0 will-change-transform ${zClass} ${pointerClass} ${transitionClass}`}
              style={{ transform, opacity }}
            >
              {slide.content}
            </div>
          );
        })}
      </div>

      {/* Capsule Indicator Dots */}
      {count > 1 && (
        <div
          className="mt-2 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label={ariaLabel}
        >
          {slides.map((slide, idx) => {
            const isActive = idx === safeActiveIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={t.carouselDotAria(idx + 1, count)}
                onClick={() => jumpToSlide(idx)}
                className="inline-flex h-5 items-center justify-center px-0.5 focus-visible:outline-2"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-200 ${
                    isActive
                      ? 'w-5 bg-[var(--color-accent)]'
                      : 'w-1.5 bg-[var(--border-strong)] hover:bg-[var(--text-muted)]/60'
                  }`}
                />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
