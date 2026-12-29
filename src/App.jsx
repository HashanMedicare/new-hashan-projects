import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ShopProvider } from './features/shop/Shop';
import { Cart, Compare, Wishlist } from './features/shop/StorePages';
import Layout from './components/layout/Layout';
import usePageMeta from './hooks/usePageMeta';
import HomePage from './pages/HomePage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import ProjectsPage from './features/projects/Projects';
import CustomRequest from './features/projects/CustomRequest';
import ServicesPage from './pages/ServicesPage';
import ProgramsPage from './pages/ProgramsPage';
import BlogPage from './pages/BlogPage';
import PortfolioPage from './pages/PortfolioPage';
import EventsPage from './pages/EventsPage';
import AboutPage from './pages/AboutPage';
import AdminPage from './pages/AdminPage';
import BrandsPage from './pages/BrandsPage';
import BulkEnquiryPage from './pages/BulkEnquiryPage';
import ContactPage from './pages/ContactPage';
import ProjectBuilderPage from './pages/ProjectBuilderPage';
import TutorialsPage from './pages/TutorialsPage';
import TutorialDetailPage from './pages/TutorialDetailPage';
import ShopByProjectPage from './pages/ShopByProjectPage';
import ProjectCategoryPage from './pages/ProjectCategoryPage';
import SecondHandPage from './pages/SecondHandPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  usePageMeta();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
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

export default function App() {
  return (
    <BrowserRouter useTransitions={false}>
      <ScrollToTop />
      <ShopProvider>
        <Layout>
          <Routes>
            <Route path="/cart" element={<Cart />} />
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
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </ShopProvider>
    </BrowserRouter>
  );
}

