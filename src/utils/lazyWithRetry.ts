import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const RETRY_DELAYS_MS = [800, 1600] as const;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function importWithRetry<T>(factory: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await factory();
    } catch (err) {
      lastError = err;
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay !== undefined) {
        await wait(delay);
      }
    }
  }
  throw lastError;
}

/**
 * React.lazy wrapper with 2 automatic retries (800ms, 1600ms) for flaky 3G networks
 * and post-deploy chunk hash rotations.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(() => importWithRetry(factory));
}

/**
 * Helper for named exports without changing module export signatures.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyNamedWithRetry<T extends ComponentType<any>, K extends string>(
  factory: () => Promise<Record<K, T>>,
  exportName: K,
): LazyExoticComponent<T> {
  return lazyWithRetry(async () => {
    const mod = await factory();
    return { default: mod[exportName] };
  });
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Smart Idle Prefetch:
 * Runs after initial render during browser idle time (or after 2.5s fallback).
 * Skips prefetching when the user has Data Saver enabled or is on 2G / slow-2g.
 */
export function scheduleIdlePrefetch(importers: Array<() => Promise<unknown>>): () => void {
  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;

  const runPrefetch = () => {
    if (cancelled) return;
    try {
      const nav = navigator as Navigator & { connection?: NetworkInformationLike };
      const conn = nav.connection;
      if (conn?.saveData) return;
      if (conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') return;
    } catch {
      // ignore unsupported navigator.connection
    }

    for (const load of importers) {
      if (cancelled) break;
      void load().catch(() => {
        // Silent background prefetch — ignore offline errors
      });
    }
  };

  timerId = window.setTimeout(() => {
    if (cancelled) return;
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(() => runPrefetch(), { timeout: 3000 });
    } else {
      runPrefetch();
    }
  }, 2500);

  return () => {
    cancelled = true;
    if (timerId !== null) window.clearTimeout(timerId);
    if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleId);
    }
  };
}
