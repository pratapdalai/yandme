import 'server-only';

import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { cache } from 'react';

import { db } from '@/db/client';
import {
  categories as categoriesTable,
  inventoryItems as itemsTable,
  inventoryLevels as levelsTable,
  productImages as imagesTable,
  productVariants as variantsTable,
  products as productsTable,
} from '@/db/schema';

/* ==================================================================
 *  Reading the catalogue
 *  ------------------------------------------------------------------
 *  The database is the source of truth; src/data/products.ts is now
 *  only the seed. These functions return view models shaped for the
 *  components, so the mapping from rows to screens happens once, here.
 *
 *  Money stays in paise all the way to formatPrice(). One unit in the
 *  whole codebase, no conversions scattered about.
 * ================================================================== */

export type Size = string;

export type ProductImage = { src: string; alt: string };

export type VariantView = {
  id: number;
  size: Size;
  sku: string;
  pricePaise: number;
  compareAtPricePaise: number | null;
  /** stocked minus reserved, or Infinity when backorders are allowed. */
  available: number;
  inStock: boolean;
};

export type ProductView = {
  id: number;
  slug: string;
  sku: string;
  name: string;
  summary: string;
  description: string;
  category: string | null;
  categoryLabel: string | null;
  colour: string;
  fabric: string;
  pricePaise: number;
  compareAtPricePaise: number | null;
  details: string[];
  care: string[];
  modelNote: string | null;
  badge: string | null;
  featured: boolean;
  madeToOrder: boolean;
  /** True when at least one size can be bought. */
  inStock: boolean;
  sizes: Size[];
  variants: VariantView[];
  images: ProductImage[];
  /**
   * The same images, named by the job each one does.
   *
   * `images` stays the ordered list because the gallery, the sitemap
   * and the structured data all want exactly that. But a card wants
   * "the card image" and "the one that appears on hover", and reading
   * those as `images[0]` and `images[1]` puts the meaning of a
   * position in the caller's head instead of in the data. Position is
   * still what decides - it is what the admin's drag-to-reorder sets -
   * it is just given a name here, once.
   */
  media: {
    /** Position 0: the card image. Null only if the product has none. */
    primary: ProductImage | null;
    /** Position 1, shown on hover. Null when there is only one image. */
    hover: ProductImage | null;
    /** Everything from position 1 on, for the product page gallery. */
    gallery: ProductImage[];
  };
};

export type CategoryView = {
  id: string;
  label: string;
  title: string;
  blurb: string;
  image: string;
};

/** Stored lowercase; shown in title case. */
const BADGE_LABEL: Record<string, string> = {
  new: 'New',
  bestseller: 'Bestseller',
  limited: 'Limited',
  last_few: 'Last few',
};

const asStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

/* ------------------------------------------------------------------ */

/**
 * Everything a product page or grid needs, in three queries.
 *
 * Deliberately NOT Drizzle's relational `with` API. That emits
 * `LEFT JOIN LATERAL ... ON true`, which MySQL 8 understands and
 * MariaDB does not implement at all - and Hostinger runs MariaDB, so
 * it fails in production and at build time. Three plain queries
 * stitched together in JavaScript are portable across both.
 *
 * Eighteen products with five variants each is small enough that
 * loading the whole catalogue and filtering in memory beats running a
 * query per view.
 */
