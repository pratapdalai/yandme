'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

/* ==================================================================
 *  Wishlist
 *  ------------------------------------------------------------------
 *  Saved pieces, stored in this browser only.
 *
 *  THE LIMITATION, STATED PLAINLY: there is no customer account in
 *  this system yet, so there is nowhere on the server to hang a saved
 *  list. localStorage is the only option, which means a list saved on
 *  a phone does not appear on a laptop, and clearing site data loses
 *  it. The UI says "Saved on this device" rather than pretending
 *  otherwise. When phone-OTP accounts land, this provider is the only
 *  thing that has to change - every component reads through the hook.
 *
 *  Reads start empty and fill in after mount. Reading localStorage
 *  during render would produce different HTML on the server and the
 *  client, which React would then discard.
 * ================================================================== */

const STORAGE_KEY = 'yandme.wishlist.v1';
const MAX_ITEMS = 100;

type WishlistValue = {
  slugs: string[];
  /** False until the stored list has been read, so counts do not flash. */
  ready: boolean;
  has: (slug: string) => boolean;
  toggle: (slug: string) => void;
  remove: (slug: string) => void;
};

const WishlistContext = createContext<WishlistValue | null>(null);

function read(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string')
      : [];
  } catch {
    // Private mode, blocked storage, or someone else's JSON in our key.
    return [];
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSlugs(read());
    setReady(true);

    // Keep two open tabs in step.
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setSlugs(read());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persist = useCallback((next: string[]) => {
    setSlugs(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Out of quota or storage disabled. The list still works for
      // this page view; it just will not survive a reload.
    }
  }, []);

  const value = useMemo<WishlistValue>(
    () => ({
      slugs,
      ready,
      has: (slug) => slugs.includes(slug),
      toggle: (slug) =>
        persist(
          slugs.includes(slug)
            ? slugs.filter((s) => s !== slug)
            : [slug, ...slugs].slice(0, MAX_ITEMS),
        ),
      remove: (slug) => persist(slugs.filter((s) => s !== slug)),
    }),
    [slugs, ready, persist],
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistValue {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used inside a WishlistProvider');
  }
  return context;
}
