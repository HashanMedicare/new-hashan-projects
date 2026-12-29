import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, PencilRuler, CircuitBoard } from 'lucide-react'
import { categories, products } from '../data/products'
import { useLiveCatalogState } from '../services/liveCatalog'
import './showcase.css'

const departments = [
  ['sensors', 'Sensors', 'ultra-sonic-sensor', '#eaf2ff'],
  ['micro-controller-boards', 'Microcontrollers', 'esp32', '#e3f6f2'],
  ['power-supplies', 'Batteries & power', '18650-battery', '#fff3df'],
  ['motors-drivers-pumps', 'Motors & pumps', 'bo-motor', '#f1edff'],
  ['electronic-modules-and-displays', 'Modules & displays', 'lcd-display', '#ffede7'],
]

export default function Showcase() {
  const { liveMap } = useLiveCatalogState()
  const mergedList = liveMap && liveMap.size > 0
    ? (() => {
        const seen = new Set(products.map(p => p.slug))
        const extra = []
        for (const [slug, lp] of liveMap.entries()) {
          if (!seen.has(slug) && lp.publishStatus !== 'pending_review') extra.push(lp)
        }
        return [...products, ...extra]
      })()
    : products

  return (
    <>
      <section className="maker-hero" aria-labelledby="maker-title">
        <div className="mx-auto grid max-w-7xl items-center gap-9 px-5 py-10 sm:px-6 md:grid-cols-2 md:gap-5 lg:px-8">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.14em] text-electric-700">
              <CircuitBoard size={18} aria-hidden="true" /> Electronics for makers
            </p>
            <h1 id="maker-title">Small parts.<br /><span>Big ideas.</span></h1>
            <p className="max-w-md text-base leading-relaxed text-slate-600 lg:text-lg">
              Find components for your next build or turn a project idea into a parts list.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/products" className="maker-action">
                Shop components <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link to="/projects/custom" className="maker-action maker-secondary">
                <PencilRuler size={17} aria-hidden="true" /> Plan a project
              </Link>
            </div>
          </div>
          <img className="maker-photo" src="/maker-components.webp" alt="" width="1536" height="1024" fetchPriority="high" />
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 pt-10 sm:px-6 lg:px-8 lg:pt-12" aria-labelledby="departments">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 id="departments" className="text-xl font-bold tracking-tight text-navy-900 sm:text-3xl">Browse by category</h2>
          <Link to="/products" className="flex items-center gap-2 text-sm font-semibold text-electric-700 hover:underline">
            View all <span className="hidden sm:inline">{mergedList.length} products</span><ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <div className="department-grid">
          {departments.map(([slug, label, sample, color]) => {
            const category = categories.find(item => item.slug === slug)
            const liveCount = mergedList.filter(p => Array.isArray(p.categories) && p.categories.includes(slug)).length
            const product = products.find(item => item.slug === sample)
            if (!category?.count && !liveCount) return null
            return (
              <Link key={slug} to={'/products?category=' + slug} className="department" style={{ backgroundColor: color }}>
                <span className="font-display text-[15px] font-semibold tracking-tight">{label}</span>
                <span className="mt-0.5 text-xs text-slate-600">{liveCount || category.count} products</span>
                <img src={product?.image} width="128" height="128" alt="" />
                <ArrowUpRight size={18} aria-hidden="true" />
              </Link>
            )
          })}
        </div>
      </section>
    </>
  )
}
