import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { categories, products } from '../src/data/products.js'
import { readFilters, selectProducts, maxPrice, getSortComparator } from '../src/services/catalog.js'
import { sortWithUnavailableLast } from '../src/services/liveCatalog.js'
import { empty, restore, update } from '../src/features/shop/store.js'
import { siteInfo } from '../src/data/siteInfo.js'

const search = query => selectProducts(readFilters(new URLSearchParams(query)))

test('catalogue has unique routes, real images and internally consistent fields', () => {
  assert.equal(products.length, 95)
  for (const key of ['slug', 'id']) assert.equal(new Set(products.map(p => p[key])).size, products.length)
  for (const p of products) {
    assert.match(p.slug, /^[a-z0-9-]+$/)
    assert.ok(p.name.trim())
    assert.ok(existsSync(new URL('../public' + p.image, import.meta.url)), p.slug)
    assert.equal(p.price, Number(p.formattedPrice.replace(/[₹,]/g, '')))
    assert.equal(p.inventoryStatus, p.isInStock ? 'in_stock' : 'out_of_stock')
    assert.ok(p.categories.every(slug => categories.some(c => c.slug === slug)))
  }
})
test('source category counts and unassigned products', () => {
  assert.deepEqual(categories.map(c => search('category=' + c.slug).length), [32,10,0,9,7,8,0])
  assert.equal(search('').length, 95)
})
test('search handles spelling separators, mixed case and no results', () => {
  assert.deepEqual(search('q=mpU-9250').map(p => p.name), ['MPU 9250'])
  assert.equal(search('q=unlistedxyz').length, 0)
})
test('category, stock and inclusive price limits compose', () => {
  const result = search('category=sensors&stock=1&min=100&max=550')
  assert.ok(result.some(p => p.price === 100))
  assert.ok(result.some(p => p.price === 550))
  assert.ok(result.every(p => p.isInStock && p.categories.includes('sensors') && p.price >= 100 && p.price <= 550))
  assert.equal(search('max=0').length, 0)
  assert.equal(search('stock=1&q=turbidity').length, 0)
})
test('four sorts leave source order intact', () => {
  const before = products.slice()
  for (const field of ['name','price']) {
    for (const direction of ['asc','desc']) {
      const rows = search('sort=' + field + '-' + direction)
      for (let i=1; i<rows.length; i++) {
        const [a,b] = [rows[i-1][field], rows[i][field]]
        const delta = field === 'price' ? a-b : a.localeCompare(b,'en-IN',{ numeric:true, sensitivity:'base' })
        assert.ok(direction === 'asc' ? delta <= 0 : delta >= 0)
      }
    }
  }
  assert.deepEqual(products, before)
})
test('malformed query parameters fall back safely', () => {
  assert.deepEqual(search('category=nope&max=oops&sort=constructor&min=-1'), products)
  assert.equal(maxPrice,2700)
  assert.deepEqual(search('min=500&max=50'), search('min=50&max=500'))
})
test('verified contact details', () => {
  assert.equal(siteInfo.email, 'hashanprojects@gmail.com')
  assert.equal(siteInfo.phoneHref, 'tel:+919942431062')
  assert.match(siteInfo.address, /Rajapalayam - 626 117/)
})

test('sortWithUnavailableLast moves out-of-stock and stock-unavailable products to the end', () => {
  const sample = [
    { slug: 'oos', price: 50, isInStock: false, stockQty: 0, liveStatus: 'live', liveStockVerified: true },
    { slug: 'unverified', price: 30, isInStock: true, liveStatus: 'live', liveStockVerified: false },
    { slug: 'avail-expensive', price: 500, isInStock: true, stockQty: 12, liveStatus: 'live', liveStockVerified: true },
    { slug: 'offline', price: 20, isInStock: true, liveStatus: 'unavailable', liveStockVerified: false },
    { slug: 'avail-cheap', price: 100, isInStock: true, stockQty: 4, liveStatus: 'live', liveStockVerified: true },
  ]

  const defaultOrder = sortWithUnavailableLast(sample)
  assert.deepEqual(
    defaultOrder.map((p) => p.slug),
    ['avail-expensive', 'avail-cheap', 'oos', 'unverified', 'offline']
  )

  const priceAscOrder = sortWithUnavailableLast(sample, getSortComparator('price-asc'))
  assert.deepEqual(
    priceAscOrder.map((p) => p.slug),
    ['avail-cheap', 'avail-expensive', 'offline', 'unverified', 'oos']
  )
})

test('live MongoDB-only products can be added to cart, wishlist, comparison, and restored', () => {
  const liveOnlyProduct = {
    slug: 'live-only-18650-cell',
    name: 'Live Only 18650 Li-Ion Cell',
    price: 180,
    formattedPrice: '₹180',
    isInStock: true,
    stockQty: 14,
  }

  let state = update(empty, { type: 'add', slug: liveOnlyProduct.slug, quantity: 2, product: liveOnlyProduct })
  assert.equal(state.cart[liveOnlyProduct.slug], 2)

  state = update(state, { type: 'wishlist', slug: liveOnlyProduct.slug, product: liveOnlyProduct })
  assert.deepEqual(state.wishlist, [liveOnlyProduct.slug])

  state = update(state, { type: 'comparison', slug: liveOnlyProduct.slug, product: liveOnlyProduct })
  assert.deepEqual(state.comparison, [liveOnlyProduct.slug])

  const restored = restore(JSON.stringify(state))
  assert.equal(restored.cart[liveOnlyProduct.slug], 2)
  assert.deepEqual(restored.wishlist, [liveOnlyProduct.slug])
  assert.deepEqual(restored.comparison, [liveOnlyProduct.slug])
})
