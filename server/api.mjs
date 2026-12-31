import { ObjectId } from 'mongodb';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { getDb, isMongoConfigured } from './db.mjs';
import {
  confirmPaidOrderAndDeductStock,
  handleWebhookEvent,
  isInventoryConfigured,
  processOrderWithStockSync,
  reconcileInventory,
  retryFailedSyncJobs,
  syncAllFromCentral,
  validateOrderItems,
} from './inventorySync.mjs';
import {
  computePayuRequestHash,
  getPayuActionUrl,
  getPayuMode,
  isPayuConfigured,
  verifyPayuResponseHash,
} from './payu.mjs';
import {
  deleteProjectCategory,
  getProjectCategoryCatalog,
  listProjectCategories,
  updateProductProjectAssignment,
  upsertProjectCategory,
} from './projectCategories.mjs';
import {
  computeEffectiveProductPricing,
  formatINR,
  getYearEndSale,
  upsertSecondHandProduct,
  upsertYearEndSale,
} from './salesAndUsed.mjs';
import {
  createGuestComponentRequest,
  listComponentRequests,
  updateComponentRequestStatus,
} from './componentRequests.mjs';
import {
  checkOrderLookupRateLimit,
  createReceiptToken,
  doesOrderMatchContact,
  serializeOrderReceipt,
  verifyReceiptToken,
} from './orderReceipts.mjs';
import {
  ADMIN_ROLES,
  applySecurityHeaders,
  checkRateLimit,
  createAdminSessionToken,
  getClientIp,
  hashPassword,
  isSafeImageUrl,
  recordAuditLog,
  requireAdmin,
  timingSafeEqualText,
  verifyPassword,
} from './security.mjs';

const VALID_STATUSES = ['New', 'Reviewing', 'Quoted', 'Accepted', 'Rejected', 'Completed'];

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

function readRawBody(req, limitBytes = 256 * 1024) {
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
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJsonBody(req, limitBytes = 64 * 1024) {
  const text = await readRawBody(req, limitBytes);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw Object.assign(new Error('Invalid JSON'), { status: 400 });
  }
}

const ALLOWED_ORIGINS = new Set([
  'https://new-hashan-projects.pages.dev',
  'https://hashanprojects.in',
  'https://www.hashanprojects.in',
  'https://admin.hashanprojects.in',
  'https://hashan-admin.vercel.app',
  'https://hashan-admin.pages.dev',
  'http://127.0.0.1:5173',
  'http://localhost:5173',
]);

