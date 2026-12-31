import { useEffect } from 'react';
import { matchPath, useLocation } from 'react-router-dom';
import { products, categories } from '../data/products.js';
import { tutorials } from '../data/tutorials.js';
import { useLiveCatalogState } from '../services/liveCatalog.js';

const SITE_ORIGIN = 'https://www.hashanprojects.in';

const NOINDEX_ROUTES = new Set(['/admin', '/cart', '/wishlist', '/compare']);

const pages = {
  '/wishlist': ['Wishlist', 'Review saved components and add them to an enquiry.', 'noindex, nofollow'],
  '/compare': ['Compare components', 'Compare listed prices, availability and specifications.', 'noindex, nofollow'],
  '/cart': ['Shopping cart', 'Review selected components and complete checkout at Hashan Projects.', 'noindex, nofollow'],
  '/orders': ['Track Order & Invoices', 'Look up your confirmed Hashan Projects orders, check delivery status, and download PDF tax invoices.', 'index, follow'],
  '/': ['Electronics for students and makers', 'Discover electronic components, sensors and development boards from Hashan Projects in Rajapalayam.', 'index, follow'],
  '/shop-by-project': ['Shop by Project', 'Browse electronic components, sensors, and controllers grouped by project type at Hashan Projects.', 'index, follow'],
  '/second-hand': ['Second-hand components', 'Shop tested pre-owned electronic components with clear condition grades and stock counts.', 'index, follow'],
  '/projects': ['Ready-made projects', 'Browse complete electronics projects and enquire about availability.', 'index, follow'],
  '/projects/custom': ['Custom project request', 'Submit your electronics project idea for component suggestions and review by Hashan Projects.', 'index, follow'],
  '/project-builder': ['Smart Project Builder', 'Build your electronics Bill of Materials from starter templates or verified components, check compatibility, and export CSV or PDF.', 'index, follow'],
  '/brands': ['Brands', 'Browse verified electronics brands and manufacturers carried by Hashan Projects.', 'index, follow'],
  '/bulk-enquiry': ['Bulk enquiry & quotation', 'Request bulk component pricing or upload a BOM for institutional and student lab orders.', 'index, follow'],
  '/tutorials': ['Tutorials & Knowledge Centre', 'Step-by-step Arduino, ESP32, IoT, and robotics wiring guides linked to Hashan Projects components.', 'index, follow'],
  '/services': ['Services', 'Explore advanced kit support, custom component bundles, and educational project kits from Hashan Projects.', 'index, follow'],
  '/programs': ['Programs', 'View electronics learning programs and masterclasses listed by Hashan Projects.', 'index, follow'],
  '/blog': ['Blog', 'Read electronics kit guides and student project articles from Hashan Projects.', 'index, follow'],
  '/portfolio': ['Portfolio', 'Browse selected electronics and gadget showcase categories from Hashan Projects.', 'index, follow'],
  '/events': ['Events', 'Explore electronics workshops, kit assembly sessions, and DIY showcases from Hashan Projects.', 'index, follow'],
  '/about': ['About us', 'Learn about Hashan Projects and its mission to support students with electronics kits and components.', 'index, follow'],
  '/admin': ['Admin portal', 'Manage Hashan Projects inventory sync, project categories, second-hand listings, and orders.', 'noindex, nofollow'],
  '/contact': ['Contact us', 'Contact Hashan Projects in Rajapalayam by phone or email about component pricing, availability and specifications.', 'index, follow'],
  '/refund-return-policy': ['Refund & Return Policy', 'Refund, replacement, and return policy for electronic components ordered from Hashan Projects.', 'index, follow'],
  '/shipping-policy': ['Shipping & Delivery Policy', 'Courier shipping charges, dispatch timelines, and Rajapalayam store pickup details for Hashan Projects.', 'index, follow'],
  '/privacy-policy': ['Privacy Policy', 'How Hashan Innovations Private Limited collects, uses, and protects your order and contact information.', 'index, follow'],
  '/terms-and-conditions': ['Terms & Conditions', 'Terms and conditions for purchasing electronic components and kits from Hashan Projects.', 'index, follow'],
};

