import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGuestComponentRequest,
  listComponentRequests,
  normalizeContact,
  updateComponentRequestStatus,
} from '../server/componentRequests.mjs';

function createRequestsMemoryDb(seedProducts = []) {
  const store = new Map([
    ['component_requests', []],
    ['products', seedProducts.map((p, idx) => ({ _id: `p-${idx}`, ...p }))],
  ]);

  function matches(doc, filter = {}) {
    for (const [k, v] of Object.entries(filter)) {
      if (v && typeof v === 'object' && '$in' in v) {
        if (!v.$in.includes(doc[k])) return false;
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
        async createIndex() {},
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
          // Enforce partial unique index on (productSlug, normalizedContact) where isActive === true
          if (
            name === 'component_requests' &&
            doc.isActive &&
            rows.some(
              (r) =>
                r.isActive &&
                r.productSlug === doc.productSlug &&
                r.normalizedContact === doc.normalizedContact
            )
          ) {
            const err = new Error('E11000 duplicate key');
            err.code = 11000;
            throw err;
          }
          const copy = { _id: `${name}-${rows.length + 1}`, ...doc };
          rows.push(copy);
          return { insertedId: copy._id };
        },
        async updateOne(filter, update) {
          const idx = rows.findIndex((r) => matches(r, filter));
          if (idx === -1) return { matchedCount: 0 };
          if (update.$set) Object.assign(rows[idx], update.$set);
          return { matchedCount: 1 };
        },
      };
    },
  };
}

test('Contact normalization handles phone formats and email casing', () => {
  assert.equal(normalizeContact('+91 98765-43210').normalized, 'phone:9876543210');
  assert.equal(normalizeContact('09876543210').normalized, 'phone:9876543210');
  assert.equal(normalizeContact(' User@Example.COM ').normalized, 'email:user@example.com');
  assert.equal(normalizeContact('bad'), null);
});

test('One active request per customer per component, concurrent guard, close & re-request, and separate used-product identity', async () => {
  const db = createRequestsMemoryDb([
    { slug: 'esp32-devkit', name: 'ESP32 DevKit', stockQty: 0, isInStock: false },
    { slug: 'esp32-devkit-used', name: 'ESP32 DevKit (Used)', isSecondHand: true, condition: 'Used – Good', stockQty: 0, isInStock: false },
  ]);

  const created = await createGuestComponentRequest(db, {
    productSlug: 'esp32-devkit',
    customerName: 'Karthick',
    contact: '+91 98765 43210',
    quantity: 3,
    message: 'Need for lab',
  });
  assert.equal(created.ok, true);
  assert.equal(created.request.status, 'New');

  // Same phone in different format -> rejected 409
  await assert.rejects(
    () =>
      createGuestComponentRequest(db, {
        productSlug: 'esp32-devkit',
        customerName: 'Karthick',
        contact: '09876543210',
        quantity: 2,
      }),
    (err) => err.status === 409 && err.message === 'You have already requested this component.'
  );

  // Move to Contacted and Restocked -> still active, still blocked
  await updateComponentRequestStatus(db, created.request._id, 'Contacted');
  await assert.rejects(
    () =>
      createGuestComponentRequest(db, {
        productSlug: 'esp32-devkit',
        customerName: 'Karthick',
        contact: '9876543210',
        quantity: 1,
      }),
    (err) => err.status === 409
  );
  await updateComponentRequestStatus(db, created.request._id, 'Restocked');
  await assert.rejects(
    () =>
      createGuestComponentRequest(db, {
        productSlug: 'esp32-devkit',
        customerName: 'Karthick',
        contact: '9876543210',
        quantity: 1,
      }),
    (err) => err.status === 409
  );

  // Separate used-product listing has its own request identity
  const usedReq = await createGuestComponentRequest(db, {
    productSlug: 'esp32-devkit-used',
    customerName: 'Karthick',
    contact: '9876543210',
    quantity: 1,
  });
  assert.equal(usedReq.ok, true);

  // Close original request -> customer may submit a new request for esp32-devkit
  await updateComponentRequestStatus(db, created.request._id, 'Closed');
  const secondReq = await createGuestComponentRequest(db, {
    productSlug: 'esp32-devkit',
    customerName: 'Karthick',
    contact: '9876543210',
    quantity: 5,
  });
  assert.equal(secondReq.ok, true);

  const adminList = await listComponentRequests(db, { status: 'New' });
  assert.equal(adminList.length, 2);
});
