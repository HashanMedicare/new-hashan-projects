import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEffectiveProductPricing,
  getSaleStatus,
  upsertSecondHandProduct,
  upsertYearEndSale,
} from '../server/salesAndUsed.mjs';
import { processOrderWithStockSync } from '../server/inventorySync.mjs';

function createMemoryDb(seedProducts = []) {
  const store = new Map([
    ['products', seedProducts.map((p, idx) => ({ _id: `p-${idx}`, ...p }))],
    ['sales_campaigns', []],
    ['orders', []],
    ['inventory_sync_jobs', []],
    ['inventory_audit_logs', []],
  ]);

  function matches(doc, filter = {}) {
    for (const [k, v] of Object.entries(filter)) {
      if (k === '$or') {
        if (!v.some((s) => matches(doc, s))) return false;
        continue;
      }
      if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
        if ('$gte' in v && (typeof doc[k] !== 'number' || doc[k] < v.$gte)) return false;
        if ('$exists' in v && (doc[k] !== undefined) !== v.$exists) return false;
        continue;
      }
      if (doc[k] !== v) return false;
    }
    return true;
  }

  return {
    collection(name) {
      if (!store.has(name)) store.set(name, []);
      const rows = store.get(name);
      return {
        find(filter = {}) {
          let res = rows.filter((r) => matches(r, filter));
          return {
            sort() { return this; },
            limit(n) { res = res.slice(0, n); return this; },
            async toArray() { return res.map((r) => ({ ...r })); },
          };
        },
        async findOne(filter = {}) {
          const found = rows.find((r) => matches(r, filter));
          return found ? { ...found } : null;
        },
        async insertOne(doc) {
          const copy = { _id: `${name}-${rows.length + 1}`, ...doc };
          rows.push(copy);
          return { insertedId: copy._id };
        },
        async updateOne(filter, update, opts = {}) {
          const idx = rows.findIndex((r) => matches(r, filter));
          if (idx === -1) {
            if (opts.upsert) {
              rows.push({ _id: `${name}-${rows.length + 1}`, ...filter, ...(update.$set || {}), ...(update.$setOnInsert || {}) });
              return { matchedCount: 0, upsertedCount: 1 };
            }
            return { matchedCount: 0 };
          }
          if (update.$set) Object.assign(rows[idx], update.$set);
          if (update.$inc) {
            for (const [k, d] of Object.entries(update.$inc)) {
              rows[idx][k] = (typeof rows[idx][k] === 'number' ? rows[idx][k] : 0) + d;
            }
          }
          return { matchedCount: 1 };
        },
        async findOneAndUpdate(filter, update) {
          const idx = rows.findIndex((r) => matches(r, filter));
          if (idx === -1) return null;
          if (update.$inc) {
            for (const [k, d] of Object.entries(update.$inc)) {
              rows[idx][k] = (typeof rows[idx][k] === 'number' ? rows[idx][k] : 0) + d;
            }
          }
          if (update.$set) Object.assign(rows[idx], update.$set);
          return { ...rows[idx] };
        },
      };
    },
  };
}

test('Second-hand listing keeps separate stock from new product', async () => {
  const db = createCategoriesAndSalesDb();
  const used = await upsertSecondHandProduct(db, {
    name: 'Arduino Uno R3 (Pre-owned)',
    condition: 'Used – Good',
    conditionNotes: 'Minor scratches, tested OK',
    testingStatus: 'Bench tested',
    warrantyTerms: '7-day testing replacement',
    price: 350,
    stockQty: 2,
    linkedProductSlug: 'arduino-uno-r3',
  });

  assert.equal(used.isSecondHand, true);
  assert.equal(used.stockQty, 2);

  // Order 1 second-hand unit -> only second-hand stock drops to 1; new stock stays 10
  await processOrderWithStockSync(db, {
    idempotencyKey: 'ord-used-1',
    customerName: 'A',
    contact: 'a@example.com',
    items: [{ slug: used.slug, quantity: 1 }],
  });

  const usedAfter = await db.collection('products').findOne({ slug: used.slug });
  const newAfter = await db.collection('products').findOne({ slug: 'arduino-uno-r3' });
  assert.equal(usedAfter.stockQty, 1);
  assert.equal(newAfter.stockQty, 10);
});

function createCategoriesAndSalesDb() {
  return createMemoryDb([
    { slug: 'arduino-uno-r3', name: 'Arduino Uno R3', price: 550, stockQty: 10, isInStock: true },
  ]);
}

test('Year-End Sale status, automatic expiry to regular price, and cart PRICE_CHANGED guard', async () => {
  const db = createCategoriesAndSalesDb();
  const now = new Date('2026-12-29T12:00:00+05:30');
  const futureStart = new Date('2026-12-30T00:00:00+05:30');
  const futureEnd = new Date('2026-12-31T23:59:59+05:30');

  // Scheduled
  const scheduled = await upsertYearEndSale(db, {
    title: 'Year-End Sale',
    enabled: true,
    startsAt: futureStart.toISOString(),
    endsAt: futureEnd.toISOString(),
    discountType: 'percentage',
    discountValue: 20,
    items: [{ slug: 'arduino-uno-r3' }],
  });
  assert.equal(getSaleStatus(scheduled, now), 'scheduled');

  // Active
  const activeStart = new Date(Date.now() - 3600_000).toISOString();
  const activeEnd = new Date(Date.now() + 3600_000).toISOString();
  const activeSale = await upsertYearEndSale(db, {
    title: 'Year-End Sale',
    enabled: true,
    startsAt: activeStart,
    endsAt: activeEnd,
    discountType: 'percentage',
    discountValue: 20,
    items: [{ slug: 'arduino-uno-r3' }],
  });
  assert.equal(activeSale.status, 'active');

  const prod = await db.collection('products').findOne({ slug: 'arduino-uno-r3' });
  const activePricing = computeEffectiveProductPricing(prod, activeSale);
  assert.equal(activePricing.onSale, true);
  assert.equal(activePricing.effectivePrice, 440);

  // Sale ends while item is in cart -> expectedTotal (440) mismatches regular price (550) -> 409 PRICE_CHANGED
  await upsertYearEndSale(db, {
    title: 'Year-End Sale',
    enabled: false,
    startsAt: activeStart,
    endsAt: activeEnd,
    discountType: 'percentage',
    discountValue: 20,
    items: [{ slug: 'arduino-uno-r3' }],
  });

  await assert.rejects(
    () =>
      processOrderWithStockSync(db, {
        idempotencyKey: 'ord-sale-ended',
        customerName: 'B',
        contact: 'b@example.com',
        expectedTotal: 440,
        items: [{ slug: 'arduino-uno-r3', quantity: 1 }],
      }),
    (err) => err.status === 409 && err.code === 'PRICE_CHANGED' && err.updatedTotal === 550
  );
});
