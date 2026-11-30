'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ProductCard } from '@/components/shop/ProductCard';
import { CloseIcon, FilterIcon } from '@/components/ui/Icons';
import type {
  CategoryView,
  ProductView,
  Size,
} from '@/db/queries/catalogue';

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

/* ------------------------------------------------------------------ */
/*  One checkbox group. Module scope on purpose: defined inside the    */
/*  browser it would be a new component type on every render, which    */
/*  remounts the inputs and drops keyboard focus mid-interaction.      */
/* ------------------------------------------------------------------ */

function FilterGroup({
  legend,
  options,
  selected,
  onToggle,
  idPrefix,
}: {
  legend: string;
  options: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  idPrefix: string;
}) {
  return (
    <div
      role="group"
      aria-labelledby={`${idPrefix}-legend`}
      className="border-t border-line/70 pt-6"
    >
      <p id={`${idPrefix}-legend`} className="eyebrow mb-4 text-stone">
        {legend}
      </p>
      <ul className="space-y-2.5">
        {options.map((option) => {
          const id = `${idPrefix}-${option.id}`;
          const checked = selected.includes(option.id);
          return (
            <li key={option.id}>
              <label
                htmlFor={id}
                className="flex cursor-pointer items-center gap-3 text-[0.875rem] text-graphite"
              >
                <input
                  id={id}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(option.id)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`inline-flex h-[1.05rem] w-[1.05rem] shrink-0 items-center justify-center border transition-colors duration-300 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sienna ${
                    checked ? 'border-ink bg-ink' : 'border-line bg-transparent'
                  }`}
                >
                  {checked && (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-3 w-3 text-porcelain"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4.5 12.5l5 5 10-11" />
                    </svg>
                  )}
                </span>
                {option.label}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */

type ShopBrowserProps = {
  products: ProductView[];
  /** Passed in rather than imported: this is a client component and
   *  the catalogue now lives in the database. */
  categories: CategoryView[];
  availableSizes: Size[];
  /** Set on /collections/<id> - hides the category filter. */
  lockedCategory?: string;
};

function parseList(value: string | null): string[] {
  return value ? value.split(',').filter(Boolean) : [];
}

export function ShopBrowser({
  products,
  categories,
  availableSizes,
  lockedCategory,
}: ShopBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedBands, setSelectedBands] = useState<string[]>([]);
  const [sort, setSort] = useState<SortId>('featured');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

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
    },
    [router, pathname, searchParams],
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
    if (sort === 'price-asc')
      sorted.sort((a, b) => a.pricePaise - b.pricePaise);
    else if (sort === 'price-desc')
      sorted.sort((a, b) => b.pricePaise - a.pricePaise);
    else if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    else {
      // Featured first, then sold-out last, otherwise catalogue order.
      sorted.sort((a, b) => {
        const score = (p: ProductView) =>
          (p.featured ? -2 : 0) + (p.inStock ? 0 : 5);
        return score(a) - score(b);
      });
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

  const activeCount =
    selectedCategories.length + selectedSizes.length + selectedBands.length;

  /* ---- mobile drawer plumbing ------------------------------------ */
  useEffect(() => {
    if (!drawerOpen) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    drawerCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const filterGroups = (
    <div className="space-y-7">
      {!lockedCategory && (
        <FilterGroup
          legend="Category"
          idPrefix="cat"
          options={categories.map((c) => ({ id: c.id, label: c.label }))}
          selected={selectedCategories}
          onToggle={(id) => {
            const next = toggle(selectedCategories, id);
            setSelectedCategories(next);
            pushState({ category: next });
          }}
        />
      )}

      <FilterGroup
        legend="Size"
        idPrefix="size"
        options={availableSizes.map((size) => ({ id: size, label: size }))}
        selected={selectedSizes}
        onToggle={(id) => {
          const next = toggle(selectedSizes, id);
          setSelectedSizes(next);
          pushState({ size: next });
        }}
      />

      <FilterGroup
        legend="Price"
        idPrefix="price"
        options={PRICE_BANDS.map((band) => ({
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

      {activeCount > 0 && (
        <button
          type="button"
          onClick={clearAll}
          className="eyebrow link-quiet text-stone"
        >
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="shell pb-24">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4 border-b border-line/70 py-4">
        <p className="text-[0.8125rem] text-stone" aria-live="polite">
          {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
          {activeCount > 0 && (
            <span className="hidden sm:inline"> &middot; {activeCount} filter{activeCount === 1 ? '' : 's'} applied</span>
          )}
        </p>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="eyebrow inline-flex items-center gap-2 lg:hidden"
            aria-expanded={drawerOpen}
            aria-controls="filter-drawer"
          >
            <FilterIcon className="h-4 w-4" />
            Filter{activeCount > 0 ? ` (${activeCount})` : ''}
          </button>

          <div className="flex items-center gap-2">
            <label htmlFor="sort" className="eyebrow hidden text-stone sm:block">
              Sort
            </label>
            <select
              id="sort"
              aria-label="Sort products"
              value={sort}
              onChange={(event) => {
                const next = event.target.value as SortId;
                setSort(next);
                pushState({ sort: next });
              }}
              className="cursor-pointer border-0 bg-transparent py-2 pr-6 text-[0.8125rem] text-graphite focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sienna"
            >
              {SORTS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid gap-10 pt-8 lg:grid-cols-[13rem_1fr] lg:gap-12">
        {/* Desktop filters */}
        <aside className="hidden lg:block">
          <div className="sticky top-[calc(var(--header-h)+1.5rem)]">
            <h2 className="sr-only">Filter products</h2>
            {filterGroups}
          </div>
        </aside>

        {/* Results */}
        <div>
          {visible.length === 0 ? (
            <div className="border border-line/70 px-6 py-20 text-center">
              <p className="font-display text-[1.5rem]">Nothing here yet</p>
              <p className="mx-auto mt-3 max-w-sm text-[0.875rem] text-stone">
                No pieces match that combination. Try removing a filter, or
                message us and we will tell you what is coming next.
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="btn btn-outline mt-8"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
              {visible.map((product, index) => (
                <ProductCard
                  key={product.slug}
                  product={product}
                  priority={index < 3}
                  sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 26vw, (min-width: 768px) 32vw, 50vw"
                />
              ))}
            </div>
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
          className="fade-in fixed inset-0 z-50 flex flex-col bg-porcelain lg:hidden"
        >
          <div className="flex items-center justify-between border-b border-line/70 px-5 py-4">
            <h2 className="eyebrow">Filter</h2>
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

          <div className="flex-1 overflow-y-auto px-5 py-6">{filterGroups}</div>

          <div className="border-t border-line/70 px-5 py-4">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="btn btn-solid w-full"
            >
              Show {visible.length} {visible.length === 1 ? 'piece' : 'pieces'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