function setMetaTag(selector, attrName, attrVal, content) {
  let tag = document.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrVal);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function resolveAbsoluteImage(imagePath) {
  if (!imagePath) return `${SITE_ORIGIN}/maker-components.webp`;
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  return `${SITE_ORIGIN}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

function metadata(path, searchParams, liveMap) {
  const route = path.toLowerCase().replace(/\/+$/, '') || '/';
  const category = searchParams.get('category');
  const query = searchParams.get('q');

  if (Object.hasOwn(pages, route)) {
    const [title, desc, robots] = pages[route];
    if (route === '/products' && (query || searchParams.get('stock') || searchParams.get('min'))) {
      return { title, desc, robots: 'noindex, follow', image: null };
    }
    return { title, desc, robots, image: null };
  }

  if (route === '/products') {
    const catName = categories.find((c) => c.slug === category)?.name || 'All products';
    const hasFilter = Boolean(query || searchParams.get('stock') || searchParams.get('min') || searchParams.get('max'));
    return {
      title: catName,
      desc: `Browse ${catName.toLowerCase()} at Hashan Projects. Search by name and filter by price or live availability.`,
      robots: hasFilter ? 'noindex, follow' : 'index, follow',
      image: null,
    };
  }

  const projCatMatch = matchPath('/shop-by-project/:slug', route);
  if (projCatMatch) {
    const label = projCatMatch.params.slug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    return {
      title: `${label} — Shop by Project`,
      desc: `Explore ${label} components, sensors, controllers, and kits available at Hashan Projects.`,
      robots: 'index, follow',
      image: null,
    };
  }

  if (matchPath('/projects/:slug', route)) {
    return {
      title: 'Project details',
      desc: 'Enquire about a complete electronics project from Hashan Projects.',
      robots: 'index, follow',
      image: null,
    };
  }

  const match = matchPath('/products/:slug', path);
  if (match) {
    const slug = match.params.slug;
    const product = liveMap?.get(slug) || products.find((p) => p.slug === slug);
    if (product) {
      return {
        title: product.name,
        desc:
          product.description ||
          `Buy ${product.name} at Hashan Projects. View live price, stock availability, and specifications.`,
        robots: 'index, follow',
        image: product.image || null,
      };
    }
  }

  const tutMatch = matchPath('/tutorials/:slug', path);
  if (tutMatch) {
    const tutorial = tutorials.find((t) => t.slug === tutMatch.params.slug);
    if (tutorial) {
      return {
        title: tutorial.title,
        desc: tutorial.summary,
        robots: 'index, follow',
        image: null,
      };
    }
  }

  return {
    title: match ? 'Product not found' : 'Page not found',
    desc: 'Browse the Hashan Projects catalogue or contact us for help finding a component.',
    robots: 'noindex, nofollow',
    image: null,
  };
}

export default function usePageMeta() {
  const { pathname, search } = useLocation();
  const { liveMap } = useLiveCatalogState();

  useEffect(() => {
    const params = new URLSearchParams(search);
    const { title, desc, robots, image } = metadata(pathname, params, liveMap);
    const fullTitle = `${title} | Hashan Projects`;
    const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
    const canonicalUrl = `${SITE_ORIGIN}${cleanPath}`;
    const ogImage = resolveAbsoluteImage(image);

    document.title = fullTitle;
    setMetaTag('meta[name="description"]', 'name', 'description', desc);
    setMetaTag('meta[name="robots"]', 'name', 'robots', NOINDEX_ROUTES.has(cleanPath) ? 'noindex, nofollow' : robots);

    setMetaTag('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', desc);
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImage);

    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', desc);
    setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
  }, [pathname, search, liveMap]);
}
