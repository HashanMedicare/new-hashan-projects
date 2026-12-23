import { Link } from 'react-router-dom';
import { ArrowRight, Building2, MapPin, ShieldCheck } from 'lucide-react';
import { siteInfo } from '../data/siteInfo';

export default function AboutPage() {
  return (
    <div className="bg-white [overflow-wrap:anywhere]">
      {/* Header */}
      <section className="relative overflow-hidden bg-navy-950 py-16 text-white sm:py-20">
        <div className="bg-circuit-grid absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            About {siteInfo.brandName}
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Supporting Student Innovation &amp; Hands-On Electronics
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            {siteInfo.heroDescription}
          </p>
        </div>
      </section>

      {/* Verified Mission & Legal Entity */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-navy-900">Our Mission</h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              {siteInfo.missionStatement}
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-surface p-5">
                <ShieldCheck className="h-6 w-6 text-teal-600" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-semibold text-navy-900">
                  Company
                </h3>
                <p className="mt-1 text-sm text-slate-600">{siteInfo.legalName}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-surface p-5">
                <MapPin className="h-6 w-6 text-electric-600" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-semibold text-navy-900">
                  Location
                </h3>
                <p className="mt-1 text-sm text-slate-600">{siteInfo.address}</p>
              </div>
            </div>
          </div>

          <div className="flex min-w-0 items-center rounded-3xl bg-blue-50 p-8 lg:col-span-5">
            <img src="/maker-components.webp" loading="lazy" width="1536" height="1024" alt="" className="w-full min-w-0 mix-blend-multiply" />
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-slate-200 bg-surface py-14">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-navy-900">
              Planning a student or maker project?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore our verified electronics catalog or reach out to our team directly.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white hover:bg-navy-800"
            >
              Browse Products
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-3 text-sm font-semibold text-white hover:bg-electric-700"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
