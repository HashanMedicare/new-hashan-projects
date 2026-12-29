import { ObjectId } from 'mongodb';

export const REQUEST_STATUSES = ['New', 'Contacted', 'Restocked', 'Closed'];
export const ACTIVE_REQUEST_STATUSES = ['New', 'Contacted', 'Restocked'];

let indexEnsured = false;

export function normalizeContact(raw) {
  const value = String(raw || '').trim();
  if (!value) return null;

  if (value.includes('@')) {
    const email = value.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    return { type: 'email', normalized: `email:${email}`, display: email };
  }

  const digits = value.replace(/\D+/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  const canonical = digits.length >= 10 ? digits.slice(-10) : digits;
  return { type: 'phone', normalized: `phone:${canonical}`, display: value };
}

export async function ensureComponentRequestIndexes(db) {
  if (indexEnsured || typeof db.collection('component_requests').createIndex !== 'function') return;
  try {
    await db.collection('component_requests').createIndex(
      { productSlug: 1, normalizedContact: 1 },
      {
        unique: true,
        partialFilterExpression: { isActive: true },
        name: 'uniq_active_request_per_product_contact',
      }
    );
    indexEnsured = true;
  } catch {
    // Ignore if already created with same spec
  }
}

export async function createGuestComponentRequest(db, input) {
  await ensureComponentRequestIndexes(db);

  const productSlug = typeof input?.productSlug === 'string' ? input.productSlug.trim() : '';
  const customerName = typeof input?.customerName === 'string' ? input.customerName.trim() : '';
  const contactInfo = normalizeContact(input?.contact);
  const quantity = Number(input?.quantity);
  const message = typeof input?.message === 'string' ? input.message.trim().slice(0, 1000) : '';

  if (!productSlug || !customerName || !contactInfo || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
    const err = new Error('Product, customer name, valid phone or email, and quantity (1–10000) are required.');
    err.status = 400;
    throw err;
  }

  const product = await db.collection('products').findOne({ slug: productSlug });
  const productName = product?.name || String(input?.productName || productSlug).trim();

  // Check for existing active request
  const existing = await db.collection('component_requests').findOne({
    productSlug,
    normalizedContact: contactInfo.normalized,
    isActive: true,
  });
  if (existing) {
    const err = new Error('You have already requested this component.');
    err.status = 409;
    err.code = 'DUPLICATE_REQUEST';
    throw err;
  }

  const now = new Date();
  const doc = {
    productSlug,
    productName,
    isSecondHand: Boolean(product?.isSecondHand),
    condition: product?.condition || null,
    customerName,
    contact: contactInfo.display,
    contactType: contactInfo.type,
    normalizedContact: contactInfo.normalized,
    quantity,
    message,
    status: 'New',
    isActive: true,
    otpVerified: false,
    verificationMode: 'best_effort_contact',
    createdAt: now,
    updatedAt: now,
  };

  try {
    const res = await db.collection('component_requests').insertOne(doc);
    return { ok: true, request: { ...doc, _id: String(res.insertedId) } };
  } catch (err) {
    if (err?.code === 11000) {
      const dup = new Error('You have already requested this component.');
      dup.status = 409;
      dup.code = 'DUPLICATE_REQUEST';
      throw dup;
    }
    throw err;
  }
}

export async function listComponentRequests(db, filters = {}) {
  const query = {};
  if (filters.status && REQUEST_STATUSES.includes(filters.status)) {
    query.status = filters.status;
  }
  const rows = await db
    .collection('component_requests')
    .find(query)
    .sort({ createdAt: -1 })
    .limit(300)
    .toArray();

  const slugs = Array.from(new Set(rows.map((r) => r.productSlug).filter(Boolean)));
  const prodRows = slugs.length
    ? await db.collection('products').find({ slug: { $in: slugs } }).toArray()
    : [];
  const prodMap = new Map(prodRows.map((p) => [p.slug, p]));

  const q = String(filters.q || '').trim().toLowerCase();
  const fromDate = filters.from ? new Date(filters.from) : null;
  const toDate = filters.to ? new Date(`${filters.to}T23:59:59.999Z`) : null;

  return rows
    .map((r) => {
      const prod = prodMap.get(r.productSlug);
      return {
        ...r,
        _id: String(r._id),
        currentStock: typeof prod?.stockQty === 'number' ? prod.stockQty : null,
        externalCode: prod?.externalCode || null,
        isInStock: typeof prod?.isInStock === 'boolean' ? prod.isInStock : null,
      };
    })
    .filter((r) => {
      if (q) {
        const hay = `${r.productName} ${r.productSlug} ${r.customerName} ${r.contact}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const created = r.createdAt ? new Date(r.createdAt) : null;
      if (fromDate && !Number.isNaN(fromDate.getTime()) && created && created < fromDate) return false;
      if (toDate && !Number.isNaN(toDate.getTime()) && created && created > toDate) return false;
      return true;
    });
}

export async function updateComponentRequestStatus(db, id, status) {
  if (!REQUEST_STATUSES.includes(status)) {
    const err = new Error('Invalid status.');
    err.status = 400;
    throw err;
  }
  const filter = ObjectId.isValid(id) ? { _id: new ObjectId(id) } : { _id: id };
  const isActive = status !== 'Closed';
  const res = await db.collection('component_requests').updateOne(
    filter,
    { $set: { status, isActive, updatedAt: new Date() } }
  );
  if (!res.matchedCount) {
    const err = new Error('Component request not found.');
    err.status = 404;
    throw err;
  }
  return { ok: true, id: String(id), status, isActive };
}
