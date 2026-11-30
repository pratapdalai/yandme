'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Logo } from '@/components/ui/Logo';
import {
  CloseIcon,
  InstagramIcon,
  MenuIcon,
  BagIcon,
  SearchIcon,
  WhatsAppIcon,
} from '@/components/ui/Icons';
import { primaryNav } from '@/config/site';
import {
  useInstagramUrl,
  useSettings,
  useWhatsAppLink,
} from '@/components/SettingsProvider';
import type { CategoryView } from '@/db/queries/catalogue';

/** Routes where the hero sits behind a transparent header. */
const OVERLAY_ROUTES = new Set(['/', '/lookbook']);

export function Header({
  categories,
  cartCount,
}: {
  categories: CategoryView[];
  cartCount: number;
}) {
  const pathname = usePathname();
  const settings = useSettings();
  const instagram = useInstagramUrl();
  const whatsapp = useWhatsAppLink(
    `Hi ${settings.brandName}! I'd like to ask about a piece.`,
  );
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const overlay =
    OVERLAY_ROUTES.has(pathname) && !scrolled && !menuOpen && !searchOpen;

  /* Swap the header surface once the page moves. */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* Close the drawer and search whenever the route changes. */
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  /* Escape closes search; opening it moves focus into the field. */
  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSearchOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  /* Lock the page behind the drawer, and wire up Escape. */
  useEffect(() => {
    if (!menuOpen) return;

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <header
      className={`header-bar sticky top-0 z-40 ${
        overlay
          ? 'border-b border-transparent bg-transparent text-porcelain'
          : 'border-b border-line/70 bg-porcelain/85 text-ink backdrop-blur-md'
      }`}
    >
      <div className="shell">
        <div className="grid h-[var(--header-h)] grid-cols-[auto_1fr_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
          {/* Left: menu button on mobile, nav on desktop */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="-ml-2 inline-flex h-11 w-11 items-center justify-center lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
            >
              <MenuIcon className="h-5 w-5" />
            </button>

            <nav aria-label="Primary" className="hidden lg:block">
              <ul className="flex items-center gap-9">
                {primaryNav.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                      className={`eyebrow link-sweep transition-opacity duration-500 hover:opacity-100 ${
                        isActive(item.href) ? 'opacity-100' : 'opacity-70'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Centre: wordmark */}
          <div className="flex items-center justify-center">
            <Logo name={settings.brandName} />
          </div>

          {/* Right: contact actions */}
          <div className="flex items-center justify-end gap-1 sm:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen((open) => !open)}
              className="inline-flex h-11 w-11 items-center justify-center transition-opacity duration-500 hover:opacity-60"
              aria-label="Search"
              aria-expanded={searchOpen}
              aria-controls="site-search"
            >
              <SearchIcon className="h-[1.15rem] w-[1.15rem]" />
            </button>

            <a
              href={instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden h-11 w-11 items-center justify-center transition-opacity duration-500 hover:opacity-60 sm:inline-flex"
              aria-label={`${settings.brandName} on Instagram`}
            >
              <InstagramIcon className="h-[1.1rem] w-[1.1rem]" />
            </a>

            <Link
              href="/cart"
              className="relative -mr-2 inline-flex h-11 w-11 items-center justify-center transition-opacity duration-500 hover:opacity-60 lg:mr-0"
              aria-label={
                cartCount > 0
                  ? `Your bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`
                  : 'Your bag'
              }
            >
              <BagIcon className="h-[1.15rem] w-[1.15rem]" />
              {cartCount > 0 && (
                <span className="absolute right-1 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-sienna px-1 text-[0.625rem] leading-none text-porcelain">
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>

            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={`eyebrow hidden items-center gap-2 border px-5 py-3 transition-colors duration-500 lg:inline-flex ${
                overlay
                  ? 'border-porcelain/50 hover:border-porcelain hover:bg-porcelain hover:text-ink'
                  : 'border-ink/25 hover:border-ink hover:bg-ink hover:text-porcelain'
              }`}
            >
              <WhatsAppIcon className="h-3.5 w-3.5" />
              Order on WhatsApp
            </a>
          </div>
        </div>
      </div>

      {/* ---------------- Search ---------------- */}
      {searchOpen && (
        <div
          id="site-search"
          className="fade-in border-t border-line/70 bg-porcelain text-ink"
        >
          <div className="shell py-5">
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
                  placeholder="linen dress, chanderi, kurta set…"
                  className="field"
                />
              </div>
              <button type="submit" className="btn btn-solid px-7">
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center text-stone"
                aria-label="Close search"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- Mobile drawer ---------------- */}
      {menuOpen && (
        <div
          id="site-menu"
          className="fade-in fixed inset-0 z-50 flex flex-col bg-porcelain text-ink lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
        >
          <div className="shell">
            <div className="grid h-[var(--header-h)] grid-cols-[auto_1fr_auto] items-center">
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setMenuOpen(false)}
                className="-ml-2 inline-flex h-11 w-11 items-center justify-center"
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

          <div className="shell flex-1 overflow-y-auto pb-10">
            <nav aria-label="Mobile" className="pt-6">
              <ul className="space-y-1">
                {primaryNav.map((item, index) => (
                  <li
                    key={item.href}
                    className="rise-in border-b border-line/60"
                    style={{ animationDelay: `${index * 45}ms` }}
                  >
                    <Link
                      href={item.href}
                      className="font-display block py-4 text-[2rem] leading-none"
                      aria-current={isActive(item.href) ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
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
                placeholder="linen dress, chanderi…"
                className="field"
              />
            </form>

            <p className="eyebrow mt-10 text-stone">Collections</p>
            <ul className="mt-4 space-y-3">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/collections/${category.id}`}
                    className="text-[0.95rem] text-graphite"
                  >
                    {category.label}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-10 space-y-3 border-t border-line/60 pt-8">
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp w-full"
              >
                <WhatsAppIcon className="h-4 w-4" />
                Order on WhatsApp
              </a>
              <a
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline w-full"
              >
                <InstagramIcon className="h-4 w-4" />
                @{settings.instagramHandle}
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
