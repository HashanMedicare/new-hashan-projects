import { useEffect } from 'react'
import { matchPath, useLocation } from 'react-router-dom'
import { products, categories } from '../data/products.js'
import { tutorials } from '../data/tutorials.js'

const pages = {
  '/wishlist': ['Wishlist', 'Review saved components and add them to an enquiry.'],
  '/compare': ['Compare components', 'Compare listed prices, availability and specifications.'],
  '/cart': ['Enquiry cart', 'Request a combined quote from Hashan Projects.'],
  '/': ['Electronics for students and makers', 'Discover electronic components, sensors and development boards from Hashan Projects in Rajapalayam.'],
  '/projects': ['Ready-made projects', 'Browse complete electronics projects and enquire about availability.'],
  '/projects/custom': ['Custom project request', 'Prepare an email enquiry for a custom electronics project.'],
  '/project-builder': ['Smart Project Builder', 'Build your electronics Bill of Materials from starter templates or verified components, check compatibility, and export CSV or PDF.'],
  '/brands': ['Brands', 'Browse verified electronics brands and manufacturers carried by Hashan Projects.'],
  '/bulk-enquiry': ['Bulk enquiry & quotation', 'Request bulk component pricing or upload a BOM for institutional and student lab orders.'],
  '/tutorials': ['Tutorials & Knowledge Centre', 'Step-by-step Arduino, ESP32, IoT, and robotics wiring guides linked to Hashan Projects components.'],
  '/services': ['Services', 'Explore advanced kit support, custom component bundles, and educational project kits from Hashan Projects.'],
  '/programs': ['Programs', 'View electronics learning programs and masterclasses listed by Hashan Projects.'],
  '/blog': ['Blog', 'Read electronics kit guides and student project articles from Hashan Projects.'],
  '/portfolio': ['Portfolio', 'Browse selected electronics and gadget showcase categories from Hashan Projects.'],
  '/events': ['Events', 'Explore electronics workshops, kit assembly sessions, and DIY showcases from Hashan Projects.'],
  '/about': ['About us', 'Learn about Hashan Projects and its mission to support students with electronics kits and components.'],
  '/admin': ['Admin portal', 'Sign in with Firebase Auth to add and manage Hashan Projects components and ready-made projects.'],
  '/contact': ['Contact us', 'Contact Hashan Projects in Rajapalayam by phone or email about component pricing, availability and specifications.'],
}

function metadata(path, category) {
  const route = path.toLowerCase().replace(/\/+$/, '') || '/'
  if (Object.hasOwn(pages, route)) return pages[route]
  if (matchPath('/projects/:slug', route)) return ['Project details', 'Enquire about a complete electronics project.']
  if (route === '/products') {
    const title = categories.find(c => c.slug === category)?.name || 'All products'
    return [title, 'Browse ' + title.toLowerCase() + ' at Hashan Projects. Search by name and filter by price or availability.']
  }
  const match = matchPath('/products/:slug', path)
  if (match) {
    const product = products.find(p => p.slug === match.params.slug)
    if (product) return [product.name, product.description || 'View the listed price and availability of ' + product.name + ' and contact Hashan Projects for details.']
  }
  const tutMatch = matchPath('/tutorials/:slug', path)
  if (tutMatch) {
    const tutorial = tutorials.find(t => t.slug === tutMatch.params.slug)
    if (tutorial) return [tutorial.title, tutorial.summary]
  }
  return [match ? 'Product not found' : 'Page not found', 'Browse the Hashan Projects catalogue or contact us for help finding a component.']
}

export default function usePageMeta() {
  const { pathname, search } = useLocation()
  const category = new URLSearchParams(search).get('category')
  useEffect(() => {
    const [title, description] = metadata(pathname, category)
    document.title = title + ' | Hashan Projects'
    document.querySelector('meta[name="description"]').content = description
    let canonical = document.querySelector('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = window.location.origin + pathname
  }, [pathname, category])
}
