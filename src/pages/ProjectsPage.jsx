import { Link } from 'react-router-dom';
import { ArrowRight, FolderGit2, Lightbulb, Wrench } from 'lucide-react';
import MissingInfoNotice from '../components/common/MissingInfoNotice';

/**
 * Temporary Ready-Made Projects placeholder while Codex integrates
 * `src/features/projects/*` and `src/data/projects.json`.
 * Contains zero invented or component-derived project listings.
 */
export default function ProjectsPage() {
  return (
    <div className="bg-white">
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-65" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            Ready-Made Projects
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Ready-Made Electronics Projects
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Verified ready-made project kits from Hashan Projects will appear here as soon as the
            client publishes confirmed project listings.
          </p>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-electric-50 text-electric-600">
              <FolderGit2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-navy-900">
              Ready-Made Project Catalog Pending Client Listings
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              No unverified or synthetic project bundles are listed. You can browse individual
              verified components or request a custom project tailored to your idea.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
              >
                Shop Components
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/projects/custom"
                className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
              >
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                Request a Custom Project
              </Link>
            </div>
          </div>

          <MissingInfoNotice
            className="mt-6 bg-white"
            title="For Hashan Projects"
            description="Add verified ready-made project entries (images, descriptions, objectives, included components, prices, and availability) to populate this catalog."
          />
        </div>
      </section>
    </div>
  );
}
