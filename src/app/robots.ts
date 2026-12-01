import type { MetadataRoute } from 'next';

import { absoluteUrl, site } from '@/config/site';

/** Served at /robots.txt. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        /* Nothing useful for a crawler behind any of these, and the
         * last two contain personal data.
         *
         * Note what this does and does not do. Disallow stops a
         * well-behaved crawler FETCHING the page; it does not stop the
         * URL appearing in results if something links to it, and it
         * actually prevents the crawler seeing the noindex tag on the
         * page. So the real control is the X-Robots-Tag header that
         * proxy.ts puts on every /admin response, which works on
         * redirects and non-HTML too. This is the belt to that
         * braces. */
        disallow: ['/api/', '/admin', '/wishlist', '/order/', '/privacy-request'],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
    host: site.url,
  };
}
