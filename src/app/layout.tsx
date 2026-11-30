import type { Metadata, Viewport } from 'next';

import './globals.css';

import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { WhatsAppFab } from '@/components/layout/WhatsAppFab';
import { ServiceWorkerRegistrar } from '@/components/pwa/ServiceWorkerRegistrar';
import { JsonLd } from '@/components/seo/JsonLd';
import { site } from '@/config/site';
import { SettingsProvider } from '@/components/SettingsProvider';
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
    'Y & ME',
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
    { media: '(prefers-color-scheme: light)', color: '#faf8f5' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1b19' },
  ],
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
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
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:bg-ink focus:px-5 focus:py-3 focus:text-porcelain"
        >
          Skip to content
        </a>

        <SettingsProvider value={settings}>
          <AnnouncementBar />
          <Header categories={categories} cartCount={cartCount} />

          <main id="main">{children}</main>

          <Footer settings={settings} />
          <WhatsAppFab />
          <ServiceWorkerRegistrar />
        </SettingsProvider>

        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
      </body>
    </html>
  );
}
