import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteProjectCategory,
  getProjectCategoryCatalog,
  listProjectCategories,
  updateProductProjectAssignment,
  upsertProjectCategory,
} from '../server/projectCategories.mjs';
import { getStockBadgeInfo, mergeLiveProduct } from '../src/services/liveCatalog.js';

function createCategoriesMemoryDb(seedProducts = []) {
  const store = new Map([
    ['project_categories', []],
    ['products', seedProducts.map((p, idx) => ({ _id: `p-${idx}`, ...p }))],
    ['projects', []],
  ]);

  function matches(doc, filter = {}) {
    for (const [k, v] of Object.entries(filter)) {
      if (k === 'projectAssignments.categorySlug') {
        const arr = doc.projectAssignments || [];
        if (!arr.some((a) => a.categorySlug === v)) return false;
        continue;
      }
      if (v && typeof v === 'object' && '$ne' in v) {
        if (doc[k] === v.$ne) return false;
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
        async updateOne(filter, update, opts = {}) {
          const idx = rows.findIndex((r) => matches(r, filter));
          if (idx === -1) {
            if (opts.upsert) {
              const doc = { _id: `${name}-${rows.length + 1}`, ...filter, ...(update.$set || {}), ...(update.$setOnInsert || {}) };
              rows.push(doc);
              return { matchedCount: 0, upsertedCount: 1 };
            }
            return { matchedCount: 0 };
          }
          if (update.$set) Object.assign(rows[idx], update.$set);
          return { matchedCount: 1 };
        },
        async updateMany(filter, update) {
          for (const r of rows) {
            if (matches(r, filter) && update.$pull?.projectAssignments?.categorySlug) {
              r.projectAssignments = (r.projectAssignments || []).filter(
                (a) => a.categorySlug !== update.$pull.projectAssignments.categorySlug
              );
            }
          }
          return { ok: 1 };
        },
        async deleteOne(filter) {
          const next = rows.filter((r) => !matches(r, filter));
          store.set(name, next);
          return { deletedCount: rows.length - next.length };
        },
      };
    },
  };
}

test('Shop by Project: create categories, hide/show visibility, assign product to multiple categories without duplicating product, and safe delete', async () => {
  const db = createCategoriesMemoryDb([
    { slug: 'mpu6050', name: 'MPU6050 IMU', price: 180, stockQty: 14, isInStock: true, publishStatus: 'published' },
    { slug: 'hidden-item', name: 'Draft Item', price: 99, stockQty: 5, isInStock: true, publishStatus: 'pending_review' },
  ]);

  await upsertProjectCategory(db, {
    name: 'Drone Projects',
    slug: 'drone-projects',
    description: 'Multirotor parts',
    visible: true,
    subcategories: [{ name: 'Sensors and GPS modules' }, { name: 'Flight controllers' }],
  });
  await upsertProjectCategory(db, {
    name: 'Robotics Projects',
    slug: 'robotics-projects',
    visible: false,
    subcategories: [{ name: 'Sensors' }],
  });

  const publicCats = await listProjectCategories(db, { includeHidden: false });
  assert.equal(publicCats.length, 1);
  assert.equal(publicCats[0].slug, 'drone-projects');

  const allCats = await listProjectCategories(db, { includeHidden: true });
  assert.equal(allCats.length, 2);

  // Assign mpu6050 to both categories without duplicating product
  await updateProductProjectAssignment(db, {
    productSlug: 'mpu6050',
    categorySlug: 'drone-projects',
    subcategorySlug: 'sensors-and-gps-modules',
    action: 'assign',
  });
  await updateProductProjectAssignment(db, {
    productSlug: 'mpu6050',
    categorySlug: 'robotics-projects',
    subcategorySlug: 'sensors',
    action: 'assign',
  });
  await updateProductProjectAssignment(db, {
    productSlug: 'hidden-item',
    categorySlug: 'drone-projects',
    subcategorySlug: 'flight-controllers',
    action: 'assign',
  });

  const catalog = await getProjectCategoryCatalog(db, 'drone-projects');
  assert.equal(catalog.products.length, 1); // pending_review excluded
  assert.equal(catalog.products[0].slug, 'mpu6050');
  assert.equal(catalog.products[0].projectAssignments.length, 2);
  assert.equal((await db.collection('products').find({}).toArray()).length, 2);

  // Delete category -> assignments cleaned up, product preserved
  await deleteProjectCategory(db, 'drone-projects');
  const prod = await db.collection('products').findOne({ slug: 'mpu6050' });
  assert.ok(prod);
  assert.equal(prod.projectAssignments.length, 1);
});

test('Live stock display shows Stock unavailable when API is offline or unverified', () => {
  const base = { slug: 'uno', name: 'Arduino Uno', isInStock: true, price: 550 };

  const unavailable = mergeLiveProduct(base, new Map(), 'unavailable');
  assert.equal(getStockBadgeInfo(unavailable).label, 'Stock unavailable');

  const liveMap = new Map([
    ['uno', { slug: 'uno', isInStock: true, stockQty: 9, price: 550 }],
  ]);
  const liveInStock = mergeLiveProduct(base, liveMap, 'live');
  assert.equal(getStockBadgeInfo(liveInStock).label, 'In Stock (9 left)');

  liveMap.set('uno', { slug: 'uno', isInStock: false, stockQty: 0, price: 550 });
  const liveZero = mergeLiveProduct(base, liveMap, 'live');
  assert.equal(getStockBadgeInfo(liveZero).label, 'Out of Stock (0 left)');
});
