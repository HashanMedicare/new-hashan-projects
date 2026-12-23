import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Cpu } from 'lucide-react';
import { siteInfo, verifiedPrograms } from '../data/siteInfo';
import MissingInfoNotice from '../components/common/MissingInfoNotice';

export default function ProgramsPage() {
  return (
    <div className="bg-white">
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Learning Programs
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Electronics Programs &amp; Masterclasses
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Structured learning tracks listed on {siteInfo.brandName} to help students move from
            fundamentals to complex circuit control.
          </p>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            {verifiedPrograms.map((program) => (
              <article
                key={program.slug}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md"
              >
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-electric-50 text-electric-600">
                    <Cpu className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 font-display text-lg font-bold text-navy-900">
                    {program.title}
                  </h2>
                  <p className="mt-2 font-display text-base font-bold text-electric-700">
                    {program.price || 'Fee on enquiry'}
                  </p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <Link
                    to={`/contact?product=${encodeURIComponent(program.slug)}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
                  >
                    Enquire for Syllabus &amp; Dates
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <MissingInfoNotice
            className="mt-8 bg-white"
            title="Program Schedules & Syllabus Details"
            description="Full curriculum outlines, batch dates, and pricing for unlisted programs are pending verification from Hashan Projects. Contact our team for current enrollment details."
          />
        </div>
      </section>
    </div>
  );
}
