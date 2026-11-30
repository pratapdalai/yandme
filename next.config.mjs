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

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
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
};

export default nextConfig;
