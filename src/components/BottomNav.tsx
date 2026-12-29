import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { BarChart3, ShoppingBag, Users, Wallet } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../i18n/translations';
import { triggerHapticImpact, triggerHapticSelection } from '../lib/telegram';
import type { Language, MainTab } from '../types';

interface BottomNavProps {
  activeTab: MainTab;
  language: Language;
  onSelectTab: (tab: MainTab) => void;
}

const DRAG_THRESHOLD_PX = 7;
const MAX_RUBBER_BAND_PX = 7;
const TAB_COUNT = 4;

interface GestureState {
  pointerId: number | null;
  startX: number;
  trackLeft: number;
  tabWidth: number;
  grabOffsetX: number;
  pressedIndex: number;
  hoveredIndex: number;
  isDragging: boolean;
}

/** Smooth asymptotic rubber-band resistance capped at `maxStretch` px past edges */
function applyRubberBand(value: number, min: number, max: number, maxStretch: number): number {
  if (value < min) {
    const over = min - value;
    return min - maxStretch * (1 - Math.exp(-over / 36));
  }
  if (value > max) {
    const over = value - max;
    return max + maxStretch * (1 - Math.exp(-over / 36));
  }
  return value;
}

function clampTabIndex(index: number): number {
  return Math.max(0, Math.min(TAB_COUNT - 1, index));
}

