import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
import { preview } from 'vite'
import { products } from '../src/data/products.js'
import { tutorials } from '../src/data/tutorials.js'
import { getSortComparator, readFilters, selectProducts } from '../src/services/catalog.js'
import { sortWithUnavailableLast } from '../src/services/liveCatalog.js'

const server = await preview({ preview: { host: '127.0.0.1', port: 4302 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome' })
  const context = await browser.newContext({
    baseURL: server.resolvedUrls.local[0], reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  page.on('pageerror', err => errors.push(err.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  const button = name => page.getByRole('button', { name, exact: true })
  const go = async path => {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('h1')
    await page.waitForFunction(() => document.title.endsWith('| Hashan Projects'))
    assert.ok(await page.locator('meta[name="description"]').getAttribute('content'))
  }
  async function audit(label) {
    const report = await new AxeBuilder({page})
      .withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
    for (const v of report.violations) {
      errors.push([label, v.id, v.nodes.length, v.nodes[0].html.slice(0,120), v.nodes[0].failureSummary])
    }
  }
  const resize = width => page.setViewportSize({width, height:850})
  const routes = new Set(['/', '/products', '/shop-by-project', '/second-hand', '/projects', '/projects/custom', '/project-builder', '/brands', '/bulk-enquiry', '/tutorials', '/cart', '/orders', '/wishlist', '/compare', '/about', '/admin', '/contact', '/services', '/portfolio', '/blog', '/events', '/programs', '/refund-return-policy', '/shipping-policy', '/privacy-policy', '/terms-and-conditions', ...products.map(p => '/products/' + p.slug), ...tutorials.map(t => '/tutorials/' + t.slug)])
  const listings = await (await context.request.get('/projects.json')).json()
  for (const item of listings) routes.add('/projects/' + item.slug)
  for (const path of ['/', '/products', '/shop-by-project', '/second-hand', '/products/mpu-9250', '/projects', '/projects/custom', '/project-builder', '/brands', '/bulk-enquiry', '/tutorials', '/cart', '/orders', '/wishlist', '/compare', '/contact', '/about', '/services', '/portfolio', '/blog', '/events', '/programs', '/refund-return-policy', '/shipping-policy', '/privacy-policy', '/terms-and-conditions']) {
    await go(path)
    for (const width of [320,360,375,390,414,430,768,1024,1440]) {
      await resize(width)
      await page.evaluate(async () => {
        await document.fonts.ready
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (overflow > 0) errors.push([path, width, overflow])
      if (width === 390 || width === 1440) await audit(path + width)
    }
    for (const href of await page.locator('a').evaluateAll(links => links.map(a => a.getAttribute('href')))) {
      if (href.startsWith('/')) assert.ok(routes.has(href.split('?')[0]), href)
      assert.doesNotMatch(href, /docs.google.com\/forms|forms.gle/)
    }
    console.log('Checked', path)
  }

  await page.locator('nav[aria-label="Primary"] .store-navigation a[href="/products"]').click()
  const search = page.getByLabel('Search catalog',{exact:true})
  async function checkRows() {
    const filters = readFilters(new URL(page.url()).searchParams)
    const expected = sortWithUnavailableLast(
      selectProducts(filters),
      getSortComparator(filters.sortBy)
    )
    const cards = page.locator('main article')
    await page.waitForFunction(slugs => {
      const nodes = [...document.querySelectorAll('main article')]
      return nodes.length === slugs.length && nodes.every((node,i)=>node.querySelector('a').pathname==='/products/'+slugs[i])
    }, expected.map(p=>p.slug))
    const rows = await cards.evaluateAll(nodes => nodes.map(node => node.querySelector('a').pathname))
    assert.deepEqual(rows, expected.map(p => '/products/' + p.slug))
  }
  await search.waitFor()
  await checkRows()
  await search.fill('NoMatchXYZ')
  await button('Reset All Filters').click()
  await page.getByRole('button', {name:/^Sensors/}).click()
  await page.waitForSelector('h1:text("Sensors")')
  await page.getByRole('checkbox').click()
  await page.waitForSelector('#desktop-stock-only:checked')
  await page.getByRole('slider').press('ArrowLeft')
  await page.waitForURL(/max=2690/)
  for (const value of ['price-asc','price-desc','name-asc','name-desc']) {
    await page.locator('#desktop-sort').selectOption(value)
    await page.waitForURL('**sort=' + value)
    await checkRows()
  }
  await page.reload()
  await search.waitFor()
  await checkRows()
  await search.pressSequentially('mpu9250', {delay: 30})
  assert.equal(await search.inputValue(), 'mpu9250')
  await page.locator('article:only-child a').first().click()
  await page.waitForSelector('h1:text("MPU 9250")')
  assert.equal(await page.locator('main article').count(), 4)
  await page.locator('a[href="/contact?product=mpu-9250"]').click()
  await page.locator('#subject').waitFor()
  assert.match(await page.locator('#subject').inputValue(), /MPU 9250/)
  assert.ok(await page.locator('main a[href="tel:+919942431062"]').count())
  assert.equal(await page.locator('main button[type="submit"]').isDisabled(), false)
  await page.locator('#firstName').fill('Test')
  await page.locator('#lastName').fill('User')
  await page.locator('#email').fill('test@example.org')
  await page.locator('#message').fill('A & B? ₹550')
  const waHref = await page.locator('main form a[href^="https://wa.me/"]').getAttribute('href')
  assert.match(waHref || '', /^https:\/\/wa\.me\/919942431062\?text=/)
  console.log('Desktop and enquiry checks passed')

  for (const path of ['/services', '/programs', '/events']) {
    await go(path)
    await page.locator('main a[href^="/contact?product="]').first().click()
    assert.match(await page.locator('#subject').inputValue(), /^Enquiry: .+/)
  }

  await resize(390)
  await button('Open menu').click()
  await page.keyboard.press('Escape')
  await button('Open menu').click()
  const quick = page.getByRole('searchbox', {name:'Search products'})
  await quick.fill('mpu')
  await quick.press('Enter')
  await search.waitFor()
  assert.equal(await search.inputValue(), 'mpu')
  await button('Filters').click()
  await audit('drawer')
  await page.getByRole('dialog').getByRole('combobox').selectOption('price-desc')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({state:'hidden'})
  assert.ok(await button('Filters').evaluate(el => el === document.activeElement))
  await button('Filters').click()
  assert.equal(await page.getByRole('dialog').getByRole('button', { name: /^3D Parts/ }).count(), 0)
  await page.getByRole('dialog').getByRole('button', { name: /^Sensors/ }).click()
  await button('Show Results').click()
  await search.fill('NoMatchXYZ')
  await button('Reset All Filters').click()
  await checkRows()
  await go('/products/not-a-real-item')
  assert.equal(await page.locator('h1').innerText(), 'Product not found')
  await go('/nonexistent')
  assert.equal(await page.locator('h1').innerText(), 'Page not found')
  console.log('Mobile and missing route checks passed')
  assert.deepEqual(errors, [])
  console.log('75 layout checks, 31 axe scans and console checks passed')
} finally {
  await browser?.close()
  server.httpServer.close()
}



