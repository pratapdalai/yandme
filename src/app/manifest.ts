import type { MetadataRoute } from 'next';

import { site } from '@/config/site';

/**
 * Served at /manifest.webmanifest. This is what turns the site into an
 * installable app: a home-screen icon on Android and iOS, its own window
 * with no browser chrome, and - on Android - a place for push to land.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name} — ${site.tagline}`,
    short_name: site.name,
    description: site.description,
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#faf8f5',
    theme_color: '#1c1b19',
    lang: 'en-IN',
    dir: 'ltr',
    categories: ['shopping', 'lifestyle'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        // Android crops this to the launcher's shape, so it is drawn
        // with everything inside the central safe zone.
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Shop all pieces',
        short_name: 'Shop',
        url: '/shop',
      },
      {
        name: 'Lookbook',
        short_name: 'Lookbook',
        url: '/lookbook',
      },
      {
        name: 'Contact us',
        short_name: 'Contact',
        url: '/contact',
      },
    ],
  };
}
