import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  handleWebhookEvent,
  processOrderWithStockSync,
  reconcileInventory,
  retryFailedSyncJobs,
  signWebhookPayload,
  syncAllFromCentral,
  upsertSyncedProduct,
} from '../server/inventorySync.mjs';

function matchesFilter(doc, filter = {}) {
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or') {
      if (!val.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      if ('$gte' in val) {
        if (typeof doc[key] !== 'number' || doc[key] < val.$gte) return false;
        continue;
      }
      if ('$exists' in val) {
        const exists = doc[key] !== undefined;
        if (exists !== val.$exists) return false;
        continue;
      }
      if ('$in' in val) {
        if (!val.$in.includes(doc[key])) return false;
        continue;
      }
    }
    if (doc[key] !== val) return false;
  }
  return true;
}

function createMemoryDb(seedProducts = []) {
  const store = new Map([
    ['products', seedProducts.map((p, idx) => ({ _id: `seed-${idx}`, ...p }))],
    ['orders', []],
    ['inventory_sync_events', []],
    ['inventory_sync_logs', []],
    ['inventory_sync_jobs', []],
    ['inventory_audit_logs', []],
    ['inventory_discrepancies', []],
    ['inventory_settings', []],
  ]);

  let seq = 1;

  function applyUpdate(doc, update) {
    if (update.$set) Object.assign(doc, update.$set);
    if (update.$inc) {
      for (const [k, delta] of Object.entries(update.$inc)) {
        doc[k] = (typeof doc[k] === 'number' ? doc[k] : 0) + delta;
      }
    }
  }

  return {
    _store: store,
    collection(name) {
      if (!store.has(name)) store.set(name, []);
      const rows = store.get(name);
      return {
        find(filter = {}) {
          let result = rows.filter((r) => matchesFilter(r, filter));
          return {
            sort() {
              return this;
            },
            limit(n) {
              result = result.slice(0, n);
              return this;
            },
            async toArray() {
              return result.map((r) => ({ ...r }));
            },
          };
        },
        async findOne(filter = {}) {
          const found = rows.find((r) => matchesFilter(r, filter));
          return found ? { ...found } : null;
        },
        async insertOne(doc) {
          const copy = { _id: doc._id || `${name}-${seq++}`, ...doc };
          rows.push(copy);
          return { insertedId: copy._id };
        },
        async insertMany(docs) {
          for (const d of docs) {
            rows.push({ _id: d._id || `${name}-${seq++}`, ...d });
          }
          return { insertedCount: docs.length };
        },
        async updateOne(filter, update, opts = {}) {
          const idx = rows.findIndex((r) => matchesFilter(r, filter));
          if (idx === -1) {
            if (opts.upsert) {
              const created = { _id: `${name}-${seq++}`, ...filter };
              applyUpdate(created, update);
              rows.push(created);
              return { matchedCount: 0, upsertedCount: 1 };
            }
            return { matchedCount: 0, upsertedCount: 0 };
          }
          applyUpdate(rows[idx], update);
          return { matchedCount: 1, upsertedCount: 0 };
        },
        async findOneAndUpdate(filter, update) {
          const idx = rows.findIndex((r) => matchesFilter(r, filter));
          if (idx === -1) return null;
          applyUpdate(rows[idx], update);
          return { ...rows[idx] };
        },
        async deleteMany(filter = {}) {
          const kept = rows.filter((r) => !matchesFilter(r, filter));
          store.set(name, kept);
          return { deletedCount: rows.length - kept.length };
        },
        async countDocuments(filter = {}) {
          return rows.filter((r) => matchesFilter(r, filter)).length;
        },
      };
    },
  };
}

