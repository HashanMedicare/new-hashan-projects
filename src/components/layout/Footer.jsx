import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, ExternalLink } from 'lucide-react';
import { siteInfo } from '../../data/siteInfo';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-10">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-electric-600 text-white">
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="7" y="7" width="10" height="10" rx="2" />
                  <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
                </svg>
              </span>
              <span className="font-display text-lg font-bold tracking-tight">
                {siteInfo.brandName}
              </span>
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              {siteInfo.heroDescription}
            </p>
          </div>

          {/* Store & Company */}
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Navigation
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/" className="transition hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/products" className="transition hover:text-white">
                  Components
                </Link>
              </li>
              <li>
                <Link to="/projects" className="transition hover:text-white">
                  Ready-Made Projects
                </Link>
              </li>
              <li>
                <Link to="/projects/custom" className="transition hover:text-white">
                  Custom Project Request
                </Link>
              </li>
              <li>
                <Link to="/project-builder" className="transition hover:text-white">
                  Smart Project Builder
                </Link>
              </li>
              <li>
                <Link to="/bulk-enquiry" className="transition hover:text-white">
                  Bulk Enquiry &amp; Quotes
                </Link>
              </li>
              <li>
                <Link to="/services" className="transition hover:text-white">
                  Services
                </Link>
              </li>
              <li>
                <Link to="/programs" className="transition hover:text-white">
                  Programs
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-white">
                  About Us
                </Link>
              </li>
            </ul>
          </div>

          {/* Explore */}
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/blog" className="transition hover:text-white">
                  Blog
                </Link>
              </li>
              <li>
                <Link to="/tutorials" className="transition hover:text-white">
                  Tutorials
                </Link>
              </li>
              <li>
                <Link to="/brands" className="transition hover:text-white">
                  Brands
                </Link>
              </li>
              <li>
                <Link to="/portfolio" className="transition hover:text-white">
                  Portfolio
                </Link>
              </li>
              <li>
                <Link to="/events" className="transition hover:text-white">
                  Events
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition hover:text-white">
                  Contact &amp; Enquiries
                </Link>
              </li>
              <li>
                <Link to="/admin" className="transition hover:text-white">
                  Admin Login
                </Link>
              </li>
            </ul>
          </div>

          {/* Verified Contact Info */}
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
              Contact Details
            </h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" aria-hidden="true" />
                <div>
                  <span className="block text-slate-300">{siteInfo.address}</span>
                  <a
                    href={siteInfo.mapSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-electric-100 hover:text-white"
                  >
                    Open in Maps
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-teal-400" aria-hidden="true" />
                <a href={siteInfo.phoneHref} className="transition hover:text-white">
                  {siteInfo.phoneDisplay}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-teal-400" aria-hidden="true" />
                <a
                  href={`mailto:${siteInfo.email}`}
                  className="break-all transition hover:text-white"
                >
                  {siteInfo.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            &copy; {siteInfo.copyrightYear} {siteInfo.legalName} | All rights reserved.
          </p>
          <p>Rajapalayam, Tamil Nadu</p>
        </div>
      </div>
    </footer>
  );
}
