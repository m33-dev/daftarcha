import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { SellerEditPolicy, Shop, UserRole } from '../types';

const PRIVACY_STORAGE_KEY = 'daftarcha_privacy_v1';
const ROLE_STORAGE_KEY = 'daftarcha_role_v1';
const PIN_HASH_STORAGE_KEY = 'daftarcha_pin_hash_v1';
const SELLER_EDIT_POLICY_KEY = 'daftarcha_seller_edit_policy_v1';
const SELLER_STRICT_PRIVACY_KEY = 'daftarcha_seller_strict_privacy_v1';
const SELLER_ALLOW_RETURNS_KEY = 'daftarcha_seller_allow_returns_v1';
const SELLER_RECENT_CREATED_KEY = 'daftarcha_seller_recent_created_v1';
const PIN_SALT = 'daftarcha::v3::pin::';
const SELLER_EDIT_WINDOW_MS = 15 * 60 * 1000;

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

function readStoredEditPolicy(): SellerEditPolicy {
  try {
    const raw = window.localStorage.getItem(SELLER_EDIT_POLICY_KEY);
    if (raw === 'none' || raw === 'own_15m' || raw === 'all') return raw;
  } catch {
    // ignore
  }
  return 'own_15m';
}

function readRecentSellerCreatedMap(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(SELLER_RECENT_CREATED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const now = Date.now();
    const fresh: Record<string, number> = {};
    for (const [id, ts] of Object.entries(parsed)) {
      if (typeof ts === 'number' && now - ts <= SELLER_EDIT_WINDOW_MS * 2) {
        fresh[id] = ts;
      }
    }
    return fresh;
  } catch {
    return {};
  }
}