test('1 & 2 & 3 & 4. Adding/updating product in central inventory syncs stock, price, info, and Pending Review rule', async () => {
  const db = createMemoryDb();
  const created = await upsertSyncedProduct(db, {
    _id: 'inv-1',
    itemName: 'Ultrasonic Sensor HC-SR04',
    code: '8901234567890',
    category: 'sensor',
    qty: 18,
    rate: 120,
    minQty: 5,
  });

  assert.equal(created.action, 'created');
  assert.equal(created.publishStatus, 'pending_review');

  let stored = await db.collection('products').findOne({ externalCode: '8901234567890' });
  assert.equal(stored.stockQty, 18);
  assert.equal(stored.price, 120);
  assert.equal(stored.isInStock, true);
  assert.deepEqual(stored.categories, ['sensors']);

  // Update quantity, price, and description
  const updated = await upsertSyncedProduct(db, {
    _id: 'inv-1',
    itemName: 'Ultrasonic Sensor HC-SR04 Pro',
    code: '8901234567890',
    category: 'sensor',
    qty: 7,
    rate: 145,
    description: 'Updated module',
  });
  assert.equal(updated.action, 'updated');
  stored = await db.collection('products').findOne({ externalCode: '8901234567890' });
  assert.equal(stored.name, 'Ultrasonic Sensor HC-SR04 Pro');
  assert.equal(stored.stockQty, 7);
  assert.equal(stored.price, 145);
});

test('5. Webhook verifies signature, prevents duplicate events, and marks deleted/unavailable products out of stock', async () => {
  const db = createMemoryDb();
  const secret = 'test-webhook-secret';
  await upsertSyncedProduct(db, {
    _id: 'inv-2',
    itemName: 'ESP32 DevKit V1',
    code: '8900000000002',
    category: 'microcontroller',
    qty: 10,
    rate: 450,
    image: 'https://example.com/esp32.jpg',
    description: 'Wi-Fi + BLE MCU',
  });

  const payload = JSON.stringify({
    eventId: 'evt-del-1',
    eventType: 'product.deleted',
    product: { _id: 'inv-2', code: '8900000000002', itemName: 'ESP32 DevKit V1' },
  });
  const sig = signWebhookPayload(payload, secret);

  const first = await handleWebhookEvent(db, payload, sig, { INVENTORY_WEBHOOK_SECRET: secret });
  assert.equal(first.duplicate, false);
  assert.equal(first.result.action, 'unavailable');

  const stored = await db.collection('products').findOne({ externalCode: '8900000000002' });
  assert.equal(stored.isInStock, false);
  assert.equal(stored.inventoryStatus, 'unavailable');
  assert.equal(stored.stockQty, 0);

  // Replay same eventId -> idempotently ignored
  const replay = await handleWebhookEvent(db, payload, sig, { INVENTORY_WEBHOOK_SECRET: secret });
  assert.equal(replay.duplicate, true);
});

