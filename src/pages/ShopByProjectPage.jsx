import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Cpu, FolderKanban, Sparkles } from 'lucide-react';
import { apiUrl } from '../lib/apiBase';

export default function ShopByProjectPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/project-categories'))
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Failed to load'))))
      .then((data) => {
        if (!active) return;
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setError('');
      })
      .catch(() => {
        if (active) setError('Unable to load project categories right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="bg-surface min-h-[75vh] py-10 sm:py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-electric-900 p-7 text-white shadow-lg sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-teal-200">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                Shop by Project
              </span>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Find components &amp; kits grouped by project type
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-200 sm:text-base">
                Browse curated project categories to discover matching electronics parts, kits, and
                ready-made builds from our verified catalogue.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/projects/custom"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-navy-950 transition hover:bg-teal-400"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Request a Custom Project
              </Link>
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                All Components
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Category Grid */}
        <div className="mt-10">
          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
              {error}
            </div>
          ) : categories.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
              <FolderKanban className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <h2 className="mt-3 font-display text-xl font-bold text-navy-900">
                No project categories published yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                Project categories will appear here once configured in the Admin Panel. You can
                still browse all components or describe your project idea for component suggestions.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to="/products"
                  className="rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
                >
                  Browse Components
                </Link>
                <Link
                  to="/projects/custom"
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:border-electric-600"
                >
                  Request Custom Project
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/shop-by-project/${cat.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-1 hover:border-electric-500/50 hover:shadow-lg"
                >
                  <div className="flex aspect-[16/9] items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200/70">
                    {cat.image ? (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <Cpu className="h-12 w-12 text-navy-700/40" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <h2 className="font-display text-xl font-bold text-navy-900 group-hover:text-electric-600">
                        {cat.name}
                      </h2>
                      {cat.description && (
                        <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                          {cat.description}
                        </p>
                      )}
                      {Array.isArray(cat.subcategories) && cat.subcategories.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {cat.subcategories.slice(0, 4).map((sub) => (
                            <span
                              key={sub.slug}
                              className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {sub.name}
                            </span>
                          ))}
                          {cat.subcategories.length > 4 && (
                            <span className="rounded-full bg-electric-50 px-2.5 py-0.5 text-[11px] font-semibold text-electric-700">
                              +{cat.subcategories.length - 4} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-electric-600">
                      Explore components &amp; projects
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