export function markSellerCreatedRecord(recordId: string): void {
  try {
    const current = readRecentSellerCreatedMap();
    current[recordId] = Date.now();
    window.localStorage.setItem(SELLER_RECENT_CREATED_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export interface ModifiableRecord {
  id?: string;
  created_by_role?: UserRole;
  created_at: string;
}

interface SecurityContextValue {
  /** Owner's personal privacy toggle state */
  privacyMode: boolean;
  /** True when in seller mode — aggregate business totals are locked hidden and Eye button is locked */
  isPrivacyLocked: boolean;
  /** True when aggregate business KPI totals must be masked (always true for seller, or when owner enables Eye) */
  hideSummaryAmounts: boolean;
  /** True when individual customer balances/history must be masked (seller strict privacy OR owner Eye toggle) */
  hideCustomerAmounts: boolean;
  /** Backward-compatible alias for hideCustomerAmounts */
  hideDetailAmounts: boolean;
  /** True when Cashbox row amounts must be masked (always true in Seller blind-cashbox mode OR owner Eye toggle) */
  hideCashAmounts: boolean;
  /** True when Supplier totals/balances/history must be masked (always true in Seller mode OR owner Eye toggle) */
  hideSupplierAmounts: boolean;
  role: UserRole;
  pinHash: string | null;
  hasPin: boolean;
  isSeller: boolean;
  sellerEditPolicy: SellerEditPolicy;
  sellerStrictPrivacy: boolean;
  sellerAllowReturns: boolean;
  canCreateReturn: boolean;
  togglePrivacyMode: () => boolean;
  setPrivacyMode: (enabled: boolean) => void;
  setSellerEditPolicy: (policy: SellerEditPolicy) => void;
  setSellerStrictPrivacy: (strict: boolean) => void;
  setSellerAllowReturns: (allowed: boolean) => void;
  canModifyRecord: (record: ModifiableRecord) => boolean;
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
  const [sellerEditPolicy, setSellerEditPolicyState] =
    useState<SellerEditPolicy>(readStoredEditPolicy);
  const [sellerStrictPrivacy, setSellerStrictPrivacyState] = useState<boolean>(() =>
    readBoolStorage(SELLER_STRICT_PRIVACY_KEY, false),
  );
  const [sellerAllowReturns, setSellerAllowReturnsState] = useState<boolean>(() =>
    readBoolStorage(SELLER_ALLOW_RETURNS_KEY, false),
  );

  const isSeller = role === 'seller';
  const isPrivacyLocked = isSeller;
  const hideSummaryAmounts = isPrivacyLocked || ownerPrivacyMode;
  const hideCustomerAmounts = (isSeller && sellerStrictPrivacy) || (!isSeller && ownerPrivacyMode);
  const hideDetailAmounts = hideCustomerAmounts;
  const hideCashAmounts = isSeller || ownerPrivacyMode;
  const hideSupplierAmounts = isSeller || ownerPrivacyMode;
  const canCreateReturn = !isSeller || sellerAllowReturns;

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

  useEffect(() => {
    try {
      window.localStorage.setItem(SELLER_EDIT_POLICY_KEY, sellerEditPolicy);
    } catch {
      // ignore
    }
  }, [sellerEditPolicy]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SELLER_STRICT_PRIVACY_KEY, String(sellerStrictPrivacy));
    } catch {
      // ignore
    }
  }, [sellerStrictPrivacy]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SELLER_ALLOW_RETURNS_KEY, String(sellerAllowReturns));
    } catch {
      // ignore
    }
  }, [sellerAllowReturns]);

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

  const setSellerEditPolicy = useCallback(
    (policy: SellerEditPolicy) => {
      if (role === 'seller') return;
      setSellerEditPolicyState(policy);
    },
    [role],
  );

  const setSellerStrictPrivacy = useCallback(
    (strict: boolean) => {
      if (role === 'seller') return;
      setSellerStrictPrivacyState(strict);
    },
    [role],
  );

  const setSellerAllowReturns = useCallback(
    (allowed: boolean) => {
      if (role === 'seller') return;
      setSellerAllowReturnsState(allowed);
    },
    [role],
  );

  const canModifyRecord = useCallback(
    (record: ModifiableRecord): boolean => {
      if (role !== 'seller') return true;
      if (sellerEditPolicy === 'none') return false;
      if (sellerEditPolicy === 'all') return true;

      // 'own_15m': seller may edit/delete only records created by seller within the last 15 minutes
      if (record.created_by_role !== 'seller') return false;
      const now = Date.now();
      const createdMs = Date.parse(record.created_at);
      if (!Number.isNaN(createdMs) && now - createdMs <= SELLER_EDIT_WINDOW_MS) {
        return true;
      }
      // Also honor wall-clock creation timestamp for records just created with a backdated operation date
      if (record.id) {
        const recentMap = readRecentSellerCreatedMap();
        const wallTs = recentMap[record.id];
        if (typeof wallTs === 'number' && now - wallTs <= SELLER_EDIT_WINDOW_MS) {
          return true;
        }
      }
      return false;
    },
    [role, sellerEditPolicy],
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
    if (
      shop.seller_edit_policy === 'none' ||
      shop.seller_edit_policy === 'own_15m' ||
      shop.seller_edit_policy === 'all'
    ) {
      setSellerEditPolicyState(shop.seller_edit_policy);
    }
    if (typeof shop.seller_strict_privacy === 'boolean') {
      setSellerStrictPrivacyState(shop.seller_strict_privacy);
    }
    try {
      const hasLocalPrivacy = window.localStorage.getItem(PRIVACY_STORAGE_KEY) !== null;
      if (!hasLocalPrivacy && typeof shop.privacy_mode_default === 'boolean') {
        setOwnerPrivacyMode(shop.privacy_mode_default);
      }
      if (typeof shop.seller_allow_returns === 'boolean') {
        setSellerAllowReturnsState(shop.seller_allow_returns);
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
      hideCustomerAmounts,
      hideDetailAmounts,
      hideCashAmounts,
      hideSupplierAmounts,
      role,
      pinHash,
      hasPin: Boolean(pinHash),
      isSeller,
      sellerEditPolicy,
      sellerStrictPrivacy,
      sellerAllowReturns,
      canCreateReturn,
      togglePrivacyMode,
      setPrivacyMode,
      setSellerEditPolicy,
      setSellerStrictPrivacy,
      setSellerAllowReturns,
      canModifyRecord,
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
      hideCustomerAmounts,
      hideDetailAmounts,
      hideCashAmounts,
      hideSupplierAmounts,
      role,
      pinHash,
      isSeller,
      sellerEditPolicy,
      sellerStrictPrivacy,
      sellerAllowReturns,
      canCreateReturn,
      togglePrivacyMode,
      setPrivacyMode,
      setSellerEditPolicy,
      setSellerStrictPrivacy,
      setSellerAllowReturns,
      canModifyRecord,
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
