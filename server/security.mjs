import crypto from 'node:crypto';

export const ADMIN_ROLES = [
  'Super Admin',
  'Employee',
  'Inventory Manager',
  'Order Manager',
  'Content Manager',
  'Enquiry Manager',
];

const ROLE_PERMISSIONS = {
  'Super Admin': new Set(['*']),
  Employee: new Set([
    'products:write',
    'inventory:manage',
    'orders:manage',
    'enquiries:manage',
    'content:manage',
    'sales:manage',
  ]),
  'Inventory Manager': new Set(['products:write', 'inventory:manage', 'sales:manage']),
  'Order Manager': new Set(['orders:manage', 'enquiries:manage']),
  'Content Manager': new Set(['products:write', 'content:manage', 'sales:manage']),
  'Enquiry Manager': new Set(['enquiries:manage']),
};

const rateBuckets = new Map();

function getAuthSecret(env = process.env) {
  return String(
    env.ADMIN_TOKEN_SECRET ||
      env.PAYU_MERCHANT_SALT ||
      env.MONGODB_URI ||
      'hashan-projects-dev-session-secret'
  ).trim();
}

export function hashPassword(password) {
  const clean = String(password || '');
  if (clean.length < 4) {
    throw Object.assign(new Error('Password must be at least 4 characters.'), { status: 400 });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  const clean = String(password || '');
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(clean, salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function timingSafeEqualText(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createAdminSessionToken({ username, role }, env = process.env, ttlMs = 12 * 60 * 60 * 1000) {
  const payload = {
    sub: String(username || 'admin'),
    role: ADMIN_ROLES.includes(role) ? role : 'Enquiry Manager',
    iat: Date.now(),
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAuthSecret(env))
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token, env = process.env, now = Date.now()) {
  const raw = String(token || '').trim();
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret(env))
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || typeof payload.sub !== 'string' || typeof payload.exp !== 'number') {
      return null;
    }
    if (payload.exp <= now) return null;
    if (!ADMIN_ROLES.includes(payload.role)) return null;
    return { username: payload.sub, role: payload.role, exp: payload.exp };
  } catch {
    return null;
  }
}

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  if (perms.has('*')) return true;
  return !permission || perms.has(permission);
}

export function extractBearerToken(req) {
  const auth = String(req?.headers?.authorization || '');
  if (!auth.toLowerCase().startsWith('bearer ')) return '';
  return auth.slice(7).trim();
}

export function requireAdmin(req, res, env = process.env, permission = null) {
  const token = extractBearerToken(req);
  const session = verifyAdminSessionToken(token, env);
  if (!session) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Admin authentication required.' }));
    return null;
  }
  if (permission && !hasPermission(session.role, permission)) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: `Insufficient permissions for ${permission}.` }));
    return null;
  }
  return session;
}

export function getClientIp(req) {
  const forwarded = String(req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req?.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(bucket, ip, maxRequests = 20, windowMs = 15 * 60 * 1000, now = Date.now()) {
  const key = `${bucket}:${String(ip || 'unknown')}`;
  const entry = rateBuckets.get(key);
  if (!entry || now - entry.windowStart >= windowMs) {
    rateBuckets.set(key, { windowStart: now, count: 1 });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((windowMs - (now - entry.windowStart)) / 1000),
    };
  }
  entry.count += 1;
  return { allowed: true, remaining: maxRequests - entry.count };
}

export function resetAllRateLimits() {
  rateBuckets.clear();
}

export function isSafeImageUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return false;
  if (raw.startsWith('/') && !raw.startsWith('//')) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

export async function recordAuditLog(db, { type, actor = 'anonymous', role = null, ip = '', target = '', outcome = 'ok', details = null }) {
  if (!db) return;
  try {
    await db.collection('audit_logs').insertOne({
      type: String(type || 'security_event'),
      actor: String(actor || 'anonymous').slice(0, 100),
      role: role ? String(role) : null,
      ip: String(ip || '').slice(0, 64),
      target: String(target || '').slice(0, 160),
      outcome: String(outcome || 'ok'),
      details: details && typeof details === 'object' ? details : null,
      createdAt: new Date(),
    });
  } catch {
    // Audit log failure must not crash request handling
  }
}
