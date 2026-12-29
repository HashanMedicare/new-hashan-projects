import { ObjectId } from 'mongodb';
import { getDb, isMongoConfigured } from './db.mjs';

const VALID_STATUSES = ['New', 'Reviewing', 'Quoted', 'Accepted', 'Rejected', 'Completed'];

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

function readJsonBody(req, limitBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

export function createApiMiddleware(env = process.env) {
  return async (req, res, next) => {
    const urlPath = (req.url || '').split('?')[0];

    if (urlPath === '/api/health' && req.method === 'GET') {
      const configured = isMongoConfigured(env);
      let connected = false;
      if (configured) {
        try {
          const db = await getDb(env);
          if (db) {
            await db.command({ ping: 1 });
            connected = true;
          }
        } catch {
          connected = false;
        }
      }
      return sendJson(res, 200, {
        ok: true,
        mongoConfigured: configured,
        mongoConnected: connected,
        dbName: (env.MONGODB_DB || 'hashan_projects').trim(),
      });
    }

    // MongoDB Products (Components)
    if (urlPath === '/api/products' && req.method === 'GET') {
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, products: [] });
        const rows = await db
          .collection('products')
          .find({})
          .sort({ createdAt: -1, name: 1 })
          .limit(200)
          .toArray();
        return sendJson(res, 200, {
          configured: true,
          products: rows.map((r) => ({ ...r, _id: String(r._id) })),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load products from MongoDB.' });
      }
    }

    if (urlPath === '/api/products' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
        if (!name || !slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
          return sendJson(res, 400, { error: 'Valid component name and slug are required.' });
        }
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });

        const doc = {
          id: slug,
          name,
          slug,
          price: typeof body.price === 'number' && Number.isFinite(body.price) ? body.price : null,
          formattedPrice: typeof body.formattedPrice === 'string' ? body.formattedPrice : null,
          isInStock: Boolean(body.isInStock),
          inventoryStatus: body.isInStock ? 'in_stock' : 'out_of_stock',
          categories: Array.isArray(body.categories) ? body.categories.filter((c) => typeof c === 'string') : [],
          image: typeof body.image === 'string' && body.image.trim() ? body.image.trim() : null,
          description: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null,
          specs: null,
          source: 'admin',
          createdAt: new Date(),
        };
        await db.collection('products').updateOne({ slug }, { $set: doc }, { upsert: true });
        return sendJson(res, 201, { ok: true, product: doc });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Failed to save component.' });
      }
    }

    if (urlPath.startsWith('/api/products/') && req.method === 'DELETE') {
      try {
        const slug = decodeURIComponent(urlPath.slice('/api/products/'.length));
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        await db.collection('products').deleteOne({ slug });
        return sendJson(res, 200, { ok: true });
      } catch {
        return sendJson(res, 500, { error: 'Failed to delete component.' });
      }
    }

    // MongoDB Ready-Made Projects
    if (urlPath === '/api/projects' && req.method === 'GET') {
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, projects: [] });
        const rows = await db
          .collection('projects')
          .find({ verifiedByClient: true })
          .sort({ createdAt: -1 })
          .limit(100)
          .toArray();
        return sendJson(res, 200, {
          configured: true,
          projects: rows.map((r) => ({ ...r, _id: String(r._id) })),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load projects from MongoDB.' });
      }
    }

    if (urlPath === '/api/projects' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
        if (!title || !slug || slug === 'custom' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
          return sendJson(res, 400, { error: 'Valid project title and slug are required.' });
        }
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });

        const doc = {
          id: slug,
          slug,
          title,
          category: typeof body.category === 'string' && body.category.trim() ? body.category.trim() : null,
          description: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null,
          priceINR: typeof body.priceINR === 'number' && Number.isFinite(body.priceINR) ? body.priceINR : null,
          availability: typeof body.availability === 'string' && body.availability.trim() ? body.availability.trim() : null,
          images: Array.isArray(body.images) ? body.images.filter((i) => typeof i === 'string') : [],
          objectives: Array.isArray(body.objectives) ? body.objectives : [],
          features: Array.isArray(body.features) ? body.features : [],
          applications: Array.isArray(body.applications) ? body.applications : [],
          components: Array.isArray(body.components) ? body.components : [],
          deliverables: Array.isArray(body.deliverables) ? body.deliverables : [],
          verifiedByClient: true,
          createdAt: new Date(),
        };
        await db.collection('projects').updateOne({ slug }, { $set: doc }, { upsert: true });
        return sendJson(res, 201, { ok: true, project: doc });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Failed to save project.' });
      }
    }

    if (urlPath.startsWith('/api/projects/') && req.method === 'DELETE') {
      try {
        const slug = decodeURIComponent(urlPath.slice('/api/projects/'.length));
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        await db.collection('projects').deleteOne({ slug });
        return sendJson(res, 200, { ok: true });
      } catch {
        return sendJson(res, 500, { error: 'Failed to delete project.' });
      }
    }

    // MongoDB Bulk Enquiries
    if (urlPath === '/api/bulk-enquiries' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
        const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
        const location = typeof body.location === 'string' ? body.location.trim() : '';
        const company = typeof body.company === 'string' ? body.company.trim() : '';
        const bomText = typeof body.bomText === 'string' ? body.bomText.trim().slice(0, 6000) : '';
        const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 2000) : '';
        const items = Array.isArray(body.items)
          ? body.items
              .filter(
                (i) =>
                  i &&
                  typeof i.slug === 'string' &&
                  Number.isInteger(i.quantity) &&
                  i.quantity >= 1 &&
                  i.quantity <= 10000
              )
              .slice(0, 100)
          : [];

        if (!customerName || !contact || !location || (items.length === 0 && !bomText)) {
          return sendJson(res, 400, {
            error: 'Name, contact, delivery location, and at least one item or BOM are required.',
          });
        }

        const db = await getDb(env);
        if (!db) {
          return sendJson(res, 503, {
            error: 'MongoDB is not configured on this server yet.',
          });
        }

        const doc = {
          customerName,
          company,
          contact,
          location,
          items,
          bomText,
          notes,
          status: 'New',
          quotation: { discount: 0, shipping: 0, validityDays: 7 },
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        const result = await db.collection('bulk_enquiries').insertOne(doc);
        return sendJson(res, 201, { ok: true, id: String(result.insertedId) });
      } catch (err) {
        return sendJson(res, err.status || 500, {
          error: err.status ? err.message : 'Unable to save bulk enquiry.',
        });
      }
    }

    if (urlPath === '/api/bulk-enquiries' && req.method === 'GET') {
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, enquiries: [] });
        const rows = await db
          .collection('bulk_enquiries')
          .find({})
          .sort({ createdAt: -1 })
          .limit(50)
          .toArray();
        return sendJson(res, 200, {
          configured: true,
          enquiries: rows.map((r) => ({ ...r, id: String(r._id), _id: undefined })),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load bulk enquiries.' });
      }
    }

    if (urlPath.startsWith('/api/bulk-enquiries/') && req.method === 'PATCH') {
      try {
        const id = urlPath.slice('/api/bulk-enquiries/'.length);
        if (!ObjectId.isValid(id)) return sendJson(res, 400, { error: 'Invalid enquiry ID.' });
        const body = await readJsonBody(req);
        const update = { updatedAt: new Date() };
        if (VALID_STATUSES.includes(body.status)) update.status = body.status;
        if (body.quotation && typeof body.quotation === 'object') {
          update.quotation = {
            discount: Number(body.quotation.discount) || 0,
            shipping: Number(body.quotation.shipping) || 0,
            validityDays: Math.max(1, Number(body.quotation.validityDays) || 7),
          };
        }
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        await db.collection('bulk_enquiries').updateOne({ _id: new ObjectId(id) }, { $set: update });
        return sendJson(res, 200, { ok: true });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Failed to update enquiry.' });
      }
    }

    if (typeof next === 'function') return next();
  };
}
