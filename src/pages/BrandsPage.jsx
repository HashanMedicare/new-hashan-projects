import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Search } from 'lucide-react';
import { products } from '../data/products';
import ProductCard from '../components/products/ProductCard';
import MissingInfoNotice from '../components/common/MissingInfoNotice';

/**
 * Brand Catalogue (/brands)
 * Only displays brands explicitly verified on products in the catalog.
 */
export default function BrandsPage() {
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [query, setQuery] = useState('');

  const brandGroups = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      if (typeof p.brand === 'string' && p.brand.trim()) {
        const b = p.brand.trim();
        if (!map.has(b)) map.set(b, []);
        map.get(b).push(p);
      }
    }
    return Array.from(map.entries()).map(([name, items]) => ({
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      items,
    }));
  }, []);

  const filteredProducts = useMemo(() => {
    if (brandGroups.length === 0) return [];
    const base =
      selectedBrand === 'all'
        ? brandGroups.flatMap((g) => g.items)
        : brandGroups.find((g) => g.slug === selectedBrand)?.items || [];
    const q = query.trim().toLowerCase();
    return q ? base.filter((p) => p.name.toLowerCase().includes(q)) : base;
  }, [brandGroups, selectedBrand, query]);

  return (
    <div className="bg-white">
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            Brand Catalogue
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Electronics Brands &amp; Manufacturers
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Browse components grouped by verified brand and manufacturer. Only brands confirmed
            against our product catalog are listed.
          </p>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {brandGroups.length === 0 ? (
            <div className="mx-auto max-w-3xl space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <Award className="mx-auto h-10 w-10 text-electric-600" aria-hidden="true" />
                <h2 className="mt-4 font-display text-xl font-bold text-navy-900">
                  Verified Brand Mappings Pending
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Our 95-product catalog is live, and manufacturer/brand tags (such as Arduino,
                  Espressif, Raspberry Pi, or Waveshare) will appear here once verified by Hashan
                  Projects for each SKU.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    to="/products"
                    className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
                  >
                    Browse All Components
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/bulk-enquiry"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:border-navy-900"
                  >
                    Request Brand Sourcing
                  </Link>
                </div>
              </div>

              <MissingInfoNotice
                className="bg-white"
                title="For Hashan Projects"
                description="Add a verified `brand` field to products in catalog.json or MongoDB to automatically populate brand filter pills and brand product pages."
              />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedBrand('all')}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                      selectedBrand === 'all'
                        ? 'bg-navy-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    All Brands
                  </button>
                  {brandGroups.map((g) => (
                    <button
                      key={g.slug}
                      type="button"
                      onClick={() => setSelectedBrand(g.slug)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                        selectedBrand === g.slug
                          ? 'bg-navy-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      {g.name} ({g.items.length})
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search within brand..."
                    aria-label="Search within brand"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                {filteredProducts.map((p) => (
                  <ProductCard key={p.id || p.slug} product={p} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
