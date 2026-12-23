import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createSuggestions } from '../server/suggestions.mjs';
import { validateResult } from '../server/provider.mjs';
import { published, filterProjects, itemRef } from '../src/features/projects/model.js';
import { draft } from '../src/features/projects/request.js';

const config = {
  AI_API_KEY: 'test-only',
  AI_MODEL: 'test',
  AI_ENDPOINT: 'https://example.invalid/mock',
};
const body = { description: 'Read a motion sensor and log its output' };
const valid = {
  suggestions: [
    { name: 'mpu 9250', quantity: 1, role: 'Sense motion', productSlug: 'wrong', price: 0 },
    { name: 'Unlisted test part', quantity: 2, role: 'Connect a module', productSlug: 'mpu-9250' },
  ],
  questions: ['What power supply?'],
  assumptions: ['Indoor use'],
};
async function api(t, env = config, options = {}) {
  const server = createServer(createSuggestions(env, options));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/api/suggestions';
  return {
    get: () => fetch(url),
    post: (data = body, headers = {}) =>
      fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: typeof data === 'string' ? data : JSON.stringify(data),
      }),
  };
}

test('client approval, optional fields, uniqueness, category and query', () => {
  const a = { id: '1', slug: 'alpha', title: 'Fixture A', category: 'Group A', verifiedByClient: true };
  const list = published([
    a,
    { ...a, id: '2', slug: 'beta', category: 'Group B' },
    { ...a, verifiedByClient: false },
  ]);
  assert.equal(list.length, 2);
  assert.equal(filterProjects(list, 'fixTURE', 'Group B')[0].slug, 'beta');
  assert.equal(filterProjects(list, 'none', '').length, 0);
  assert.throws(() => published([a, a]));
  assert.throws(() => published([{ ...a, slug: 'custom' }]));
  assert.throws(() => published([{ ...a, priceINR: -10 }]));
  assert.throws(() => published([{ ...a, images: ['//example.invalid/image'] }]));
  assert.equal(itemRef('project', a).name, a.title);
});

test('email draft validates inputs and includes reviewed quantities', () => {
  const fields = {
    title: 'Test',
    idea: body.description,
    name: 'Test',
    contact: '+91 12345 67890',
    requirements: 'Output',
    category: 'A',
    budget: '500',
    deadline: '2099-12-01',
  };
  const link = new URL(draft(fields, valid.suggestions).url);
  assert.match(link.searchParams.get('body'), /2 x Unlisted test part/);
  for (const invalid of [
    { budget: '-1' },
    { deadline: '2000-01-01' },
    { contact: 'bad' },
    { idea: ' ' },
    { name: ' ' },
    { requirements: ' ' },
  ]) {
    assert.throws(() => draft({ ...fields, ...invalid }, []));
  }
});
test('API disabled without configuration', async (t) => {
  const { get, post } = await api(t, {});
  assert.deepEqual(await (await get()).json(), { available: false });
  assert.equal((await post()).status, 503);
});
test('mock provider uses only description and exact catalogue names, drops injected IDs and prices', async (t) => {
  let outgoing;
  const { post } = await api(t, config, {
    transport: async (_, opts) => {
      outgoing = JSON.parse(opts.body);
      return Response.json({ choices: [{ message: { content: JSON.stringify(valid) } }] });
    },
  });
  const response = await post();
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(outgoing.messages[1].content, body.description);
  assert.deepEqual(
    data.suggestions.map((s) => s.productSlug),
    ['mpu-9250', null],
  );
  assert.equal(data.suggestions[0].price, undefined);
  assert.match(data.reviewNote, /expert/);
});
test('unsafe or malformed provider fields are rejected', () => {
  for (const changes of [
    { name: '' },
    { quantity: -1 },
    { quantity: 1.5 },
    { quantity: 101 },
    { role: '₹1' },
    { role: 'x'.repeat(241) },
  ]) {
    assert.throws(() =>
      validateResult({ ...valid, suggestions: [{ ...valid.suggestions[0], ...changes }] }),
    );
  }
  assert.throws(() => validateResult({ ...valid, assumptions: 'unknown' }));
  assert.throws(() => validateResult({ ...valid, suggestions: Array(13).fill(valid.suggestions[0]) }));
});
test('bad input, extra properties, origin, media and byte limits', async (t) => {
  const { post } = await api(t, config, {
    transport: () => {
      throw Error('unexpected call');
    },
  });
  assert.equal((await post(body, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await post('bad')).status, 400);
  assert.equal((await post({ description: 'x' })).status, 400);
  assert.equal((await post({ ...body, email: 'private' })).status, 400);
  assert.equal((await post({ description: 'a'.repeat(1801) })).status, 400);
  assert.equal((await post('a'.repeat(8200))).status, 413);
  assert.equal((await post(body, { 'content-type': 'text/plain' })).status, 415);
});
test('upstream error, malformed and oversized responses do not leak internals', async (t) => {
  const replies = [
    new Response('secret', { status: 500 }),
    new Response('bad'),
    new Response('a'.repeat(66000)),
  ];
  const { post } = await api(t, config, { transport: async () => replies.shift() });
  for (let i = 0; i < 3; i++) {
    const response = await post();
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /secret|test-only/);
  }
});
test('timeout returns 504', async (t) => {
  const { post } = await api(t, config, {
    timeout: 20,
    transport: (_, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', reject)),
  });
  assert.equal((await post()).status, 504);
});
test('per-client limit and reset', async (t) => {
  let clock = 0;
  const { post } = await api(t, config, { now: () => clock });
  for (let i = 0; i < 6; i++) assert.equal((await post({})).status, 400);
  assert.equal((await post({})).status, 429);
  clock = 61000;
  assert.equal((await post({})).status, 400);
});
