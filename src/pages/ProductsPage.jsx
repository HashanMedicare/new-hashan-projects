import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, PackageX, RotateCcw, X } from 'lucide-react';
import useCatalog from '../hooks/useCatalog';
import { products as allProducts } from '../data/products';
import { siteInfo } from '../data/siteInfo';
import ProductCard from '../components/products/ProductCard';
import ProductFilters, { SORT_OPTIONS } from '../components/products/ProductFilters';
import { getRecentSlugs } from '../services/recentlyViewed';
import { getMergedCatalogList, useLiveCatalogState } from '../services/liveCatalog';

export default function ProductsPage() {
  const [searchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const closeFilters = useCallback(() => setMobileFiltersOpen(false), []);
  const filterTriggerRef = useRef(null);

  const buildCategoryUrl = (slug) => {
    const next = new URLSearchParams(searchParams);
    if (!slug || slug === 'all') next.delete('category');
    else next.set('category', slug);
    const qs = next.toString();
    return qs ? `/products?${qs}` : '/products';
  };

  const {
    products,
    categories,
    query,
    setQuery,
    selectedCategory,
    onCategoryChange,
    conditionFilter,
    onConditionChange,
    stockOnly,
    onStockOnlyChange,
    sortBy,
    onSortChange,
    priceRange,
    onPriceRangeChange,
    maxPrice,
    onReset,
  } = useCatalog();

  const activeCategoryName =
    selectedCategory === 'all'
      ? 'All Products'
      : categories.find((c) => c.slug === selectedCategory)?.name || selectedCategory;

  const hasPriceFilter =
    Array.isArray(priceRange) && (priceRange[0] > 0 || priceRange[1] < maxPrice);
  const hasActiveFilters =
    Boolean(query.trim()) || selectedCategory !== 'all' || stockOnly || hasPriceFilter;

  const { liveMap, liveStatus } = useLiveCatalogState();
  const mergedCatalog = useMemo(
    () => getMergedCatalogList(allProducts, liveMap, liveStatus),
    [liveMap, liveStatus]
  );
  const recentlyViewed = useMemo(
    () =>
      getRecentSlugs()
        .map((s) => mergedCatalog.find((p) => p.slug === s))
        .filter(Boolean)
        .slice(0, 4),
    [mergedCatalog]
  );

  return (
    <div className="min-h-[70vh] bg-surface py-10 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-electric-700">
              Component catalogue
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-navy-900">
              {activeCategoryName}
            </h1>
            <p role="status" className="mt-1 text-sm text-slate-600">
              Showing <span className="font-semibold text-navy-900">{products.length}</span>{' '}
              {products.length === 1 ? 'product' : 'products'} &middot; Live catalog prices and
              stock.
            </p>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:gap-3">
            <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-initial">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search components..."
                aria-label="Search catalog"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-electric-600 focus:outline-none"
              />
            </div>

            <div className="hidden lg:block">
              <label htmlFor="desktop-sort" className="sr-only">
                Sort products
              </label>
              <select
                id="desktop-sort"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-electric-600 focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              ref={filterTriggerRef}
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-navy-900 shadow-xs hover:bg-slate-50 sm:px-4 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4 text-electric-600" aria-hidden="true" />
              Filters
            </button>
          </div>
        </div>

        {/* Quick Category Bar */}
        <nav
          className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden"
          aria-label="Quick category filter"
        >
          <Link
            to={buildCategoryUrl('all')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600 hover:text-electric-700'
            }`}
          >
            All
          </Link>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <Link
                key={cat.slug}
                to={buildCategoryUrl(cat.slug)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600 hover:text-electric-700'
                }`}
              >
                {cat.name}
                {typeof cat.count === 'number' ? ` (${cat.count})` : ''}
              </Link>
            );
          })}
        </nav>

        {/* Main Grid + Sidebar */}
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <div className="contents lg:block lg:col-span-3">
            <ProductFilters
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={onCategoryChange}
              conditionFilter={conditionFilter}
              onConditionChange={onConditionChange}
              stockOnly={stockOnly}
              onStockOnlyChange={onStockOnlyChange}
              sortBy={sortBy}
              onSortChange={onSortChange}
              priceRange={priceRange}
              onPriceRangeChange={onPriceRangeChange}
              maxPrice={maxPrice}
              onReset={onReset}
              mobileOpen={mobileFiltersOpen}
              onMobileClose={closeFilters}
              triggerRef={filterTriggerRef}
            />
          </div>

          <div className="lg:col-span-9">
            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600">Active:</span>
                {query.trim() && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-navy-900 ring-1 ring-slate-200 hover:ring-electric-600"
                  >
                    Search: &ldquo;{query.trim()}&rdquo;
                    <X className="h-3 w-3 text-slate-500" aria-hidden="true" />
                  </button>
                )}
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onCategoryChange('all')}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-navy-900 ring-1 ring-slate-200 hover:ring-electric-600"
                  >
                    {activeCategoryName}
                    <X className="h-3 w-3 text-slate-500" aria-hidden="true" />
                  </button>
                )}
                {stockOnly && (
                  <button
                    type="button"
                    onClick={() => onStockOnlyChange(false)}
                    className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 ring-1 ring-teal-600/20 hover:bg-teal-100"
                  >
                    In stock only
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
                {hasPriceFilter && (
                  <button
                    type="button"
                    onClick={() => onPriceRangeChange([0, maxPrice])}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-navy-900 ring-1 ring-slate-200 hover:ring-electric-600"
                  >
                    Up to ₹{Math.round(priceRange[1])}
                    <X className="h-3 w-3 text-slate-500" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReset}
                  className="text-xs font-semibold text-electric-700 hover:underline"
                >
                  Clear all
                </button>
              </div>
            )}

            {products.length > 0 ? (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-3 lg:gap-5 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id || product.slug} product={product} />
                ))}
              </div>
            ) : (
              <div className="bg-circuit-grid-light flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                  <PackageX className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-display text-lg font-semibold text-navy-900">
                  No matching products found
                </h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-600">
                  Try clearing your search term, adjusting the maximum price slider, or switching
                  back to All Products.
                </p>
                <button
                  type="button"
                  onClick={onReset}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-electric-700"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reset All Filters
                </button>
              </div>
            )}
          </div>
        </div>

        {recentlyViewed.length > 0 && (
          <section className="mt-14 border-t border-slate-200 pt-10" aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="font-display text-xl font-bold text-navy-900">
              Recently Viewed
            </h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {recentlyViewed.map((item) => (
                <li key={item.id || item.slug}>
                  <Link
                    to={`/products/${item.slug}`}
                    className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition hover:border-electric-500/40 hover:shadow-md"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface p-1.5">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-contain mix-blend-multiply"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-navy-900">
                        {item.name}
                      </p>
                      <p className="text-xs font-bold tabular-nums text-electric-700">
                        {item.formattedPrice}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
