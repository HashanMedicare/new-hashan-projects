import { StoreBar } from '../../features/shop/StorePages';
import CursorGlow from '../common/CursorGlow';
import WhatsAppButton from '../common/WhatsAppButton';
import Navbar from './Navbar';
import Footer from './Footer';

export default function Layout({ children }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-white text-slate-900">
      <CursorGlow />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <div className="sticky top-0 z-40">
        <Navbar />
        <StoreBar />
      </div>
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <WhatsAppButton />
    </div>
  );
}

