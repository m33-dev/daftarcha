import WebApp from '@twa-dev/sdk';

const APPEARANCE_STORAGE_KEY = 'daftarcha_appearance_v1';

function readInitialHapticsEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { hapticsEnabled?: unknown };
    return typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : true;
  } catch {
    return true;
  }
}

let hapticsEnabled = readInitialHapticsEnabled();

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

function getTgHapticFeedback(): typeof WebApp.HapticFeedback | null {
  try {
    const win = window as unknown as {
      Telegram?: { WebApp?: { HapticFeedback?: typeof WebApp.HapticFeedback; initData?: string } };
    };
    const tgGlobal = win.Telegram?.WebApp;
    if (tgGlobal?.initData && tgGlobal.HapticFeedback) {
      return tgGlobal.HapticFeedback;
    }
    if (WebApp?.initData && WebApp.initData.length > 0 && WebApp.HapticFeedback) {
      return WebApp.HapticFeedback;
    }
  } catch {
    // ignore outside Telegram
  }
  return null;
}

function vibrateFallback(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore in browsers without vibration permission
  }
}

export const haptics = {
  selection(): void {
    if (!hapticsEnabled) return;
    const tg = getTgHapticFeedback();
    if (tg) {
      try {
        tg.selectionChanged();
        return;
      } catch {
        // fall through
      }
    }
    vibrateFallback(6);
  },

  light(): void {
    if (!hapticsEnabled) return;
    const tg = getTgHapticFeedback();
    if (tg) {
      try {
        tg.impactOccurred('light');
        return;
      } catch {
        // fall through
      }
    }
    vibrateFallback(8);
  },

  medium(): void {
    if (!hapticsEnabled) return;
    const tg = getTgHapticFeedback();
    if (tg) {
      try {
        tg.impactOccurred('medium');
        return;
      } catch {
        // fall through
      }
    }
    vibrateFallback(14);
  },

  heavy(): void {
    if (!hapticsEnabled) return;
    const tg = getTgHapticFeedback();
    if (tg) {
      try {
        tg.impactOccurred('heavy');
        return;
      } catch {
        // fall through
      }
    }
    vibrateFallback(22);
  },

  success(): void {
    if (!hapticsEnabled) return;
    const tg = getTgHapticFeedback();
    if (tg) {
      try {
        tg.notificationOccurred('success');
        return;
      } catch {
        // fall through
      }
    }
    vibrateFallback(16);
  },

  warning(): void {
    if (!hapticsEnabled) return;
    const tg = getTgHapticFeedback();
    if (tg) {
      try {
        tg.notificationOccurred('warning');
        return;
      } catch {
        // fall through
      }
    }
    vibrateFallback([16, 26, 16]);
  },

  error(): void {
    if (!hapticsEnabled) return;
    const tg = getTgHapticFeedback();
    if (tg) {
      try {
        tg.notificationOccurred('error');
        return;
      } catch {
        // fall through
      }
    }
    vibrateFallback([28, 20, 28]);
  },
};
