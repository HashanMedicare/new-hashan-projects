import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, Search } from 'lucide-react';
import { TUTORIAL_CATEGORIES, tutorials } from '../data/tutorials';

export default function TutorialsPage() {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tutorials.filter((t) => {
      const catOk = selectedCategory === 'all' || t.category === selectedCategory;
      const qOk =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.summary.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [selectedCategory, query]);

  return (
    <div className="bg-white">
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Knowledge Centre
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Electronics Tutorials &amp; Wiring Guides
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Step-by-step wiring notes, starter code, and troubleshooting guides linked directly to
            components in our catalog.
          </p>
        </div>
      </section>

      <section className="bg-surface py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === 'all'
                    ? 'bg-navy-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                }`}
              >
                All Topics
              </button>
              {TUTORIAL_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? 'bg-navy-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-electric-600'
                  }`}
                >
                  {cat}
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
                placeholder="Search tutorials..."
                aria-label="Search tutorials"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
              No tutorials published for this filter yet.
            </div>
          ) : (
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {filtered.map((tut) => (
                <article
                  key={tut.slug}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="rounded-full bg-electric-50 px-2.5 py-0.5 font-semibold text-electric-700">
                        {tut.category}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {tut.readTime}
                      </span>
                    </div>
                    <h2 className="mt-3 font-display text-xl font-bold text-navy-900">
                      <Link to={`/tutorials/${tut.slug}`} className="hover:text-electric-700">
                        {tut.title}
                      </Link>
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{tut.summary}</p>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <Link
                      to={`/tutorials/${tut.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
                    >
                      Read Step-by-Step Guide
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
