import { useEffect, useRef } from 'react';
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A to Z' },
  { value: 'name-desc', label: 'Name: Z to A' },
];

export default function ProductFilters({
  categories = [],
  selectedCategory = 'all',
  onCategoryChange,
  conditionFilter = 'all',
  onConditionChange,
  stockOnly = false,
  onStockOnlyChange,
  sortBy = 'recommended',
  onSortChange,
  priceRange = [0, 3000],
  onPriceRangeChange,
  maxPrice = 3000,
  onReset,
  mobileOpen = false,
  onMobileClose,
  triggerRef,
}) {
  const minVal = priceRange?.[0] ?? 0;
  const maxVal = priceRange?.[1] ?? maxPrice;
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const dialog = dialogRef.current;
    const trigger = triggerRef.current;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    desktop.addEventListener('change', onMobileClose);
    return () => {
      desktop.removeEventListener('change', onMobileClose);
      document.body.style.overflow = overflow;
      dialog.close();
      trigger?.focus({ preventScroll: true });
    };
  }, [mobileOpen, onMobileClose, triggerRef]);

  const renderFilterBody = (idPrefix) => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
          <SlidersHorizontal className="h-4 w-4 text-electric-600" aria-hidden="true" />
          <span>Filters</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-electric-600"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reset
        </button>
      </div>

      {/* Condition (New vs Second-Hand) */}
      {onConditionChange && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Condition
          </h3>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'new', label: 'New' },
              { id: 'second-hand', label: 'Second-Hand' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={conditionFilter === opt.id}
                onClick={() => onConditionChange(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  conditionFilter === opt.id
                    ? 'bg-navy-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Categories */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Categories
        </h3>
        <ul className="mt-3 space-y-1">
          <li>
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => onCategoryChange('all')}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                selectedCategory === 'all'
                  ? 'bg-navy-900 font-semibold text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>All Products</span>
            </button>
          </li>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <li key={cat.slug}>
                <button
                  type="button"
                  aria-pressed={selectedCategory === cat.slug}
                  onClick={() => onCategoryChange(cat.slug)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition ${
                    active
                      ? 'bg-navy-900 font-semibold text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="text-left leading-snug">{cat.name}</span>
                  {typeof cat.count === 'number' && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                        active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cat.count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Stock Availability */}
      <div className="border-t border-slate-200 pt-5">
        <label
          htmlFor={`${idPrefix}-stock-only`}
          className="flex cursor-pointer items-center justify-between gap-3"
        >
          <span className="text-sm font-medium text-slate-800">In stock only</span>
          <input
            id={`${idPrefix}-stock-only`}
            type="checkbox"
            checked={stockOnly}
            onChange={(e) => onStockOnlyChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-electric-600 focus:ring-electric-600"
          />
        </label>
      </div>

      {/* Price Range */}
      <div className="border-t border-slate-200 pt-5">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
          <label htmlFor={`${idPrefix}-max-price`}>Max Price</label>
          <span className="font-display text-sm font-bold text-navy-900">
            ₹{Math.round(maxVal)}
          </span>
        </div>
        <input
          id={`${idPrefix}-max-price`}
          type="range"
          min={0}
          max={maxPrice || 3000}
          step={10}
          value={maxVal}
          onChange={(e) => onPriceRangeChange([minVal, Number(e.target.value)])}
          aria-label="Maximum price filter"
          className="mt-3 w-full accent-electric-600"
        />
        <div className="mt-1 flex justify-between text-xs text-slate-600">
          <span>₹0</span>
          <span>₹{Math.round(maxPrice || 3000)}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[100, 250, 500].map((cap) => {
            const active = maxVal === cap && minVal === 0;
            return (
              <button
                key={cap}
                type="button"
                onClick={() => onPriceRangeChange([0, cap])}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-navy-900 text-white'
                    : 'border border-slate-200 bg-surface text-slate-700 hover:border-electric-600 hover:text-electric-700'
                }`}
              >
                Under ₹{cap}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onPriceRangeChange([0, maxPrice || 3000])}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              maxVal >= (maxPrice || 3000) && minVal === 0
                ? 'bg-navy-900 text-white'
                : 'border border-slate-200 bg-surface text-slate-700 hover:border-electric-600 hover:text-electric-700'
            }`}
          >
            All
          </button>
        </div>
      </div>

      {/* Sort (visible inside mobile drawer) */}
      {idPrefix === 'mobile' && (
        <div className="border-t border-slate-200 pt-5 lg:hidden">
          <label
            htmlFor="mobile-sort-select"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Sort By
          </label>
          <select
            id="mobile-sort-select"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-electric-600 focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Product filters"
        className="hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:block"
      >
        {renderFilterBody('desktop')}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <dialog
          ref={dialogRef}
          onCancel={onMobileClose}
          className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-transparent"
          aria-modal="true"
          aria-label="Filter and sort products"
        >
          <div
            className="fixed inset-0 bg-navy-950/50 backdrop-blur-xs"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <div className="relative ml-auto flex h-full w-full max-w-xs flex-col overflow-y-auto bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-display text-base font-bold text-navy-900">
                Filter &amp; Sort
              </span>
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderFilterBody('mobile')}
            <button
              type="button"
              onClick={onMobileClose}
              className="mt-6 w-full rounded-xl bg-electric-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-electric-700"
            >
              Show Results
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}

export { SORT_OPTIONS };
