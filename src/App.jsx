import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ShopProvider } from './features/shop/Shop';
import { Cart, Compare, Wishlist } from './features/shop/StorePages';
import Layout from './components/layout/Layout';
import usePageMeta from './hooks/usePageMeta';
import HomePage from './pages/HomePage';

const ProductsPage = lazy(() => import('./pages/ProductsPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const ProjectsPage = lazy(() => import('./features/projects/Projects'));
const CustomRequest = lazy(() => import('./features/projects/CustomRequest'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const ProgramsPage = lazy(() => import('./pages/ProgramsPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const PortfolioPage = lazy(() => import('./pages/PortfolioPage'));
const EventsPage = lazy(() => import('./pages/EventsPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const BrandsPage = lazy(() => import('./pages/BrandsPage'));
const BulkEnquiryPage = lazy(() => import('./pages/BulkEnquiryPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const ProjectBuilderPage = lazy(() => import('./pages/ProjectBuilderPage'));
const TutorialsPage = lazy(() => import('./pages/TutorialsPage'));
const TutorialDetailPage = lazy(() => import('./pages/TutorialDetailPage'));
const ShopByProjectPage = lazy(() => import('./pages/ShopByProjectPage'));
const ProjectCategoryPage = lazy(() => import('./pages/ProjectCategoryPage'));
const SecondHandPage = lazy(() => import('./pages/SecondHandPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const PolicyPage = lazy(() => import('./pages/PolicyPage'));

function ScrollToTop() {
  const { pathname } = useLocation();
  usePageMeta();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PageLoader() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <p className="font-display text-sm font-semibold uppercase tracking-wider text-electric-600">
        404
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold text-navy-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600">The page you requested does not exist.</p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
      >
        Return Home
      </Link>
    </div>
  );
}

function AdminRedirect() {
  useEffect(() => {
    window.location.replace('https://admin.hashanprojects.in');
  }, []);
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center sm:px-6">
      <h1 className="font-display text-2xl font-bold text-navy-900">
        Hashan Projects Admin Portal
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        The admin dashboard has moved to its dedicated portal.
      </p>
      <a
        href="https://admin.hashanprojects.in"
        className="mt-6 inline-flex items-center rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-700"
      >
        Open admin.hashanprojects.in
      </a>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter useTransitions={false}>
      <ScrollToTop />
      <ShopProvider>
        <Layout>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/cart" element={<Cart />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/wishlist" element={<Wishlist />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/" element={<HomePage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/products/:slug" element={<ProductDetailPage />} />
              <Route path="/shop-by-project" element={<ShopByProjectPage />} />
              <Route path="/shop-by-project/:slug" element={<ProjectCategoryPage />} />
              <Route path="/second-hand" element={<SecondHandPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/custom" element={<CustomRequest />} />
              <Route path="/projects/:slug" element={<ProjectsPage />} />
              <Route path="/project-builder" element={<ProjectBuilderPage />} />
              <Route path="/brands" element={<BrandsPage />} />
              <Route path="/bulk-enquiry" element={<BulkEnquiryPage />} />
              <Route path="/tutorials" element={<TutorialsPage />} />
              <Route path="/tutorials/:slug" element={<TutorialDetailPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/programs" element={<ProgramsPage />} />
              <Route path="/blog" element={<BlogPage />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/admin" element={<AdminRedirect />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/refund-return-policy" element={<PolicyPage type="refund" />} />
              <Route path="/shipping-policy" element={<PolicyPage type="shipping" />} />
              <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />
              <Route path="/terms-and-conditions" element={<PolicyPage type="terms" />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </Layout>
      </ShopProvider>
    </BrowserRouter>
  );
}
