import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';

import './globals.css';

import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { Footer } from '@/components/layout/Footer';
import { TrustStrip } from '@/components/ui/TrustStrip';
import { Header } from '@/components/layout/Header';
import { WhatsAppFab } from '@/components/layout/WhatsAppFab';
import { ServiceWorkerRegistrar } from '@/components/pwa/ServiceWorkerRegistrar';
import { JsonLd } from '@/components/seo/JsonLd';
import { site } from '@/config/site';
import { SettingsProvider } from '@/components/SettingsProvider';
import { MiniBagProvider } from '@/components/shop/MiniBag';
import { WishlistProvider } from '@/components/shop/WishlistProvider';
import { getCategories } from '@/db/queries/catalogue';
import { getSettings } from '@/lib/settings';
import { getCartCount } from '@/lib/cart';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s — ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.legalName }],
  creator: site.legalName,
  publisher: site.legalName,
  keywords: [
    'Indian womenswear',
    'designer dresses India',
    'co-ord sets',
    'kurta sets',
    'occasion wear',
    'handloom clothing',
    'You & Me',
    'yandm.in',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: site.url,
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
    images: [
      {
        url: '/images/og/og-default.png',
        width: 1200,
        height: 630,
        alt: `${site.name} — ${site.tagline}`,
      },
    ],
  },
  // Only the card type is set here on purpose. Giving it a title or an
  // image at the root would make every page inherit the home page's,
  // because page metadata merges shallowly - each page's own title,
  // description and Open Graph image fill these in instead.
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  category: 'shopping',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: site.name,
    statusBarStyle: 'default',
  },
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0B2620' },
    { media: '(prefers-color-scheme: dark)', color: '#0B2620' },
  ],
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',

  /* Lets the page paint into the rounded corners and under the
   * notch, which is what makes a dark header look deliberate on a
   * modern phone rather than letterboxed. It is only safe because
   * every fixed element below pads itself with env(safe-area-inset-*)
   * - without that, the bag icon would sit under the camera. */
  viewportFit: 'cover',

  /* No maximumScale, no userScalable: false. Pinch zoom stays on.
   * Disabling it is an accessibility failure and Safari ignores it
   * anyway. */
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Set by proxy.ts, one per response.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  const [categories, cartCount, settings] = await Promise.all([
    getCategories(),
    getCartCount(),
    getSettings(),
  ]);

  return (
    <html lang="en-IN">
      <head>
        {/* The two faces that paint first - everything else is swapped in */}
        <link
          rel="preload"
          href="/fonts/jost-normal-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/cormorant-garamond-normal-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />

        {/* Turns scroll reveals on.
         *
         * Reveal animations start from opacity 0, which means that if
         * the bundle is slow or blocked the page keeps its content
         * hidden and simply looks broken. So the CSS leaves .reveal
         * visible, and this line - which runs before first paint, so
         * there is no flash - is what opts into hiding. No JavaScript,
         * nothing hidden.
         *
         * The timeout is the second guard: after 1.2s everything is
         * revealed whatever the observer did. A bug here can cost the
         * animation; it must never cost the words. */}
        <script
          /* Carries the per-request nonce from proxy.ts. Without it
             the Content Security Policy blocks this script, reveals
             never switch on, and the page stays permanently visible -
             which is the safe way for that to fail, but not the
             intended one. */
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html:
              "var d=document.documentElement;d.classList.add('js-reveal');" +
              "setTimeout(function(){d.classList.add('reveal-all')},1200)",
          }}
        />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:bg-ink focus:px-5 focus:py-3 focus:text-porcelain"
        >
          Skip to content
        </a>

        <SettingsProvider value={settings}>
          <WishlistProvider>
            <MiniBagProvider>
          <ScrollToTop />
          <AnnouncementBar />
          <Header categories={categories} cartCount={cartCount} />

          {/* Ivory is the default surface for a page body, so a page
              only has to say when a band is dark. Without this, every
              light section on every page would have to opt in. */}
          <main id="main" className="tone-light">
            {children}
          </main>

          {/* The tail of every page, in one place and one order:
              promises, then the temple border, then the newsletter,
              then the footer. It used to be assembled per page, which
              is how the newsletter ended up rendering below the
              copyright line on some routes and twice on others. */}
          <TrustStrip />
          <Footer settings={settings} categories={categories} />
          <WhatsAppFab />
          <ServiceWorkerRegistrar />
            </MiniBagProvider>
          </WishlistProvider>
        </SettingsProvider>

        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
      </body>
    </html>
  );
}
