import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  checkRateLimit,
  createAdminSessionToken,
  hashPassword,
  hasPermission,
  isSafeImageUrl,
  resetAllRateLimits,
  verifyAdminSessionToken,
  verifyPassword,
} from '../server/security.mjs';
import { createApiMiddleware } from '../server/api.mjs';

function mockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: '',
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    end(chunk) {
      this.body = chunk ? String(chunk) : '';
    },
  };
}

test('scrypt password hashing and verification', () => {
  const hash = hashPassword('StrongPass!2026');
  assert.match(hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(verifyPassword('StrongPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPass!2026', hash), false);
  assert.throws(() => hashPassword('abc'), /at least 4 characters/);
  const fourCharHash = hashPassword('1234');
  assert.equal(verifyPassword('1234', fourCharHash), true);
});

test('HMAC admin session token verification and expiry', () => {
  const env = { ADMIN_TOKEN_SECRET: 'test-admin-secret-xyz' };
  const token = createAdminSessionToken({ username: 'admin', role: 'Super Admin' }, env, 60_000);
  const session = verifyAdminSessionToken(token, env);
  assert.equal(session.username, 'admin');
  assert.equal(session.role, 'Super Admin');

  assert.equal(verifyAdminSessionToken(`${token}tamper`, env), null);
  const expired = createAdminSessionToken({ username: 'admin', role: 'Super Admin' }, env, -1000);
  assert.equal(verifyAdminSessionToken(expired, env), null);
});

test('RBAC permissions enforce least privilege', () => {
  assert.equal(hasPermission('Super Admin', 'admin:users'), true);
  assert.equal(hasPermission('Employee', 'products:write'), true);
  assert.equal(hasPermission('Employee', 'inventory:manage'), true);
  assert.equal(hasPermission('Employee', 'admin:users'), false);
  assert.equal(hasPermission('Enquiry Manager', 'enquiries:manage'), true);
  assert.equal(hasPermission('Enquiry Manager', 'products:write'), false);
  assert.equal(hasPermission('Inventory Manager', 'inventory:manage'), true);
  assert.equal(hasPermission('Inventory Manager', 'admin:users'), false);
});

test('isSafeImageUrl blocks XSS protocols and protocol-relative URLs', () => {
  assert.equal(isSafeImageUrl('https://cdn.example.com/esp32.jpg'), true);
  assert.equal(isSafeImageUrl('/images/esp32.png'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeImageUrl('//evil.example.com/x.png'), false);
});

test('Rate limiter blocks excessive requests', () => {
  resetAllRateLimits();
  const now = 1_700_000_000_000;
  for (let i = 0; i < 5; i++) {
    assert.equal(checkRateLimit('test-bucket', '10.0.0.1', 5, 60_000, now).allowed, true);
  }
  const blocked = checkRateLimit('test-bucket', '10.0.0.1', 5, 60_000, now);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec > 0);
});

test('Protected admin API routes reject unauthenticated (401) and under-privileged (403) requests', async () => {
  const env = { ADMIN_TOKEN_SECRET: 'test-secret-123' };
  const middleware = createApiMiddleware(env);

  for (const [method, url] of [
    ['POST', '/api/products'],
    ['GET', '/api/bulk-enquiries'],
    ['GET', '/api/inventory/status'],
    ['GET', '/api/component-requests'],
    ['POST', '/api/sales/year-end'],
  ]) {
    const res = mockRes();
    await middleware({ method, url, headers: {} }, res);
    assert.equal(res.statusCode, 401, `${method} ${url} should return 401`);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'DENY');
  }

  // Enquiry Manager cannot write products -> 403
  const enquiryToken = createAdminSessionToken(
    { username: 'staff1', role: 'Enquiry Manager' },
    env
  );
  const res403 = mockRes();
  await middleware(
    {
      method: 'POST',
      url: '/api/products',
      headers: { authorization: `Bearer ${enquiryToken}` },
    },
    res403
  );
  assert.equal(res403.statusCode, 403);
});

test('vercel.json defines required security headers and CSP with PayU form-action', () => {
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const headers = vercel.headers?.[0]?.headers || [];
  const map = new Map(headers.map((h) => [h.key.toLowerCase(), h.value]));

  assert.match(map.get('strict-transport-security') || '', /max-age=31536000/);
  assert.equal(map.get('x-content-type-options'), 'nosniff');
  assert.equal(map.get('x-frame-options'), 'DENY');
  assert.ok(map.get('referrer-policy'));
  assert.ok(map.get('permissions-policy'));
  const csp = map.get('content-security-policy') || '';
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /form-action[^;]*https:\/\/test\.payu\.in/);
  assert.match(csp, /form-action[^;]*https:\/\/secure\.payu\.in/);
});

test('Only Super Admin (Owner) can access /api/admin/users; employees get 403', async () => {
  const env = { ADMIN_TOKEN_SECRET: 'test-secret-123' };
  const middleware = createApiMiddleware(env);

  const unauthRes = mockRes();
  await middleware({ method: 'GET', url: '/api/admin/users', headers: {} }, unauthRes);
  assert.equal(unauthRes.statusCode, 401);

  const empToken = createAdminSessionToken(
    { username: 'emp1', role: 'Inventory Manager' },
    env
  );
  const empRes = mockRes();
  await middleware(
    {
      method: 'GET',
      url: '/api/admin/users',
      headers: { authorization: `Bearer ${empToken}` },
    },
    empRes
  );
  assert.equal(empRes.statusCode, 403);
});
