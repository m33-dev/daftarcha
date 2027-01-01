import { useEffect, useRef, useState, type RefObject } from 'react';

export type ScrollDirection = 'up' | 'down' | null;

export interface UseScrollDirectionOptions {
  /** Minimum vertical scroll delta in pixels before switching direction. Default: 13 */
  threshold?: number;
  /** Scroll top distance considered "at the top" (always shows controls). Default: 40 */
  topOffset?: number;
  /** Optional scroll container ref; defaults to window scroll */
  targetRef?: RefObject<HTMLElement | null>;
}

export interface ScrollDirectionState {
  direction: ScrollDirection;
  isScrollingDown: boolean;
  isAtTop: boolean;
  /** Convenience boolean: true when floating controls should be visible */
  isVisible: boolean;
}

/**
 * Shared lock count for active horizontal gestures (e.g. KpiCarousel card swipes, SwipeableRow).
 * While > 0 (or within a short cooldown after release), vertical scroll-hide logic is paused
 * so horizontal card swiping NEVER accidentally hides BottomNav or FABs.
 */
let horizontalGestureDepth = 0;
let horizontalGestureCooldownUntil = 0;

export function setHorizontalGestureActive(active: boolean): void {
  if (active) {
    horizontalGestureDepth += 1;
  } else {
    horizontalGestureDepth = Math.max(0, horizontalGestureDepth - 1);
    horizontalGestureCooldownUntil = performance.now() + 260;
  }
}

function isHorizontalGestureLocked(): boolean {
  return horizontalGestureDepth > 0 || performance.now() < horizontalGestureCooldownUntil;
}

/**
 * Tracks strictly vertical scroll direction via requestAnimationFrame with a jitter threshold.
 * - Never hides controls when scrollTop <= 10 (or < topOffset).
 * - Ignores scroll events while a horizontal swipe gesture (KpiCarousel / SwipeableRow) is active.
 */
export function useScrollDirection(
  options: UseScrollDirectionOptions = {},
): ScrollDirectionState {
  const { threshold = 13, topOffset = 40, targetRef } = options;

  const [direction, setDirection] = useState<ScrollDirection>(null);
  const [isAtTop, setIsAtTop] = useState(true);

  const lastScrollYRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    const getScrollPosition = () => {
      const el = targetRef?.current;
      if (el) {
        return {
          scrollTop: Math.max(0, el.scrollTop),
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
        };
      }
      const doc = document.documentElement;
      return {
        scrollTop: Math.max(0, window.scrollY || doc.scrollTop || 0),
        scrollHeight: doc.scrollHeight,
        clientHeight: window.innerHeight || doc.clientHeight,
      };
    };

    const initial = getScrollPosition();
    lastScrollYRef.current = initial.scrollTop;
    setIsAtTop(initial.scrollTop <= Math.max(10, topOffset));
    setDirection(null);

    const update = () => {
      rafIdRef.current = null;
      const { scrollTop, scrollHeight, clientHeight } = getScrollPosition();
      const effectiveTopOffset = Math.max(10, topOffset);
      const atTop = scrollTop <= effectiveTopOffset;
      setIsAtTop(atTop);

      if (atTop) {
        setDirection('up');
        lastScrollYRef.current = scrollTop;
        return;
      }

      // Never hide BottomNav/FAB while swiping KpiCarousel or SwipeableRow horizontally
      if (isHorizontalGestureLocked()) {
        lastScrollYRef.current = scrollTop;
        return;
      }

      // Ignore bottom rubber-band bounce on iOS Safari / Telegram WebView
      const maxScroll = Math.max(0, scrollHeight - clientHeight);
      if (maxScroll > 0 && scrollTop >= maxScroll) {
        lastScrollYRef.current = scrollTop;
        return;
      }

      const deltaY = scrollTop - lastScrollYRef.current;
      if (Math.abs(deltaY) <= Math.max(12, threshold)) {
        return;
      }

      setDirection(deltaY > 0 ? 'down' : 'up');
      lastScrollYRef.current = scrollTop;
    };

    const onScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(update);
    };

    const target: Window | HTMLElement = targetRef?.current ?? window;
    target.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      target.removeEventListener('scroll', onScroll);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [threshold, topOffset, targetRef]);

  const isScrollingDown = direction === 'down' && !isAtTop;

  return {
    direction,
    isScrollingDown,
    isAtTop,
    isVisible: !isScrollingDown,
  };
}
