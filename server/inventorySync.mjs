import crypto from 'node:crypto';
import { computeEffectiveProductPricing, getYearEndSale } from './salesAndUsed.mjs';
import { sendOrderConfirmationEmail } from './orderReceipts.mjs';

const CATEGORY_MAP = {
  sensor: 'sensors',
  sensors: 'sensors',
  module: 'electronic-modules-and-displays',
  modules: 'electronic-modules-and-displays',
  microcontroller: 'micro-controller-boards',
  'micro controller': 'micro-controller-boards',
  microcontrollers: 'micro-controller-boards',
  relay: 'electronic-modules-and-displays',
  battery: 'power-supplies',
  batteries: 'power-supplies',
  wire: 'electronic-modules-and-displays',
  cable: 'electronic-modules-and-displays',
  display: 'electronic-modules-and-displays',
  displays: 'electronic-modules-and-displays',
  motor: 'motors-drivers-pumps',
  motors: 'motors-drivers-pumps',
  led: 'electronic-modules-and-displays',
};

let cachedToken = null;
let cachedTokenExp = 0;

export function normalizeName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

export function slugify(value) {
  const base = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return base || `item-${Date.now()}`;
}

export function mapInventoryCategory(rawCategory) {
  const key = String(rawCategory || '').trim().toLowerCase();
  return CATEGORY_MAP[key] || 'electronic-modules-and-displays';
}

