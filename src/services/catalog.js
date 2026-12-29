import { products, categories } from '../data/products.js'

export const maxPrice = Math.max(...products.map(p => p.price))
const collator = new Intl.Collator('en-IN', { numeric: true, sensitivity: 'base' })
const sorts = new Map([
  ['price-asc', (a, b) => a.price - b.price],
  ['price-desc', (a, b) => b.price - a.price],
  ['name-asc', (a, b) => collator.compare(a.name, b.name)],
  ['name-desc', (a, b) => collator.compare(b.name, a.name)],
])

export function getSortComparator(sortBy) {
  return sorts.get(sortBy) || null
}

function bound(value, fallback) {
  return /^\d+(\.\d+)?$/.test(value) ? Math.min(maxPrice, Number(value)) : fallback
}

export function readFilters(params) {
  const category = params.get('category')
  const sort = params.get('sort')
  const min = bound(params.get('min'), 0)
  const max = bound(params.get('max'), maxPrice)
  return {
    query: params.get('q') || '',
    selectedCategory: categories.some(c => c.slug === category) ? category : 'all',
    stockOnly: ['1', 'true'].includes(params.get('stock')),
    priceRange: [Math.min(min, max), Math.max(min, max)],
    sortBy: sorts.has(sort) ? sort : 'recommended',
  }
}

const normalize = value => value.toLowerCase().replace(/[\s-]+/g, '')

export function selectProducts({ query, selectedCategory, stockOnly, priceRange, sortBy }) {
  const needle = normalize(query)
  const result = products.filter(p =>
    (selectedCategory === 'all' || p.categories.includes(selectedCategory)) &&
    (!stockOnly || p.isInStock) &&
    p.price >= priceRange[0] && p.price <= priceRange[1] &&
    normalize(p.name).includes(needle)
  )
  const compare = sorts.get(sortBy)
  return compare ? result.sort(compare) : result
}