function applyCors(req, res, env) {
  const origin = req.headers.origin;
  const extraOrigin = (env.SITE_ORIGIN || '').trim().replace(/\/$/, '');
  if (
    origin &&
    (ALLOWED_ORIGINS.has(origin) ||
      (extraOrigin && origin === extraOrigin) ||
      /^https:\/\/[a-z0-9-]+\.new-hashan-projects\.pages\.dev$/i.test(origin) ||
      /^https:\/\/[a-z0-9-]+\.hashan-admin\.pages\.dev$/i.test(origin) ||
      /^https:\/\/hashan-admin[a-z0-9-]*\.vercel\.app$/i.test(origin))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-inventory-signature, x-admin-role');
}

export function createApiMiddleware(env = process.env) {
  return async (req, res, next) => {
    const urlPath = (req.url || '').split('?')[0];

    if (urlPath === '/api/meta-page' && req.method === 'GET') {
      try {
        const parsedUrl = new URL(req.url || '/', 'http://localhost');
        const targetPath = String(parsedUrl.searchParams.get('path') || '/').trim();
        const origin = 'https://www.hashanprojects.in';
        let title = 'Hashan Projects | Electronic Components';
        let desc =
          'Discover electronic components, sensors, microcontrollers, and student project kits from Hashan Projects in Rajapalayam.';
        let image = `${origin}/maker-components.webp`;
        let canonical = `${origin}${targetPath.startsWith('/') ? targetPath : `/${targetPath}`}`;

        const prodMatch = targetPath.match(/^\/products\/([a-z0-9-]+)$/i);
        if (prodMatch) {
          const slug = prodMatch[1].toLowerCase();
          const db = await getDb(env);
          let prod = db ? await db.collection('products').findOne({ slug }) : null;
          if (!prod) {
            try {
              const rawCat = JSON.parse(
                readFileSync(path.join(process.cwd(), 'src', 'data', 'catalog.json'), 'utf8')
              );
              prod = (rawCat.products || []).find((p) => p.slug === slug) || null;
            } catch {
              prod = null;
            }
          }
          if (prod) {
            const priceText =
              typeof prod.price === 'number'
                ? `₹${prod.price.toLocaleString('en-IN')}`
                : prod.formattedPrice || '';
            title = `${prod.name}${priceText ? ` — ${priceText}` : ''} | Hashan Projects`;
            desc =
              prod.description ||
              `Buy ${prod.name}${priceText ? ` at ${priceText}` : ''} from Hashan Projects in Rajapalayam.`;
            if (prod.image) {
              image = /^https?:\/\//i.test(prod.image)
                ? prod.image
                : `${origin}${prod.image.startsWith('/') ? '' : '/'}${prod.image}`;
            }
            canonical = `${origin}/products/${prod.slug}`;
          }
        }

        const esc = (s) =>
          String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');

        let html = '';
        for (const candidate of [
          path.join(process.cwd(), 'dist', 'index.html'),
          path.join(process.cwd(), 'index.html'),
        ]) {
          try {
            html = readFileSync(candidate, 'utf8');
            break;
          } catch {
            // Try next
          }
        }
        if (!html) {
          html = `<!doctype html><html lang="en"><head><title>${esc(title)}</title></head><body></body></html>`;
        } else {
          html = html
            .replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(title)}</title>`)
            .replace(
              /<meta\s+name="description"[^>]*>/i,
              `<meta name="description" content="${esc(desc)}" />`
            )
            .replace(
              /<link\s+rel="canonical"[^>]*>/i,
              `<link rel="canonical" href="${esc(canonical)}" />`
            )
            .replace(
              /<meta\s+property="og:title"[^>]*>/i,
              `<meta property="og:title" content="${esc(title)}" />`
            )
            .replace(
              /<meta\s+property="og:description"[^>]*>/i,
              `<meta property="og:description" content="${esc(desc)}" />`
            )
            .replace(
              /<meta\s+property="og:url"[^>]*>/i,
              `<meta property="og:url" content="${esc(canonical)}" />`
            )
            .replace(
              /<meta\s+property="og:image"[^>]*>/i,
              `<meta property="og:image" content="${esc(image)}" />`
            )
            .replace(
              /<meta\s+name="twitter:title"[^>]*>/i,
              `<meta name="twitter:title" content="${esc(title)}" />`
            )
            .replace(
              /<meta\s+name="twitter:description"[^>]*>/i,
              `<meta name="twitter:description" content="${esc(desc)}" />`
            )
            .replace(
              /<meta\s+name="twitter:image"[^>]*>/i,
              `<meta name="twitter:image" content="${esc(image)}" />`
            );
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(html);
        return;
      } catch {
        res.statusCode = 500;
        res.end('Metadata render error');
        return;
      }
    }

    if (urlPath === '/sitemap.xml' && req.method === 'GET') {
      try {
        const origin = 'https://www.hashanprojects.in';
        const staticPaths = [
          '/',
          '/products',
          '/shop-by-project',
          '/second-hand',
          '/projects',
          '/projects/custom',
          '/project-builder',
          '/brands',
          '/bulk-enquiry',
          '/tutorials',
          '/services',
          '/programs',
          '/blog',
          '/portfolio',
          '/events',
          '/about',
          '/contact',
          '/refund-return-policy',
          '/shipping-policy',
          '/privacy-policy',
          '/terms-and-conditions',
        ];
        const urls = new Set(staticPaths.map((p) => `${origin}${p}`));
        const db = await getDb(env);
        if (db) {
          const [prodRows, catRows, projRows] = await Promise.all([
            db
              .collection('products')
              .find({ publishStatus: { $ne: 'pending_review' } }, { projection: { slug: 1 } })
              .limit(2000)
              .toArray(),
            db
              .collection('project_categories')
              .find({ visible: { $ne: false } }, { projection: { slug: 1 } })
              .limit(200)
              .toArray(),
            db
              .collection('projects')
              .find({ verifiedByClient: true }, { projection: { slug: 1 } })
              .limit(200)
              .toArray(),
          ]);
          for (const p of prodRows) if (p.slug) urls.add(`${origin}/products/${p.slug}`);
          for (const c of catRows) if (c.slug) urls.add(`${origin}/shop-by-project/${c.slug}`);
          for (const pr of projRows) if (pr.slug) urls.add(`${origin}/projects/${pr.slug}`);
        }

        const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const xml =
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          Array.from(urls)
            .map((u) => `  <url><loc>${esc(u)}</loc></url>`)
            .join('\n') +
          '\n</urlset>\n';
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
        res.end(xml);
        return;
      } catch {
        res.statusCode = 500;
        res.end('Failed to generate sitemap');
        return;
      }
    }

    if (urlPath.startsWith('/api/')) {
      applySecurityHeaders(res);
      applyCors(req, res, env);
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }
    }

    // Admin Authentication, Session & Audit Log Routes
    if (urlPath === '/api/admin/login' && req.method === 'POST') {
      const ip = getClientIp(req);
      const limit = checkRateLimit('admin-login', ip, 10, 15 * 60 * 1000);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
        return sendJson(res, 429, { error: 'Too many login attempts. Please try again later.' });
      }
      try {
        const body = await readJsonBody(req);
        const username = String(body.username || 'admin').trim().toLowerCase();
        const password = String(body.password || '');
        if (!password) {
          return sendJson(res, 400, { error: 'Username and password are required.' });
        }

        const db = await getDb(env);
        let authenticatedUser = null;

        if (db) {
          const userDoc = await db.collection('admin_users').findOne({ username });
          if (userDoc && userDoc.active !== false && verifyPassword(password, userDoc.passwordHash)) {
            authenticatedUser = { username: userDoc.username, role: userDoc.role || 'Super Admin' };
          }
        }

        if (!authenticatedUser) {
          const envPass = String(env.ADMIN_PASSWORD || env.ADMIN_PASSCODE || '').trim();
          const envUser = String(env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
          if (envPass && username === envUser && timingSafeEqualText(password, envPass)) {
            authenticatedUser = { username: envUser, role: 'Super Admin' };
          } else if (!envPass && !db) {
            return sendJson(res, 503, { error: 'Admin authentication is not configured.' });
          }
        }

        if (!authenticatedUser) {
          await recordAuditLog(db, {
            type: 'admin_login_failed',
            actor: username,
            ip,
            target: '/api/admin/login',
            outcome: 'denied',
          });
          return sendJson(res, 401, { error: 'Invalid admin username or password.' });
        }

        const token = createAdminSessionToken(authenticatedUser, env);
        await recordAuditLog(db, {
          type: 'admin_login_success',
          actor: authenticatedUser.username,
          role: authenticatedUser.role,
          ip,
          target: '/api/admin/login',
          outcome: 'ok',
        });
        return sendJson(res, 200, { ok: true, token, user: authenticatedUser });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Authentication failed.' });
      }
    }

    if (urlPath === '/api/admin/me' && req.method === 'GET') {
      const session = requireAdmin(req, res, env);
      if (!session) return;
      return sendJson(res, 200, { ok: true, user: session });
    }

    if (urlPath === '/api/admin/change-password' && req.method === 'POST') {
      const session = requireAdmin(req, res, env);
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const currentPassword = String(body.currentPassword || '');
        const newPassword = String(body.newPassword || '');
        if (!currentPassword || newPassword.length < 4) {
          return sendJson(res, 400, { error: 'Current password and a new password (min 4 chars) are required.' });
        }
        const userDoc = await db.collection('admin_users').findOne({ username: session.username });
        const envPass = String(env.ADMIN_PASSWORD || env.ADMIN_PASSCODE || '').trim();
        const currentValid = userDoc
          ? verifyPassword(currentPassword, userDoc.passwordHash)
          : Boolean(envPass && timingSafeEqualText(currentPassword, envPass));
        if (!currentValid) {
          return sendJson(res, 403, { error: 'Current password is incorrect.' });
        }
        const passwordHash = hashPassword(newPassword);
        await db.collection('admin_users').updateOne(
          { username: session.username },
          {
            $set: {
              username: session.username,
              role: session.role,
              passwordHash,
              active: true,
              updatedAt: new Date(),
            },
          },
          { upsert: true }
        );
        await recordAuditLog(db, {
          type: 'admin_password_changed',
          actor: session.username,
          role: session.role,
          ip: getClientIp(req),
          target: session.username,
          outcome: 'ok',
        });
        return sendJson(res, 200, { ok: true });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Password update failed.' });
      }
    }

    if (urlPath === '/api/admin/audit-logs' && req.method === 'GET') {
      const session = requireAdmin(req, res, env, 'admin:users');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, logs: [] });
        const logs = await db
          .collection('audit_logs')
          .find({})
          .sort({ createdAt: -1 })
          .limit(50)
          .toArray();
        return sendJson(res, 200, {
          configured: true,
          logs: logs.map((l) => ({ ...l, _id: String(l._id) })),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load audit logs.' });
      }
    }

    if (urlPath === '/api/admin/users' && req.method === 'GET') {
      const session = requireAdmin(req, res, env, 'admin:users');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, users: [] });
        const users = await db
          .collection('admin_users')
          .find({}, { projection: { passwordHash: 0 } })
          .sort({ createdAt: -1, username: 1 })
          .limit(100)
          .toArray();
        return sendJson(res, 200, {
          configured: true,
          users: users.map((u) => ({
            id: String(u._id),
            username: u.username,
            role: u.role || 'Enquiry Manager',
            active: u.active !== false,
            createdAt: u.createdAt || null,
            updatedAt: u.updatedAt || null,
          })),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load admin users.' });
      }
    }

    if (urlPath === '/api/admin/users' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'admin:users');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const username = String(body.username || '').trim().toLowerCase();
        const role = String(body.role || '').trim();
        const password = typeof body.password === 'string' ? body.password : '';
        const active = body.active !== false;

        if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
          return sendJson(res, 400, {
            error: 'Username must be 3-40 lowercase letters, numbers, dots, underscores, or hyphens.',
          });
        }
        if (!ADMIN_ROLES.includes(role)) {
          return sendJson(res, 400, { error: 'Invalid role selected.' });
        }

        const existing = await db.collection('admin_users').findOne({ username });
        if (!existing && password.length < 4) {
          return sendJson(res, 400, { error: 'Password must be at least 4 characters for a new account.' });
        }
        if (password && password.length < 4) {
          return sendJson(res, 400, { error: 'Password must be at least 4 characters.' });
        }

        const updateFields = {
          username,
          role,
          active,
          updatedAt: new Date(),
        };
        if (password) {
          updateFields.passwordHash = hashPassword(password);
        }

        await db.collection('admin_users').updateOne(
          { username },
          {
            $set: updateFields,
            $setOnInsert: { createdAt: new Date() },
          },
          { upsert: true }
        );

        await recordAuditLog(db, {
          type: existing ? 'admin_user_updated' : 'admin_user_created',
          actor: session.username,
          role: session.role,
          ip: getClientIp(req),
          target: `${username} (${role})`,
          outcome: 'ok',
        });
        return sendJson(res, existing ? 200 : 201, {
          ok: true,
          user: { username, role, active },
        });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Failed to save user.' });
      }
    }

    if (urlPath.startsWith('/api/admin/users/') && req.method === 'DELETE') {
      const session = requireAdmin(req, res, env, 'admin:users');
      if (!session) return;
      try {
        const username = decodeURIComponent(urlPath.slice('/api/admin/users/'.length))
          .trim()
          .toLowerCase();
        if (!username) return sendJson(res, 400, { error: 'Username is required.' });
        if (username === session.username) {
          return sendJson(res, 400, { error: 'You cannot delete your own currently signed-in account.' });
        }
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        await db.collection('admin_users').deleteOne({ username });
        await recordAuditLog(db, {
          type: 'admin_user_deleted',
          actor: session.username,
          role: session.role,
          ip: getClientIp(req),
          target: username,
          outcome: 'ok',
        });
        return sendJson(res, 200, { ok: true });
      } catch {
        return sendJson(res, 500, { error: 'Failed to delete user.' });
      }
    }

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
        const [rows, sale] = await Promise.all([
          db
            .collection('products')
            .find({})
            .sort({ createdAt: -1, name: 1 })
            .limit(1000)
            .toArray(),
          getYearEndSale(db),
        ]);
        return sendJson(res, 200, {
          configured: true,
          sale,
          products: rows.map((r) => {
            const pricing = computeEffectiveProductPricing(r, sale);
            return {
              ...r,
              _id: String(r._id),
              regularPrice: pricing.regularPrice,
              salePrice: pricing.onSale ? pricing.effectivePrice : null,
              effectivePrice: pricing.effectivePrice,
              formattedEffectivePrice:
                pricing.effectivePrice !== null ? formatINR(pricing.effectivePrice) : r.formattedPrice,
              onSale: pricing.onSale,
              discountPercent: pricing.discountPercent,
              saleTitle: pricing.saleTitle,
            };
          }),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load products from MongoDB.' });
      }
    }

    if (urlPath === '/api/admin/products/bulk-specs' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'products:write');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req, 512 * 1024);
        const rows = Array.isArray(body.items) ? body.items.slice(0, 500) : [];
        if (rows.length === 0) {
          return sendJson(res, 400, { error: 'Provide an items array with slug and specs/description.' });
        }
        let updated = 0;
        for (const item of rows) {
          const slug = String(item?.slug || '').trim();
          if (!slug) continue;
          const setFields = { updatedAt: new Date() };
          if (typeof item.description === 'string' && item.description.trim()) {
            setFields.description = item.description.trim();
          }
          if (typeof item.operatingVoltage === 'string') setFields.operatingVoltage = item.operatingVoltage.trim();
          if (typeof item.pinDetails === 'string') setFields.pinDetails = item.pinDetails.trim();
          if (typeof item.dimensions === 'string') setFields.dimensions = item.dimensions.trim();
          if (typeof item.datasheetUrl === 'string' && isSafeImageUrl(item.datasheetUrl)) {
            setFields.datasheetUrl = item.datasheetUrl.trim();
          }
          if (Array.isArray(item.specs)) {
            setFields.specs = item.specs
              .filter((s) => s && typeof s.label === 'string' && typeof s.value === 'string')
              .slice(0, 30);
          }
          const r = await db.collection('products').updateOne({ slug }, { $set: setFields });
          if (r.matchedCount) updated += 1;
        }
        return sendJson(res, 200, { ok: true, updated });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Bulk specs import failed.' });
      }
    }

    if (urlPath === '/api/products' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'products:write');
      if (!session) return;
      try {
        const body = await readJsonBody(req);
        const name = typeof body.name === 'string' ? body.name.trim() : '';
        const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
        if (!name || !slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
          return sendJson(res, 400, { error: 'Valid component name and slug are required.' });
        }
        const cleanImage = typeof body.image === 'string' && body.image.trim() ? body.image.trim() : null;
        if (cleanImage && !isSafeImageUrl(cleanImage)) {
          return sendJson(res, 400, { error: 'Image URL must use https://, http://, or a relative / path.' });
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
          image: cleanImage,
          description: typeof body.description === 'string' && body.description.trim() ? body.description.trim() : null,
          specs: null,
          source: 'admin',
          createdAt: new Date(),
        };
        await db.collection('products').updateOne({ slug }, { $set: doc }, { upsert: true });
        await recordAuditLog(db, {
          type: 'product_upserted',
          actor: session.username,
          role: session.role,
          ip: getClientIp(req),
          target: slug,
        });
        return sendJson(res, 201, { ok: true, product: doc });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Failed to save component.' });
      }
    }

    if (urlPath.startsWith('/api/products/') && urlPath.endsWith('/image') && req.method === 'PATCH') {
      const session = requireAdmin(req, res, env, 'products:write');
      if (!session) return;
      try {
        const slug = decodeURIComponent(
          urlPath.slice('/api/products/'.length, -'/image'.length)
        );
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const image = typeof body.image === 'string' && body.image.trim() ? body.image.trim() : null;
        if (!image || !isSafeImageUrl(image)) {
          return sendJson(res, 400, { error: 'Valid https://, http://, or relative / image URL is required.' });
        }
        const resUpdate = await db.collection('products').updateOne(
          { slug },
          { $set: { image, images: [image], updatedAt: new Date() } }
        );
        if (!resUpdate.matchedCount) return sendJson(res, 404, { error: 'Product not found.' });
        return sendJson(res, 200, { ok: true, slug, image });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Failed to update product image.' });
      }
    }

    if (urlPath.startsWith('/api/products/') && req.method === 'DELETE') {
      const session = requireAdmin(req, res, env, 'products:write');
      if (!session) return;
      try {
        const slug = decodeURIComponent(urlPath.slice('/api/products/'.length));
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        await db.collection('products').deleteOne({ slug });
        await recordAuditLog(db, {
          type: 'product_deleted',
          actor: session.username,
          role: session.role,
          ip: getClientIp(req),
          target: slug,
        });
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
      const session = requireAdmin(req, res, env, 'content:manage');
      if (!session) return;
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
      const session = requireAdmin(req, res, env, 'content:manage');
      if (!session) return;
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
      const ip = getClientIp(req);
      const limit = checkRateLimit('bulk-enquiry', ip, 15, 15 * 60 * 1000);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
        return sendJson(res, 429, { error: 'Too many bulk enquiry submissions. Please try again later.' });
      }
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
      const session = requireAdmin(req, res, env, 'enquiries:manage');
      if (!session) return;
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
      const session = requireAdmin(req, res, env, 'enquiries:manage');
      if (!session) return;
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

    // Central Inventory Integration Endpoints
    if (urlPath === '/api/inventory/status' && req.method === 'GET') {
      const session = requireAdmin(req, res, env, 'inventory:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        const configured = isInventoryConfigured(env);
        if (!db) {
          return sendJson(res, 200, {
            configured,
            dbConnected: false,
            systemName: `Hashan Projects Inventory (${env.INVENTORY_API_ORIGIN || 'https://inventory.hashanprojects.in'})`,
            apiUrl: configured ? env.INVENTORY_API_URL : null,
            totalSynced: 0,
            pendingReviewCount: 0,
            pendingJobsCount: 0,
            failedJobsCount: 0,
            discrepanciesCount: 0,
            lastSuccessfulSync: null,
            settings: { syncIntervalMinutes: 15, autoSyncEnabled: true, autoPublishComplete: true },
            logs: [],
            discrepancies: [],
            pendingProducts: [],
          });
        }

        const [
          totalSynced,
          pendingReviewProducts,
          pendingJobsCount,
          failedJobsCount,
          lastSuccessLog,
          logs,
          discrepancies,
          settingsDoc,
        ] = await Promise.all([
          db.collection('products').countDocuments({ syncStatus: 'synced' }),
          db.collection('products').find({ publishStatus: 'pending_review' }).sort({ updatedAt: -1 }).limit(50).toArray(),
          db.collection('inventory_sync_jobs').countDocuments({ status: 'pending' }),
          db.collection('inventory_sync_jobs').countDocuments({ status: 'failed' }),
          db.collection('inventory_sync_logs').findOne({ status: { $in: ['success', 'partial'] } }, { sort: { createdAt: -1 } }),
          db.collection('inventory_sync_logs').find({}).sort({ createdAt: -1 }).limit(20).toArray(),
          db.collection('inventory_discrepancies').find({}).sort({ detectedAt: -1 }).limit(50).toArray(),
          db.collection('inventory_settings').findOne({ _id: 'default' }),
        ]);

        return sendJson(res, 200, {
          configured,
          dbConnected: true,
          systemName: `Hashan Projects Inventory (${env.INVENTORY_API_ORIGIN || 'https://inventory.hashanprojects.in'})`,
          apiUrl: configured ? env.INVENTORY_API_URL : null,
          webhookConfigured: Boolean(env.INVENTORY_WEBHOOK_SECRET),
          totalSynced,
          pendingReviewCount: pendingReviewProducts.length,
          pendingJobsCount,
          failedJobsCount,
          discrepanciesCount: discrepancies.length,
          lastSuccessfulSync: lastSuccessLog?.createdAt || null,
          settings: settingsDoc
            ? {
                syncIntervalMinutes: settingsDoc.syncIntervalMinutes ?? 15,
                autoSyncEnabled: settingsDoc.autoSyncEnabled !== false,
                autoPublishComplete: settingsDoc.autoPublishComplete !== false,
              }
            : { syncIntervalMinutes: 15, autoSyncEnabled: true, autoPublishComplete: true },
          logs: logs.map((l) => ({ ...l, _id: String(l._id) })),
          discrepancies: discrepancies.map((d) => ({ ...d, _id: String(d._id) })),
          pendingProducts: pendingReviewProducts.map((p) => ({ ...p, _id: String(p._id) })),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load inventory integration status.' });
      }
    }

    if (urlPath === '/api/inventory/sync' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'inventory:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        if (!isInventoryConfigured(env)) {
          return sendJson(res, 400, { error: 'INVENTORY_API_URL is not configured on the server.' });
        }
        const result = await syncAllFromCentral(db, env, fetch, 'manual');
        return sendJson(res, 200, { ok: true, result });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Manual sync failed.' });
      }
    }

    if (urlPath === '/api/inventory/retry' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'inventory:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const result = await retryFailedSyncJobs(db, env, fetch);
        return sendJson(res, 200, { ok: true, result });
      } catch (err) {
        return sendJson(res, 500, { error: err.message || 'Retry failed.' });
      }
    }

    if (urlPath === '/api/inventory/reconcile' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'inventory:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        if (!isInventoryConfigured(env)) {
          return sendJson(res, 400, { error: 'INVENTORY_API_URL is not configured on the server.' });
        }
        const result = await reconcileInventory(db, env, fetch);
        return sendJson(res, 200, { ok: true, result });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Reconciliation failed.' });
      }
    }

    if (urlPath === '/api/inventory/settings' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'inventory:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const doc = {
          syncIntervalMinutes: Math.max(1, Math.min(1440, Number(body.syncIntervalMinutes) || 15)),
          autoSyncEnabled: body.autoSyncEnabled !== false,
          autoPublishComplete: body.autoPublishComplete !== false,
          updatedAt: new Date(),
        };
        await db.collection('inventory_settings').updateOne(
          { _id: 'default' },
          { $set: doc },
          { upsert: true }
        );
        return sendJson(res, 200, { ok: true, settings: doc });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Failed to save sync settings.' });
      }
    }

    if (urlPath.startsWith('/api/inventory/products/') && urlPath.endsWith('/approve') && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'inventory:manage');
      if (!session) return;
      try {
        const slug = decodeURIComponent(
          urlPath.slice('/api/inventory/products/'.length, -'/approve'.length)
        );
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const update = {
          publishStatus: 'published',
          updatedAt: new Date(),
        };
        if (typeof body.image === 'string' && body.image.trim()) update.image = body.image.trim();
        if (typeof body.description === 'string' && body.description.trim()) {
          update.description = body.description.trim();
        }
        const resUpdate = await db.collection('products').updateOne({ slug }, { $set: update });
        if (!resUpdate.matchedCount) return sendJson(res, 404, { error: 'Product not found.' });
        return sendJson(res, 200, { ok: true, slug });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Failed to approve product.' });
      }
    }

    if (urlPath === '/api/inventory/webhook' && req.method === 'POST') {
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const rawBody = await readRawBody(req);
        const sig = req.headers['x-inventory-signature'] || '';
        const result = await handleWebhookEvent(db, rawBody, String(sig), env);
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Webhook processing failed.' });
      }
    }

    if (urlPath === '/api/orders/receipt' && req.method === 'GET') {
      try {
        const ip =
          String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
          req.socket?.remoteAddress ||
          'unknown';
        const limit = checkOrderLookupRateLimit(ip);
        if (!limit.allowed) {
          res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
          return sendJson(res, 429, { error: 'Too many order lookup requests. Please try again later.' });
        }

        const txnid = String(parsed.searchParams.get('txnid') || '').trim();
        const rt = String(parsed.searchParams.get('rt') || '').trim();
        if (!txnid || !rt || !verifyReceiptToken(txnid, rt, env)) {
          return sendJson(res, 403, { error: 'Invalid or expired receipt link. Use Order Lookup with your email or phone.' });
        }
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });

        const order = await db.collection('orders').findOne({
          $or: [{ txnid }, { idempotencyKey: txnid }],
        });
        if (!order || order.status !== 'confirmed' || order.paymentStatus !== 'paid') {
          return sendJson(res, 404, { error: 'Confirmed paid order not found for this Transaction ID.' });
        }
        return sendJson(res, 200, { ok: true, order: serializeOrderReceipt(order) });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Unable to load order receipt.' });
      }
    }

    if (urlPath === '/api/orders/lookup' && req.method === 'POST') {
      try {
        const ip =
          String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
          req.socket?.remoteAddress ||
          'unknown';
        const limit = checkOrderLookupRateLimit(ip);
        if (!limit.allowed) {
          res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
          return sendJson(res, 429, { error: 'Too many order lookup attempts. Please wait a few minutes.' });
        }

        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const txnid = String(body.txnid || '').trim();
        const contact = String(body.contact || '').trim();
        if (!txnid || !contact) {
          return sendJson(res, 400, { error: 'Transaction ID and registered email or phone are required.' });
        }

        const order = await db.collection('orders').findOne({
          $or: [{ txnid }, { idempotencyKey: txnid }],
        });
        if (!order || !doesOrderMatchContact(order, contact)) {
          return sendJson(res, 404, { error: 'No matching order found for that Transaction ID and email/phone.' });
        }

        // Load previous confirmed orders belonging only to this verified customer
        const matchConditions = [];
        if (order.email) matchConditions.push({ email: order.email });
        if (order.phone) matchConditions.push({ phone: order.phone });
        let historyDocs = [];
        if (matchConditions.length > 0) {
          historyDocs = await db
            .collection('orders')
            .find({
              status: 'confirmed',
              paymentStatus: 'paid',
              $or: matchConditions,
            })
            .sort({ paidAt: -1, createdAt: -1 })
            .limit(20)
            .toArray();
        }
        const verifiedHistory = historyDocs
          .filter((doc) => doesOrderMatchContact(doc, contact))
          .map((doc) => serializeOrderReceipt(doc));

        const primaryTxn = String(order.txnid || order.idempotencyKey || txnid);
        return sendJson(res, 200, {
          ok: true,
          order: serializeOrderReceipt(order),
          receiptToken: createReceiptToken(primaryTxn, env),
          history: verifiedHistory,
        });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Order lookup failed.' });
      }
    }

    if (urlPath === '/api/orders' && req.method === 'POST') {
      const ip = getClientIp(req);
      const limit = checkRateLimit('orders-create', ip, 20, 15 * 60 * 1000);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
        return sendJson(res, 429, { error: 'Too many order requests. Please wait a few minutes.' });
      }
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const result = await processOrderWithStockSync(db, body, env, fetch);
        return sendJson(res, result.duplicate ? 200 : 201, result);
      } catch (err) {
        return sendJson(res, err.status || 500, {
          error: err.message || 'Order processing failed.',
          code: err.code || undefined,
          updatedTotal: err.updatedTotal,
        });
      }
    }

    // PayU Hosted Checkout Endpoints (Test / Live)
    if (urlPath === '/api/payments/payu/status' && req.method === 'GET') {
      return sendJson(res, 200, {
        configured: isPayuConfigured(env),
        mode: getPayuMode(env),
        actionUrl: getPayuActionUrl(env),
      });
    }

    if (urlPath === '/api/payments/payu/initiate' && req.method === 'POST') {
      const ip = getClientIp(req);
      const limit = checkRateLimit('payu-initiate', ip, 20, 15 * 60 * 1000);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
        return sendJson(res, 429, { error: 'Too many payment initiation attempts. Please wait a few minutes.' });
      }
      try {
        if (!isPayuConfigured(env)) {
          return sendJson(res, 503, {
            error: 'PayU is not configured yet (PAYU_MERCHANT_KEY / PAYU_MERCHANT_SALT missing).',
          });
        }
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });

        const body = await readJsonBody(req);
        const firstname = String(body.customerName || '').trim();
        const email = String(body.email || '').trim();
        const phone = String(body.phone || '').trim();
        const items = Array.isArray(body.items) ? body.items : [];
        if (!firstname || !email || !phone || items.length === 0) {
          return sendJson(res, 400, {
            error: 'Name, email, phone, and at least one cart item are required.',
          });
        }

        const validatedLines = await validateOrderItems(db, items, env, fetch);
        const subtotal = validatedLines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
        const deliveryMethod = body.deliveryMethod === 'pickup' ? 'pickup' : 'shipping';
        const addr = body.shippingAddress && typeof body.shippingAddress === 'object' ? body.shippingAddress : {};
        const shippingAddress =
          deliveryMethod === 'shipping'
            ? {
                addressLine1: String(addr.addressLine1 || '').trim().slice(0, 200),
                addressLine2: String(addr.addressLine2 || '').trim().slice(0, 200),
                city: String(addr.city || '').trim().slice(0, 80),
                state: String(addr.state || '').trim().slice(0, 80),
                pincode: String(addr.pincode || '').trim().slice(0, 12),
              }
            : null;
        if (deliveryMethod === 'shipping') {
          if (
            !shippingAddress.addressLine1 ||
            !shippingAddress.city ||
            !shippingAddress.state ||
            !/^\d{6}$/.test(shippingAddress.pincode)
          ) {
            return sendJson(res, 400, {
              error: 'Complete shipping address (street, city, state, and 6-digit PIN code) is required for delivery.',
            });
          }
        }
        const shippingFee = deliveryMethod === 'pickup' ? 0 : subtotal >= 999 ? 0 : 60;
        const total = subtotal + shippingFee;
        if (
          body.expectedTotal !== undefined &&
          Math.abs(Number(body.expectedTotal) - total) >= 0.01
        ) {
          return sendJson(res, 409, {
            code: 'PRICE_CHANGED',
            updatedTotal: total,
            error:
              'A sale ended or prices updated while items were in your cart. Please review the updated total before paying.',
          });
        }
        if (!(total > 0)) {
          return sendJson(res, 400, { error: 'Order total must be greater than zero for online payment.' });
        }

        const txnid = `HP${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const amount = total.toFixed(2);
        const productinfo = `Hashan Projects (${validatedLines.length} item${validatedLines.length > 1 ? 's' : ''})`;
        const key = env.PAYU_MERCHANT_KEY.trim();
        const salt = env.PAYU_MERCHANT_SALT.trim();

        const reqOrigin = typeof body.returnOrigin === 'string' && ALLOWED_ORIGINS.has(body.returnOrigin)
          ? body.returnOrigin
          : 'https://www.hashanprojects.in';

        const host = req.headers.host || 'new-hashan-projects.vercel.app';
        const proto = host.startsWith('127.0.0.1') || host.startsWith('localhost') ? 'http' : 'https';
        const callbackUrl = `${proto}://${host}/api/payments/payu/callback`;

        await db.collection('orders').insertOne({
          idempotencyKey: txnid,
          txnid,
          customerName: firstname,
          email,
          phone,
          contact: `${phone} / ${email}`,
          deliveryMethod,
          shippingAddress,
          subtotalAmount: Number(subtotal.toFixed(2)),
          shippingFee,
          items: validatedLines,
          totalAmount: Number(amount),
          status: 'pending_payment',
          paymentStatus: 'pending',
          gateway: 'payu',
          returnOrigin: reqOrigin,
          createdAt: new Date(),
        });

        const fields = {
          key,
          txnid,
          amount,
          productinfo,
          firstname,
          email,
          phone,
          surl: callbackUrl,
          furl: callbackUrl,
          udf1: '',
          udf2: '',
          udf3: '',
          udf4: '',
          udf5: '',
        };
        fields.hash = computePayuRequestHash(fields, salt);

        return sendJson(res, 200, {
          ok: true,
          mode: getPayuMode(env),
          actionUrl: getPayuActionUrl(env),
          fields,
        });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Unable to initiate PayU payment.' });
      }
    }

    if (urlPath === '/api/payments/payu/callback' && req.method === 'POST') {
      try {
        const raw = await readRawBody(req, 128 * 1024);
        const contentType = String(req.headers['content-type'] || '');
        const params = contentType.includes('application/json')
          ? JSON.parse(raw || '{}')
          : Object.fromEntries(new URLSearchParams(raw));

        const salt = (env.PAYU_MERCHANT_SALT || '').trim();
        const txnid = String(params.txnid || '').trim();
        const db = await getDb(env);
        const existingOrder = db && txnid ? await db.collection('orders').findOne({ idempotencyKey: txnid }) : null;
        const returnOrigin = existingOrder?.returnOrigin || 'https://new-hashan-projects.pages.dev';

        const hashValid = verifyPayuResponseHash(params, salt);
        const isSuccess = String(params.status || '').toLowerCase() === 'success';
        const amountMatches =
          existingOrder && Math.abs(Number(existingOrder.totalAmount) - Number(params.amount)) < 0.01;

        if (db && hashValid && isSuccess && amountMatches) {
          await confirmPaidOrderAndDeductStock(db, txnid, params, env, fetch);
          const rt = createReceiptToken(txnid, env);
          res.statusCode = 302;
          res.setHeader(
            'Location',
            `${returnOrigin}/cart?payment=success&txnid=${encodeURIComponent(txnid)}&rt=${encodeURIComponent(rt)}`
          );
          res.end();
          return;
        }

        if (db && existingOrder && existingOrder.status !== 'confirmed') {
          await db.collection('orders').updateOne(
            { _id: existingOrder._id },
            {
              $set: {
                status: 'payment_failed',
                paymentStatus: hashValid ? String(params.status || 'failed') : 'hash_mismatch',
                updatedAt: new Date(),
              },
            }
          );
        }

        res.statusCode = 302;
        res.setHeader(
          'Location',
          `${returnOrigin}/cart?payment=failed&txnid=${encodeURIComponent(txnid)}`
        );
        res.end();
        return;
      } catch {
        res.statusCode = 302;
        res.setHeader('Location', 'https://new-hashan-projects.pages.dev/cart?payment=failed');
        res.end();
        return;
      }
    }

    // Shop by Project Categories
    if (urlPath === '/api/project-categories' && req.method === 'GET') {
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, categories: [] });
        const includeHidden = (req.url || '').includes('includeHidden=1');
        const categories = await listProjectCategories(db, { includeHidden });
        return sendJson(res, 200, { configured: true, categories });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load project categories.' });
      }
    }

    if (urlPath === '/api/project-categories' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'content:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req, 128 * 1024);
        const category = await upsertProjectCategory(db, body);
        return sendJson(res, 201, { ok: true, category });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Failed to save category.' });
      }
    }

    if (urlPath.startsWith('/api/project-categories/') && req.method === 'GET') {
      try {
        const rest = urlPath.slice('/api/project-categories/'.length);
        const slug = decodeURIComponent(rest.replace(/\/catalog$/, ''));
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const data = await getProjectCategoryCatalog(db, slug);
        if (!data) return sendJson(res, 404, { error: 'Project category not found.' });
        return sendJson(res, 200, { ok: true, ...data });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load project category.' });
      }
    }

    if (urlPath.startsWith('/api/project-categories/') && urlPath.endsWith('/assign') && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'content:manage');
      if (!session) return;
      try {
        const slug = decodeURIComponent(
          urlPath.slice('/api/project-categories/'.length, -'/assign'.length)
        );
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const result = await updateProductProjectAssignment(db, {
          productSlug: body.productSlug,
          categorySlug: slug,
          subcategorySlug: body.subcategorySlug || '',
          action: body.action === 'remove' ? 'remove' : 'assign',
        });
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Failed to update assignment.' });
      }
    }

    if (urlPath.startsWith('/api/project-categories/') && req.method === 'DELETE') {
      const session = requireAdmin(req, res, env, 'content:manage');
      if (!session) return;
      try {
        const slug = decodeURIComponent(urlPath.slice('/api/project-categories/'.length));
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const result = await deleteProjectCategory(db, slug);
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Failed to delete category.' });
      }
    }

    // Second-Hand Components & Year-End Sale Endpoints
    if (urlPath === '/api/second-hand' && req.method === 'GET') {
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, products: [] });
        const [rows, sale] = await Promise.all([
          db.collection('products').find({ isSecondHand: true }).sort({ updatedAt: -1 }).limit(200).toArray(),
          getYearEndSale(db),
        ]);
        return sendJson(res, 200, {
          configured: true,
          products: rows.map((r) => {
            const pricing = computeEffectiveProductPricing(r, sale);
            return {
              ...r,
              _id: String(r._id),
              regularPrice: pricing.regularPrice,
              salePrice: pricing.onSale ? pricing.effectivePrice : null,
              effectivePrice: pricing.effectivePrice,
              onSale: pricing.onSale,
              discountPercent: pricing.discountPercent,
              saleTitle: pricing.saleTitle,
            };
          }),
        });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load second-hand listings.' });
      }
    }

    if (urlPath === '/api/second-hand' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'products:write');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req, 128 * 1024);
        const product = await upsertSecondHandProduct(db, body);
        return sendJson(res, 201, { ok: true, product });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Failed to save second-hand listing.' });
      }
    }

    if (urlPath.startsWith('/api/second-hand/') && req.method === 'DELETE') {
      const session = requireAdmin(req, res, env, 'products:write');
      if (!session) return;
      try {
        const slug = decodeURIComponent(urlPath.slice('/api/second-hand/'.length));
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        await db.collection('products').deleteOne({ slug, isSecondHand: true });
        return sendJson(res, 200, { ok: true });
      } catch {
        return sendJson(res, 500, { error: 'Failed to delete second-hand listing.' });
      }
    }

    if (urlPath === '/api/sales/year-end' && req.method === 'GET') {
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, sale: null, items: [] });
        const sale = await getYearEndSale(db);
        if (!sale) return sendJson(res, 200, { configured: true, sale: null, items: [] });

        const slugs = (sale.items || []).map((i) => i.slug);
        const prodRows = slugs.length
          ? await db.collection('products').find({ slug: { $in: slugs } }).toArray()
          : [];
        const items = prodRows.map((p) => {
          const pricing = computeEffectiveProductPricing(p, sale);
          return {
            ...p,
            _id: String(p._id),
            regularPrice: pricing.regularPrice,
            salePrice: pricing.onSale ? pricing.effectivePrice : null,
            effectivePrice: pricing.effectivePrice,
            onSale: pricing.onSale,
            discountPercent: pricing.discountPercent,
            saleTitle: pricing.saleTitle,
          };
        });
        return sendJson(res, 200, { configured: true, sale, items });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load year-end sale.' });
      }
    }

    if (urlPath === '/api/sales/year-end' && req.method === 'POST') {
      const session = requireAdmin(req, res, env, 'sales:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req, 128 * 1024);
        const sale = await upsertYearEndSale(db, body);
        return sendJson(res, 200, { ok: true, sale });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Failed to save year-end sale.' });
      }
    }

    // Guest Out-of-Stock Component Requests
    if (urlPath === '/api/component-requests' && req.method === 'POST') {
      const ip = getClientIp(req);
      const limit = checkRateLimit('component-requests', ip, 15, 15 * 60 * 1000);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
        return sendJson(res, 429, { error: 'Too many requests. Please try again later.' });
      }
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const result = await createGuestComponentRequest(db, body);
        return sendJson(res, 201, {
          ...result,
          otpConfigured: false,
          verificationMode: 'best_effort_contact',
        });
      } catch (err) {
        return sendJson(res, err.status || 500, {
          error: err.message || 'Failed to submit component request.',
          code: err.code || undefined,
        });
      }
    }

    if (urlPath === '/api/component-requests' && req.method === 'GET') {
      const session = requireAdmin(req, res, env, 'enquiries:manage');
      if (!session) return;
      try {
        const db = await getDb(env);
        if (!db) return sendJson(res, 200, { configured: false, requests: [] });
        const qs = new URLSearchParams((req.url || '').split('?')[1] || '');
        const requests = await listComponentRequests(db, {
          status: qs.get('status') || '',
          q: qs.get('q') || '',
          from: qs.get('from') || '',
          to: qs.get('to') || '',
        });
        return sendJson(res, 200, { configured: true, otpConfigured: false, requests });
      } catch {
        return sendJson(res, 500, { error: 'Failed to load component requests.' });
      }
    }

    if (urlPath.startsWith('/api/component-requests/') && req.method === 'PATCH') {
      const session = requireAdmin(req, res, env, 'enquiries:manage');
      if (!session) return;
      try {
        const id = decodeURIComponent(urlPath.slice('/api/component-requests/'.length));
        const db = await getDb(env);
        if (!db) return sendJson(res, 503, { error: 'MongoDB is not configured.' });
        const body = await readJsonBody(req);
        const result = await updateComponentRequestStatus(db, id, body.status);
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, err.status || 500, { error: err.message || 'Failed to update request status.' });
      }
    }

    // Public Contact Form Submission
    if (urlPath === '/api/contact' && req.method === 'POST') {
      const ip = getClientIp(req);
      const limit = checkRateLimit('contact-form', ip, 10, 15 * 60 * 1000);
      if (!limit.allowed) {
        res.setHeader('Retry-After', String(limit.retryAfterSec || 60));
        return sendJson(res, 429, { error: 'Too many messages sent. Please try again later.' });
      }
      try {
        const body = await readJsonBody(req);
        const name = String(body.name || '').trim().slice(0, 120);
        const email = String(body.email || '').trim().slice(0, 160);
        const phone = String(body.phone || '').trim().slice(0, 40);
        const subject = String(body.subject || 'General Enquiry').trim().slice(0, 160);
        const message = String(body.message || '').trim().slice(0, 3000);

        if (!name || (!email && !phone) || !message) {
          return sendJson(res, 400, {
            error: 'Please provide your name, email or phone number, and message.',
          });
        }

        const db = await getDb(env);
        if (!db) {
          return sendJson(res, 503, { error: 'Database is not configured to store messages.' });
        }

        const doc = {
          name,
          email,
          phone,
          subject,
          message,
          productSlug: typeof body.product === 'string' ? body.product.trim().slice(0, 120) : '',
          status: 'New',
          createdAt: new Date(),
        };
        const inserted = await db.collection('contact_messages').insertOne(doc);

        const resendKey = String(env.RESEND_API_KEY || '').trim();
        if (resendKey) {
          const fromEmail =
            String(env.RESEND_FROM_EMAIL || '').trim() || 'Hashan Projects <onboarding@resend.dev>';
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromEmail,
              to: ['hashanprojects@gmail.com'],
              reply_to: email || undefined,
              subject: `Website Contact: ${subject} — ${name}`,
              text: `Name: ${name}\nEmail: ${email || '-'}\nPhone: ${phone || '-'}\n\n${message}`,
            }),
          }).catch(() => null);
        }

        return sendJson(res, 201, {
          ok: true,
          id: String(inserted.insertedId),
          message: 'Thank you! Your message has been received and our team will reply shortly.',
        });
      } catch (err) {
        return sendJson(res, err.status || 500, { error: 'Unable to submit contact message.' });
      }
    }

    if (typeof next === 'function') return next();
  };
}
