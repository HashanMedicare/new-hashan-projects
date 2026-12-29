import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, Compass, Cpu, Mail, MapPin, PencilRuler, Phone, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { siteInfo, verifiedServices } from '../data/siteInfo';
import { products } from '../data/products';
import ProductCard from '../components/products/ProductCard';
import Showcase from '../components/Showcase';
import { apiUrl } from '../lib/apiBase';
import { mergeLiveProduct, useLiveCatalogState } from '../services/liveCatalog';

export default function HomePage() {
  const [projectCategories, setProjectCategories] = useState([]);
  const [activeSale, setActiveSale] = useState(null);
  const [saleItems, setSaleItems] = useState([]);
  const [secondHandItems, setSecondHandItems] = useState([]);

  useEffect(() => {
    fetch(apiUrl('/api/project-categories'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.categories)) setProjectCategories(data.categories.slice(0, 6));
      })
      .catch(() => {});
    fetch(apiUrl('/api/sales/year-end'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.sale?.status === 'active') {
          setActiveSale(data.sale);
          setSaleItems(Array.isArray(data.items) ? data.items.slice(0, 8) : []);
        }
      })
      .catch(() => {});
    fetch(apiUrl('/api/second-hand'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.products)) setSecondHandItems(data.products.slice(0, 4));
      })
      .catch(() => {});
  }, []);
  const { liveMap, liveStatus } = useLiveCatalogState();
  const liveProducts = products.map((product) => mergeLiveProduct(product, liveMap, liveStatus));
  const inStock = liveProducts.filter((product) => product.isInStock);
  const featuredProducts = inStock.slice(0, 8);
  const sensorHighlights = inStock
    .filter((p) => !featuredProducts.includes(p) && p.categories?.includes('sensors'))
    .slice(0, 4);
  const boardPowerHighlights = inStock
    .filter(
      (p) =>
        !featuredProducts.includes(p) && (p.categories?.includes('micro-controller-boards') ||
        p.categories?.includes('power-supplies'))
    )
    .slice(0, 4);

  return (
    <div>
      <Showcase />

      {/* Featured Products */}
      <section className="bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-electric-700">
                In stock as of {siteInfo.catalogSnapshotDate}
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
                Featured components
              </h2>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800"
            >
              View All {products?.length || ''} Products
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id || product.slug} product={product} />
            ))}
          </div>

          {/* Department Shelves */}
          {sensorHighlights.length > 0 && (
            <div className="mt-14 border-t border-slate-200 pt-12">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                    Department Shelf
                  </span>
                  <h2 className="mt-1 font-display text-2xl font-bold text-navy-900">
                    Sensors &amp; Detection Modules
                  </h2>
                </div>
                <Link
                  to="/products?category=sensors"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
                >
                  View all sensors
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                {sensorHighlights.map((product) => (
                  <ProductCard key={product.id || product.slug} product={product} />
                ))}
              </div>
            </div>
          )}

          {boardPowerHighlights.length > 0 && (
            <div className="mt-14 border-t border-slate-200 pt-12">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                    Department Shelf
                  </span>
                  <h2 className="mt-1 font-display text-2xl font-bold text-navy-900">
                    Controllers &amp; Power Supplies
                  </h2>
                </div>
                <Link
                  to="/products?category=micro-controller-boards"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
                >
                  View microcontrollers
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
                {boardPowerHighlights.map((product) => (
                  <ProductCard key={product.id || product.slug} product={product} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Year-End Sale (shown only when active) */}
      {activeSale && saleItems.length > 0 && (
        <section className="border-t border-rose-200 bg-rose-50/50 py-12 sm:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex rounded-full bg-rose-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                  {activeSale.title || 'Year-End Sale'}
                </span>
                <h2 className="mt-2 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
                  Limited-time offers on selected components
                </h2>
              </div>
              <Link to="/products" className="text-sm font-semibold text-rose-700 hover:underline">
                View all products →
              </Link>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {saleItems.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Second-hand Components */}
      <section className="border-t border-slate-200 bg-amber-50/40 py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                Pre-Owned &amp; Tested
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
                Second-hand Components
              </h2>
            </div>
            <Link to="/second-hand" className="text-sm font-semibold text-amber-800 hover:underline">
              Browse second-hand components →
            </Link>
          </div>
          {secondHandItems.length > 0 ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {secondHandItems.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-600">
              Tested second-hand components with separate stock and condition grades appear here when
              listed. <Link to="/second-hand" className="font-semibold text-electric-600 underline">View Second-Hand page</Link>.
            </p>
          )}
        </div>
      </section>

      {/* Shop by Project */}
      <section className="border-t border-slate-200 bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-electric-700">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                Shop by Project
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
                Browse parts grouped by project type
              </h2>
            </div>
            <Link
              to="/shop-by-project"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-600 hover:text-electric-700"
            >
              View all project categories
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {projectCategories.length > 0 ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projectCategories.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/shop-by-project/${cat.slug}`}
                  className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-surface p-4 transition hover:border-electric-600 hover:bg-white hover:shadow-md"
                >
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white border border-slate-200">
                    {cat.image ? (
                      <img src={cat.image} alt={cat.name} className="h-full w-full object-cover" />
                    ) : (
                      <Cpu className="h-7 w-7 text-electric-600" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-bold text-navy-900 group-hover:text-electric-600">
                      {cat.name}
                    </h3>
                    {cat.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{cat.description}</p>
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-electric-600" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-surface p-6">
              <p className="text-sm text-slate-700">
                Explore curated project categories or describe your project idea for tailored component suggestions.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/shop-by-project"
                  className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  Shop by Project
                </Link>
                <Link
                  to="/projects/custom"
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:border-electric-600"
                >
                  Request Custom Project
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* How Hashan Projects Works: Components, Ready-Made, Custom & AI Suggestions */}
      <section className="bg-surface py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Ways to Build With Us
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
              Components, Complete Projects &amp; Custom Builds
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Choose whether you want individual parts, a complete ready-made kit, or a custom
              project built around your idea.
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-electric-50 text-electric-700">
                    <Cpu className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-xs font-bold text-slate-600">01</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-navy-900">
                  Shop Components
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Browse individual sensors, microcontroller boards, drivers, displays, and power
                  modules from our verified catalog.
                </p>
              </div>
              <Link
                to="/products"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
              >
                Shop Components
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                    <Boxes className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-xs font-bold text-slate-600">02</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-navy-900">
                  Explore Ready-Made Projects
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  View complete student and maker project kits when published and verified by the
                  Hashan Projects team.
                </p>
              </div>
              <Link
                to="/projects"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
              >
                Explore Ready-Made Projects
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-electric-500/40 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-electric-50 text-electric-700">
                    <PencilRuler className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-xs font-bold text-slate-600">03</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-navy-900">
                  Request a Custom Project
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Share your project title, requirements, budget range, and deadline for review by
                  our engineering team.
                </p>
              </div>
              <Link
                to="/projects/custom"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
              >
                Request a Custom Project
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-navy-800 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-6 text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-xl">
              <div className="bg-circuit-grid pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />
              <div className="relative">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/30">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="font-display text-xs font-bold text-teal-300">04</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-white">
                  Plan your components
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Ask the team for a parts list. When available, optional AI suggestions can help you start a draft.
                </p>
              </div>
              <Link
                to="/projects/custom"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300 hover:text-white"
              >
                Plan your components
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Support &amp; Custom Kits
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
                Our Services
              </h2>
            </div>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-electric-700 hover:text-electric-600"
            >
              Explore all services
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {verifiedServices.map((srv) => (
              <div
                key={srv.number}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <span className="font-display text-xs font-bold text-electric-700">
                  {srv.number}
                </span>
                <h3 className="mt-2 font-display text-lg font-semibold text-navy-900">
                  {srv.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                  {srv.description}
                </p>
              </div>
            ))}
          </div>

          {/* Engineering Tools & Resources */}
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/project-builder"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-electric-600 hover:shadow-md"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-electric-700">
                Smart Project Builder
              </p>
              <p className="mt-1 font-display text-base font-bold text-navy-900">
                Generate BOM &amp; Estimates
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Assemble controllers, sensors, and drivers with CSV/PDF export.
              </p>
            </Link>
            <Link
              to="/bulk-enquiry"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-electric-600 hover:shadow-md"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Bulk &amp; Lab Orders
              </p>
              <p className="mt-1 font-display text-base font-bold text-navy-900">
                Request Bulk Quotation
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Upload your BOM or select multiple parts for institutional pricing.
              </p>
            </Link>
            <Link
              to="/tutorials"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-electric-600 hover:shadow-md"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-electric-700">
                Knowledge Centre
              </p>
              <p className="mt-1 font-display text-base font-bold text-navy-900">
                Arduino &amp; ESP32 Guides
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Step-by-step wiring tutorials linked to catalog components.
              </p>
            </Link>
            <Link
              to="/brands"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-electric-600 hover:shadow-md"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
                Brand Catalogue
              </p>
              <p className="mt-1 font-display text-base font-bold text-navy-900">
                Explore Brands
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Browse components grouped by verified manufacturers.
              </p>
            </Link>
          </div>
        </div>
      </section>

      {/* Company Mission / Intro */}
      <section className="bg-circuit-grid-light border-y border-slate-200 bg-surface py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-600/20">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Our Mission
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold text-navy-900 sm:text-3xl">
              Empowering Students, Makers &amp; Future Engineers
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              {siteInfo.missionStatement}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:border-navy-900"
              >
                About {siteInfo.brandName}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <Cpu className="h-6 w-6 text-electric-600" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-navy-900">
                Student-Ready Parts
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Sensors, microcontroller boards, displays, and power modules for academic builds.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <Wrench className="h-6 w-6 text-teal-600" aria-hidden="true" />
              <h3 className="mt-3 font-display text-base font-semibold text-navy-900">
                Direct Enquiry Support
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Reach our team in Rajapalayam for kit availability and student project queries.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-3xl bg-navy-900 p-8 text-white shadow-xl sm:p-12">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="font-display text-2xl font-bold sm:text-3xl">
                  {siteInfo.contactHeading}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  {siteInfo.contactSubheading}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-electric-500"
                  >
                    Go to Contact Page
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <a
                    href={`mailto:${siteInfo.email}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    Email Us
                  </a>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6 text-sm lg:col-span-5">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                  <span className="text-slate-200">{siteInfo.address}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                  <a href={siteInfo.phoneHref} className="text-slate-200 hover:text-white">
                    {siteInfo.phoneDisplay}
                  </a>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                  <a
                    href={`mailto:${siteInfo.email}`}
                    className="break-all text-slate-200 hover:text-white"
                  >
                    {siteInfo.email}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
