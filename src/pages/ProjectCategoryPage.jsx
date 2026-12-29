import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Boxes, Cpu, Search, Sparkles } from 'lucide-react';
import { apiUrl } from '../lib/apiBase';
import { mergeLiveProduct, sortWithUnavailableLast, useLiveCatalogState } from '../services/liveCatalog';
import ProductCard from '../components/products/ProductCard';

export default function ProjectCategoryPage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState(null);
  const [assignedProducts, setAssignedProducts] = useState([]);
  const [relatedProjects, setRelatedProjects] = useState([]);

  const { liveMap, liveStatus } = useLiveCatalogState();

  const selectedSub = searchParams.get('sub') || 'all';
  const query = searchParams.get('q') || '';
  const stockOnly = searchParams.get('stock') === '1';
  const sortBy = searchParams.get('sort') || 'recommended';

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(apiUrl(`/api/project-categories/${encodeURIComponent(slug)}/catalog`))
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Not found'))))
      .then((data) => {
        if (!active) return;
        setCategory(data.category || null);
        setAssignedProducts(Array.isArray(data.products) ? data.products : []);
        setRelatedProjects(Array.isArray(data.projects) ? data.projects : []);
        setError('');
      })
      .catch(() => {
        if (active) {
          setCategory(null);
          setError('Project category not found or unavailable.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all' || value === 'recommended') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  }

  const mergedProducts = useMemo(
    () => assignedProducts.map((p) => mergeLiveProduct(p, liveMap, liveStatus)),
    [assignedProducts, liveMap, liveStatus]
  );

  const filteredProducts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = mergedProducts.filter((p) => {
      if (selectedSub !== 'all') {
        const matchesSub = Array.isArray(p.projectAssignments)
          ? p.projectAssignments.some(
              (a) => a.categorySlug === slug && a.subcategorySlug === selectedSub
            )
          : false;
        if (!matchesSub) return false;
      }
      if (stockOnly && !(p.isInStock && (typeof p.stockQty !== 'number' || p.stockQty > 0))) {
        return false;
      }
      if (needle && !String(p.name || '').toLowerCase().includes(needle)) {
        return false;
      }
      return true;
    });

    let compareFn = null;
    if (sortBy === 'price-asc') {
      compareFn = (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity);
    } else if (sortBy === 'price-desc') {
      compareFn = (a, b) => (b.price ?? -1) - (a.price ?? -1);
    } else if (sortBy === 'name-asc') {
      compareFn = (a, b) => String(a.name).localeCompare(String(b.name));
    }
    return sortWithUnavailableLast(list, compareFn);
  }, [mergedProducts, selectedSub, stockOnly, query, sortBy, slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (error || !category) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-navy-900">
          Project category unavailable
        </h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <Link
          to="/shop-by-project"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
        >
          <ArrowLeft className="h-4 w-4" />
          All Project Categories
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-surface min-h-[75vh] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link to="/" className="hover:text-navy-900">Home</Link>
          <span>/</span>
          <Link to="/shop-by-project" className="hover:text-navy-900">Shop by Project</Link>
          <span>/</span>
          <span className="font-semibold text-navy-900">{category.name}</span>
        </nav>

        {/* Category Banner */}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
          <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[1.6fr_1fr]">
            <div>
              <h1 className="font-display text-3xl font-bold text-navy-900 sm:text-4xl">
                {category.name}
              </h1>
              {category.description && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                  {category.description}
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to="/projects/custom"
                  className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-electric-700"
                >
                  <Sparkles className="h-4 w-4" />
                  Need custom {category.name}? Request Project
                </Link>
                <Link
                  to="/projects"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-navy-900 hover:border-electric-600"
                >
                  <Boxes className="h-4 w-4" />
                  Ready-Made Projects
                </Link>
              </div>
            </div>
            {category.image && (
              <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-slate-100">
                <img src={category.image} alt={category.name} className="h-full w-full object-cover" />
              </div>
            )}
          </div>

          {/* Subcategory Chips */}
          {Array.isArray(category.subcategories) && category.subcategories.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => updateParam('sub', 'all')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedSub === 'all'
                      ? 'bg-navy-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                  }`}
                >
                  All ({mergedProducts.length})
                </button>
                {category.subcategories.map((sub) => (
                  <button
                    key={sub.slug}
                    type="button"
                    onClick={() => updateParam('sub', sub.slug)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      selectedSub === sub.slug
                        ? 'bg-navy-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                    }`}
                  >
                    {sub.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Search, Stock & Sort Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder={`Search within ${category.name}…`}
              aria-label={`Search within ${category.name}`}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-electric-600 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={stockOnly}
                onChange={(e) => updateParam('stock', e.target.checked ? '1' : '')}
              />
              In stock only
            </label>
            <select
              value={sortBy}
              onChange={(e) => updateParam('sort', e.target.value)}
              aria-label="Sort products"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy-900"
            >
              <option value="recommended">Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name-asc">Name: A–Z</option>
            </select>
          </div>
        </div>

        {/* Matching Components Grid */}
        <section className="mt-8">
          <h2 className="font-display text-xl font-bold text-navy-900">
            Components &amp; Parts ({filteredProducts.length})
          </h2>
          {filteredProducts.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <Cpu className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-bold text-navy-900">
                No matching products in this selection
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Try another subcategory or search term, or submit your project idea for custom
                sourcing.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSearchParams({})}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:border-electric-600"
                >
                  Clear filters
                </button>
                <Link
                  to="/projects/custom"
                  className="rounded-xl bg-electric-600 px-4 py-2 text-xs font-semibold text-white hover:bg-electric-700"
                >
                  Request Custom Project
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((p) => (
                <ProductCard key={p.slug} product={p} />
              ))}
            </div>
          )}
        </section>

        {/* Related Ready-Made Projects (when verified & assigned) */}
        {relatedProjects.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-xl font-bold text-navy-900">
              Ready-Made Projects &amp; Kits ({relatedProjects.length})
            </h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProjects.map((proj) => (
                <Link
                  key={proj.slug}
                  to={`/projects/${proj.slug}`}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-electric-600"
                >
                  <h3 className="font-display text-base font-bold text-navy-900">{proj.title}</h3>
                  {proj.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{proj.description}</p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
