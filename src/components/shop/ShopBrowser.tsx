'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useOverlay } from '@/lib/use-overlay';
import { ProductCard } from '@/components/shop/ProductCard';
import { CheckboxBox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import Image from 'next/image';
import Link from 'next/link';

import {
  CloseIcon,
  FilterIcon,
  PlusMinusIcon,
} from '@/components/ui/Icons';
import type {
  CategoryView,
  ProductView,
  Size,
} from '@/db/queries/catalogue';
import type { LookbookPlate as Look } from '@/lib/settings';

/* ------------------------------------------------------------------ */
/*  Price bands - easier to tap than a slider, and clearer to read     */
/* ------------------------------------------------------------------ */

type PriceBand = { id: string; label: string; min: number; max: number };

/** Bounds are in paise, like every other amount in the codebase. */
const PRICE_BANDS: PriceBand[] = [
  { id: 'under-3000', label: 'Under ₹3,000', min: 0, max: 299_999 },
  { id: '3000-6000', label: '₹3,000 – ₹6,000', min: 300_000, max: 600_000 },
  { id: '6000-10000', label: '₹6,000 – ₹10,000', min: 600_001, max: 1_000_000 },
  { id: 'over-10000', label: 'Over ₹10,000', min: 1_000_001, max: Infinity },
];

const SORTS = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'name', label: 'Alphabetical' },
] as const;

type SortId = (typeof SORTS)[number]['id'];

/**
 * Where to drop the lookbook tile so it does not break a row.
 *
 * The tile spans two columns, and the grid is 2 up to md, 3 to xl
 * and 4 beyond. At 2 columns the tile is the whole row, so only 3
 * and 4 can go wrong, in two ways:
 *
 *  - A HOLE. Start the tile in the last column of a row and only
 *    one cell is left, so grid pushes it to the next row and the
 *    gap stays behind.
 *  - An ORPHAN. A final row holding exactly one card reads as a
 *    mistake rather than as the end of a list.
 *
 * Only the hole can be fixed by moving the tile. The orphan cannot:
 * the total number of cells is the same wherever the tile sits, so
 * if `count + 2` leaves one card stranded it will do so at every
 * position. The only lever left is whether the tile is there at
 * all, which is why this returns null rather than an index in that
 * case - a missing flourish beats a grid with a dangling corner.
 */
