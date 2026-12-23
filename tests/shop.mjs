import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { AxeBuilder } from '@axe-core/playwright';
import { restore, update, empty, quote } from '../src/features/shop/store.js';
import { findParts } from '../src/features/projects/parts.js';
import { filterProjects } from '../src/features/projects/model.js';
assert.deepEqual(restore('invalid'), empty);
assert.deepEqual(restore(JSON.stringify({ cart: { bad: 4, 'mpu-9250': -1 } })), empty);
const parts = findParts('Plant watering system');
assert.ok(parts.includes('water-pump'));
const example = { field: 'Lab', applications: ['Demo'], features: [] };
assert.equal(filterProjects([example], '', '', 'Lab', 'Demo').length, 1);
assert.equal(filterProjects([example], '', '', 'Lab', 'Other').length, 0);
assert.equal(quote({ 'mpu-9250': 2 }).estimate, 1100);
assert.equal(update(empty, { type: 'add', slug: 'mpu-9250', quantity: 150 }).cart['mpu-9250'], 100);
const server = await preview({ preview: { host: '127.0.0.1', port: 4333 } });
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    baseURL: server.resolvedUrls.local[0],
    reducedMotion: 'reduce',
  });
  const p = await context.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click();
  async function check() {
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const result = await new AxeBuilder({ page: p })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    errors.push(...result.violations.map((v) => [p.url(), v.id, v.nodes[0].html.slice(0, 100)]));
  }
  await p.goto('/');
  await p.getByRole('searchbox', { name: 'Search products' }).fill('mpu9250');
  await p.locator('header a[href="/products/mpu-9250"]').click();
  await click('Wishlist MPU 9250');
  await click('Compare MPU 9250');
  await click('Add to enquiry cart: MPU 9250');
  await p.goto('/wishlist');
  await p.locator('article').waitFor();
  await check();
  await p.goto('/compare');
  await p.locator('main select').selectOption('mpu-6050');
  await p.locator('main select').selectOption('rain-drop-sensor');
  await p.locator('tbody tr:first-child td:nth-child(4)').waitFor();
  await p.setViewportSize({ width: 360, height: 800 });
  await check();
  await click('Add to enquiry cart: MPU 6050');
  await p.goto('/cart');
  await click('Increase MPU 9250');
  await p.reload();
  await p.getByText('₹1,400.00', { exact: true }).waitFor();
  await p.locator('textarea').fill('Please confirm A & B');
  const link = await p.getByText('Open quote email').getAttribute('href');
  const body = new URL(link).searchParams.get('body');
  for (const term of ['2 x MPU 9250', '1 x MPU 6050', 'A & B']) assert.ok(body.includes(term));
  await check();
  await p.getByText('Use parts in a custom project').click();
  await p.getByLabel('Quantity for MPU 9250').waitFor();
  assert.equal(await p.getByLabel('Quantity for MPU 9250').inputValue(), '2');
  await p.getByLabel('Project idea', { exact: true }).fill('Plant watering system');
  await click('+ WATER PUMP');
  await p.getByLabel('Quantity for WATER PUMP').waitFor();
  await check();
  await p.goto('/cart');
  await click('Remove MPU 6050');
  await click('Remove MPU 9250');
  await p.getByText('Find components', { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Shop and builder flows passed, including four populated axe checks');
} finally {
  await browser?.close();
  server.httpServer.close();
}
