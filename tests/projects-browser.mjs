import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 4311 } });
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    baseURL: server.resolvedUrls.local[0],
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const label = (name) => page.getByLabel(name, { exact: true });
  const button = (name) => page.getByRole('button', { name, exact: true });
  async function audit() {
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    assert.deepEqual(
      report.violations.map((v) => [v.id, v.nodes[0].html]),
      [],
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }

  // Interception only. No test listings are written to the catalogue or production bundle.
  const fixture = {
    verifiedByClient: true,
    id: 'A',
    slug: 'fixture-a',
    title: 'Fixture Alpha',
    category: 'A',
    components: ['Test part'],
    deliverables: ['Test document'],
    features: ['Test feature'],
    priceINR: 123,
  };
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  let fail = true;
  await page.route('**/projects.json', async (route) => {
    await gate;
    if (fail) return route.fulfill({ status: 503 });
    return route.fulfill({
      json: [
        fixture,
        { verifiedByClient: true, id: 'B', slug: 'fixture-b', title: 'Fixture Beta', category: 'B' },
      ],
    });
  });
  await page.setViewportSize({ width: 390, height: 810 });
  await page.goto('/projects');
  await page.getByText('Loading projects…').waitFor();
  release();
  await button('Try again').waitFor();
  fail = false;
  await button('Try again').click();
  await label('Search projects').fill('alpha');
  await page.getByRole('combobox', { name: 'Category' }).selectOption('B');
  await page.getByText('No matching projects').waitFor();
  await button('Clear search and filters').click();
  await page.getByText('2 projects', { exact: true }).waitFor();
  await page.getByRole('combobox', { name: 'Category' }).selectOption('A');
  await audit();
  await page.getByRole('link', { name: /Fixture Alpha/ }).press('Enter');
  await page.getByText('Test document').waitFor();
  const href = await page.getByRole('link', { name: 'Enquire by email' }).getAttribute('href');
  assert.match(new URL(href).searchParams.get('body'), /Fixture Alpha/);
  await audit();
  await page.goBack();
  await page.getByRole('combobox', { name: 'Category' }).selectOption('B');

  await page.getByText('Price on enquiry').waitFor();
  await page.goto('/projects/missing');
  await page.getByText('Project not found').waitFor();
  console.log('Catalogue loading, retry, filters, keyboard detail, missing data and enquiry passed');

  let mode = 'off';
  const payloads = [];
  const suggestion = { name: 'MPU 9250', role: 'Track motion', quantity: 1, productSlug: 'mpu-9250' };
  await page.route('**/api/suggestions', async (route) => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: { available: mode !== 'off' } });
    payloads.push(req.postDataJSON());
    if (mode === 'error') return route.fulfill({ status: 504 });
    if (mode === 'bad') return route.fulfill({ json: { suggestions: 'bad' } });
    if (mode === 'slow') await new Promise((resolve) => setTimeout(resolve, 450));
    return route.fulfill({
      json: {
        suggestions: [
          suggestion,
          { name: 'Test part', quantity: 1, role: 'Fixture', productSlug: null },
        ],
        assumptions: ['Test assumption'],
        questions: ['Test question'],
        reviewNote: 'Expert review needed.',
      },
    });
  });
  const fields = {
    'Project title': 'Test title',
    'Project idea': 'Log sensor motion on a display',
    'Detailed requirements': 'Refresh the screen',
    'Your name': 'Test User',
    'Email or phone': 'test@example.org',
    'Category (optional)': 'Test',
    'Budget in INR (optional)': '2500',
    'Deadline (optional)': '2099-02-01',
  };
  async function fill() {
    for (const [name, value] of Object.entries(fields)) await label(name).fill(value);
  }
  const review = button('Review enquiry');
  await page.goto('/projects/custom');
  await page.getByText(/Automatic suggestions are unavailable/).waitFor();
  await review.click();
  assert.equal((await page.locator('input:invalid').count()) > 0, true);
  await fill();
  await label('Email or phone').fill('not-valid');
  await review.click();
  await page.getByRole('alert').waitFor();
  await label('Email or phone').fill('+91 1234567890');
  await review.press('Enter');
  await page.getByText(/Nothing has been sent/).waitFor();
  await audit();
  await label('Detailed requirements').fill('A long project specification. '.repeat(58));
  await review.click();
  await page.getByText('Open blank email').waitFor();
  const download = await page.getByText('Download draft').getAttribute('href');
  assert.ok(decodeURIComponent(download).includes('A long project specification. '.repeat(57)));
  console.log('Unavailable AI, validation and email-only fallback passed');

  mode = 'error';
  await page.reload();
  await fill();
  const generate = button('Suggest components');
  await generate.click();
  await page.getByText(/Suggestions timed out/).waitFor();
  mode = 'bad';
  await generate.click();
  await page
    .getByRole('alert')
    .filter({ hasText: /unavailable/ })
    .waitFor();
  mode = 'slow';
  await generate.click();
  await button('Finding components…').waitFor();
  await label('Quantity for MPU 9250').fill('3');
  await button('Remove').last().click();
  await review.click();
  const draft = await page.getByRole('link', { name: 'Open email draft' }).getAttribute('href');
  const body = new URL(draft).searchParams.get('body');
  assert.match(body, /3 x MPU 9250/);
  assert.doesNotMatch(body, /Test part/);
  for (const value of Object.values(fields)) assert.ok(body.includes(value), value);
  for (const sent of payloads) assert.deepEqual(sent, { description: fields['Project idea'] });
  await audit();
  await label('Project idea').fill('Change the idea completely');
  assert.equal(await label('Quantity for MPU 9250').count(), 0);
  assert.equal(await page.getByRole('link', { name: 'Open email draft' }).count(), 0);
  assert.deepEqual(errors, []);
  console.log('Mock AI loading, errors, review, privacy, edits and draft invalidation passed');
} finally {
  await browser?.close();
  server.httpServer.close();
}
