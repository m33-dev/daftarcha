import { useEffect, useRef, useState, type RefObject } from 'react';

export type ScrollDirection = 'up' | 'down' | null;

export interface UseScrollDirectionOptions {
  /** Minimum scroll delta in pixels before switching direction (prevents jitter). Default: 12 */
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
 * Tracks scroll direction via requestAnimationFrame with a jitter threshold.
 * Reveals floating controls when scrolling up or near the top (scrollTop < topOffset),
 * and hides them smoothly when scrolling down through long lists.
 */
export function useScrollDirection(
  options: UseScrollDirectionOptions = {},
): ScrollDirectionState {
  const { threshold = 12, topOffset = 40, targetRef } = options;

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
    setIsAtTop(initial.scrollTop < topOffset);
    setDirection(null);

    const update = () => {
      rafIdRef.current = null;
      const { scrollTop, scrollHeight, clientHeight } = getScrollPosition();
      const atTop = scrollTop < topOffset;
      setIsAtTop(atTop);

      if (atTop) {
        setDirection('up');
        lastScrollYRef.current = scrollTop;
        return;
      }

      // Ignore bottom rubber-band bounce on iOS Safari / Telegram WebView
      const maxScroll = Math.max(0, scrollHeight - clientHeight);
      if (maxScroll > 0 && scrollTop >= maxScroll) {
        lastScrollYRef.current = scrollTop;
        return;
      }

      const delta = scrollTop - lastScrollYRef.current;
      if (Math.abs(delta) < threshold) {
        return;
      }

      setDirection(delta > 0 ? 'down' : 'up');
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
