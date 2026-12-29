export function slugifyCategory(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function sanitizeSubcategories(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const out = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    const slug = slugifyCategory(item?.slug || name);
    if (!name || !slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push({
      slug,
      name,
      description: typeof item?.description === 'string' ? item.description.trim() : '',
      sortOrder: Number.isFinite(Number(item?.sortOrder)) ? Number(item.sortOrder) : i,
    });
  }
  return out;
}

export async function listProjectCategories(db, { includeHidden = false } = {}) {
  const filter = includeHidden ? {} : { visible: { $ne: false } };
  const rows = await db
    .collection('project_categories')
    .find(filter)
    .sort({ sortOrder: 1, name: 1 })
    .limit(100)
    .toArray();
  return rows.map((r) => ({ ...r, _id: String(r._id) }));
}

export async function upsertProjectCategory(db, input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const slug = slugifyCategory(input?.slug || name);
  if (!name || !slug) {
    const err = new Error('Category name and valid slug are required.');
    err.status = 400;
    throw err;
  }

  const now = new Date();
  const doc = {
    slug,
    name,
    description: typeof input?.description === 'string' ? input.description.trim() : '',
    image: typeof input?.image === 'string' && input.image.trim() ? input.image.trim() : null,
    visible: input?.visible !== false,
    sortOrder: Number.isFinite(Number(input?.sortOrder)) ? Number(input.sortOrder) : 0,
    subcategories: sanitizeSubcategories(input?.subcategories),
    updatedAt: now,
  };

  await db.collection('project_categories').updateOne(
    { slug },
    { $set: doc, $setOnInsert: { createdAt: now } },
    { upsert: true }
  );
  return doc;
}

export async function deleteProjectCategory(db, slug) {
  const cleanSlug = slugifyCategory(slug);
  if (!cleanSlug) {
    const err = new Error('Invalid category slug.');
    err.status = 400;
    throw err;
  }
  await db.collection('project_categories').deleteOne({ slug: cleanSlug });
  // Remove assignments from products without deleting the actual products
  await db.collection('products').updateMany(
    { 'projectAssignments.categorySlug': cleanSlug },
    { $pull: { projectAssignments: { categorySlug: cleanSlug } } }
  );
  return { ok: true, slug: cleanSlug };
}

export async function updateProductProjectAssignment(
  db,
  { productSlug, categorySlug, subcategorySlug = '', action = 'assign' }
) {
  const cleanProd = String(productSlug || '').trim();
  const cleanCat = slugifyCategory(categorySlug);
  const cleanSub = subcategorySlug ? slugifyCategory(subcategorySlug) : '';
  if (!cleanProd || !cleanCat) {
    const err = new Error('productSlug and categorySlug are required.');
    err.status = 400;
    throw err;
  }

  const product = await db.collection('products').findOne({ slug: cleanProd });
  if (!product) {
    const err = new Error(`Product not found: ${cleanProd}`);
    err.status = 404;
    throw err;
  }

  const existing = Array.isArray(product.projectAssignments) ? product.projectAssignments : [];
  let next;
  if (action === 'remove') {
    next = existing.filter(
      (a) => !(a.categorySlug === cleanCat && (cleanSub ? a.subcategorySlug === cleanSub : true))
    );
  } else {
    const exists = existing.some(
      (a) => a.categorySlug === cleanCat && (a.subcategorySlug || '') === cleanSub
    );
    next = exists
      ? existing
      : [...existing, { categorySlug: cleanCat, subcategorySlug: cleanSub }];
  }

  await db.collection('products').updateOne(
    { _id: product._id },
    { $set: { projectAssignments: next, updatedAt: new Date() } }
  );
  return { ok: true, productSlug: cleanProd, projectAssignments: next };
}

export async function getProjectCategoryCatalog(db, slug) {
  const cleanSlug = slugifyCategory(slug);
  const category = await db.collection('project_categories').findOne({ slug: cleanSlug });
  if (!category || category.visible === false) return null;

  const [assignedProducts, relatedProjects] = await Promise.all([
    db
      .collection('products')
      .find({
        'projectAssignments.categorySlug': cleanSlug,
        publishStatus: { $ne: 'pending_review' },
      })
      .sort({ name: 1 })
      .limit(500)
      .toArray(),
    db
      .collection('projects')
      .find({
        verifiedByClient: true,
        projectCategories: cleanSlug,
      })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray(),
  ]);

  return {
    category: { ...category, _id: String(category._id) },
    products: assignedProducts.map((p) => ({ ...p, _id: String(p._id) })),
    projects: relatedProjects.map((pr) => ({ ...pr, _id: String(pr._id) })),
  };
}
