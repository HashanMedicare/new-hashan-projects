import { Link } from 'react-router-dom';
import { ArrowRight, Clock, FileText, User } from 'lucide-react';
import { siteInfo, verifiedBlogPosts } from '../data/siteInfo';

export default function BlogPage() {
  return (
    <div className="bg-white">
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Journal &amp; Guides
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            {siteInfo.brandName} Blog
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Student project guides, kit selection advice, and electronics learning articles.
          </p>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            {verifiedBlogPosts.map((post) => (
              <article
                key={post.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium text-navy-900">
                      <User className="h-3.5 w-3.5 text-electric-600" aria-hidden="true" />
                      {post.author}
                    </span>
                    {post.date && <span>&bull; {post.date}</span>}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {post.readTime}
                    </span>
                  </div>

                  <h2 className="mt-4 font-display text-xl font-bold text-navy-900">
                    {post.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{post.excerpt}</p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <Link
                    to="/products"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
                  >
                    Browse Recommended Kits
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
