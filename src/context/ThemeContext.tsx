import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getTelegramColorScheme,
  subscribeTelegramThemeChange,
  syncTelegramChromeColors,
} from '../lib/telegram';
import { setHapticsEnabled as syncHapticsManager } from '../utils/haptics';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';
export type AccentPreset = 'emerald' | 'blue' | 'violet' | 'amber' | 'rose';
export type FontScale = 'normal' | 'large' | 'xlarge';

export interface AppearanceSettings {
  mode: ThemeMode;
  accent: AccentPreset;
  fontScale: FontScale;
  animationsEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface AccentPresetOption {
  id: AccentPreset;
  swatch: string;
}

export const ACCENT_PRESETS: AccentPresetOption[] = [
  { id: 'emerald', swatch: '#10B981' },
  { id: 'blue', swatch: '#007AFF' },
  { id: 'violet', swatch: '#8B5CF6' },
  { id: 'amber', swatch: '#F59E0B' },
  { id: 'rose', swatch: '#F43F5E' },
];

const FONT_SIZE_MAP: Record<FontScale, string> = {
  normal: '16px',
  large: '17.5px',
  xlarge: '19px',
};

const STORAGE_KEY = 'daftarcha_appearance_v1';

function prefersReducedMotionDefault(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    // ignore
  }
  return true;
}

function getDefaultSettings(): AppearanceSettings {
  return {
    mode: 'auto',
    accent: 'emerald',
    fontScale: 'normal',
    animationsEnabled: prefersReducedMotionDefault(),
    hapticsEnabled: true,
  };
}

function isValidMode(val: unknown): val is ThemeMode {
  return val === 'light' || val === 'dark' || val === 'auto';
}

function isValidAccent(val: unknown): val is AccentPreset {
  return (
    val === 'emerald' ||
    val === 'blue' ||
    val === 'violet' ||
    val === 'amber' ||
    val === 'rose'
  );
}

function isValidFontScale(val: unknown): val is FontScale {
  return val === 'normal' || val === 'large' || val === 'xlarge';
}

function readStoredSettings(): AppearanceSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      mode: isValidMode(parsed.mode) ? parsed.mode : defaults.mode,
      accent: isValidAccent(parsed.accent) ? parsed.accent : defaults.accent,
      fontScale: isValidFontScale(parsed.fontScale)
        ? parsed.fontScale
        : defaults.fontScale,
      animationsEnabled:
        typeof parsed.animationsEnabled === 'boolean'
          ? parsed.animationsEnabled
          : defaults.animationsEnabled,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : defaults.hapticsEnabled,
    };
  } catch {
    return defaults;
  }
}

function getSystemColorScheme(): ResolvedTheme {
  const tgScheme = getTelegramColorScheme();
  if (tgScheme) return tgScheme;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

interface ThemeContextValue extends AppearanceSettings {
  resolvedTheme: ResolvedTheme;
  systemTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentPreset) => void;
  setFontScale: (scale: FontScale) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppearanceSettings>(readStoredSettings);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemColorScheme);

  const resolvedTheme: ResolvedTheme =
    settings.mode === 'auto' ? systemTheme : settings.mode;

  // Listen to OS prefers-color-scheme and Telegram themeChanged
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const syncSystem = () => setSystemTheme(getSystemColorScheme());

    mq.addEventListener('change', syncSystem);
    const unsubTg = subscribeTelegramThemeChange(syncSystem);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setSettings(readStoredSettings());
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mq.removeEventListener('change', syncSystem);
      unsubTg();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Apply theme, accent, font size, reduce-motion class, haptics manager, color-scheme meta, and Telegram chrome colors
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.classList.toggle('reduce-motion', !settings.animationsEnabled);
    root.dataset.accent = settings.accent;
    delete root.dataset.navStyle;
    root.style.fontSize = FONT_SIZE_MAP[settings.fontScale];

    syncHapticsManager(settings.hapticsEnabled);

    const csMeta = document.querySelector('meta[name="color-scheme"]');
    if (csMeta) {
      csMeta.setAttribute('content', settings.mode === 'auto' ? 'light dark' : resolvedTheme);
    }

    syncTelegramChromeColors(resolvedTheme);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors in restricted WebViews
    }
  }, [settings, resolvedTheme]);

  const setMode = useCallback((mode: ThemeMode) => {
    setSettings((prev) => ({ ...prev, mode }));
  }, []);

  const setAccent = useCallback((accent: AccentPreset) => {
    setSettings((prev) => ({ ...prev, accent }));
  }, []);

  const setFontScale = useCallback((fontScale: FontScale) => {
    setSettings((prev) => ({ ...prev, fontScale }));
  }, []);

  const setAnimationsEnabled = useCallback((animationsEnabled: boolean) => {
    setSettings((prev) => ({ ...prev, animationsEnabled }));
  }, []);

  const setHapticsEnabled = useCallback((hapticsEnabled: boolean) => {
    syncHapticsManager(hapticsEnabled);
    setSettings((prev) => ({ ...prev, hapticsEnabled }));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...settings,
      resolvedTheme,
      systemTheme,
      setMode,
      setAccent,
      setFontScale,
      setAnimationsEnabled,
      setHapticsEnabled,
    }),
    [
      settings,
      resolvedTheme,
      systemTheme,
      setMode,
      setAccent,
      setFontScale,
      setAnimationsEnabled,
      setHapticsEnabled,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