async function loadProducts(slug?: string) {
  const where = slug
    ? and(
        eq(productsTable.handle, slug),
        eq(productsTable.status, 'active'),
        isNull(productsTable.deletedAt),
      )
    : and(eq(productsTable.status, 'active'), isNull(productsTable.deletedAt));

  const productRows = await db
    .select({
      product: productsTable,
      categorySlug: categoriesTable.slug,
      categoryLabel: categoriesTable.label,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(categoriesTable.id, productsTable.categoryId))
    .where(where)
    .orderBy(asc(productsTable.position));

  const ids = productRows.map((row) => row.product.id);
  if (ids.length === 0) return [];

  const [variantRows, imageRows] = await Promise.all([
    db
      .select({
        id: variantsTable.id,
        productId: variantsTable.productId,
        title: variantsTable.title,
        sku: variantsTable.sku,
        position: variantsTable.position,
        pricePaise: variantsTable.pricePaise,
        compareAtPricePaise: variantsTable.compareAtPricePaise,
        inventoryPolicy: variantsTable.inventoryPolicy,
      })
      .from(variantsTable)
      .where(
        and(
          inArray(variantsTable.productId, ids),
          eq(variantsTable.isActive, true),
          isNull(variantsTable.deletedAt),
        ),
      )
      .orderBy(asc(variantsTable.position)),

    db
      .select()
      .from(imagesTable)
      .where(inArray(imagesTable.productId, ids))
      .orderBy(asc(imagesTable.position)),
  ]);

  /* Availability as its own grouped query rather than a correlated
   * subquery: only aggregates are selected, so it needs no assumptions
   * about sql_mode, and nothing can be ambiguous. */
  const variantIds = variantRows.map((variant) => variant.id);
  const stockRows = variantIds.length
    ? await db
        .select({
          variantId: itemsTable.variantId,
          onHand: sql<number>`COALESCE(SUM(${levelsTable.stockedQuantity} - ${levelsTable.reservedQuantity}), 0)`,
        })
        .from(itemsTable)
        .leftJoin(levelsTable, eq(levelsTable.inventoryItemId, itemsTable.id))
        .where(inArray(itemsTable.variantId, variantIds))
        .groupBy(itemsTable.variantId)
    : [];

  const onHandByVariant = new Map<number, number>(
    stockRows.map((row) => [row.variantId, Number(row.onHand ?? 0)]),
  );

  const variantsByProduct = new Map<number, typeof variantRows>();
  for (const variant of variantRows) {
    const list = variantsByProduct.get(variant.productId) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.productId, list);
  }

  const imagesByProduct = new Map<number, typeof imageRows>();
  for (const image of imageRows) {
    const list = imagesByProduct.get(image.productId) ?? [];
    list.push(image);
    imagesByProduct.set(image.productId, list);
  }

  return productRows.map((row) => ({
    ...row.product,
    categorySlug: row.categorySlug,
    categoryLabel: row.categoryLabel,
    variantRows: (variantsByProduct.get(row.product.id) ?? []).map((variant) => ({
      ...variant,
      onHand: onHandByVariant.get(variant.id) ?? 0,
    })),
    imageRows: imagesByProduct.get(row.product.id) ?? [],
  }));
}

type ProductRow = Awaited<ReturnType<typeof loadProducts>>[number];

