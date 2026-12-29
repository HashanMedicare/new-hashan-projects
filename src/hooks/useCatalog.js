import { useSearchParams } from 'react-router-dom'
import { categories, products as baseProducts } from '../data/products.js'
import { getSortComparator, maxPrice, readFilters, selectProducts } from '../services/catalog.js'
import { getLiveCategoryList, getMergedCatalogList, mergeLiveProduct, sortWithUnavailableLast, useLiveCatalogState } from '../services/liveCatalog.js'

export default function useCatalog() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const conditionFilter = params.get('condition') || 'all'
  const { liveMap, liveStatus } = useLiveCatalogState()

  function update(changes, replace = false) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value == null || value === '' || value === 'all') next.delete(key)
      else next.set(key, String(value))
    }
    setParams(next, { replace, preventScrollReset: true })
  }

  const baseList = selectProducts(filters).map(p => mergeLiveProduct(p, liveMap, liveStatus))
  const extraLive = []
  if (liveMap) {
    const baseSlugs = new Set(baseProducts.map(p => p.slug))
    const needle = filters.query.toLowerCase().replace(/[\s-]+/g, '')
    for (const [slug, lp] of liveMap.entries()) {
      if (baseSlugs.has(slug) || lp.publishStatus === 'pending_review') continue
      const merged = mergeLiveProduct(lp, liveMap, liveStatus)
      const pPrice = Number(merged.effectivePrice ?? merged.price ?? 0)
      if (
        (filters.selectedCategory === 'all' || (merged.categories || []).includes(filters.selectedCategory)) &&
        (!filters.stockOnly || merged.isInStock) &&
        pPrice >= filters.priceRange[0] &&
        pPrice <= filters.priceRange[1] &&
        (!needle || String(merged.name || '').toLowerCase().replace(/[\s-]+/g, '').includes(needle))
      ) {
        extraLive.push(merged)
      }
    }
  }

  const combined = sortWithUnavailableLast(
    [...baseList, ...extraLive].filter(p => {
      if (conditionFilter === 'new') return !p.isSecondHand
      if (conditionFilter === 'second-hand') return Boolean(p.isSecondHand)
      return true
    }),
    getSortComparator(filters.sortBy)
  )

  const mergedAll = getMergedCatalogList(baseProducts, liveMap, liveStatus)
  const liveCategories = getLiveCategoryList(categories, mergedAll)

  return {
    ...filters, categories: liveCategories, maxPrice,
    conditionFilter,
    onConditionChange: value => update({ condition: value === 'all' ? null : value }),
    products: combined,
    setQuery: value => update({ q: value }, true),
    onCategoryChange: value => update({ category: value === 'all' ? null : value }),
    onStockOnlyChange: checked => update({ stock: checked ? 1 : null }),
    onSortChange: value => update({ sort: value === 'recommended' ? null : value }),
    onPriceRangeChange: ([min, max]) => update({
      min: Number(min) === 0 ? null : min,
      max: Number(max) === maxPrice ? null : max,
    }, true),
    onReset: () => setParams({}),
  }
}