export function BottomNav({ activeTab, language, onSelectTab }: BottomNavProps) {
  const t = translations[language];
  const { navStyle } = useTheme();

  const items = useMemo<Array<{ id: MainTab; label: string; Icon: typeof Users }>>(
    () => [
      { id: 'debts', label: t.navDebts, Icon: Users },
      { id: 'cashbox', label: t.navCashbox, Icon: Wallet },
      { id: 'procurement', label: t.navProcurement, Icon: ShoppingBag },
      { id: 'reports', label: t.navReports, Icon: BarChart3 },
    ],
    [t.navCashbox, t.navDebts, t.navProcurement, t.navReports],
  );

  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeTab),
  );

  const trackRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const trackWidthRef = useRef<number>(0);
  const suppressNextClickRef = useRef<boolean>(false);
  const justReleasedDragRef = useRef<boolean>(false);

  const gestureRef = useRef<GestureState>({
    pointerId: null,
    startX: 0,
    trackLeft: 0,
    tabWidth: 0,
    grabOffsetX: 0,
    pressedIndex: activeIndex,
    hoveredIndex: activeIndex,
    isDragging: false,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  // Track container width dynamically across viewport resizes & orientation changes
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const updateWidth = () => {
      trackWidthRef.current = el.getBoundingClientRect().width;
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width;
        if (width && width > 0) {
          trackWidthRef.current = width;
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [navStyle]);

  // Manage resting transform via ref so React never clobbers 60fps drag transforms,
  // and guarantee a smooth spring snap when releasing a drag (even back to the same tab).
  useLayoutEffect(() => {
    if (isDragging) return;
    const pill = pillRef.current;
    if (!pill) return;

    if (justReleasedDragRef.current) {
      justReleasedDragRef.current = false;
      // Flush restored transition-transform class while still at the release pixel transform
      void pill.offsetWidth;
    }

    pill.style.transform = `translate3d(${activeIndex * 100}%, 0, 0) scale(1)`;
  }, [activeIndex, isDragging, navStyle]);

  const computePillX = (clientX: number, g: GestureState): number => {
    const rawX = clientX - g.trackLeft - g.grabOffsetX;
    const maxX = (TAB_COUNT - 1) * g.tabWidth;
    return applyRubberBand(rawX, 0, maxX, MAX_RUBBER_BAND_PX);
  };

  const applyPillDragTransform = (xPx: number) => {
    const pill = pillRef.current;
    if (!pill) return;
    pill.style.transform = `translate3d(${xPx}px, 0, 0) scale(1.05)`;
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Only primary mouse button (or touch / pen)
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const track = trackRef.current;
    if (!track) return;

    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;

    const tabWidth = rect.width / TAB_COUNT;
    trackWidthRef.current = rect.width;

    const relX = e.clientX - rect.left;
    const pressedIndex = clampTabIndex(Math.floor(relX / tabWidth));

    // Anchor 1:1 to exact touch spot if grabbing the active pill;
    // otherwise center pill under finger if user initiates a scrub from another tab.
    const grabOffsetX =
      pressedIndex === activeIndex ? relX - activeIndex * tabWidth : tabWidth / 2;

    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      trackLeft: rect.left,
      tabWidth,
      grabOffsetX,
      pressedIndex,
      hoveredIndex: activeIndex,
      isDragging: false,
    };

    try {
      track.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback if pointer capture is rejected
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId || g.tabWidth <= 0) return;

    const deltaX = e.clientX - g.startX;

    if (!g.isDragging) {
      if (Math.abs(deltaX) < DRAG_THRESHOLD_PX) return;

      g.isDragging = true;
      setIsDragging(true);

      const initialX = computePillX(e.clientX, g);
      const initialHover = clampTabIndex(Math.floor((initialX + g.tabWidth / 2) / g.tabWidth));
      g.hoveredIndex = initialHover;
      setHoveredIndex(initialHover);
      applyPillDragTransform(initialX);

      if (initialHover !== activeIndex) {
        triggerHapticSelection();
      }
      return;
    }

    // Direct 60fps DOM transform without triggering React re-renders per pixel
    const nextX = computePillX(e.clientX, g);
    applyPillDragTransform(nextX);

    const centerX = nextX + g.tabWidth / 2;
    const nextIndex = clampTabIndex(Math.floor(centerX / g.tabWidth));

    if (nextIndex !== g.hoveredIndex) {
      g.hoveredIndex = nextIndex;
      setHoveredIndex(nextIndex);
      triggerHapticSelection();
    }
  };

  const finishGesture = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;

    const track = trackRef.current;
    if (track) {
      try {
        if (track.hasPointerCapture(e.pointerId)) {
          track.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }

    const wasDragging = g.isDragging;
    const targetIndex = wasDragging
      ? g.hoveredIndex
      : cancelled
        ? activeIndex
        : g.pressedIndex;

    // Reset gesture state
    g.pointerId = null;
    g.isDragging = false;

    // Prevent synthetic click right after pointerUp from firing a duplicate switch
    suppressNextClickRef.current = true;
    window.setTimeout(() => {
      suppressNextClickRef.current = false;
    }, 60);

    if (wasDragging) {
      justReleasedDragRef.current = true;
    }

    setIsDragging(false);
    setHoveredIndex(null);

    if (targetIndex !== activeIndex) {
      const nextTab = items[targetIndex]?.id;
      if (nextTab) {
        if (wasDragging) {
          triggerHapticImpact('light');
        } else {
          triggerHapticSelection();
        }
        onSelectTab(nextTab);
      }
    }
  };

  // Keyboard & assistive click fallback (ignored when pointerUp already handled it)
  const handleButtonClick = (id: MainTab) => {
    if (suppressNextClickRef.current) return;
    if (id === activeTab) return;
    triggerHapticSelection();
    onSelectTab(id);
  };

  const visualIndex = isDragging && hoveredIndex !== null ? hoveredIndex : activeIndex;
  const isDocked = navStyle === 'docked';

  const trackContent = (
    <div
      ref={trackRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishGesture(e, false)}
      onPointerCancel={(e) => finishGesture(e, true)}
      className={`relative grid grid-cols-4 touch-none select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      } ${isDocked ? 'mx-auto max-w-lg pt-1' : ''}`}
    >
      {/* Draggable / Scrubbable Liquid Glass Pill */}
      <div
        ref={pillRef}
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 w-1/4 will-change-transform motion-reduce:transition-none ${
          isDocked ? 'top-1 bottom-0.5 px-1' : 'inset-y-0'
        } ${
          isDragging
            ? 'transition-none'
            : 'transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]'
        }`}
      >
        <div
          className={`h-full w-full transition-[box-shadow,border-color,background-color] duration-200 ${
            isDocked ? 'rounded-2xl' : 'rounded-full'
          } ${
            isDragging
              ? 'bg-[var(--color-accent-soft)] shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.92),0_6px_20px_rgba(0,0,0,0.16)] ring-1 ring-[var(--color-accent)]/35 dark:shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.3),0_8px_24px_rgba(0,0,0,0.55)] dark:ring-[var(--color-accent)]/45'
              : isDocked
                ? 'bg-[var(--color-accent-soft)] ring-1 ring-black/5 dark:ring-white/10'
                : 'bg-[var(--color-accent-soft)] shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_2px_8px_rgba(0,0,0,0.06)] ring-1 ring-black/5 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_10px_rgba(0,0,0,0.3)] dark:ring-white/12'
          }`}
        />
      </div>

      {items.map(({ id, label, Icon }, idx) => {
        const isCurrentPage = activeTab === id;
        const isHighlighted = idx === visualIndex;

        return (
          <button
            key={id}
            type="button"
            aria-current={isCurrentPage ? 'page' : undefined}
            onClick={() => handleButtonClick(id)}
            className={`relative z-10 inline-flex min-h-[54px] touch-none select-none flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition-colors duration-200 ${
              isDocked ? 'rounded-2xl' : 'rounded-full'
            } ${!isDragging ? 'active:scale-95' : ''} ${
              isHighlighted
                ? 'text-[var(--color-accent)]'
                : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Icon
              size={22}
              strokeWidth={isHighlighted ? 2.4 : 1.8}
              aria-hidden="true"
              className={`transition-transform duration-150 ${
                isDragging && isHighlighted ? 'scale-105' : 'scale-100'
              }`}
            />
            <span
              className={`text-[11px] leading-tight tracking-[-0.01em] ${
                isHighlighted ? 'font-bold' : 'font-medium'
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );

  if (isDocked) {
    return (
      <nav
        aria-label={t.navAriaLabel}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/88 backdrop-blur-2xl backdrop-saturate-150 dark:border-white/12 dark:bg-zinc-950/88"
        style={{
          paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(0.5rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.5rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {trackContent}
      </nav>
    );
  }

  // Default: Modern iOS Floating Liquid Glass Dock
  return (
    <nav
      aria-label={t.navAriaLabel}
      className="pointer-events-none fixed inset-x-0 z-40 px-4"
      style={{
        bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="pointer-events-auto mx-auto max-w-md rounded-full border border-black/10 bg-white/75 p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-2xl backdrop-saturate-150 transition-colors dark:border-white/15 dark:bg-zinc-900/70 dark:shadow-[0_8px_32px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]">
        {trackContent}
      </div>
    </nav>
  );
}
