import WebApp from '@twa-dev/sdk';
import type { TelegramUserInfo } from '../types';

export function isTelegramMiniApp(): boolean {
  try {
    return Boolean(WebApp?.initData && WebApp.initData.length > 0);
  } catch {
    return false;
  }
}

export function getTelegramUser(): TelegramUserInfo | null {
  try {
    const user = WebApp?.initDataUnsafe?.user;
    if (!user || typeof user.id !== 'number') return null;
    return {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      username: user.username,
      language_code: user.language_code,
    };
  } catch {
    return null;
  }
}

export function getTelegramColorScheme(): 'light' | 'dark' | null {
  if (!isTelegramMiniApp()) return null;
  try {
    return WebApp.colorScheme === 'dark' ? 'dark' : 'light';
  } catch {
    return null;
  }
}

export function subscribeTelegramThemeChange(callback: () => void): () => void {
  if (!isTelegramMiniApp()) return () => {};
  try {
    WebApp.onEvent('themeChanged', callback);
    return () => {
      try {
        WebApp.offEvent('themeChanged', callback);
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

export function syncTelegramChromeColors(resolvedTheme: 'light' | 'dark'): void {
  const chromeHex = resolvedTheme === 'dark' ? '#0A0A0C' : '#F2F2F7';

  // Keep PWA / Android browser status bar synced
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', chromeHex);
  }

  if (!isTelegramMiniApp()) return;
  try {
    if (typeof WebApp.setHeaderColor === 'function') {
      WebApp.setHeaderColor(chromeHex);
    }
    if (typeof WebApp.setBackgroundColor === 'function') {
      WebApp.setBackgroundColor(chromeHex);
    }
  } catch {
    // Older Telegram clients may ignore custom hex header/background colors.
  }
}

export function initTelegramApp(): () => void {
  if (isTelegramMiniApp()) {
    try {
      WebApp.ready();
      WebApp.expand();
    } catch {
      // Safe fallback outside Telegram WebView
    }
  }
  return () => {};
}

export function syncTelegramBackButton(visible: boolean, onBack: () => void): () => void {
  if (!isTelegramMiniApp()) return () => {};
  try {
    const bb = WebApp.BackButton;
    if (visible) {
      bb.onClick(onBack);
      bb.show();
    } else {
      bb.hide();
    }
    return () => {
      try {
        bb.offClick(onBack);
        bb.hide();
      } catch {
        // ignore
      }
    };
  } catch {
    return () => {};
  }
}

import { haptics } from '../utils/haptics';

export function triggerHapticSelection(): void {
  haptics.selection();
}

export function triggerHapticNotification(type: 'success' | 'warning' | 'error'): void {
  if (type === 'success') haptics.success();
  else if (type === 'warning') haptics.warning();
  else haptics.error();
}

export function triggerHapticImpact(style: 'light' | 'medium' | 'heavy' = 'light'): void {
  if (style === 'light') haptics.light();
  else if (style === 'medium') haptics.medium();
  else haptics.heavy();
}

export function openExternalUrl(url: string, isTelegramLink = false): void {
  if (isTelegramMiniApp()) {
    try {
      if (isTelegramLink && typeof WebApp.openTelegramLink === 'function') {
        WebApp.openTelegramLink(url);
        return;
      }
      if (!isTelegramLink && typeof WebApp.openLink === 'function') {
        WebApp.openLink(url);
        return;
      }
    } catch {
      // fall back to window.open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
