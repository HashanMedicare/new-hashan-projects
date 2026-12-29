import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderConfirmationEmailHtml,
  checkOrderLookupRateLimit,
  createReceiptToken,
  doesOrderMatchContact,
  resetOrderLookupRateLimit,
  sendOrderConfirmationEmail,
  serializeOrderReceipt,
  verifyReceiptToken,
} from '../server/orderReceipts.mjs';
import { confirmPaidOrderAndDeductStock } from '../server/inventorySync.mjs';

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
          return rows.find((r) => Object.entries(query).every(([k, v]) => r[k] === v)) || null;
        },
        async findOneAndUpdate(query, update) {
          const idx = rows.findIndex((r) => {
            if (query._id && r._id !== query._id) return false;
            if (query.slug && r.slug !== query.slug) return false;
            if (query.isInStock !== undefined && r.isInStock !== query.isInStock) return false;
            if (query.confirmationEmailStatus?.$nin) {
              if (query.confirmationEmailStatus.$nin.includes(r.confirmationEmailStatus)) {
                return false;
              }
            }
            if (query.$or) {
              const ok = query.$or.some((cond) => {
                if (cond.stockQty?.$gte !== undefined) {
                  return typeof r.stockQty === 'number' && r.stockQty >= cond.stockQty.$gte;
                }
                if (cond.stockQty?.$exists === false) return r.stockQty === undefined;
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

test('Receipt HMAC token generation and verification', () => {
  const env = { PAYU_MERCHANT_SALT: 'salt-secret-123' };
  const token = createReceiptToken('HP123456', env);
  assert.equal(verifyReceiptToken('HP123456', token, env), true);
  assert.equal(verifyReceiptToken('HP999999', token, env), false);
  assert.equal(verifyReceiptToken('HP123456', 'tampered', env), false);
});

test('Order lookup contact verification normalizes email and phone and blocks unauthorized access', () => {
  const order = {
    txnid: 'HP1001',
    email: 'Karthick@Example.com',
    phone: '+91 98765 43210',
    contact: '+91 98765 43210 / Karthick@Example.com',
  };

  assert.equal(doesOrderMatchContact(order, 'karthick@example.com'), true);
  assert.equal(doesOrderMatchContact(order, '9876543210'), true);
  assert.equal(doesOrderMatchContact(order, '+919876543210'), true);
  assert.equal(doesOrderMatchContact(order, 'other@example.com'), false);
  assert.equal(doesOrderMatchContact(order, '9999999999'), false);
  assert.equal(doesOrderMatchContact(order, ''), false);
});

test('Order lookup rate limiter blocks after 15 requests per window', () => {
  resetOrderLookupRateLimit();
  const now = 1_700_000_000_000;
  for (let i = 0; i < 15; i++) {
    assert.equal(checkOrderLookupRateLimit('1.2.3.4', now).allowed, true);
  }
  const blocked = checkOrderLookupRateLimit('1.2.3.4', now);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec > 0);
  // Different IP still allowed
  assert.equal(checkOrderLookupRateLimit('5.6.7.8', now).allowed, true);
});

test('Successful payment sends confirmation email once and prevents duplicates on retry; failed payment sends nothing', async () => {
  let emailCalls = 0;
  const mockFetch = async () => {
    emailCalls += 1;
    return {
      ok: true,
      status: 200,
      async json() {
        return { id: 're_email_123' };
      },
    };
  };

  const db = createMockDb(
    [{ slug: 'esp32', name: 'ESP32 DevKit', stockQty: 10, isInStock: true }],
    [
      {
        _id: 'ord-paid',
        idempotencyKey: 'HP_TXN_OK',
        txnid: 'HP_TXN_OK',
        customerName: 'Rahul <script>',
        email: 'rahul@example.com',
        phone: '9876543210',
        status: 'pending_payment',
        paymentStatus: 'pending',
        totalAmount: 900,
        items: [{ slug: 'esp32', name: 'ESP32 DevKit', quantity: 2, unitPrice: 450 }],
      },
      {
        _id: 'ord-fail',
        idempotencyKey: 'HP_TXN_FAIL',
        txnid: 'HP_TXN_FAIL',
        customerName: 'Rahul',
        email: 'rahul@example.com',
        phone: '9876543210',
        status: 'payment_failed',
        paymentStatus: 'failed',
        totalAmount: 450,
        items: [{ slug: 'esp32', name: 'ESP32 DevKit', quantity: 1, unitPrice: 450 }],
      },
    ]
  );

  // Failed order must never trigger confirmation email
  const failEmail = await sendOrderConfirmationEmail(
    db,
    db._collections.orders[1],
    { RESEND_API_KEY: 're_test_key' },
    mockFetch
  );
  assert.equal(failEmail.ok, false);
  assert.equal(failEmail.status, 'not_paid');
  assert.equal(emailCalls, 0);

  // Successful PayU callback confirms order, generates invoiceNumber, and sends email once
  const res = await confirmPaidOrderAndDeductStock(
    db,
    'HP_TXN_OK',
    { mihpayid: 'MIH777', mode: 'UPI' },
    { RESEND_API_KEY: 're_test_key', APP_BASE_URL: 'https://www.hashanprojects.in' },
    mockFetch
  );
  assert.equal(res.ok, true);
  assert.equal(res.order.status, 'confirmed');
  assert.equal(res.order.paymentStatus, 'paid');
  assert.equal(res.order.fulfillmentStatus, 'processing');
  assert.match(res.order.invoiceNumber, /^HP-INV-\d{4}-[A-Z0-9]{6}$/);
  assert.equal(res.order.confirmationEmailStatus, 'sent');
  assert.equal(res.order.confirmationEmailId, 're_email_123');
  assert.equal(emailCalls, 1);

  // Duplicate email send attempt is skipped
  const dupEmail = await sendOrderConfirmationEmail(
    db,
    db._collections.orders[0],
    { RESEND_API_KEY: 're_test_key' },
    mockFetch
  );
  assert.equal(dupEmail.skipped, true);
  assert.equal(emailCalls, 1);

  // Serialized receipt & HTML email template include itemized details and escape XSS
  const receipt = serializeOrderReceipt(res.order);
  assert.equal(receipt.items[0].lineTotal, 900);
  const html = buildOrderConfirmationEmailHtml(receipt, 'https://www.hashanprojects.in');
  assert.match(html, /HP_TXN_OK/);
  assert.match(html, /MIH777/);
  assert.match(html, /ESP32 DevKit/);
  assert.match(html, /https:\/\/www\.hashanprojects\.in\/orders\?txnid=HP_TXN_OK/);
  assert.doesNotMatch(html, /<script>/);
});
