import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { siteInfo, verifiedEvents } from '../data/siteInfo';
import MissingInfoNotice from '../components/common/MissingInfoNotice';

export default function EventsPage() {
  return (
    <div className="bg-white">
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Workshops &amp; Events
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Upcoming Workshops &amp; Events
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Hands-on kit assembly sessions, DIY showcases, and beginner electronics workshops from{' '}
            {siteInfo.brandName}.
          </p>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            {verifiedEvents.map((ev) => (
              <article
                key={ev.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {ev.date || 'Date to be announced'}
                  </span>
                  <h2 className="mt-4 font-display text-lg font-bold text-navy-900">{ev.title}</h2>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600">
                    <MapPin className="h-4 w-4 text-electric-600" aria-hidden="true" />
                    {ev.location}
                  </p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <Link
                    to={`/contact?product=${encodeURIComponent(ev.title.toLowerCase().replace(/\s+/g, '-'))}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
                  >
                    Enquire / Register Interest
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <MissingInfoNotice
            className="mt-8 bg-white"
            title="Event Dates & Registration"
            description="Confirmed event dates, timings, and registration links are pending update from Hashan Projects. Contact our team directly to check upcoming workshop schedules."
          />
        </div>
      </section>
    </div>
  );
}
