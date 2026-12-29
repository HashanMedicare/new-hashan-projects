import { useSearchParams } from 'react-router-dom'
import { categories } from '../data/products.js'
import { maxPrice, readFilters, selectProducts } from '../services/catalog.js'
import { mergeLiveProduct, useLiveCatalogState } from '../services/liveCatalog.js'

export default function useCatalog() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const { liveMap, liveStatus } = useLiveCatalogState()

  function update(changes, replace = false) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value == null || value === '') next.delete(key)
      else next.set(key, String(value))
    }
    setParams(next, { replace, preventScrollReset: true })
  }

  return {
    ...filters, categories, maxPrice,
    products: selectProducts(filters).map(p => mergeLiveProduct(p, liveMap, liveStatus)),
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