test('6 & 7. Purchase validates central stock, prevents overselling, and avoids double deduction on retry', async () => {
  const db = createMemoryDb([
    {
      id: 'uno-r3',
      slug: 'uno-r3',
      name: 'Arduino Uno R3',
      externalInventoryId: 'inv-uno',
      externalCode: '8901111111111',
      price: 550,
      stockQty: 3,
      isInStock: true,
      inventoryStatus: 'in_stock',
      categories: ['micro-controller-boards'],
    },
  ]);

  let centralQty = 3;
  let deductCalls = 0;
  const mockFetch = async (url, init = {}) => {
    if (url.includes('/products/by-code/')) {
      return new Response(JSON.stringify({ _id: 'inv-uno', code: '8901111111111', qty: centralQty, rate: 550 }), {
        status: 200,
      });
    }
    if (url.includes('/sync/deduct-stock')) {
      deductCalls += 1;
      const body = JSON.parse(init.body);
      centralQty -= body.items[0].quantity;
      return new Response(
        JSON.stringify({
          ok: true,
          updatedProducts: [
            { _id: 'inv-uno', itemName: 'Arduino Uno R3', code: '8901111111111', category: 'microcontroller', qty: centralQty, rate: 550 },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response('{}', { status: 404 });
  };

  const env = {
    INVENTORY_API_URL: 'https://inventory-api-sigma.vercel.app/api',
    INVENTORY_API_TOKEN: 'tok',
    INVENTORY_WEBHOOK_SECRET: 'sec',
  };

  // Purchase 2 units
  const order1 = await processOrderWithStockSync(
    db,
    { idempotencyKey: 'ord-100', customerName: 'Test', contact: 'test@example.com', items: [{ slug: 'uno-r3', quantity: 2 }] },
    env,
    mockFetch
  );
  assert.equal(order1.duplicate, false);
  assert.equal(centralQty, 1);
  assert.equal(deductCalls, 1);

  // Retry exact same order -> must NOT deduct again
  const retryOrder1 = await processOrderWithStockSync(
    db,
    { idempotencyKey: 'ord-100', customerName: 'Test', contact: 'test@example.com', items: [{ slug: 'uno-r3', quantity: 2 }] },
    env,
    mockFetch
  );
  assert.equal(retryOrder1.duplicate, true);
  assert.equal(centralQty, 1);
  assert.equal(deductCalls, 1);

  // Attempt to oversell (request 2 when only 1 left) -> rejected 409
  await assert.rejects(
    () =>
      processOrderWithStockSync(
        db,
        { idempotencyKey: 'ord-101', customerName: 'Test 2', contact: 't2@example.com', items: [{ slug: 'uno-r3', quantity: 2 }] },
        env,
        mockFetch
      ),
    (err) => err.status === 409
  );

  // Out-of-stock item must not be billed even when central inventory is not linked
  await db.collection('products').insertOne({
    id: 'turbidity-sensor',
    slug: 'turbidity-sensor',
    name: 'Turbidity Sensor',
    price: 750,
    stockQty: 0,
    isInStock: false,
  });
  await assert.rejects(
    () =>
      processOrderWithStockSync(
        db,
        { idempotencyKey: 'ord-oos', customerName: 'Test 3', contact: 't3@example.com', items: [{ slug: 'turbidity-sensor', quantity: 1 }] },
        {},
        mockFetch
      ),
    (err) => err.status === 409
  );
});

test('8. Failed sync jobs are queued and retried cleanly', async () => {
  const db = createMemoryDb();
  await db.collection('inventory_sync_jobs').insertOne({
    type: 'upsert_product',
    payload: {
      _id: 'inv-retry-1',
      itemName: 'SG90 Micro Servo',
      code: '8909999999991',
      category: 'motor',
      qty: 12,
      rate: 95,
    },
    status: 'pending',
    attempts: 1,
  });

  const result = await retryFailedSyncJobs(db, {}, fetch);
  assert.equal(result.retried, 1);
  assert.equal(result.succeeded, 1);
  const stored = await db.collection('products').findOne({ externalCode: '8909999999991' });
  assert.equal(stored.stockQty, 12);
});

test('9. Existing 95 catalog products map by name without duplication', async () => {
  const catalog95 = JSON.parse(readFileSync('src/data/catalog.json', 'utf8'));
  assert.equal(catalog95.length, 95);
  const db = createMemoryDb(catalog95);

  const sample = catalog95[0];
  const mockFetch = async () =>
    new Response(
      JSON.stringify([
        {
          _id: 'central-0',
          itemName: sample.name,
          code: '8905555555551',
          category: 'sensor',
          qty: 25,
          rate: sample.price,
        },
      ]),
      { status: 200 }
    );

  const summary = await syncAllFromCentral(
    db,
    { INVENTORY_API_URL: 'https://inventory-api-sigma.vercel.app/api', INVENTORY_API_TOKEN: 'tok' },
    mockFetch,
    'manual'
  );
  assert.equal(summary.createdCount, 0);
  assert.equal(summary.updatedCount, 1);
  assert.equal(await db.collection('products').countDocuments({}), 95);

  const reconcile = await reconcileInventory(
    db,
    { INVENTORY_API_URL: 'https://inventory-api-sigma.vercel.app/api', INVENTORY_API_TOKEN: 'tok' },
    mockFetch
  );
  assert.equal(reconcile.totalChecked, 95);
});
