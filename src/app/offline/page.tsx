import type { Metadata } from 'next';
import Link from 'next/link';

import { site } from '@/config/site';

export const metadata: Metadata = {
  title: 'You are offline',
  robots: { index: false, follow: false },
};

/**
 * Served by the service worker when a page is requested with no network.
 * Deliberately self-contained: no images, no data, nothing that could
 * itself need fetching.
 */
export default function OfflinePage() {
  return (
    <div className="shell flex min-h-[70svh] flex-col items-center justify-center py-16 text-center">
      <p className="eyebrow text-sienna">No connection</p>
      <h1 className="display-lg font-display mt-5">You are offline</h1>
      <p className="mt-5 max-w-md text-[0.9375rem] leading-relaxed text-graphite">
        We cannot reach {site.name} just now. Pages you have already visited
        will still open; everything else will come back as soon as you have a
        signal again.
      </p>

      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="btn btn-solid">
          Try the home page
        </Link>
        <Link href="/shop" className="btn btn-outline">
          Browse the collection
        </Link>
      </div>

      <p className="mt-10 text-[0.8125rem] text-stone">
        Orders are taken on WhatsApp at {site.whatsapp.display}
      </p>
    </div>
  );
}
