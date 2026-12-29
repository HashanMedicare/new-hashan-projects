import { Link } from 'react-router-dom';
import { ArrowRight, LifeBuoy, PackagePlus, GraduationCap, Wrench } from 'lucide-react';
import { siteInfo, verifiedServices } from '../data/siteInfo';

const SERVICE_ICONS = [LifeBuoy, PackagePlus, GraduationCap];

export default function ServicesPage() {
  return (
    <div className="bg-white">
      {/* Header */}
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            Our Services
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Explore Our Services &amp; Get in Touch
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Technical kit support, custom student component bundles, and STEM educational kits
            curated by {siteInfo.brandName}.
          </p>
        </div>
      </section>

      {/* Services Grid */}
      <section className="bg-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            {verifiedServices.map((service, idx) => {
              const Icon = SERVICE_ICONS[idx % SERVICE_ICONS.length];
              return (
                <article
                  key={service.number}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-electric-50 text-electric-600">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-display text-sm font-bold text-slate-600">
                        {service.number}
                      </span>
                    </div>
                    <h2 className="mt-5 font-display text-xl font-bold text-navy-900">
                      {service.title}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">
                      {service.description}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <Link
                      to={`/contact?product=${encodeURIComponent(service.title.toLowerCase().replace(/\s+/g, '-'))}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
                    >
                      Enquire about this service
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Custom Engineering & Manufacturing Enquiries */}
          <div className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <h2 className="font-display text-xl font-bold text-navy-900">
              Custom Component Sourcing &amp; Technical Assistance
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              Need help assembling a college lab BOM, sourcing specific sensors, or planning a custom
              student hardware build? Send your requirements for availability and pricing confirmation.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/bulk-enquiry"
                className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
              >
                Bulk &amp; BOM Quotation
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/project-builder"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:border-navy-900"
              >
                Open Smart Project Builder
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
