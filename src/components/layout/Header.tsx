'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useOverlay } from '@/lib/use-overlay';
import { Logo } from '@/components/ui/Logo';
import {
  CloseIcon,
  HeartIcon,
  MenuIcon,
  BagIcon,
  SearchIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';
import { useWishlist } from '@/components/shop/WishlistProvider';
import { primaryNav } from '@/config/site';
import {
  useSettings,
  useWhatsAppLink,
} from '@/components/SettingsProvider';
import type { CategoryView } from '@/db/queries/catalogue';

/* ==================================================================
 *  Header
 *  ------------------------------------------------------------------
 *  Emerald on every route. The previous version went transparent over
 *  the home and lookbook heroes, which needed the header to know which
 *  pages had a photographic hero behind it - a rule that broke every
 *  time a hero changed. Now the hero is a solid emerald band and the
 *  header simply sits on it.
 * ================================================================== */

const POPULAR = ['Saree', 'Kurta set', 'Wedding', 'Under ₹5,000'];

type Suggestion = {
  slug: string;
  name: string;
  price: string;
  image: string | null;
  alt: string;
  category: string;
};

/** Keeps Tab inside an open dialog. */
function useFocusTrap(
  active: boolean,
  containerRef: React.RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!active) return;
    const node = containerRef.current;
    if (!node) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      // Queried on each keypress rather than once: the suggestion list
      // grows as you type, and a list captured on open would send Tab
      // to an element that is no longer there.
      const focusable = node.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const current = document.activeElement;

      if (event.shiftKey && current === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active, containerRef]);
}

