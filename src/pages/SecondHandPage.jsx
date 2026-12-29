import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Recycle, Search } from 'lucide-react';
import { apiUrl } from '../lib/apiBase';
import { mergeLiveProduct, sortWithUnavailableLast, useLiveCatalogState } from '../services/liveCatalog';
import ProductCard from '../components/products/ProductCard';

const CONDITIONS = ['all', 'Used – Like New', 'Used – Good', 'Used – Fair'];

export default function SecondHandPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [condition, setCondition] = useState('all');
  const [query, setQuery] = useState('');
  const { liveMap, liveStatus } = useLiveCatalogState();

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/second-hand'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.products)) setItems(data.products);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortWithUnavailableLast(
      items
        .map((item) => mergeLiveProduct(item, liveMap, liveStatus))
        .filter((item) => {
          if (condition !== 'all' && item.condition !== condition) return false;
          if (q && !String(item.name || '').toLowerCase().includes(q)) return false;
          return true;
        })
    );
  }, [items, liveMap, liveStatus, condition, query]);

  return (
    <div className="bg-surface min-h-[75vh] py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-slate-50 p-7 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
            <Recycle className="h-3.5 w-3.5" aria-hidden="true" />
            Second-Hand Components
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
            Tested &amp; pre-owned electronics components
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            Each second-hand listing includes its own stock count, condition grade, testing status,
            and seller-provided notes.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap gap-2">
            {CONDITIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCondition(c)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  condition === c
                    ? 'bg-navy-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                }`}
              >
                {c === 'all' ? 'All Conditions' : c}
              </button>
            ))}
          </div>
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search second-hand parts…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-electric-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-64 animate-pulse rounded-2xl bg-white" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <p className="font-display text-lg font-bold text-navy-900">
                No second-hand components listed right now
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Check back soon or browse our new component catalogue.
              </p>
              <Link
                to="/products"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
              >
                Browse New Components
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
