import { NextResponse } from 'next/server';

import { getProducts } from '@/db/queries/catalogue';
import { formatPrice } from '@/lib/format';
import { LIMITS, check, clientIp } from '@/lib/rate-limit';
import { rankProducts } from '@/lib/search';

/* ==================================================================
 *  GET /api/search-suggest?q=...
 *  ------------------------------------------------------------------
 *  Backs the suggestions under the header's search field. Returns at
 *  most six products, already formatted for display, so the overlay
 *  stays a thin renderer and no pricing logic reaches the browser.
 *
 *  Short queries return nothing rather than everything: one or two
 *  characters match most of the catalogue, which is a list no one can
 *  use and a payload no one should pay for.
 * ================================================================== */

const MIN_QUERY = 2;
const MAX_RESULTS = 6;

export const revalidate = 60;

export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get('q') ?? '').trim();

  if (query.length < MIN_QUERY) {
    return NextResponse.json({ results: [] });
  }

  /* Generous, because typing fires one of these every 180ms. It is
   * here to stop someone using the endpoint to walk the catalogue,
   * not to police shoppers. Fails open. */
  const ip = await clientIp();
  const gate = await check({ bucket: `search:ip:${ip}`, ...LIMITS.search });
  if (!gate.ok) {
    return NextResponse.json(
      { results: [] },
      { status: 429, headers: { 'Retry-After': String(gate.retryAfter) } },
    );
  }

  try {
    const products = await getProducts();
    const results = rankProducts(products, query)
      .slice(0, MAX_RESULTS)
      .map((product) => ({
        slug: product.slug,
        name: product.name,
        price: formatPrice(product.pricePaise),
        image: product.media.primary?.src ?? null,
        alt: product.media.primary?.alt ?? product.name,
        category: product.categoryLabel ?? '',
      }));

    return NextResponse.json(
      { results },
      // Suggestions are the same for everyone and go stale slowly.
      { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' } },
    );
  } catch {
    // A failed lookup must not break typing - the field still submits
    // to /search, which is the real search.
    return NextResponse.json({ results: [] }, { status: 200 });
  }
}