function featureTileIndex(count: number, preferred = 8): number | null {
  /* Too few pieces to interrupt: the tile would be a third of the
   * page rather than a pause in it. */
  if (count < 9) return null;

  const COLUMNS = [3, 4] as const;

  // Would the tile strand a single card in the last row anywhere?
  const orphans = COLUMNS.some((c) => (count + 2) % c === 1);
  if (orphans) return null;

  // Otherwise walk outward from the preferred slot for one that
  // starts with at least two cells left in its row.
  const fits = (i: number) => COLUMNS.every((c) => i % c !== c - 1);
  for (let step = 0; step <= count; step += 1) {
    for (const i of [preferred - step, preferred + step]) {
      if (i > 0 && i < count && fits(i)) return i;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  One checkbox group. Module scope on purpose: defined inside the    */
/*  browser it would be a new component type on every render, which    */
/*  remounts the inputs and drops keyboard focus mid-interaction.      */
/* ------------------------------------------------------------------ */

function FilterSection({
  legend,
  children,
}: {
  legend: string;
  children: React.ReactNode;
}) {
  return (
    <details open className="group border-t border-line/70">
      <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
        <span className="eyebrow text-stone">{legend}</span>
        <PlusMinusIcon className="h-3.5 w-3.5 shrink-0 text-sienna" />
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

/**
 * Chips for short labels: size codes and price bands.
 *
 * `square` keeps the 44px tap target and lets the button grow sideways
 * for whatever is written on it. It used to be a fixed four-column
 * grid of full-width cells, which is fine for "XS" and breaks for
 * "Free Size" - a quarter of a 200px sidebar cannot hold nine
 * characters, so it wrapped to two lines inside a fixed 44px height.
 *
 * `rows` is one full-width row per option, left-aligned, for the price
 * bands. Those were flex-wrapped, so "Under Rs 3,000" and
 * "Rs 6,000 - Rs 10,000" came out different widths on different lines
 * and read as a ransom note rather than a list of choices.
 */
function ChipGroup({
  options,
  selected,
  onToggle,
  square = false,
  rows = false,
  columns,
}: {
  options: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  /** 44px tall, as wide as its label needs. */
  square?: boolean;
  /** One full-width, left-aligned row per option. */
  rows?: boolean;
  columns?: number;
}) {
  return (
    <ul
      className={rows || columns ? 'grid gap-2' : 'flex flex-wrap gap-2'}
      style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
    >
      {options.map((option) => {
        const checked = selected.includes(option.id);
        return (
          <li key={option.id}>
            <button
              type="button"
              onClick={() => onToggle(option.id)}
              aria-pressed={checked}
              className={`${
                square
                  ? 'h-11 min-w-11 whitespace-nowrap px-3 text-[0.8125rem]'
                  : rows
                    ? 'min-h-11 w-full px-3.5 text-left text-[0.8125rem]'
                    : 'min-h-11 px-3.5 text-[0.8125rem]'
              } border transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sienna ${
                checked
                  ? 'border-ink bg-ink text-porcelain'
                  : 'border-line text-graphite hover:border-ink'
              }`}
            >
              {option.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* A labelled checkbox with a count. Module scope on purpose: defined
 * inside the browser it would be a new component type on every render,
 * which remounts the inputs and drops keyboard focus mid-interaction. */
function CheckRow({
  id,
  label,
  count,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  count: number;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <li>
      <label
        htmlFor={id}
        className="flex min-h-[36px] cursor-pointer items-center gap-3 text-[0.875rem] text-graphite"
      >
        {/* The box itself is shared with the checkout's opt-in -
            see components/ui/Checkbox.tsx. It was written inline here
            and nowhere else, so checkout had the operating system's
            box next to this site's fields. */}
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="check-input sr-only"
        />
        <CheckboxBox />
        <span className="flex-1">{label}</span>
        <span className="text-[0.8125rem] tabular-nums text-stone">
          ({count})
        </span>
      </label>
    </li>
  );
}

/* ------------------------------------------------------------------ */

type ShopBrowserProps = {
  products: ProductView[];
  /** Passed in rather than imported: this is a client component and
   *  the catalogue now lives in the database. */
  categories: CategoryView[];
  availableSizes: Size[];
  /**
   * Pieces for the "You may also like" row under a thin grid.
   *
   * Passed in rather than taken from `products`, because on
   * /collections/<id> `products` IS the collection - Festive has
   * three pieces, all three are in the grid, and a row drawn from
   * what is left over is empty. The server hands over featured
   * pieces from the whole catalogue; this component only has to
   * subtract what is already on screen. getProducts() is cached per
   * request and both pages already call it, so this costs no extra
   * query.
   */
  alsoLike?: ProductView[];
  /** Set on /collections/<id> - hides the category filter. */
  lockedCategory?: string;
  /**
   * The plate used by the mid-grid editorial break.
   *
   * Passed in for the same reason the categories are: this is a
   * client component, and the lookbook is now edited in the admin
   * rather than imported from a file. A page that does not supply one
   * simply has no break tile.
   */
  breakLook?: Look | null;
};

function parseList(value: string | null): string[] {
  return value ? value.split(',').filter(Boolean) : [];
}

export function ShopBrowser({
  products,
  categories,
  availableSizes,
  alsoLike: alsoLikePool,
  lockedCategory,
  breakLook,
}: ShopBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedBands, setSelectedBands] = useState<string[]>([]);
  const [sort, setSort] = useState<SortId>('featured');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  /** Where a drag on the sheet handle began, or null. */
  const dragStart = useRef<number | null>(null);

  /* ---- read state out of the URL (back button included) ---------- */
  useEffect(() => {
    setSelectedCategories(parseList(searchParams.get('category')));
    setSelectedSizes(parseList(searchParams.get('size')));
    setSelectedBands(parseList(searchParams.get('price')));
    const nextSort = searchParams.get('sort');
    setSort(
      SORTS.some((option) => option.id === nextSort)
        ? (nextSort as SortId)
        : 'featured',
    );
  }, [searchParams]);

  /* ---- write state back into the URL ----------------------------- */
  /* After a filter or a sort, put the toolbar back under the header -
   * but only if it has left the screen.
   *
   * Ticking a box from the last row of a long grid removed most of the
   * grid, so the page got shorter under the reader and the viewport
   * was left sitting on the footer: the filter had worked and there
   * was no evidence of it anywhere in view. Scrolling unconditionally
   * would be worse the other way, dragging the page about while
   * someone works through the sidebar with the toolbar already in
   * front of them.
   *
   * The toolbar carries scroll-mt-28, so 'start' lands it below the
   * sticky header rather than under it. */
  const keepToolbarInView = useCallback(() => {
    const node = toolbarRef.current;
    if (!node) return;
    /* Not while the filter sheet is over the page: it holds the same
     * controls, the page behind it is locked, and scrolling something
     * nobody can see only shifts the ground when the sheet closes. */
    if (drawerOpen) return;

    const box = node.getBoundingClientRect();
    const headerHeight =
      document.querySelector('header')?.getBoundingClientRect().height ?? 0;
    const inView = box.top >= headerHeight && box.bottom <= window.innerHeight;
    if (inView) return;

    node.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [drawerOpen]);

  const pushState = useCallback(
    (next: {
      category?: string[];
      size?: string[];
      price?: string[];
      sort?: SortId;
    }) => {
      const params = new URLSearchParams(searchParams.toString());
      const apply = (key: string, value: string[] | undefined) => {
        if (!value) return;
        if (value.length) params.set(key, value.join(','));
        else params.delete(key);
      };
      apply('category', next.category);
      apply('size', next.size);
      apply('price', next.price);
      if (next.sort) {
        if (next.sort === 'featured') params.delete('sort');
        else params.set('sort', next.sort);
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
      keepToolbarInView();
    },
    [router, pathname, searchParams, keepToolbarInView],
  );

  const toggle = (list: string[], value: string) =>
    list.includes(value)
      ? list.filter((item) => item !== value)
      : [...list, value];

  const clearAll = () => {
    setSelectedCategories([]);
    setSelectedSizes([]);
    setSelectedBands([]);
    pushState({ category: [], size: [], price: [] });
  };

  /* ---- filtering ------------------------------------------------- */
  const visible = useMemo(() => {
    const bands = PRICE_BANDS.filter((band) => selectedBands.includes(band.id));

    const filtered = products.filter((product) => {
      if (
        !lockedCategory &&
        selectedCategories.length &&
        (!product.category || !selectedCategories.includes(product.category))
      ) {
        return false;
      }
      if (
        selectedSizes.length &&
        // Only count a size that can actually be bought, so filtering by
        // "M" never surfaces a piece whose M is gone.
        !product.variants.some(
          (variant) => variant.inStock && selectedSizes.includes(variant.size),
        )
      ) {
        return false;
      }
      if (
        bands.length &&
        !bands.some(
          (band) =>
            product.pricePaise >= band.min && product.pricePaise <= band.max,
        )
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered];

    /* Sold out always sinks, whatever the sort is set to.
     *
     * This used to live only inside the "featured" branch, so
     * sorting by price put a piece you cannot buy at the top of the
     * page if it happened to be the cheapest. An unbuyable piece is
     * not a better answer to "cheapest first" than a buyable one. */
    const stockFirst = (a: ProductView, b: ProductView) =>
      Number(!a.inStock) - Number(!b.inStock);

    const then =
      (cmp: (a: ProductView, b: ProductView) => number) =>
      (a: ProductView, b: ProductView) =>
        stockFirst(a, b) || cmp(a, b);

    if (sort === 'price-asc') {
      sorted.sort(then((a, b) => a.pricePaise - b.pricePaise));
    } else if (sort === 'price-desc') {
      sorted.sort(then((a, b) => b.pricePaise - a.pricePaise));
    } else if (sort === 'name') {
      sorted.sort(then((a, b) => a.name.localeCompare(b.name)));
    } else {
      // Featured first, then catalogue order.
      sorted.sort(then((a, b) => Number(!a.featured) - Number(!b.featured)));
    }

    return sorted;
  }, [
    products,
    lockedCategory,
    selectedCategories,
    selectedSizes,
    selectedBands,
    sort,
  ]);

  /* Whether the lookbook tile appears, and where. Depends only on
   * how many pieces survived the filters, so it moves as they do. */
  const tileIndex = featureTileIndex(visible.length);

  const activeCount =
    selectedCategories.length + selectedSizes.length + selectedBands.length;

  /* Shown when a filter combination returns nothing. Bestsellers
   * first, then whatever else is in stock, so the row is never short. */
  const suggestions = useMemo(
    () =>
      products
        .filter((p) => p.inStock)
        .sort((a, b) => {
          const score = (p: ProductView) =>
            (p.badge === 'Bestseller' ? -2 : 0) + (p.featured ? -1 : 0);
          return score(a) - score(b);
        })
        .slice(0, 4),
    [products],
  );

  /* The companion row under a thin grid, minus anything already in
   * it - a "you may also like" that repeats a result shown six inches
   * above it is worse than no row at all.
   *
   * Falls back to `suggestions` when no pool is passed, so a
   * ShopBrowser rendered without the prop still behaves. */
  const alsoLike = useMemo(() => {
    const shown = new Set(visible.map((p) => p.slug));
    const pool = alsoLikePool && alsoLikePool.length > 0
      ? alsoLikePool.filter((p) => p.inStock)
      : suggestions;
    return pool.filter((p) => !shown.has(p.slug)).slice(0, 4);
  }, [alsoLikePool, suggestions, visible]);

  /* One chip per applied filter, each able to remove only itself.
   * Built from the same three lists the grid filters on, so a chip can
   * never describe a filter that is not actually in effect. */
  const activeChips = useMemo(() => {
    const chips: {
      kind: string;
      id: string;
      label: string;
      remove: () => void;
    }[] = [];

    if (!lockedCategory) {
      for (const id of selectedCategories) {
        const label = categories.find((c) => c.id === id)?.label ?? id;
        chips.push({
          kind: 'category',
          id,
          label,
          remove: () => {
            const next = toggle(selectedCategories, id);
            setSelectedCategories(next);
            pushState({ category: next });
          },
        });
      }
    }

    for (const id of selectedSizes) {
      chips.push({
        kind: 'size',
        id,
        label: `Size ${id}`,
        remove: () => {
          const next = toggle(selectedSizes, id);
          setSelectedSizes(next);
          pushState({ size: next });
        },
      });
    }

    for (const id of selectedBands) {
      const label = PRICE_BANDS.find((b) => b.id === id)?.label ?? id;
      chips.push({
        kind: 'price',
        id,
        label,
        remove: () => {
          const next = toggle(selectedBands, id);
          setSelectedBands(next);
          pushState({ price: next });
        },
      });
    }

    return chips;
  }, [
    categories,
    lockedCategory,
    selectedCategories,
    selectedSizes,
    selectedBands,
    pushState,
  ]);

  /* ---- mobile drawer plumbing ------------------------------------ */
  /* The page behind must not scroll while this is over it. Counted,
   * so overlapping overlays release the lock only when the last one
   * closes - see use-overlay. */
  useOverlay(drawerOpen);

  useEffect(() => {
    if (!drawerOpen) return;
    drawerCloseRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  /* Counts come from the unfiltered list for this page, so a category
   * never shows "(0)" just because another filter is narrowing the
   * grid - the number answers "how many are there", not "how many
   * survive my current selection". */
  const scoped = lockedCategory
    ? products.filter((p) => p.category === lockedCategory)
    : products;

  const countFor = (categoryId: string) =>
    scoped.filter((p) => p.category === categoryId).length;

  const countForSize = (size: string) =>
    scoped.filter((p) => p.variants.some((v) => v.size === size && v.inStock))
      .length;

  /* Price bands are filtered the same way sizes already were.
   *
   * Every band was rendered on every page, so Festive - where nothing
   * is under 14,900 - offered "Under 3,000" and "3,000 - 6,000" as
   * live choices, and picking either emptied the grid. A filter that
   * can only ever return nothing is not a filter, it is a trap. The
   * bands cover 0 to Infinity with no gaps, so every piece falls in
   * exactly one and this can never hide them all. */
  const countForBand = (band: PriceBand) =>
    scoped.filter(
      (p) => p.pricePaise >= band.min && p.pricePaise <= band.max,
    ).length;

  const bandsWithStock = PRICE_BANDS.filter((band) => countForBand(band) > 0);

  const filterGroups = (
    <div>
      {!lockedCategory && (
        <FilterSection legend="Category">
          <ul className="space-y-1">
            {categories.map((category) => (
              <CheckRow
                key={category.id}
                id={`cat-${category.id}`}
                label={category.label}
                count={countFor(category.id)}
                checked={selectedCategories.includes(category.id)}
                onToggle={() => {
                  const next = toggle(selectedCategories, category.id);
                  setSelectedCategories(next);
                  pushState({ category: next });
                }}
              />
            ))}
          </ul>
        </FilterSection>
      )}

      <FilterSection legend="Size">
        <ChipGroup
          square
          options={availableSizes
            .filter((size) => countForSize(size) > 0)
            .map((size) => ({ id: size, label: size }))}
          selected={selectedSizes}
          onToggle={(id) => {
            const next = toggle(selectedSizes, id);
            setSelectedSizes(next);
            pushState({ size: next });
          }}
        />
      </FilterSection>

      <FilterSection legend="Price">
        <ChipGroup
          rows
          options={bandsWithStock.map((band) => ({
            id: band.id,
            label: band.label,
          }))}
          selected={selectedBands}
          onToggle={(id) => {
            const next = toggle(selectedBands, id);
            setSelectedBands(next);
            pushState({ price: next });
          }}
        />
      </FilterSection>

      {/* Sidebar only. filterGroups renders in both the desktop
          sidebar and the mobile sheet, and the sheet now carries its
          own "Clear all" in the sticky footer - two controls doing the
          same thing in one dialog is one too many, and Playwright
          refused the ambiguous locator, which is how it surfaced. */}
      {activeCount > 0 && (
        <button
          type="button"
          onClick={clearAll}
          className="text-link mt-6 hidden lg:inline-flex"
        >
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="shell pb-16">
      {/* Toolbar: count, then the filters in force, then sort. */}
      <div
        ref={toolbarRef}
        className="scroll-mt-28 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-line/70 py-4"
      >
        <p className="text-[0.8125rem] text-stone" aria-live="polite">
          {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
        </p>

        {/* Each filter removable on its own. A count alone tells you
            something is filtered but not what, which leaves "why is
            this empty?" as the only way to find out. */}
        {/* On a desktop these sit immediately after the count, where
            the count has just said how many survived them. They had
            lg:flex-1 lg:justify-center, which with the row's
            justify-between parked them in the middle of the toolbar -
            equidistant from the number they explain and the sort
            control they have nothing to do with. The sort group takes
            lg:ml-auto now, so the free space is all on one side and
            the left-hand group reads as one sentence.

            Below lg they still take a line of their own: on a phone
            the count and "Filter & sort" fill the first row. */}
        {activeChips.length > 0 && (
          <ul className="order-last flex w-full flex-wrap items-center gap-2 lg:order-none lg:w-auto">
            {activeChips.map((chip) => (
              <li key={`${chip.kind}-${chip.id}`}>
                <button
                  type="button"
                  onClick={chip.remove}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-bone/60 py-1.5 pl-3.5 pr-2.5 text-[0.8125rem] text-graphite transition-colors duration-300 hover:border-sienna"
                >
                  {chip.label}
                  <CloseIcon aria-hidden="true" className="h-3 w-3 text-stone" />
                  <span className="sr-only">Remove this filter</span>
                </button>
              </li>
            ))}
            <li>
              <button type="button" onClick={clearAll} className="text-link ml-1">
                Clear all
              </button>
            </li>
          </ul>
        )}

        <div className="flex items-center gap-4 lg:ml-auto">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="eyebrow tap inline-flex items-center gap-2 rounded-full border border-line px-4 text-[0.8125rem] lg:hidden"
            aria-expanded={drawerOpen}
            aria-controls="filter-drawer"
          >
            <FilterIcon className="h-4 w-4" />
            Filter &amp; sort{activeCount > 0 ? ` (${activeCount})` : ''}
          </button>

            {/* Desktop only. On a phone this sat beside a button already
                labelled "Filter & sort", so the page offered two sort
                controls and one of them was hidden inside the other.

                A listbox rather than a <select>: appearance:none styles
                the closed control and nothing else, so the open list
                arrived in the system font at the system size with the
                system highlight - the one element on the page that
                looked borrowed. Desktop-only is also why it is safe:
                on a phone the native picker is a full-screen wheel
                that beats anything built here, and that is the control
                inside the filter sheet. */}
            <div className="hidden items-center gap-3 lg:flex">
              <span aria-hidden="true" className="eyebrow text-stone">
                Sort
              </span>
              <Select
                label="Sort products"
                value={sort}
                options={SORTS}
                onChange={(next) => {
                  setSort(next);
                  pushState({ sort: next });
                }}
              />
            </div>
        </div>
      </div>
      {/* scroll-mt clears the sticky header when a filter change
          jumps the page, so the first row is never half under it. */}
      <div
        id="results"
        className="grid scroll-mt-28 gap-10 pt-8 lg:grid-cols-[13rem_1fr] lg:gap-12"
      >
        {/* Desktop filters */}
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <h2 className="sr-only">Filter products</h2>
            {filterGroups}
          </div>
        </aside>

        {/* Results */}
        <div>
          {/* The product names are h3s. The only other h2 on this page
              is in the filter sidebar, which is display:none below lg -
              so on a phone the headings ran h1 then h3, and a screen
              reader user navigating by heading lost the grid entirely.
              This one is always rendered. */}
          <h2 className="sr-only">Products</h2>

          {visible.length === 0 ? (
            <div>
              <div className="border border-line/70 px-6 py-16 text-center">
                <p className="font-display text-[1.75rem]">
                  Nothing matched that.
                </p>
                <p className="mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed text-stone">
                  No pieces match that combination. Try removing a filter.
                </p>
                <button
                  type="button"
                  onClick={clearAll}
                  className="btn-primary tap mt-8"
                >
                  Clear all filters
                </button>
              </div>

              {/* Something to look at rather than a dead end. Drawn
                  from the same list, so these are real pieces that are
                  really in stock. */}
              {suggestions.length > 0 && (
                <div className="mt-14">
                  <p className="eyebrow text-stone">Most asked for</p>
                  <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 lg:gap-x-6">
                    {suggestions.map((product) => (
                      <ProductCard
                        key={product.slug}
                        product={product}
                        quickAdd={false}
                        sizes="(min-width: 768px) 22vw, 50vw"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
            {/* Three columns when there are fewer than four pieces.
                At xl:grid-cols-4 a collection with three left the
                fourth cell empty, which on a 1440px screen is 300px
                of nothing at the end of the row - the grid reads as
                having failed to load its last card rather than as
                being three long. Three wider cards is the same row
                with no hole in it. */}
            <div
              className={`grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-4 lg:gap-x-6 ${
                visible.length < 4 ? '' : 'xl:grid-cols-4'
              }`}
            >
              {visible.map((product, index) => (
                <Fragment key={product.slug}>
                  <ProductCard
                    product={product}
                    /* The first four, which is one full row at the
                     * widest grid. `priority` is what puts
                     * fetchpriority="high" on the tag and takes the
                     * lazy attribute off, so this is the line that
                     * decides which images race the fold. */
                    priority={index < 4}
                    sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 26vw, (min-width: 768px) 32vw, 50vw"
                  />
                  {/* The lookbook, as a feature tile rather than a
                      product card wearing a different hat. It used
                      to be a 3:4 image with a name and a price-shaped
                      gap under it, which is the shape a shopper reads
                      as "a thing I can buy".

                      Emerald, two columns wide, image on one half and
                      words on the other - so it reads as an interval
                      in the grid, not an item in it. featureTileIndex
                      decides whether and where it appears. */}
                  {index === tileIndex && breakLook && (
                    <div className="tone-dark col-span-2 md:col-span-2">
                      <Link
                        href="/lookbook"
                        className="group grid h-full grid-cols-1 sm:grid-cols-2"
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden sm:aspect-auto sm:h-full">
                          <Image
                            src={breakLook.src}
                            alt={breakLook.alt}
                            fill
                            sizes="(min-width: 768px) 32vw, 100vw"
                            loading="lazy"
                            className="object-cover transition-transform duration-[1.1s] ease-[var(--ease-luxe)] group-hover:scale-[1.045]"
                          />
                        </div>
                        <div className="surface-panel flex flex-col justify-center gap-3 p-7 lg:p-9">
                          {/* .eyebrow sets line-height: 1, which is
                              right for the single-line labels it was
                              written for and wrong here: in a
                              half-tile column "SEEN IN THE LOOKBOOK"
                              takes two lines and they touch, with the
                              ascenders of the second row sitting in
                              the descenders of the first. */}
                          <p className="eyebrow surface-accent leading-[1.4]">
                            Seen in the lookbook
                          </p>
                          <p className="font-display surface-heading text-[1.5rem] leading-snug">
                            How these are actually worn
                          </p>
                          <p className="surface-muted text-[0.9375rem] leading-relaxed">
                            Photographed over two mornings at the studio.
                          </p>
                          <span className="text-link surface-accent mt-1 w-fit">
                            Open the lookbook
                          </span>
                        </div>
                      </Link>
                    </div>
                  )}
                </Fragment>
              ))}
            </div>

            {/* A short result is a dead end dressed as a result:
                there is nothing else on the page to do. Underneath
                rather than mixed in, so nobody reads these as
                matches. */}
            {visible.length < 4 && alsoLike.length > 0 && (
              <div className="mt-16">
                <p className="eyebrow text-stone">Most asked for</p>
                <h2 className="display-sm font-display mt-3">
                  You may also <em className="italic text-sienna">like</em>
                </h2>
                <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 lg:gap-x-6">
                  {alsoLike.map((product) => (
                    <ProductCard
                      key={product.slug}
                      product={product}
                      quickAdd={false}
                      sizes="(min-width: 768px) 22vw, 50vw"
                    />
                  ))}
                </div>
              </div>
            )}
            </>
          )}
        </div>
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div
          id="filter-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
          className="fixed inset-0 z-50 lg:hidden"
        >
          {/* Backdrop. A sheet rather than a full-screen takeover: you
              can still see the grid you are filtering, which is most of
              the point of filtering it. */}
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => setDrawerOpen(false)}
              className="sheet-backdrop absolute inset-0"
          />

            <div className="sheet-panel-up safe-panel absolute inset-x-0 bottom-0 flex max-h-[85svh] flex-col bg-porcelain">
            {/* Drag handle, and the swipe it advertises.

                A sheet that can only be dismissed by a button at the
                far corner is a sheet a thumb cannot close. The handle
                is the affordance; the touch handlers below are the
                behaviour. Pointer events rather than touch events, so
                a stylus and a trackpad drag behave the same. */}
            <div
              onPointerDown={(event) => {
                dragStart.current = event.clientY;
                /* Capture, or pointerup fires on whatever is under the
                 * finger at the END of the drag - which after 60px is
                 * never this handle, so the release was never seen. */
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerUp={(event) => {
                const start = dragStart.current;
                dragStart.current = null;
                /* 60px, so a scroll that begins on the handle does not
                 * count and a deliberate flick does. */
                if (start !== null && event.clientY - start > 60) {
                  setDrawerOpen(false);
                }
              }}
              className="flex touch-none justify-center pb-1 pt-3"
            >
              <span
                aria-hidden="true"
                className="block h-1 w-10 rounded-full bg-line"
              />
            </div>
          <div className="flex items-center justify-between border-b border-line/70 px-5 py-4">
              <h2 className="eyebrow">Filter &amp; sort</h2>
            <button
              ref={drawerCloseRef}
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="-mr-2 inline-flex h-11 w-11 items-center justify-center"
              aria-label="Close filters"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

            <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-6 pt-5">
              {/* Sort lives in the sheet on a phone, because the select
                  that used to carry it is desktop-only now.

                  A radio list, not four filled buttons. They were
                  full-width bordered boxes, one of them inverted: 44px
                  of chrome each, so the first thing in the sheet was
                  four slabs filling most of the first screen and the
                  filters it was opened for started below the fold. A
                  radio is also the honest control - aria-pressed
                  describes a toggle, and these are one-of-four.

                  Each row keeps its 44px, because the suite measures
                  the element and a thumb does not care that the box is
                  gone. What went is the weight, not the target.

                  No FilterSection here, so no border-top: the title
                  row above already draws a divider, and the two
                  together put two rules 20px apart under the sheet
                  heading. */}
              <fieldset>
                <legend className="eyebrow text-stone">Sort</legend>
                <ul
                  className="mt-2"
                  role="radiogroup"
                  aria-label="Sort products"
                >
                  {SORTS.map((option) => (
                    <li key={option.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={sort === option.id}
                        onClick={() => {
                          setSort(option.id);
                          pushState({ sort: option.id });
                        }}
                        className="flex min-h-11 w-full items-center gap-3 text-left text-[0.875rem] text-graphite"
                      >
                        <span
                          aria-hidden="true"
                          className={`inline-flex h-[1.05rem] w-[1.05rem] shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${
                            sort === option.id ? 'border-ink' : 'border-line'
                          }`}
                        >
                          {sort === option.id && (
                            <span className="block h-2 w-2 rounded-full bg-ink" />
                          )}
                        </span>
                        {option.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </fieldset>

              <div className="mt-5">{filterGroups}</div>
            </div>

          {/* Sticky footer: what you would undo on the left, what you
              would confirm on the right. "Clear all" only appears when
              there is something to clear. */}
          <div className="safe-panel flex items-center gap-3 border-t border-line/70 px-5 py-4">
            {activeCount > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="tap shrink-0 px-1 text-[0.8125rem] text-stone underline underline-offset-4 transition-colors duration-300 hover:text-ink"
              >
                Clear all
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="btn-primary tap w-full"
            >
              Show {visible.length}{' '}
              {visible.length === 1 ? 'piece' : 'pieces'}
            </button>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
