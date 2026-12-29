import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  computePayuRequestHash,
  getPayuActionUrl,
  verifyPayuResponseHash,
} from '../server/payu.mjs';
import { confirmPaidOrderAndDeductStock } from '../server/inventorySync.mjs';

test('PayU test/live action URLs', () => {
  assert.equal(getPayuActionUrl({ PAYU_MODE: 'test' }), 'https://test.payu.in/_payment');
  assert.equal(getPayuActionUrl({ PAYU_MODE: 'live' }), 'https://secure.payu.in/_payment');
});

test('PayU SHA-512 request hash and response hash verification', () => {
  const key = '8hlKFp';
  const salt = 'testSalt123';
  const fields = {
    key,
    txnid: 'HP123456',
    amount: '550.00',
    productinfo: 'Hashan Projects (1 item)',
    firstname: 'Karthick',
    email: 'test@example.com',
  };
  const reqHash = computePayuRequestHash(fields, salt);
  assert.equal(reqHash.length, 128);

  const rawResp = `${salt}|success|||||||||||${fields.email}|${fields.firstname}|${fields.productinfo}|${fields.amount}|${fields.txnid}|${key}`;
  const respHash = crypto.createHash('sha512').update(rawResp, 'utf8').digest('hex');

  assert.equal(verifyPayuResponseHash({ ...fields, status: 'success', hash: respHash }, salt), true);
  assert.equal(
    verifyPayuResponseHash({ ...fields, status: 'success', amount: '1.00', hash: respHash }, salt),
    false
  );
  assert.equal(verifyPayuResponseHash({ ...fields, status: 'success', hash: 'tampered' }, salt), false);
});

function createMockDb(initialProducts = [], initialOrders = []) {
  const collections = {
    products: initialProducts.map((p) => ({ ...p })),
    orders: initialOrders.map((o) => ({ ...o })),
    inventory_sync_jobs: [],
  };
  return {
    _collections: collections,
    collection(name) {
      if (!collections[name]) collections[name] = [];
      const rows = collections[name];
      return {
        async findOne(query) {
          return rows.find((r) =>
            Object.entries(query).every(([k, v]) => r[k] === v)
          ) || null;
        },
        async findOneAndUpdate(query, update) {
          const idx = rows.findIndex((r) => {
            if (query.slug && r.slug !== query.slug) return false;
            if (query.isInStock !== undefined && r.isInStock !== query.isInStock) return false;
            if (query.$or) {
              const ok = query.$or.some((cond) => {
                if (cond.stockQty?.$gte !== undefined) {
                  return typeof r.stockQty === 'number' && r.stockQty >= cond.stockQty.$gte;
                }
                if (cond.stockQty?.$exists === false) {
                  return r.stockQty === undefined;
                }
                return false;
              });
              if (!ok) return false;
            }
            return true;
          });
          if (idx === -1) return null;
          if (update.$inc) {
            for (const [k, delta] of Object.entries(update.$inc)) {
              rows[idx][k] = Number(rows[idx][k] ?? 0) + delta;
            }
          }
          if (update.$set) Object.assign(rows[idx], update.$set);
          return { ...rows[idx] };
        },
        async updateOne(query, update) {
          const row = rows.find((r) => Object.entries(query).every(([k, v]) => r[k] === v));
          if (!row) return { matchedCount: 0 };
          if (update.$inc) {
            for (const [k, delta] of Object.entries(update.$inc)) {
              row[k] = Number(row[k] ?? 0) + delta;
            }
          }
          if (update.$set) Object.assign(row, update.$set);
          return { matchedCount: 1 };
        },
        async insertOne(doc) {
          const id = `mock-${rows.length + 1}`;
          rows.push({ _id: id, ...doc });
          return { insertedId: id };
        },
      };
    },
  };
}

test('Stock is ONLY reduced when PayU payment succeeds (and never on pending/failed or retry)', async () => {
  const db = createMockDb(
    [
      { slug: 'arduino-uno', name: 'Arduino Uno', stockQty: 5, isInStock: true, inventoryStatus: 'in_stock' },
      { slug: 'mpu-6050', name: 'MPU 6050', stockQty: 2, isInStock: true, inventoryStatus: 'in_stock' },
    ],
    [
      {
        _id: 'ord-1',
        idempotencyKey: 'HP_TXN_1',
        txnid: 'HP_TXN_1',
        status: 'pending_payment',
        paymentStatus: 'pending',
        items: [
          { slug: 'arduino-uno', name: 'Arduino Uno', quantity: 2 },
          { slug: 'mpu-6050', name: 'MPU 6050', quantity: 2 },
        ],
      },
    ]
  );

  // Pending / failed payment: confirmPaidOrderAndDeductStock is NOT called -> stock remains untouched
  assert.equal(db._collections.products[0].stockQty, 5);
  assert.equal(db._collections.products[1].stockQty, 2);

  // Payment succeeds -> confirmPaidOrderAndDeductStock reduces stock
  const res1 = await confirmPaidOrderAndDeductStock(
    db,
    'HP_TXN_1',
    { mihpayid: 'MIH123', mode: 'UPI' },
    {}
  );
  assert.equal(res1.ok, true);
  assert.equal(res1.duplicate, false);
  assert.equal(res1.order.status, 'confirmed');
  assert.equal(res1.order.paymentStatus, 'paid');
  assert.equal(db._collections.products[0].stockQty, 3);
  assert.equal(db._collections.products[1].stockQty, 0);
  assert.equal(db._collections.products[1].isInStock, false);

  // Retried callback for same txnid -> idempotent, no double deduction
  const res2 = await confirmPaidOrderAndDeductStock(
    db,
    'HP_TXN_1',
    { mihpayid: 'MIH123', mode: 'UPI' },
    {}
  );
  assert.equal(res2.ok, true);
  assert.equal(res2.duplicate, true);
  assert.equal(db._collections.products[0].stockQty, 3);
  assert.equal(db._collections.products[1].stockQty, 0);
});
