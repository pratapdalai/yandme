'use client';

import { useEffect } from 'react';

/**
 * Registers the service worker, in production only.
 *
 * Kept out of development on purpose: a worker caching pages while you
 * are editing them produces the most confusing class of bug there is.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });

        // If a new worker is waiting, let it take over rather than
        // leaving the visitor on an old build until every tab closes.
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;

          installing.addEventListener('statechange', () => {
            if (
              installing.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              installing.postMessage('SKIP_WAITING');
            }
          });
        });
      } catch (error) {
        // A failed registration must never break the site.
        console.warn('Service worker registration failed:', error);
      }
    };

    // Wait for load so the worker never competes with the first paint.
    if (document.readyState === 'complete') void register();
    else window.addEventListener('load', () => void register(), { once: true });
  }, []);

  return null;
}
