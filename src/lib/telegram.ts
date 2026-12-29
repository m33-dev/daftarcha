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

function applyTelegramTheme(): void {
  if (!isTelegramMiniApp()) return;
  try {
    const scheme = WebApp.colorScheme === 'dark' ? 'dark' : 'light';
    const root = document.documentElement;
    root.dataset.tgTheme = scheme;
    root.style.colorScheme = scheme;

    const p = WebApp.themeParams;
    if (p?.bg_color) root.style.setProperty('--tg-bg', p.bg_color);
    if (p?.secondary_bg_color) root.style.setProperty('--tg-secondary-bg', p.secondary_bg_color);
    if (p?.section_bg_color) root.style.setProperty('--tg-surface', p.section_bg_color);
    if (p?.text_color) root.style.setProperty('--tg-text', p.text_color);
    if (p?.hint_color) root.style.setProperty('--tg-muted', p.hint_color);
    if (p?.button_color) root.style.setProperty('--tg-button', p.button_color);
    if (p?.button_text_color) root.style.setProperty('--tg-button-text', p.button_text_color);

    if (typeof WebApp.setHeaderColor === 'function') {
      WebApp.setHeaderColor(scheme === 'dark' ? '#0B1215' : '#0F766E');
    }
    if (typeof WebApp.setBackgroundColor === 'function' && p?.bg_color) {
      WebApp.setBackgroundColor(p.bg_color);
    }
  } catch {
    // Older Telegram clients may ignore unsupported theming calls.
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
    applyTelegramTheme();

    const handleThemeChanged = () => applyTelegramTheme();
    try {
      WebApp.onEvent('themeChanged', handleThemeChanged);
      return () => {
        try {
          WebApp.offEvent('themeChanged', handleThemeChanged);
        } catch {
          // ignore
        }
      };
    } catch {
      return () => {};
    }
  }

  // Outside Telegram: ensure color-scheme stays synced with system preference changes
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    delete document.documentElement.dataset.tgTheme;
    document.documentElement.style.colorScheme = 'light dark';
  };
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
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

export function triggerHapticNotification(type: 'success' | 'warning' | 'error'): void {
  if (isTelegramMiniApp()) {
    try {
      WebApp.HapticFeedback.notificationOccurred(type);
      return;
    } catch {
      // fall through to vibration API
    }
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(type === 'success' ? 16 : type === 'warning' ? [18, 30, 18] : [30, 20, 30]);
    }
  } catch {
    // ignore
  }
}

export function triggerHapticImpact(style: 'light' | 'medium' | 'heavy' = 'light'): void {
  if (isTelegramMiniApp()) {
    try {
      WebApp.HapticFeedback.impactOccurred(style);
      return;
    } catch {
      // fall through
    }
  }
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(style === 'light' ? 8 : style === 'medium' ? 14 : 22);
    }
  } catch {
    // ignore
  }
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
