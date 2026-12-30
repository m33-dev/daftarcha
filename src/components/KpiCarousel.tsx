import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { translations } from '../i18n/translations';
import { triggerHapticSelection } from '../lib/telegram';
import type { Language } from '../types';

export interface KpiCarouselProps {
  slides: Array<{ id: string; content: ReactNode }>;
  language: Language;
  ariaLabel?: string;
  className?: string;
}

export function KpiCarousel({
  slides,
  language,
  ariaLabel,
  className = '',
}: KpiCarouselProps) {
  const t = translations[language];
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const activeRef = useRef<number>(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const count = slides.length;

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleScroll = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const el = scrollerRef.current;
      if (!el) return;
      const children = el.children;
      if (children.length === 0) return;

      const scrollLeft = el.scrollLeft;
      let closestIdx = 0;
      let closestDist = Number.POSITIVE_INFINITY;

      // Account for left padding (16px = px-4) when comparing child offsetLeft
      const padLeft = Number.parseFloat(window.getComputedStyle(el).paddingLeft) || 0;
      for (let i = 0; i < children.length; i += 1) {
        const child = children[i] as HTMLElement;
        const dist = Math.abs(child.offsetLeft - padLeft - scrollLeft);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }
      }

      if (closestIdx !== activeRef.current) {
        activeRef.current = closestIdx;
        setActiveIndex(closestIdx);
        triggerHapticSelection();
      }
    });
  }, []);

  const scrollToSlide = useCallback((index: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const child = el.children[index] as HTMLElement | undefined;
    if (!child) return;
    const padLeft = Number.parseFloat(window.getComputedStyle(el).paddingLeft) || 0;
    el.scrollTo({
      left: Math.max(0, child.offsetLeft - padLeft),
      behavior: 'smooth',
    });
    if (index !== activeRef.current) {
      activeRef.current = index;
      setActiveIndex(index);
      triggerHapticSelection();
    }
  }, []);

  if (count === 0) return null;

  return (
    <section aria-label={ariaLabel} className={`mb-3.5 ${className}`}>
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-1 touch-pan-x"
      >
        {slides.map((slide) => (
          <div
            key={slide.id}
            className={
              count > 1
                ? 'w-[calc(100%-24px)] shrink-0 snap-start'
                : 'w-full shrink-0 snap-start'
            }
          >
            {slide.content}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div
          className="mt-2 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label={ariaLabel}
        >
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={t.carouselDotAria(idx + 1, count)}
                onClick={() => scrollToSlide(idx)}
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
