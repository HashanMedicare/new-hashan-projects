export const VALID_CONDITIONS = ['Used – Like New', 'Used – Good', 'Used – Fair'];

function toSlug(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function formatINR(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function getSaleStatus(sale, now = new Date()) {
  if (!sale || sale.enabled === false) return 'ended';
  const start = sale.startsAt ? new Date(sale.startsAt) : null;
  const end = sale.endsAt ? new Date(sale.endsAt) : null;
  if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'ended';
  }
  const nowMs = now.getTime();
  if (nowMs < start.getTime()) return 'scheduled';
  if (nowMs > end.getTime()) return 'ended';
  return 'active';
}

export function computeEffectiveProductPricing(product, sale, now = new Date()) {
  const regularPrice =
    typeof product?.price === 'number' && Number.isFinite(product.price) ? product.price : null;
  if (regularPrice === null) {
    return { regularPrice: null, effectivePrice: null, onSale: false, discountPercent: 0, saleTitle: null };
  }

  if (!sale || getSaleStatus(sale, now) !== 'active') {
    return {
      regularPrice,
      effectivePrice: regularPrice,
      onSale: false,
      discountPercent: 0,
      saleTitle: null,
    };
  }

  const entry = Array.isArray(sale.items)
    ? sale.items.find((i) => i && i.slug === product.slug)
    : null;
  if (!entry) {
    return {
      regularPrice,
      effectivePrice: regularPrice,
      onSale: false,
      discountPercent: 0,
      saleTitle: null,
    };
  }

  const dtype = entry.discountType || sale.discountType || 'percentage';
  const dval = Number(entry.discountValue ?? sale.discountValue ?? 0);
  let effectivePrice = regularPrice;

  if (dtype === 'fixed_price' && Number.isFinite(dval) && dval >= 0 && dval < regularPrice) {
    effectivePrice = Math.round(dval * 100) / 100;
  } else if (dtype === 'percentage' && Number.isFinite(dval) && dval > 0 && dval < 100) {
    effectivePrice = Math.round(regularPrice * (1 - dval / 100) * 100) / 100;
  }

  if (effectivePrice >= regularPrice) {
    return {
      regularPrice,
      effectivePrice: regularPrice,
      onSale: false,
      discountPercent: 0,
      saleTitle: null,
    };
  }

  const discountPercent = Math.round(((regularPrice - effectivePrice) / regularPrice) * 100);
  return {
    regularPrice,
    effectivePrice,
    onSale: true,
    discountPercent,
    saleTitle: sale.title || 'Year-End Sale',
  };
}

export async function upsertSecondHandProduct(db, input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const condition = VALID_CONDITIONS.includes(input?.condition) ? input.condition : '';
  const price = Number(input?.price);
  const stockQty = Number(input?.stockQty);

  if (!name || !condition || !Number.isFinite(price) || price < 0 || !Number.isInteger(stockQty) || stockQty < 0) {
    const err = new Error('Name, valid condition, selling price, and integer stock quantity are required.');
    err.status = 400;
    throw err;
  }

  let slug = toSlug(input?.slug || `${name}-used`);
  if (!slug) slug = `used-${Date.now()}`;

  const existing = await db.collection('products').findOne({ slug });
  // Never overwrite a non-second-hand product when creating a new second-hand listing
  if (existing && !existing.isSecondHand && !input?.slug) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const images = Array.isArray(input?.images)
    ? input.images.map((u) => String(u || '').trim()).filter(Boolean)
    : typeof input?.image === 'string' && input.image.trim()
    ? [input.image.trim()]
    : [];

  const categories = Array.isArray(input?.categories)
    ? input.categories.filter((c) => typeof c === 'string' && c.trim())
    : [];

  const now = new Date();
  const doc = {
    id: slug,
    slug,
    name,
    isSecondHand: true,
    condition,
    conditionNotes: typeof input?.conditionNotes === 'string' ? input.conditionNotes.trim() : '',
    testingStatus: typeof input?.testingStatus === 'string' ? input.testingStatus.trim() : '',
    warrantyTerms: typeof input?.warrantyTerms === 'string' ? input.warrantyTerms.trim() : '',
    linkedProductSlug:
      typeof input?.linkedProductSlug === 'string' && input.linkedProductSlug.trim()
        ? input.linkedProductSlug.trim()
        : null,
    description: typeof input?.description === 'string' ? input.description.trim() : '',
    categories,
    price,
    formattedPrice: formatINR(price),
    stockQty,
    isInStock: stockQty > 0,
    inventoryStatus: stockQty > 0 ? 'in_stock' : 'out_of_stock',
    image: images[0] || null,
    images,
    source: 'second-hand',
    publishStatus: 'published',
    updatedAt: now,
  };

  await db.collection('products').updateOne(
    { slug },
    { $set: doc, $setOnInsert: { createdAt: now } },
    { upsert: true }
  );

  return doc;
}

export async function upsertYearEndSale(db, input) {
  const title = typeof input?.title === 'string' && input.title.trim() ? input.title.trim() : 'Year-End Sale';
  const startsAt = input?.startsAt ? new Date(input.startsAt) : null;
  const endsAt = input?.endsAt ? new Date(input.endsAt) : null;

  if (!startsAt || !endsAt || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    const err = new Error('Valid start and end date/time are required.');
    err.status = 400;
    throw err;
  }
  if (endsAt.getTime() <= startsAt.getTime()) {
    const err = new Error('Sale end date/time must be after start date/time.');
    err.status = 400;
    throw err;
  }

  const discountType = input?.discountType === 'fixed_price' ? 'fixed_price' : 'percentage';
  const discountValue = Number(input?.discountValue) || 0;
  const items = Array.isArray(input?.items)
    ? input.items
        .filter((i) => i && typeof i.slug === 'string' && i.slug.trim())
        .map((i) => ({
          slug: i.slug.trim(),
          discountType: i.discountType === 'fixed_price' ? 'fixed_price' : discountType,
          discountValue: Number.isFinite(Number(i.discountValue))
            ? Number(i.discountValue)
            : discountValue,
        }))
    : [];

  const now = new Date();
  const doc = {
    slug: 'year-end-sale',
    title,
    enabled: input?.enabled !== false,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    discountType,
    discountValue,
    items,
    updatedAt: now,
  };

  await db.collection('sales_campaigns').updateOne(
    { slug: 'year-end-sale' },
    { $set: doc, $setOnInsert: { createdAt: now } },
    { upsert: true }
  );

  return { ...doc, status: getSaleStatus(doc, now) };
}

export async function getYearEndSale(db, now = new Date()) {
  const sale = await db.collection('sales_campaigns').findOne({ slug: 'year-end-sale' });
  if (!sale) return null;
  return {
    ...sale,
    _id: sale._id ? String(sale._id) : undefined,
    status: getSaleStatus(sale, now),
  };
}
