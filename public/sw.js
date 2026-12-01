/* ==================================================================
 *  Y & ME service worker
 *  ------------------------------------------------------------------
 *  Deliberately conservative. A service worker sits in front of every
 *  request a visitor makes, so a clever one that goes wrong can serve
 *  a stale shop for days. The rules here are:
 *
 *    - Pages: network first. The shop must never show yesterday's
 *      prices or a sold-out piece as available. Cache is only a
 *      fallback for when the network is gone.
 *    - Build assets and fonts: cache first. They are content-hashed or
 *      versioned, so they can never go stale.
 *    - Images: stale-while-revalidate. Fast, and refreshed quietly.
 *    - Anything under /api/, and every non-GET request: never touched.
 *      Orders and enquiries must not be served from a cache.
 *
 *  Bump CACHE_VERSION to force every client onto a fresh cache.
 * ================================================================== */

const CACHE_VERSION = 'v2';
const PAGE_CACHE = `yandme-pages-${CACHE_VERSION}`;
const ASSET_CACHE = `yandme-assets-${CACHE_VERSION}`;
const IMAGE_CACHE = `yandme-images-${CACHE_VERSION}`;

const OFFLINE_URL = '/offline';

const PRECACHE = [
  OFFLINE_URL,
  '/icons/icon-192.png',
  '/fonts/jost-normal-latin.woff2',
  '/fonts/cormorant-garamond-normal-latin.woff2',
];

const IMAGE_CACHE_LIMIT = 80;

/** Pages that must never be written to the cache. See the note below. */
const PRIVATE = [
  '/cart',
  '/checkout',
  '/order',
  '/admin',
  '/wishlist',
  '/privacy-request',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGE_CACHE);
      // Never let one missing file abort the whole install.
      await Promise.allSettled(PRECACHE.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([PAGE_CACHE, ASSET_CACHE, IMAGE_CACHE]);
      const names = await caches.keys();
      await Promise.all(
        names.map((name) =>
          name.startsWith('yandme-') && !keep.has(name)
            ? caches.delete(name)
            : undefined,
        ),
      );
      await self.clients.claim();
    })(),
  );
});

/** Let the page ask us to activate an update immediately. */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

/** Keep a cache from growing without bound. */
async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= limit) return;
  await Promise.all(keys.slice(0, keys.length - limit).map((k) => cache.delete(k)));
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    const offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;
    return new Response('You are offline.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).then(() => {
          if (cacheName === IMAGE_CACHE) trim(IMAGE_CACHE, IMAGE_CACHE_LIMIT);
        });
      }
      return response;
    })
    .catch(() => undefined);

  return cached ?? (await network) ?? Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only ever interfere with plain GETs on our own origin.
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Orders, enquiries and anything else dynamic: straight to the network.
  if (url.pathname.startsWith('/api/')) return;

  /* Never cached, ever.
   *
   * These pages are about ONE person: what is in their bag, where
   * they live, what they ordered, what they saved. A cached copy sits
   * in the browser profile afterwards, so on a shared phone the next
   * person can see the last person's address. The cost of not caching
   * them is one network request on pages nobody browses offline.
   *
   * Checked before the navigation handler below, because that is what
   * would otherwise cache them. */
  if (PRIVATE.some((prefix) => url.pathname.startsWith(prefix))) return;

  // Content-hashed build output and versioned fonts.
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/fonts/')
  ) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }

  // Optimised and raw imagery.
  if (
    url.pathname.startsWith('/_next/image') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/icons/')
  ) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE));
    return;
  }

  // Page navigations.
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
  }
});
