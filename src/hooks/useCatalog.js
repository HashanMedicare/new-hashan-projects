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

  const mergedAll = getMergedCatalogList(baseProducts, liveMap, liveStatus)
  const liveMaxPrice = Math.max(
    maxPrice,
    ...mergedAll.map((p) => Number(p.effectivePrice ?? p.price ?? 0)).filter(Number.isFinite)
  )
  const needle = filters.query.toLowerCase().replace(/[\s-]+/g, '')

  const filtered = mergedAll.filter(p => {
    const pPrice = Number(p.effectivePrice ?? p.price ?? 0)
    const inCategory =
      filters.selectedCategory === 'all' || (p.categories || []).includes(filters.selectedCategory)
    const inStock = !filters.stockOnly || p.isInStock
    const inPrice =
      filters.priceRange[1] >= maxPrice && filters.priceRange[0] === 0
        ? true
        : pPrice >= filters.priceRange[0] && pPrice <= filters.priceRange[1]
    const inQuery =
      !needle || String(p.name || '').toLowerCase().replace(/[\s-]+/g, '').includes(needle)
    const inCondition =
      conditionFilter === 'new'
        ? !p.isSecondHand
        : conditionFilter === 'second-hand'
        ? Boolean(p.isSecondHand)
        : true
    return inCategory && inStock && inPrice && inQuery && inCondition
  })

  const combined = sortWithUnavailableLast(filtered, getSortComparator(filters.sortBy))
  const liveCategories = getLiveCategoryList(categories, mergedAll).filter(c => c.count > 0)

  return {
    ...filters, categories: liveCategories, maxPrice: liveMaxPrice,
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