function toProductView(row: ProductRow): ProductView {
  const variants: VariantView[] = row.variantRows.map((variant) => {
    // A made-to-order piece is cut on demand, so an empty shelf does
    // not mean it cannot be bought.
    const available =
      variant.inventoryPolicy === 'continue'
        ? Number.POSITIVE_INFINITY
        : Number(variant.onHand ?? 0);

    return {
      id: variant.id,
      size: variant.title,
      sku: variant.sku,
      pricePaise: variant.pricePaise,
      compareAtPricePaise: variant.compareAtPricePaise,
      available,
      inStock: available > 0,
    };
  });

  const images = row.imageRows.map((image) => ({
    src: image.path,
    alt: image.alt ?? row.title,
  }));

  const cheapest = variants.reduce<number | null>(
    (lowest, variant) =>
      lowest === null ? variant.pricePaise : Math.min(lowest, variant.pricePaise),
    null,
  );

  return {
    id: row.id,
    slug: row.handle,
    sku: row.sku,
    name: row.title,
    summary: row.summary ?? '',
    description: row.description ?? '',
    category: row.categorySlug,
    categoryLabel: row.categoryLabel,
    colour: row.colour ?? '',
    fabric: row.fabric ?? '',
    pricePaise: cheapest ?? row.minPricePaise,
    compareAtPricePaise: variants[0]?.compareAtPricePaise ?? null,
    details: asStringArray(row.details),
    care: asStringArray(row.care),
    modelNote: row.modelNote,
    badge: row.badge ? (BADGE_LABEL[row.badge] ?? row.badge) : null,
    featured: row.featured,
    madeToOrder: row.madeToOrder,
    inStock: variants.some((variant) => variant.inStock),
    sizes: variants.map((variant) => variant.size),
    variants,
    images,
    media: {
      primary: images[0] ?? null,
      hover: images[1] ?? null,
      gallery: images.slice(1),
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Public API. cache() dedupes within a single render pass.          */
/* ------------------------------------------------------------------ */

export const getProducts = cache(async (): Promise<ProductView[]> => {
  const rows = await loadProducts();
  const products = rows.map(toProductView);

  /* Sold out sinks, position decides the rest.
   *
   * loadProducts already ordered by products.position, and
   * Array.prototype.sort is required to be stable, so comparing only
   * on availability keeps the owner's chosen order intact inside each
   * group. Whoever sets position therefore never has to think about
   * stock, and a piece selling out does not silently reshuffle the
   * pieces around it - it drops to the bottom and the rest hold their
   * line. It climbs back the moment stock returns, because this is
   * computed per request rather than written down. */
  return products.sort(
    (a, b) => Number(b.inStock) - Number(a.inStock),
  );
});

export const getProduct = cache(
  async (slug: string): Promise<ProductView | null> => {
    const rows = await loadProducts(slug);
    const row = rows[0];
    return row ? toProductView(row) : null;
  },
);

export const getFeaturedProducts = cache(
  async (limit = 8): Promise<ProductView[]> => {
    const all = await getProducts();
    return all.filter((product) => product.featured).slice(0, limit);
  },
);

export const getProductsByCategory = cache(
  async (categorySlug: string): Promise<ProductView[]> => {
    const all = await getProducts();
    return all.filter((product) => product.category === categorySlug);
  },
);

/**
 * Categories a customer can actually shop.
 *
 * A category with nothing published in it is a dead end: a tile that
 * loads a page saying "nothing here yet", a filter that always returns
 * zero, a footer link that wastes a tap. Co-ord Sets was exactly that
 * - five tiles on /shop, one of them empty.
 *
 * Emptiness is decided HERE rather than by editing the category list,
 * because this one function feeds the shop tiles, the filter sidebar,
 * the footer and header menus, the homepage rail, search and the
 * sitemap. Hiding it in six places is six chances to miss one, and the
 * one that gets missed is the sitemap, which then offers Google a page
 * with no products on it.
 *
 * It is a rule, not a one-off: the category comes back on its own the
 * moment a piece in it is published, with no code change and nothing
 * to remember. Which also means hiding a category is never a reason to
 * delete it - an empty one costs nothing and keeps its slug, its copy
 * and its position for when it refills.
 */
export const getCategories = cache(async (): Promise<CategoryView[]> => {
  const [rows, products] = await Promise.all([
    db
      .select()
      .from(categoriesTable)
      .where(isNull(categoriesTable.deletedAt))
      .orderBy(asc(categoriesTable.position)),
    getProducts(),
  ]);

  /* getProducts already filters to status = 'active', so this counts
   * what a customer can see rather than what exists. */
  const stocked = new Set(products.map((product) => product.category));

  return rows
    .filter((row) => stocked.has(row.slug))
    .map((row) => ({
      id: row.slug,
      label: row.label,
      title: row.title,
      blurb: row.blurb ?? '',
      image: row.imagePath ?? '',
    }));
});

/**
 * Every category, empty ones included.
 *
 * The admin has to be able to see and fill a category that is empty,
 * which is precisely the one getCategories hides.
 */
export const getAllCategories = cache(async (): Promise<CategoryView[]> => {
  const rows = await db
    .select()
    .from(categoriesTable)
    .where(isNull(categoriesTable.deletedAt))
    .orderBy(asc(categoriesTable.position));

  return rows.map((row) => ({
    id: row.slug,
    label: row.label,
    title: row.title,
    blurb: row.blurb ?? '',
    image: row.imagePath ?? '',
  }));
});

/**
 * One category by slug, whether or not it currently has anything in it.
 *
 * Deliberately reads the unfiltered list. Hiding an empty category is
 * about not advertising a dead end - it is not a reason to 404 a URL
 * someone already has in a bookmark, a WhatsApp message or a printed
 * card. Those visitors get the page and the "nothing here yet" state
 * that EmptyCollection exists to render, which is a better answer than
 * a 404 and keeps that component meaningful. The category is still
 * absent from every tile, menu and the sitemap, so nothing new is
 * offered to a customer or to Google.
 */
export const getCategory = cache(
  async (slug: string): Promise<CategoryView | null> => {
    const all = await getAllCategories();
    return all.find((category) => category.id === slug) ?? null;
  },
);

/** Sizes that actually exist, in a sensible order rather than alphabetical. */
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

export const getAvailableSizes = cache(async (): Promise<Size[]> => {
  const all = await getProducts();
  const seen = new Set<string>();
  for (const product of all) for (const size of product.sizes) seen.add(size);

  return [...seen].sort((a, b) => {
    const ai = SIZE_ORDER.indexOf(a);
    const bi = SIZE_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
});

/** Up to `limit` other pieces, same category first. */
export const getRelatedProducts = cache(
  async (product: ProductView, limit = 4): Promise<ProductView[]> => {
    const all = await getProducts();
    const sameCategory = all.filter(
      (other) => other.slug !== product.slug && other.category === product.category,
    );
    const rest = all.filter(
      (other) => other.slug !== product.slug && other.category !== product.category,
    );
    return [...sameCategory, ...rest].slice(0, limit);
  },
);

/** For generateStaticParams - handles only, no joins. */
export async function getProductSlugs(): Promise<string[]> {
  const rows = await db
    .select({ handle: productsTable.handle })
    .from(productsTable)
    .where(
      and(eq(productsTable.status, 'active'), isNull(productsTable.deletedAt)),
    );
  return rows.map((row) => row.handle);
}

export async function getCategorySlugs(): Promise<string[]> {
  const rows = await db
    .select({ slug: categoriesTable.slug })
    .from(categoriesTable)
    .where(isNull(categoriesTable.deletedAt));
  return rows.map((row) => row.slug);
}