export function formatINR(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function signWebhookPayload(payloadString, secret) {
  if (!secret) return '';
  const digest = crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
  return `sha256=${digest}`;
}

export function verifyWebhookSignature(payloadString, headerSignature, secret) {
  if (!secret || !headerSignature) return false;
  const expected = signWebhookPayload(payloadString, secret);
  const actual = headerSignature.startsWith('sha256=')
    ? headerSignature
    : `sha256=${headerSignature}`;
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isInventoryConfigured(env = process.env) {
  return Boolean(env.INVENTORY_API_URL && env.INVENTORY_API_URL.trim());
}

function getInventoryHeaders(env, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (env.INVENTORY_API_ORIGIN) headers.Origin = env.INVENTORY_API_ORIGIN.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function getCentralAuthToken(env = process.env, fetchImpl = fetch) {
  if (env.INVENTORY_API_TOKEN && env.INVENTORY_API_TOKEN.trim()) {
    return env.INVENTORY_API_TOKEN.trim();
  }
  if (cachedToken && Date.now() < cachedTokenExp) return cachedToken;

  const baseUrl = (env.INVENTORY_API_URL || '').trim().replace(/\/+$/, '');
  const username = (env.INVENTORY_ADMIN_USERNAME || env.INVENTORY_ADMIN_EMAIL || '').trim();
  const password = env.INVENTORY_ADMIN_PASSWORD || '';
  if (!baseUrl || !username || !password) return null;

  const res = await fetchImpl(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: getInventoryHeaders(env),
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    throw new Error(`Central inventory auth failed (${res.status})`);
  }
  const data = await res.json();
  const token = data.token || data.accessToken || null;
  if (!token) throw new Error('Central inventory auth response missing token');
  cachedToken = token;
  cachedTokenExp = Date.now() + 50 * 60 * 1000;
  return token;
}

export async function fetchCentralProducts(env = process.env, fetchImpl = fetch) {
  const baseUrl = (env.INVENTORY_API_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) throw new Error('INVENTORY_API_URL is not configured');
  const token = await getCentralAuthToken(env, fetchImpl);
  const res = await fetchImpl(`${baseUrl}/products`, {
    method: 'GET',
    headers: getInventoryHeaders(env, token),
  });
  if (!res.ok) throw new Error(`Failed to fetch central products (${res.status})`);
  const data = await res.json();
  return Array.isArray(data) ? data : Array.isArray(data.products) ? data.products : [];
}

export async function fetchCentralProductByCode(code, env = process.env, fetchImpl = fetch) {
  const baseUrl = (env.INVENTORY_API_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl || !code) return null;
  const token = await getCentralAuthToken(env, fetchImpl);
  const res = await fetchImpl(`${baseUrl}/products/by-code/${encodeURIComponent(code)}`, {
    method: 'GET',
    headers: getInventoryHeaders(env, token),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Central product lookup failed (${res.status})`);
  const data = await res.json();
  return data?.product || data || null;
}

export async function deductCentralStock(payload, env = process.env, fetchImpl = fetch) {
  const baseUrl = (env.INVENTORY_API_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) return { ok: false, skipped: true, reason: 'INVENTORY_API_URL not configured' };
  const token = await getCentralAuthToken(env, fetchImpl);
  const bodyString = JSON.stringify(payload);
  const headers = getInventoryHeaders(env, token);
  if (env.INVENTORY_WEBHOOK_SECRET) {
    headers['x-inventory-signature'] = signWebhookPayload(bodyString, env.INVENTORY_WEBHOOK_SECRET);
  }
  const res = await fetchImpl(`${baseUrl}/sync/deduct-stock`, {
    method: 'POST',
    headers,
    body: bodyString,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Central stock deduction failed (${res.status})`);
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

async function ensureUniqueSlug(db, baseSlug) {
  let candidate = baseSlug;
  let suffix = 2;
  while (await db.collection('products').findOne({ slug: candidate }, { projection: { _id: 1 } })) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export async function upsertSyncedProduct(db, centralItem, options = {}) {
  const externalInventoryId = centralItem._id ? String(centralItem._id) : null;
  const externalCode = centralItem.code ? String(centralItem.code).trim() : null;
  const itemName = String(centralItem.itemName || centralItem.name || '').trim();
  if (!itemName) throw new Error('Central product missing itemName');

  const qty = Math.max(0, Number(centralItem.qty ?? centralItem.stockQty ?? 0) || 0);
  const rate = Number(centralItem.rate ?? centralItem.price);
  const hasValidRate = Number.isFinite(rate) && rate >= 0;
  const isAvailable = centralItem.available !== false && centralItem.status !== 'unavailable' && qty > 0;
  const categorySlug = mapInventoryCategory(centralItem.category);
  const image = centralItem.image || (Array.isArray(centralItem.images) ? centralItem.images[0] : null) || null;
  const description = typeof centralItem.description === 'string' && centralItem.description.trim()
    ? centralItem.description.trim()
    : null;

  // 1. Match by externalInventoryId or externalCode first to prevent duplicates
  let existing = null;
  if (externalInventoryId) {
    existing = await db.collection('products').findOne({ externalInventoryId });
  }
  if (!existing && externalCode) {
    existing = await db.collection('products').findOne({
      $or: [{ externalCode }, { sku: externalCode }],
    });
  }
  // 2. Match existing 95 products by normalized name if not yet linked
  if (!existing) {
    const targetNorm = normalizeName(itemName);
    const candidates = await db
      .collection('products')
      .find({}, { projection: { _id: 1, slug: 1, name: 1, image: 1, description: 1, categories: 1, stockQty: 1, publishStatus: 1, source: 1 } })
      .toArray();
    existing = candidates.find((c) => normalizeName(c.name) === targetNorm) || null;
  }

  const now = new Date();

  if (existing) {
    const prevQty = typeof existing.stockQty === 'number' ? existing.stockQty : null;
    const hasImage = Boolean(image || existing.image);
    const hasDesc = Boolean(description || existing.description);
    const publishStatus = existing.publishStatus || (hasImage && hasDesc ? 'published' : 'published');
    const categories = Array.isArray(existing.categories) && existing.categories.length
      ? existing.categories
      : [categorySlug];

    const update = {
      name: itemName,
      externalInventoryId: externalInventoryId || existing.externalInventoryId || null,
      externalCode: externalCode || existing.externalCode || null,
      sku: externalCode || existing.sku || null,
      price: hasValidRate ? rate : existing.price ?? null,
      formattedPrice: hasValidRate ? formatINR(rate) : existing.formattedPrice ?? null,
      stockQty: qty,
      minQty: Number(centralItem.minQty ?? existing.minQty ?? 0) || 0,
      batch: centralItem.batch ?? existing.batch ?? null,
      place: centralItem.place ?? existing.place ?? null,
      isInStock: isAvailable,
      inventoryStatus: isAvailable ? 'in_stock' : 'out_of_stock',
      categories,
      ...(image ? { image } : {}),
      ...(description ? { description } : {}),
      ...(centralItem.brand ? { brand: centralItem.brand } : {}),
      ...(centralItem.subCategory ? { subCategory: centralItem.subCategory } : {}),
      ...(centralItem.specs ? { specs: centralItem.specs } : {}),
      publishStatus,
      syncStatus: 'synced',
      lastSyncedAt: now,
      updatedAt: now,
    };

    await db.collection('products').updateOne({ _id: existing._id }, { $set: update });

    if (prevQty !== qty) {
      await db.collection('inventory_audit_logs').insertOne({
        source: options.source || 'sync',
        slug: existing.slug,
        externalCode: update.externalCode,
        previousQty: prevQty,
        newQty: qty,
        delta: prevQty === null ? null : qty - prevQty,
        reason: options.reason || 'Central inventory sync',
        createdAt: now,
      });
    }

    return { action: 'updated', slug: existing.slug, publishStatus };
  }

  // Brand-new product from central inventory
  const slug = await ensureUniqueSlug(db, slugify(itemName));
  const publishStatus = 'published';

  const doc = {
    id: slug,
    slug,
    name: itemName,
    externalInventoryId,
    externalCode,
    sku: externalCode,
    price: hasValidRate ? rate : null,
    formattedPrice: hasValidRate ? formatINR(rate) : null,
    stockQty: qty,
    minQty: Number(centralItem.minQty ?? 0) || 0,
    batch: centralItem.batch || null,
    place: centralItem.place || null,
    isInStock: isAvailable,
    inventoryStatus: isAvailable ? 'in_stock' : 'out_of_stock',
    categories: [categorySlug],
    image,
    description,
    brand: centralItem.brand || null,
    subCategory: centralItem.subCategory || null,
    specs: centralItem.specs || null,
    source: 'inventory-sync',
    publishStatus,
    syncStatus: 'synced',
    lastSyncedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection('products').insertOne(doc);
  await db.collection('inventory_audit_logs').insertOne({
    source: options.source || 'sync',
    slug,
    externalCode,
    previousQty: 0,
    newQty: qty,
    delta: qty,
    reason: 'New product imported from central inventory',
    createdAt: now,
  });

  return { action: 'created', slug, publishStatus };
}

export async function markSyncedProductUnavailable(db, { externalInventoryId, externalCode }, source = 'webhook') {
  const query = externalInventoryId
    ? { externalInventoryId: String(externalInventoryId) }
    : { externalCode: String(externalCode) };
  const existing = await db.collection('products').findOne(query);
  if (!existing) return { action: 'not_found' };

  const now = new Date();
  await db.collection('products').updateOne(
    { _id: existing._id },
    {
      $set: {
        isInStock: false,
        inventoryStatus: 'unavailable',
        stockQty: 0,
        lastSyncedAt: now,
        updatedAt: now,
      },
    }
  );
  await db.collection('inventory_audit_logs').insertOne({
    source,
    slug: existing.slug,
    externalCode: existing.externalCode || null,
    previousQty: existing.stockQty ?? null,
    newQty: 0,
    delta: existing.stockQty ? -existing.stockQty : 0,
    reason: 'Marked unavailable/deleted in central inventory',
    createdAt: now,
  });
  return { action: 'unavailable', slug: existing.slug };
}

export async function syncAllFromCentral(db, env = process.env, fetchImpl = fetch, source = 'manual') {
  const started = Date.now();
  try {
    const items = await fetchCentralProducts(env, fetchImpl);
    let created = 0;
    let updated = 0;
    let pendingReview = 0;
    let failed = 0;

    const productsCol = db.collection('products');
    if (typeof productsCol.bulkWrite === 'function') {
      const existingRows = await productsCol.find({}).toArray();
      const byExtId = new Map();
      const byCode = new Map();
      const byNorm = new Map();
      const usedSlugs = new Set();

      for (const r of existingRows) {
        if (r.slug) usedSlugs.add(r.slug);
        if (r.isSecondHand) continue; // Keep second-hand stock and listings separate from new central inventory
        if (r.externalInventoryId) byExtId.set(String(r.externalInventoryId), r);
        if (r.externalCode) byCode.set(String(r.externalCode), r);
        if (r.sku) byCode.set(String(r.sku), r);
        if (r.name) byNorm.set(normalizeName(r.name), r);
      }

      const ops = [];
      const auditLogs = [];
      const now = new Date();

      for (const centralItem of items) {
        try {
          const externalInventoryId = centralItem._id ? String(centralItem._id) : null;
          const externalCode = centralItem.code ? String(centralItem.code).trim() : null;
          const itemName = String(centralItem.itemName || centralItem.name || '').trim();
          if (!itemName) throw new Error('Central product missing itemName');

          const qty = Math.max(0, Number(centralItem.qty ?? centralItem.stockQty ?? 0) || 0);
          const rate = Number(centralItem.rate ?? centralItem.price);
          const hasValidRate = Number.isFinite(rate) && rate >= 0;
          const isAvailable =
            centralItem.available !== false && centralItem.status !== 'unavailable' && qty > 0;
          const categorySlug = mapInventoryCategory(centralItem.category);
          const image =
            centralItem.image || (Array.isArray(centralItem.images) ? centralItem.images[0] : null) || null;
          const description =
            typeof centralItem.description === 'string' && centralItem.description.trim()
              ? centralItem.description.trim()
              : null;

          const existing =
            (externalInventoryId && byExtId.get(externalInventoryId)) ||
            (externalCode && byCode.get(externalCode)) ||
            byNorm.get(normalizeName(itemName)) ||
            null;

          if (existing) {
            const prevQty = typeof existing.stockQty === 'number' ? existing.stockQty : null;
            const publishStatus = existing.publishStatus || 'published';
            const categories =
              Array.isArray(existing.categories) && existing.categories.length
                ? existing.categories
                : [categorySlug];

            ops.push({
              updateOne: {
                filter: { _id: existing._id },
                update: {
                  $set: {
                    name: itemName,
                    externalInventoryId: externalInventoryId || existing.externalInventoryId || null,
                    externalCode: externalCode || existing.externalCode || null,
                    sku: externalCode || existing.sku || null,
                    price: hasValidRate ? rate : existing.price ?? null,
                    formattedPrice: hasValidRate ? formatINR(rate) : existing.formattedPrice ?? null,
                    stockQty: qty,
                    minQty: Number(centralItem.minQty ?? existing.minQty ?? 0) || 0,
                    batch: centralItem.batch ?? existing.batch ?? null,
                    place: centralItem.place ?? existing.place ?? null,
                    isInStock: isAvailable,
                    inventoryStatus: isAvailable ? 'in_stock' : 'out_of_stock',
                    categories,
                    ...(image ? { image } : {}),
                    ...(description ? { description } : {}),
                    ...(centralItem.brand ? { brand: centralItem.brand } : {}),
                    ...(centralItem.subCategory ? { subCategory: centralItem.subCategory } : {}),
                    ...(centralItem.specs ? { specs: centralItem.specs } : {}),
                    publishStatus,
                    syncStatus: 'synced',
                    lastSyncedAt: now,
                    updatedAt: now,
                  },
                },
              },
            });
            updated += 1;
            if (publishStatus === 'pending_review') pendingReview += 1;
            if (prevQty !== qty) {
              auditLogs.push({
                source,
                slug: existing.slug,
                externalCode: externalCode || existing.externalCode || null,
                previousQty: prevQty,
                newQty: qty,
                delta: prevQty === null ? null : qty - prevQty,
                reason: `Full sync (${source})`,
                createdAt: now,
              });
            }
          } else {
            const baseSlug = slugify(itemName);
            let slug = baseSlug;
            let suffix = 2;
            while (usedSlugs.has(slug)) {
              slug = `${baseSlug}-${suffix}`;
              suffix += 1;
            }
            usedSlugs.add(slug);

            const publishStatus = 'published';
            const doc = {
              id: slug,
              slug,
              name: itemName,
              externalInventoryId,
              externalCode,
              sku: externalCode,
              price: hasValidRate ? rate : null,
              formattedPrice: hasValidRate ? formatINR(rate) : null,
              stockQty: qty,
              minQty: Number(centralItem.minQty ?? 0) || 0,
              batch: centralItem.batch || null,
              place: centralItem.place || null,
              isInStock: isAvailable,
              inventoryStatus: isAvailable ? 'in_stock' : 'out_of_stock',
              categories: [categorySlug],
              image,
              description,
              brand: centralItem.brand || null,
              subCategory: centralItem.subCategory || null,
              specs: centralItem.specs || null,
              source: 'inventory-sync',
              publishStatus,
              syncStatus: 'synced',
              lastSyncedAt: now,
              createdAt: now,
              updatedAt: now,
            };
            byNorm.set(normalizeName(itemName), doc);
            ops.push({ insertOne: { document: doc } });
            created += 1;
            if (publishStatus === 'pending_review') pendingReview += 1;
            auditLogs.push({
              source,
              slug,
              externalCode,
              previousQty: 0,
              newQty: qty,
              delta: qty,
              reason: 'New product imported from central inventory',
              createdAt: now,
            });
          }
        } catch (err) {
          failed += 1;
          await db.collection('inventory_sync_jobs').insertOne({
            type: 'upsert_product',
            payload: centralItem,
            status: 'pending',
            attempts: 1,
            lastError: err.message,
            nextRetryAt: new Date(Date.now() + 60_000),
            createdAt: now,
          });
        }
      }

      if (ops.length) await productsCol.bulkWrite(ops, { ordered: false });
      if (auditLogs.length) await db.collection('inventory_audit_logs').insertMany(auditLogs);
    } else {
      for (const item of items) {
        try {
          const res = await upsertSyncedProduct(db, item, { source, reason: `Full sync (${source})` });
          if (res.action === 'created') created += 1;
          else updated += 1;
          if (res.publishStatus === 'pending_review') pendingReview += 1;
        } catch (err) {
          failed += 1;
          await db.collection('inventory_sync_jobs').insertOne({
            type: 'upsert_product',
            payload: item,
            status: 'pending',
            attempts: 1,
            lastError: err.message,
            nextRetryAt: new Date(Date.now() + 60_000),
            createdAt: new Date(),
          });
        }
      }
    }

    const log = {
      type: source,
      status: failed > 0 ? 'partial' : 'success',
      message: `Synced ${created + updated} products (${created} created, ${updated} updated, ${pendingReview} pending review).`,
      syncedCount: created + updated,
      createdCount: created,
      updatedCount: updated,
      pendingReviewCount: pendingReview,
      failedCount: failed,
      durationMs: Date.now() - started,
      createdAt: new Date(),
    };
    await db.collection('inventory_sync_logs').insertOne(log);
    return log;
  } catch (err) {
    const log = {
      type: source,
      status: 'failed',
      message: err.message || 'Central inventory sync failed.',
      syncedCount: 0,
      failedCount: 1,
      durationMs: Date.now() - started,
      createdAt: new Date(),
    };
    await db.collection('inventory_sync_logs').insertOne(log);
    throw err;
  }
}

export async function retryFailedSyncJobs(db, env = process.env, fetchImpl = fetch) {
  const pendingJobs = await db
    .collection('inventory_sync_jobs')
    .find({ status: 'pending' })
    .sort({ createdAt: 1 })
    .limit(50)
    .toArray();

  let succeeded = 0;
  let failed = 0;

  for (const job of pendingJobs) {
    try {
      if (job.type === 'upsert_product') {
        await upsertSyncedProduct(db, job.payload, { source: 'retry', reason: 'Retry failed sync job' });
      } else if (job.type === 'deduct_stock') {
        await deductCentralStock(job.payload, env, fetchImpl);
      }
      await db.collection('inventory_sync_jobs').updateOne(
        { _id: job._id },
        { $set: { status: 'completed', completedAt: new Date() } }
      );
      succeeded += 1;
    } catch (err) {
      failed += 1;
      const attempts = (job.attempts || 1) + 1;
      await db.collection('inventory_sync_jobs').updateOne(
        { _id: job._id },
        {
          $set: {
            attempts,
            status: attempts >= 5 ? 'failed' : 'pending',
            lastError: err.message,
            nextRetryAt: new Date(Date.now() + attempts * 60_000),
            updatedAt: new Date(),
          },
        }
      );
    }
  }

  await db.collection('inventory_sync_logs').insertOne({
    type: 'retry',
    status: failed > 0 ? 'partial' : 'success',
    message: `Retried ${pendingJobs.length} job(s): ${succeeded} succeeded, ${failed} failed.`,
    syncedCount: succeeded,
    failedCount: failed,
    createdAt: new Date(),
  });

  return { retried: pendingJobs.length, succeeded, failed };
}

export async function reconcileInventory(db, env = process.env, fetchImpl = fetch) {
  const centralItems = await fetchCentralProducts(env, fetchImpl);
  const centralByCode = new Map();
  const centralByNorm = new Map();
  for (const item of centralItems) {
    if (item.code) centralByCode.set(String(item.code), item);
    if (item.itemName) centralByNorm.set(normalizeName(item.itemName), item);
  }

  const localProducts = await db.collection('products').find({}).toArray();
  const discrepancies = [];

  for (const local of localProducts) {
    const match =
      (local.externalCode && centralByCode.get(String(local.externalCode))) ||
      centralByNorm.get(normalizeName(local.name));
    if (!match) continue;

    const centralQty = Math.max(0, Number(match.qty ?? 0) || 0);
    const centralPrice = Number(match.rate);
    const localQty = typeof local.stockQty === 'number' ? local.stockQty : null;

    if ((localQty !== null && localQty !== centralQty) || (Number.isFinite(centralPrice) && local.price !== centralPrice)) {
      discrepancies.push({
        slug: local.slug,
        name: local.name,
        externalCode: match.code || null,
        localQty,
        centralQty,
        localPrice: local.price,
        centralPrice,
        detectedAt: new Date(),
      });
      await upsertSyncedProduct(db, match, { source: 'reconcile', reason: 'Inventory reconciliation' });
    }
  }

  await db.collection('inventory_discrepancies').deleteMany({});
  if (discrepancies.length) {
    await db.collection('inventory_discrepancies').insertMany(discrepancies);
  }

  await db.collection('inventory_sync_logs').insertOne({
    type: 'reconcile',
    status: 'success',
    message: `Reconciliation complete: ${discrepancies.length} discrepancy(ies) resolved from central inventory.`,
    syncedCount: discrepancies.length,
    failedCount: 0,
    createdAt: new Date(),
  });

  return { totalChecked: localProducts.length, discrepanciesResolved: discrepancies.length, discrepancies };
}

export async function handleWebhookEvent(db, rawBody, signature, env = process.env) {
  if (env.INVENTORY_WEBHOOK_SECRET && !verifyWebhookSignature(rawBody, signature, env.INVENTORY_WEBHOOK_SECRET)) {
    const err = new Error('Invalid webhook signature.');
    err.status = 401;
    throw err;
  }

  const event = JSON.parse(rawBody || '{}');
  const eventId = String(event.eventId || event.id || '');
  const eventType = String(event.eventType || event.type || '');
  const product = event.product || event.data || {};

  if (!eventId || !eventType) {
    const err = new Error('eventId and eventType are required.');
    err.status = 400;
    throw err;
  }

  const duplicate = await db.collection('inventory_sync_events').findOne({ eventId });
  if (duplicate) {
    return { ok: true, duplicate: true, eventId };
  }

  await db.collection('inventory_sync_events').insertOne({
    eventId,
    eventType,
    externalCode: product.code || null,
    processedAt: new Date(),
  });

  let result;
  if (eventType === 'product.deleted' || eventType === 'product.unavailable') {
    result = await markSyncedProductUnavailable(db, {
      externalInventoryId: product._id || product.id,
      externalCode: product.code,
    });
  } else {
    result = await upsertSyncedProduct(db, product, { source: 'webhook', reason: eventType });
  }

  await db.collection('inventory_sync_logs').insertOne({
    type: 'webhook',
    status: 'success',
    message: `Processed ${eventType} (${product.itemName || product.code || eventId})`,
    syncedCount: 1,
    failedCount: 0,
    createdAt: new Date(),
  });

  return { ok: true, duplicate: false, eventId, result };
}

export async function validateOrderItems(db, items, env = process.env, fetchImpl = fetch) {
  const activeSale = await getYearEndSale(db);
  const validatedLines = [];
  for (const item of items) {
    const qtyRequested = Number(item.quantity);
    if (!item.slug || !Number.isInteger(qtyRequested) || qtyRequested < 1) {
      const err = new Error(`Invalid item quantity for ${item.slug || 'unknown'}.`);
      err.status = 400;
      throw err;
    }

    const product = await db.collection('products').findOne({ slug: item.slug });
    if (!product) {
      const err = new Error(`Product not found: ${item.slug}`);
      err.status = 404;
      throw err;
    }

    if (
      product.isInStock === false ||
      (typeof product.stockQty === 'number' && product.stockQty < qtyRequested)
    ) {
      const err = new Error(`${product.name} is out of stock and cannot be billed.`);
      err.status = 409;
      throw err;
    }

    // Validate live stock with central inventory if configured and linked (new units)
    if (!product.isSecondHand && isInventoryConfigured(env) && product.externalCode) {
      const central = await fetchCentralProductByCode(product.externalCode, env, fetchImpl);
      if (!central || Number(central.qty || 0) < qtyRequested) {
        const available = central ? Number(central.qty || 0) : 0;
        const err = new Error(`Insufficient central stock for ${product.name} (available: ${available}).`);
        err.status = 409;
        throw err;
      }
    }

    const pricing = computeEffectiveProductPricing(product, activeSale);
    validatedLines.push({
      slug: product.slug,
      name: product.name,
      isSecondHand: Boolean(product.isSecondHand),
      condition: product.condition || null,
      externalCode: product.externalCode || null,
      externalInventoryId: product.externalInventoryId || null,
      quantity: qtyRequested,
      regularPrice: Number(pricing.regularPrice ?? product.price ?? 0),
      unitPrice: Number(pricing.effectivePrice ?? product.price ?? 0),
      onSale: pricing.onSale,
    });
  }
  return validatedLines;
}

async function reserveAndDeductLines(db, idempotencyKey, validatedLines, env = process.env, fetchImpl = fetch) {
  // Atomic local reservation to prevent concurrent overselling
  const reserved = [];
  try {
    for (const line of validatedLines) {
      const res = await db.collection('products').findOneAndUpdate(
        {
          slug: line.slug,
          isInStock: true,
          $or: [
            { stockQty: { $gte: line.quantity } },
            { stockQty: { $exists: false } },
          ],
        },
        {
          $inc: { stockQty: -line.quantity },
          $set: { updatedAt: new Date() },
        },
        { returnDocument: 'after' }
      );
      if (!res) {
        const err = new Error(`Insufficient stock for ${line.name} during concurrent checkout.`);
        err.status = 409;
        throw err;
      }
      if (typeof res.stockQty === 'number' && res.stockQty <= 0) {
        await db.collection('products').updateOne(
          { slug: line.slug },
          { $set: { stockQty: 0, isInStock: false, inventoryStatus: 'out_of_stock' } }
        );
      }
      reserved.push(line);
    }
  } catch (err) {
    for (const r of reserved) {
      await db.collection('products').updateOne(
        { slug: r.slug },
        { $inc: { stockQty: r.quantity }, $set: { isInStock: true, inventoryStatus: 'in_stock' } }
      );
    }
    throw err;
  }

  // Deduct from central inventory if linked
  const centralItems = validatedLines.filter((l) => l.externalCode || l.externalInventoryId);
  if (isInventoryConfigured(env) && centralItems.length > 0) {
    try {
      const centralResp = await deductCentralStock(
        {
          idempotencyKey,
          items: centralItems.map((l) => ({
            code: l.externalCode,
            externalInventoryId: l.externalInventoryId,
            quantity: l.quantity,
          })),
        },
        env,
        fetchImpl
      );
      if (Array.isArray(centralResp.updatedProducts)) {
        for (const up of centralResp.updatedProducts) {
          await upsertSyncedProduct(db, up, { source: 'order', reason: `Order ${idempotencyKey}` });
        }
      }
    } catch (err) {
      await db.collection('inventory_sync_jobs').insertOne({
        type: 'deduct_stock',
        payload: {
          idempotencyKey,
          items: centralItems.map((l) => ({
            code: l.externalCode,
            externalInventoryId: l.externalInventoryId,
            quantity: l.quantity,
          })),
        },
        status: 'pending',
        attempts: 1,
        lastError: err.message,
        nextRetryAt: new Date(Date.now() + 30_000),
        createdAt: new Date(),
      });
    }
  }
}

export async function processOrderWithStockSync(db, orderInput, env = process.env, fetchImpl = fetch) {
  const idempotencyKey = String(orderInput.idempotencyKey || orderInput.orderId || '').trim();
  const items = Array.isArray(orderInput.items) ? orderInput.items : [];
  if (!idempotencyKey || items.length === 0) {
    const err = new Error('idempotencyKey and at least one order item are required.');
    err.status = 400;
    throw err;
  }

  const existingOrder = await db.collection('orders').findOne({ idempotencyKey });
  if (existingOrder) {
    return { ok: true, duplicate: true, order: { ...existingOrder, _id: String(existingOrder._id) } };
  }

  const validatedLines = await validateOrderItems(db, items, env, fetchImpl);
  const totalAmount = validatedLines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  if (
    orderInput.expectedTotal !== undefined &&
    Math.abs(Number(orderInput.expectedTotal) - totalAmount) >= 0.01
  ) {
    const err = new Error(
      'A sale ended or prices updated while items were in your cart. Please review the updated total.'
    );
    err.status = 409;
    err.code = 'PRICE_CHANGED';
    err.updatedTotal = totalAmount;
    throw err;
  }
  await reserveAndDeductLines(db, idempotencyKey, validatedLines, env, fetchImpl);

  const orderDoc = {
    idempotencyKey,
    customerName: String(orderInput.customerName || '').trim(),
    contact: String(orderInput.contact || '').trim(),
    items: validatedLines,
    totalAmount,
    status: 'confirmed',
    createdAt: new Date(),
  };
  const inserted = await db.collection('orders').insertOne(orderDoc);
  return { ok: true, duplicate: false, order: { ...orderDoc, _id: String(inserted.insertedId) } };
}

export async function confirmPaidOrderAndDeductStock(db, txnid, payuDetails, env = process.env, fetchImpl = fetch) {
  const order = await db.collection('orders').findOne({ idempotencyKey: txnid });
  if (!order) {
    const err = new Error(`Order not found for txnid ${txnid}`);
    err.status = 404;
    throw err;
  }
  if (order.status === 'confirmed' && order.paymentStatus === 'paid') {
    return { ok: true, duplicate: true, order: { ...order, _id: String(order._id) } };
  }

  await reserveAndDeductLines(db, txnid, order.items || [], env, fetchImpl);

  const paidAt = new Date();
  const suffix = String(txnid || '').replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || '000000';
  const invoiceNumber = order.invoiceNumber || `HP-INV-${paidAt.getFullYear()}-${suffix}`;

  await db.collection('orders').updateOne(
    { _id: order._id },
    {
      $set: {
        status: 'confirmed',
        paymentStatus: 'paid',
        fulfillmentStatus: order.fulfillmentStatus || 'processing',
        invoiceNumber,
        gateway: 'payu',
        mihpayid: payuDetails.mihpayid || null,
        paymentMode: payuDetails.mode || null,
        paidAt,
        updatedAt: paidAt,
      },
    }
  );
  const updated = await db.collection('orders').findOne({ _id: order._id });
  await sendOrderConfirmationEmail(db, updated, env, fetchImpl).catch(() => null);
  const finalOrder = await db.collection('orders').findOne({ _id: order._id });
  return { ok: true, duplicate: false, order: { ...finalOrder, _id: String(finalOrder._id) } };
}