export function Header({
  categories,
  cartCount,
}: {
  categories: CategoryView[];
  cartCount: number;
}) {
  const pathname = usePathname();
  const settings = useSettings();
  const whatsapp = useWhatsAppLink(
    `Hi ${settings.brandName}! I'd like to ask about a piece.`,
  );

  const { slugs: savedSlugs, ready: wishlistReady } = useWishlist();
  // Zero until the stored list has been read, so the server HTML and
  // the first client render agree and the badge does not flash.
  const wishlistCount = wishlistReady ? savedSlugs.length : 0;

  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useFocusTrap(menuOpen, menuRef);
  useFocusTrap(searchOpen, searchRef);

  /* The bar loses a little height once the page moves. */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Both overlays close on navigation. */
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setQuery('');
    setSuggestions([]);
  }, []);

  /* Escape closes search; opening it moves focus into the field. */
  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSearch();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, closeSearch]);

  /* Suggestions, debounced, and abandoned if the query moves on.
   * Without the abort a slow response for "sa" could land after the
   * one for "saree" and overwrite it with staler results. */
  useEffect(() => {
    const term = query.trim();
    if (!searchOpen || term.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/search-suggest?q=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : { results: [] }))
        .then((data) => setSuggestions(data.results ?? []))
        .catch(() => {
          /* Aborted or offline - the form still submits to /search. */
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchOpen]);

  /* Lock the page behind the drawer, and wire up Escape. */
  /* The page behind must not scroll while this is over it. Counted,
   * so overlapping overlays release the lock only when the last one
   * closes - see use-overlay. */
  useOverlay(menuOpen || searchOpen);

  useEffect(() => {
    if (!menuOpen) return;

    closeButtonRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <header
      className={`tone-dark header-bar sticky top-0 z-40 border-b border-emerald-line/70 ${
        scrolled ? 'is-scrolled' : ''
      }`}
    >
      <div className="shell">
        <div
          className={`grid grid-cols-[auto_1fr_auto] items-center gap-4 transition-[height] duration-500 ease-[var(--ease-luxe)] lg:grid-cols-[1fr_auto_1fr] ${
            scrolled ? 'h-14 lg:h-[4rem]' : 'h-16 lg:h-[4.75rem]'
          }`}
        >
          {/* Left: menu button on mobile, nav on desktop */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="tap -ml-2 inline-flex items-center justify-center lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <nav aria-label="Primary" className="hidden lg:block">
              <ul className="flex items-center gap-6 min-[1180px]:gap-9">
                {primaryNav.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                      /* The rule under the current page comes from
                         aria-current in globals.css, not from a class:
                         the state is already in the markup, and two
                         things saying the same thing drift apart. */
                      className={`eyebrow link-sweep transition-colors duration-500 ${
                        isActive(item.href)
                          ? 'text-gold'
                          : 'text-porcelain/75 hover:text-porcelain'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Centre: wordmark.
              lg:px-8 is the 32px of clear space each side. Without it
              the nav and the actions close in on the logo between
              1024 and 1180, where all three columns are at their
              widest relative to the viewport. */}
          <div className="flex items-center justify-center lg:px-8">
            <Logo name={settings.brandName} />
          </div>

          {/* Right: search and bag */}
          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
              className="tap inline-flex items-center justify-center transition-colors duration-500 hover:text-gold"
              aria-label="Search"
              aria-expanded={searchOpen}
              aria-controls="site-search"
            >
              <SearchIcon className="h-[1.15rem] w-[1.15rem]" />
            </button>

            {/* Saved pieces. Instagram lives in the footer now - a
                social link and a shopping action were competing for
                the same slot, and only one of them is shopping. */}
            <Link
              href="/wishlist"
              className="tap relative inline-flex items-center justify-center transition-colors duration-500 hover:text-gold"
              aria-label={
                wishlistCount > 0
                  ? `Saved pieces, ${wishlistCount} item${wishlistCount === 1 ? '' : 's'}`
                  : 'Saved pieces'
              }
            >
              <HeartIcon
                filled={wishlistCount > 0}
                className="h-[1.1rem] w-[1.1rem]"
              />
              {wishlistCount > 0 && (
                <span
                  aria-hidden="true"
                  key={wishlistCount}
                  className="count-badge count-badge-pop"
                >
                  {wishlistCount > 9 ? '9+' : wishlistCount}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              className="tap relative -mr-2 inline-flex items-center justify-center transition-colors duration-500 hover:text-gold lg:mr-0"
              aria-label={
                cartCount > 0
                  ? `Your bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`
                  : 'Your bag'
              }
            >
              <BagIcon className="h-[1.15rem] w-[1.15rem]" />
              {cartCount > 0 && (
                <span
                  aria-hidden="true"
                  key={cartCount}
                  className="count-badge count-badge-pop"
                >
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>

            {/* whitespace-nowrap because the label wrapped onto two lines
                between 1024 and 1180 and took the header height with it.
                Below 1180 only the glyph shows, so there is nothing left
                to wrap - the aria-label carries the name for anyone who
                cannot see it. */}
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Order on WhatsApp"
              className="eyebrow tap ml-1 hidden items-center gap-2 whitespace-nowrap border border-gold/50 px-3 text-gold transition-colors duration-500 hover:bg-gold hover:text-emerald-deep lg:inline-flex min-[1180px]:px-5"
            >
              <WhatsAppIcon className="h-3.5 w-3.5" />
              <span className="hidden min-[1180px]:inline">
                Order on WhatsApp
              </span>
            </a>
          </div>
        </div>
      </div>

      {/* ---------------- Search overlay ---------------- */}
      {searchOpen && (
        /* The page behind the search panel, dimmed.

           Without it the panel hung under the header over a fully lit
           page and read as part of the layout rather than as a thing
           that had opened - and there was nothing to click to make it
           go away. Same backdrop as the mini bag and the sheets, so
           dismissing by clicking away behaves the same everywhere.

           A button rather than a div with onClick, so "click outside
           to close" is also reachable from the keyboard. Escape
           already worked. */
        <button
          type="button"
          /* Not "Close search" - the panel already has a button with
             that exact label, and two controls with the same
             accessible name is a screen reader reading the same thing
             twice with no way to tell them apart. */
          aria-label="Close the search panel"
          onClick={closeSearch}
          className="sheet-backdrop fixed inset-0 top-[var(--header-h)] z-30 cursor-default"
        />
      )}

      {searchOpen && (
        <div
          id="site-search"
          ref={searchRef}
          role="dialog"
          aria-modal="true"
          aria-label="Search"
          className="tone-dark fade-in absolute inset-x-0 top-full border-b border-emerald-line/70"
        >
          <div className="shell py-8">
            <form action="/search" role="search" className="flex items-end gap-3">
              <div className="flex-1">
                <label htmlFor="site-search-input" className="field-label">
                  Search the collection
                </label>
                <input
                  ref={searchInputRef}
                  id="site-search-input"
                  name="q"
                  type="search"
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="What are you looking for?"
                  className="field font-display border-emerald-line text-[1.5rem] placeholder:text-sage focus:border-gold sm:text-[2rem]"
                />
              </div>
              <button type="submit" className="btn-primary tap px-7">
                Search
              </button>
              <button
                type="button"
                onClick={closeSearch}
                className="tap inline-flex items-center justify-center text-sage transition-colors hover:text-porcelain"
                aria-label="Close search"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </form>

            {/* Popular searches */}
            {suggestions.length === 0 && (
              <div className="mt-7">
                <p className="eyebrow text-sage">Popular</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {POPULAR.map((term) => (
                    <li key={term}>
                      <Link
                        href={`/search?q=${encodeURIComponent(term)}`}
                        className="inline-flex items-center border border-emerald-line px-4 py-2 text-[0.8125rem] text-porcelain transition-colors duration-300 hover:border-gold hover:text-gold"
                      >
                        {term}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Live suggestions */}
            {suggestions.length > 0 && (
              <ul className="mt-7 grid gap-1 sm:grid-cols-2">
                {suggestions.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/product/${item.slug}`}
                      className="group flex items-center gap-4 border border-transparent p-2 transition-colors duration-300 hover:border-emerald-line"
                    >
                      <span className="relative block h-16 w-12 shrink-0 overflow-hidden bg-emerald-panel">
                        {item.image && (
                          <Image
                            src={item.image}
                            alt={item.alt}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.9375rem] text-porcelain">
                          {item.name}
                        </span>
                        <span className="mt-0.5 block text-[0.8125rem] text-sage">
                          {item.category}
                        </span>
                      </span>
                      <span className="shrink-0 text-[0.875rem] text-gold">
                        {item.price}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ---------------- Mobile drawer ---------------- */}
      {menuOpen && (
        <div
          id="site-menu"
          ref={menuRef}
          className="tone-dark fade-in safe-panel fixed inset-0 z-50 flex flex-col lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
        >
          <div className="shell">
            <div className="grid h-16 grid-cols-[auto_1fr_auto] items-center">
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setMenuOpen(false)}
                className="tap -ml-2 inline-flex items-center justify-center"
                aria-label="Close menu"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
              <div className="flex justify-center">
                <Logo name={settings.brandName} />
              </div>
              <span className="w-11" />
            </div>
          </div>

          {/* no-scrollbar: a light system scrollbar down the right of a
              dark drawer is the one piece of chrome the theme cannot
              reach. The utility already existed for the rails. */}
          <div className="no-scrollbar shell flex-1 overflow-y-auto pb-10">
            <nav aria-label="Mobile" className="pt-4">
              <ul>
                {primaryNav.map((item, index) => (
                  <li
                    key={item.href}
                    className="rise-in border-b border-emerald-line/60"
                    style={{ animationDelay: `${index * 55}ms` }}
                  >
                    <Link
                      href={item.href}
                      className={`font-display block py-4 text-[2rem] leading-none ${
                        isActive(item.href) ? 'text-gold' : ''
                      }`}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li
                  className="rise-in border-b border-emerald-line/60"
                  style={{ animationDelay: `${primaryNav.length * 55}ms` }}
                >
                  <Link
                    href="/contact"
                    className="font-display block py-4 text-[2rem] leading-none"
                  >
                    Contact
                  </Link>
                </li>
              </ul>
            </nav>

            <form action="/search" role="search" className="mt-8">
              <label htmlFor="menu-search" className="field-label">
                Search
              </label>
              <input
                id="menu-search"
                name="q"
                type="search"
                autoComplete="off"
                placeholder="What are you looking for?"
                className="field border-emerald-line placeholder:text-sage focus:border-gold"
              />
            </form>

            <p className="eyebrow mt-10 text-sage">Collections</p>
              {/* A swipe row, not a grid.

                  Five categories in three columns is 3 + 2, so the last
                  row had a hole where a third arch should be. The other
                  option the brief offers - two columns with the last
                  item spanning both - makes one double-width arch, and
                  an arch is 3:4; stretched across two columns it towers
                  over its neighbours.

                  A row keeps every arch the same size, and the one
                  clipped at the right edge is what tells you there is
                  more to see. The negative margin lets it bleed past the
                  gutter on that side only - it starts at the page
                  margin, like everything else in the drawer. */}
              <ul className="rail rail-flush no-scrollbar -mr-5 mt-4 gap-3 pr-5">
              {categories.map((category) => (
                  <li key={category.id} className="w-[38vw] max-w-[9.5rem] shrink-0">
                  <Link href={`/collections/${category.id}`} className="block">
                    <span className="arch-frame block p-1">
                      <span
                        className="arch-media block"
                        style={{ aspectRatio: '3 / 4' }}
                      >
                        <Image
                          src={category.image}
                          alt=""
                          fill
                            sizes="38vw"
                          className="object-cover"
                        />
                      </span>
                    </span>
                    <span className="mt-2 block text-center text-[0.8125rem] text-porcelain">
                      {category.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-10 border-t border-emerald-line/60 pt-8">
              <p className="text-[0.875rem] leading-relaxed text-sage">
                Need a size, a custom length, or help choosing? Message us and
                a person replies.
              </p>
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp tap mt-4 w-full"
              >
                <WhatsAppIcon className="h-4 w-4" />
                Chat on WhatsApp
              </a>
              <Link
                href="/wishlist"
                className="text-link tap mt-5 inline-flex items-center gap-2"
              >
                <HeartIcon className="h-4 w-4" />
                Saved pieces
                {wishlistCount > 0 ? ` (${wishlistCount})` : ''}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
