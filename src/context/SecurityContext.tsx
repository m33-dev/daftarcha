import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Shop, UserRole } from '../types';

const PRIVACY_STORAGE_KEY = 'daftarcha_privacy_v1';
const ROLE_STORAGE_KEY = 'daftarcha_role_v1';
const PIN_HASH_STORAGE_KEY = 'daftarcha_pin_hash_v1';
const PIN_SALT = 'daftarcha::v3::pin::';

export async function hashPin(pin: string): Promise<string> {
  const salted = `${PIN_SALT}${pin}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fall back to deterministic non-WebCrypto hash in non-HTTPS contexts
  }

  let h1 = 0xdeadbeef ^ salted.length;
  let h2 = 0x41c6ce57 ^ salted.length;
  for (let i = 0; i < salted.length; i += 1) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function readBoolStorage(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore
  }
  return fallback;
}

function readStoredPinHash(): string | null {
  try {
    const raw = window.localStorage.getItem(PIN_HASH_STORAGE_KEY);
    return raw && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

function readStoredRole(hasPin: boolean): UserRole {
  if (!hasPin) return 'owner';
  try {
    const raw = window.localStorage.getItem(ROLE_STORAGE_KEY);
    return raw === 'seller' ? 'seller' : 'owner';
  } catch {
    return 'owner';
  }
}

interface SecurityContextValue {
  /** Owner's personal privacy toggle state */
  privacyMode: boolean;
  /** True when in seller mode — aggregate business totals are locked hidden and Eye button is locked */
  isPrivacyLocked: boolean;
  /** True when aggregate business KPI totals must be masked (always true for seller, or when owner enables Eye) */
  hideSummaryAmounts: boolean;
  /** True when individual customer/supplier/transaction row amounts are masked (owner Eye toggle only; seller always sees individual customer & shift items) */
  hideDetailAmounts: boolean;
  role: UserRole;
  pinHash: string | null;
  hasPin: boolean;
  isSeller: boolean;
  togglePrivacyMode: () => boolean;
  setPrivacyMode: (enabled: boolean) => void;
  setupPin: (pin4: string) => Promise<string>;
  setupPinAndSwitchToSeller: (pin4: string) => Promise<string>;
  clearPin: () => void;
  verifyPin: (pin4: string) => Promise<boolean>;
  switchToSeller: () => boolean;
  unlockOwner: (pin4: string) => Promise<boolean>;
  hydrateFromShop: (shop: Shop | null) => void;
}

const SecurityContext = createContext<SecurityContextValue | null>(null);

export function SecurityProvider({ children }: { children: ReactNode }) {
  const [pinHash, setPinHash] = useState<string | null>(readStoredPinHash);
  const [ownerPrivacyMode, setOwnerPrivacyMode] = useState<boolean>(() =>
    readBoolStorage(PRIVACY_STORAGE_KEY, false),
  );
  const [role, setRole] = useState<UserRole>(() => readStoredRole(Boolean(readStoredPinHash())));

  const isSeller = role === 'seller';
  const isPrivacyLocked = isSeller;
  const hideSummaryAmounts = isPrivacyLocked || ownerPrivacyMode;
  const hideDetailAmounts = !isSeller && ownerPrivacyMode;

  useEffect(() => {
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(ownerPrivacyMode));
    } catch {
      // ignore
    }
  }, [ownerPrivacyMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, role);
    } catch {
      // ignore
    }
  }, [role]);

  useEffect(() => {
    try {
      if (pinHash) {
        window.localStorage.setItem(PIN_HASH_STORAGE_KEY, pinHash);
      } else {
        window.localStorage.removeItem(PIN_HASH_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [pinHash]);

  const togglePrivacyMode = useCallback((): boolean => {
    // Sellers cannot unlock or toggle aggregate privacy mode
    if (role === 'seller') return false;
    setOwnerPrivacyMode((prev) => !prev);
    return true;
  }, [role]);

  const setPrivacyMode = useCallback(
    (enabled: boolean) => {
      if (role === 'seller') return;
      setOwnerPrivacyMode(enabled);
    },
    [role],
  );

  const setupPin = useCallback(async (pin4: string): Promise<string> => {
    const hashed = await hashPin(pin4);
    setPinHash(hashed);
    return hashed;
  }, []);

  const setupPinAndSwitchToSeller = useCallback(async (pin4: string): Promise<string> => {
    const hashed = await hashPin(pin4);
    setPinHash(hashed);
    setRole('seller');
    return hashed;
  }, []);

  const clearPin = useCallback(() => {
    setPinHash(null);
    setRole('owner');
  }, []);

  const verifyPin = useCallback(
    async (pin4: string): Promise<boolean> => {
      if (!pinHash) return true;
      const candidate = await hashPin(pin4);
      return candidate === pinHash;
    },
    [pinHash],
  );

  const switchToSeller = useCallback((): boolean => {
    if (!pinHash) return false;
    setRole('seller');
    return true;
  }, [pinHash]);

  const unlockOwner = useCallback(
    async (pin4: string): Promise<boolean> => {
      const ok = await verifyPin(pin4);
      if (ok) {
        setRole('owner');
      }
      return ok;
    },
    [verifyPin],
  );

  const hydrateFromShop = useCallback((shop: Shop | null) => {
    if (!shop) return;
    if (shop.owner_pin_hash) {
      setPinHash(shop.owner_pin_hash);
    }
    try {
      const hasLocalPrivacy = window.localStorage.getItem(PRIVACY_STORAGE_KEY) !== null;
      if (!hasLocalPrivacy && typeof shop.privacy_mode_default === 'boolean') {
        setOwnerPrivacyMode(shop.privacy_mode_default);
      }
    } catch {
      // ignore
    }
  }, []);

  const value = useMemo<SecurityContextValue>(
    () => ({
      privacyMode: ownerPrivacyMode,
      isPrivacyLocked,
      hideSummaryAmounts,
      hideDetailAmounts,
      role,
      pinHash,
      hasPin: Boolean(pinHash),
      isSeller,
      togglePrivacyMode,
      setPrivacyMode,
      setupPin,
      setupPinAndSwitchToSeller,
      clearPin,
      verifyPin,
      switchToSeller,
      unlockOwner,
      hydrateFromShop,
    }),
    [
      ownerPrivacyMode,
      isPrivacyLocked,
      hideSummaryAmounts,
      hideDetailAmounts,
      role,
      pinHash,
      isSeller,
      togglePrivacyMode,
      setPrivacyMode,
      setupPin,
      setupPinAndSwitchToSeller,
      clearPin,
      verifyPin,
      switchToSeller,
      unlockOwner,
      hydrateFromShop,
    ],
  );

  return <SecurityContext.Provider value={value}>{children}</SecurityContext.Provider>;
}

export function useSecurity(): SecurityContextValue {
  const ctx = useContext(SecurityContext);
  if (!ctx) {
    throw new Error('useSecurity must be used within a SecurityProvider');
  }
  return ctx;
}
