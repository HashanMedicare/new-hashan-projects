import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, User } from 'lucide-react';
import { tutorials } from '../data/tutorials';
import { products } from '../data/products';
import ProductCard from '../components/products/ProductCard';

export default function TutorialDetailPage() {
  const { slug } = useParams();
  const tutorial = tutorials.find((t) => t.slug === slug);

  if (!tutorial) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-navy-900">Tutorial not found</h1>
        <Link
          to="/tutorials"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Tutorials
        </Link>
      </div>
    );
  }

  const relatedParts = tutorial.componentSlugs
    .map((s) => products.find((p) => p.slug === s))
    .filter(Boolean);

  return (
    <div className="bg-white py-10 sm:py-14">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/tutorials"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All Tutorials
        </Link>

        <span className="mt-6 inline-block rounded-full bg-electric-50 px-3 py-1 text-xs font-semibold text-electric-700">
          {tutorial.category}
        </span>
        <h1 className="mt-3 font-display text-3xl font-bold text-navy-900 sm:text-4xl">
          {tutorial.title}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-b border-slate-200 pb-5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            {tutorial.author}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {tutorial.publishedAt}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {tutorial.readTime}
          </span>
        </div>

        <p className="mt-6 text-base leading-relaxed text-slate-700">{tutorial.summary}</p>

        <h2 className="mt-8 font-display text-xl font-bold text-navy-900">
          Step-by-Step Instructions
        </h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-700 sm:text-base">
          {tutorial.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        {tutorial.code && (
          <div className="mt-8">
            <h2 className="font-display text-xl font-bold text-navy-900">Example Sketch</h2>
            <pre className="mt-3 overflow-x-auto rounded-2xl bg-navy-950 p-5 text-xs leading-relaxed text-slate-100">
              <code>{tutorial.code}</code>
            </pre>
          </div>
        )}

        {relatedParts.length > 0 && (
          <section className="mt-12 border-t border-slate-200 pt-10">
            <h2 className="font-display text-2xl font-bold text-navy-900">
              Components Used in This Guide
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {relatedParts.map((part) => (
                <ProductCard key={part.slug} product={part} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
