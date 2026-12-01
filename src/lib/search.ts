import type { ProductView } from '@/db/queries/catalogue';

/* ==================================================================
 *  Product search scoring
 *  ------------------------------------------------------------------
 *  Shared by the /search page and the header's suggestion endpoint, so
 *  the ten results you see while typing are the top ten of the list
 *  you land on when you press Enter. When the two had separate copies
 *  of this logic they drifted, and a suggestion could vanish from the
 *  results page that was supposed to contain it.
 * ================================================================== */

/** Splits a raw query into the words every match has to contain. */
export function searchTerms(query: string): string[] {
  return query.trim().slice(0, 80).toLowerCase().split(/\s+/).filter(Boolean);
}

/** Higher is a better match; 0 means this product is not a match. */
export function scoreProduct(product: ProductView, terms: string[]): number {
  const haystacks: [string, number][] = [
    [product.name, 10],
    [product.sku, 8],
    [product.colour, 5],
    [product.fabric, 4],
    [product.categoryLabel ?? '', 4],
    [product.sizes.join(' '), 3],
    [product.summary, 2],
    [product.description, 1],
  ];

  let score = 0;
  for (const term of terms) {
    let hit = false;
    for (const [text, weight] of haystacks) {
      if (text.toLowerCase().includes(term)) {
        score += weight;
        hit = true;
      }
    }
    // Every word must appear somewhere, or it is not a match.
    if (!hit) return 0;
  }
  return score;
}

/** Best matches first. */
export function rankProducts(
  products: ProductView[],
  query: string,
): ProductView[] {
  const terms = searchTerms(query);
  if (!terms.length) return [];

  return products
    .map((product) => ({ product, score: scoreProduct(product, terms) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.product);
}
