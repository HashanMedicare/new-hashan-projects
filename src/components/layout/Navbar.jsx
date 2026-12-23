import { StoreLinks } from '../../features/shop/StorePages';
import QuickSearch from '../../features/shop/QuickSearch';
import { useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Search, X, ArrowRight } from 'lucide-react';
import { siteInfo } from '../../data/siteInfo';

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/products', label: 'Components' },
  { to: '/projects', label: 'Ready-Made Projects', end: true },
  { to: '/projects/custom', label: 'Custom Project' },
  { to: '/about', label: 'About' },
];

const mobileExtraLinks = [
  { to: '/services', label: 'Services' },
  { to: '/programs', label: 'Programs' },
  { to: '/blog', label: 'Blog' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/events', label: 'Events' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const menuButton = useRef(null);
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products');
    setMobileOpen(false);
  };

  return (
    <header
      onKeyDown={(event) => {
        if (mobileOpen && event.key === 'Escape') {
          setMobileOpen(false);
          menuButton.current?.focus();
        }
      }}
      className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md"
    >
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 text-navy-900 focus-visible:rounded-lg"
          onClick={() => setMobileOpen(false)}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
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
              <rect x="7" y="7" width="10" height="10" rx="2" className="stroke-teal-300" />
              <path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l2.5 2.5M16.5 16.5L19 19M19 5l-2.5 2.5M7.5 16.5L5 19" />
            </svg>
          </span>
          <div className="leading-tight">
            <span className="block font-display text-base font-bold tracking-tight text-navy-900 sm:text-lg">
              {siteInfo.brandName}
            </span>
            <span className="hidden text-[11px] font-medium tracking-wide text-slate-500 sm:block">
              Electronics &amp; Kits
            </span>
          </div>
        </Link>

        <QuickSearch />
        <div className="hidden lg:flex">
          <StoreLinks />
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          ref={menuButton}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="max-h-[calc(100dvh-76px)] overflow-y-auto border-t border-slate-200 bg-white px-4 pb-5 pt-3 shadow-lg lg:hidden"
        >
          <form onSubmit={handleSearch} className="relative mb-3" role="search">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search sensors, boards, kits..."
              aria-label="Search products"
              className="w-full rounded-xl border border-slate-200 bg-surface py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-electric-600 focus:bg-white focus:outline-none"
            />
          </form>
          <nav className="flex flex-col gap-1" aria-label="Mobile Primary">
            {[...navLinks, ...mobileExtraLinks].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-electric-50 text-electric-600'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-navy-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-3 pt-3 border-t border-slate-100">
            <Link
              to="/contact"
              onClick={() => setMobileOpen(false)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-electric-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-electric-700"
            >
              Get in touch
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
