/**
 * Plain JavaScript rather than TypeScript on purpose.
 *
 * Next can read a next.config.ts, but doing so means compiling it
 * before anything else can start, and Hostinger's build container
 * fails at exactly that step. A .mjs config needs no compilation, so
 * there is one fewer thing between a push and a working site. The
 * jsdoc type below keeps editor autocomplete either way.
 *
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,

  // Hostinger starts Next.js apps via the standalone server. If a deploy
  // fails with a missing-standalone-build error, set
  // NEXT_OUTPUT_STANDALONE=true in hPanel -> Environment variables.
  // It is opt-in because `next start` (and so `npm start`) refuses to run
  // against a standalone build, which would break local testing.
  ...(process.env.NEXT_OUTPUT_STANDALONE === 'true'
    ? { output: 'standalone' }
    : {}),

  images: {
    // Modern formats first - Next/sharp converts the placeholder PNGs (and any
    // JPGs you drop in later) on the fly.
    formats: ['image/avif', 'image/webp'],
    // Tuned for a phone-first storefront.
    deviceSizes: [360, 414, 640, 750, 828, 1080, 1200, 1600, 1920, 2560],
    imageSizes: [96, 128, 192, 256, 384, 512],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },

  experimental: {
    /* Next already refuses a server action whose Origin does not match
     * the Host it was served from. Naming the production domains makes
     * that explicit rather than implicit, and means a request arriving
     * through some other hostname - a staging proxy, someone else's
     * CDN pointed at this origin - cannot invoke an action.
     *
     * Only the hosts this site is actually served on belong here. */
    serverActions: {
      allowedOrigins: ['yandm.in', 'www.yandm.in'],

      /* Photographs are uploaded through a server action, and Next
       * caps an action's body at 1MB unless told otherwise. That cap
       * fires inside the framework, before any of our code runs, so
       * uploads.ts's own friendly "that file is 14.2 MB" message was
       * unreachable and a perfectly ordinary phone photo failed with
       * a generic error.
       *
       * KEEP THIS IN STEP WITH MAX_UPLOAD_BYTES in src/lib/uploads.ts.
       * This number has to be the larger of the two - it covers the
       * whole request, file plus form fields - or the smaller one can
       * never be reached and its error message never shown. The admin
       * sends one photograph per request precisely so this is a
       * per-photo ceiling rather than a total. */
      bodySizeLimit: '30mb',
    },

    /* THE THIRD CEILING, and the one that actually fired.
     *
     * src/proxy.ts runs on these routes, and Next buffers the request
     * body so a proxy *could* read it - ours never does, but the
     * buffering happens anyway, capped at 10MB by default. That cap is
     * applied before both the limit above and MAX_UPLOAD_BYTES, so the
     * smallest of the three silently won and every photograph over
     * 10MB was truncated on the way in. The server then saw a half
     * file, failed to parse the multipart body, and reported something
     * unhelpful about the format.
     *
     * It bit a real catalogue import - three of thirteen photographs,
     * all of them the large full-length shots, which is to say exactly
     * the ones worth having. A 30MP camera file is 11-17MB, so this
     * was not an edge case for this shop; it was most of the shoot.
     *
     * Named proxyClientMaxBodySize rather than the
     * middlewareClientMaxBodySize the warning still prints: that name
     * is deprecated in Next 16, which renamed the whole convention
     * from middleware to proxy.
     *
     * KEEP ALL THREE IN STEP. This one must be the largest. */
    proxyClientMaxBodySize: '30mb',
  },

  async headers() {
    return [
      {
        /* Static assets skip the proxy, so they get their security
         * headers here. Everything that renders HTML is covered by
         * src/proxy.ts instead, which has to run per request because
         * the Content Security Policy carries a nonce. */
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value:
              'camera=(), microphone=(), geolocation=(), payment=(), ' +
              'usb=(), magnetometer=(), browsing-topics=()',
          },
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },

  async redirects() {
    return [
      {
        /* www to apex, so there is one canonical origin. Doing it here
         * rather than in the proxy keeps it out of the hot path: the
         * platform answers the redirect without starting the app.
         *
         * Only fires for the www host, so it is inert locally. */
        source: '/:path*',
        has: [{ type: 'host', value: 'www.yandm.in' }],
        destination: 'https://yandm.in/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
