import crypto from 'node:crypto';

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const lookupRateMap = new Map();

function getTokenSecret(env = process.env) {
  return String(
    env.RECEIPT_TOKEN_SECRET ||
      env.PAYU_MERCHANT_SALT ||
      env.ADMIN_TOKEN_SECRET ||
      env.MONGODB_URI ||
      'hashan-projects-receipt-secret'
  ).trim();
}

export function createReceiptToken(txnid, env = process.env) {
  const clean = String(txnid || '').trim();
  if (!clean) return '';
  return crypto
    .createHmac('sha256', getTokenSecret(env))
    .update(clean)
    .digest('hex')
    .slice(0, 32);
}

export function verifyReceiptToken(txnid, token, env = process.env) {
  const cleanTxn = String(txnid || '').trim();
  const cleanToken = String(token || '').trim();
  if (!cleanTxn || !cleanToken) return false;
  const expected = createReceiptToken(cleanTxn, env);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(cleanToken, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function checkOrderLookupRateLimit(ip, now = Date.now()) {
  const key = String(ip || 'unknown');
  const entry = lookupRateMap.get(key);
  if (!entry || now - entry.windowStart >= RATE_WINDOW_MS) {
    lookupRateMap.set(key, { windowStart: now, count: 1 });
    return { allowed: true, remaining: RATE_MAX_REQUESTS - 1 };
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((RATE_WINDOW_MS - (now - entry.windowStart)) / 1000),
    };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_MAX_REQUESTS - entry.count };
}

export function resetOrderLookupRateLimit() {
  lookupRateMap.clear();
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizePhoneDigits(value) {
  const digits = String(value || '').replace(/\D+/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function doesOrderMatchContact(order, contactInput) {
  if (!order) return false;
  const raw = String(contactInput || '').trim();
  if (!raw) return false;

  if (raw.includes('@')) {
    const targetEmail = normalizeEmail(raw);
    if (!targetEmail) return false;
    if (normalizeEmail(order.email) === targetEmail) return true;
    const contactStr = normalizeEmail(order.contact);
    return contactStr.split(/[\s/,;]+/).includes(targetEmail);
  }

  const targetPhone = normalizePhoneDigits(raw);
  if (targetPhone.length < 7) return false;
  if (normalizePhoneDigits(order.phone) === targetPhone) return true;
  const contactDigits = normalizePhoneDigits(order.contact);
  return contactDigits === targetPhone;
}

export function serializeOrderReceipt(order) {
  if (!order) return null;
  const txnid = String(order.txnid || order.idempotencyKey || '');
  const paidDate = order.paidAt || order.createdAt || new Date();
  const year = new Date(paidDate).getFullYear();
  const suffix = txnid.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || '000000';
  const items = Array.isArray(order.items)
    ? order.items.map((item) => {
        const quantity = Number(item.quantity || 1);
        const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
        return {
          slug: item.slug || '',
          name: item.name || 'Component',
          sku: item.sku || item.externalCode || '',
          quantity,
          unitPrice,
          lineTotal: Number((unitPrice * quantity).toFixed(2)),
          isSecondHand: Boolean(item.isSecondHand),
          condition: item.condition || null,
        };
      })
    : [];
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const totalAmount = Number(order.totalAmount ?? subtotal);

  return {
    id: order._id ? String(order._id) : undefined,
    invoiceNumber: order.invoiceNumber || `HP-INV-${year}-${suffix}`,
    txnid,
    mihpayid: order.mihpayid || null,
    gateway: order.gateway || 'payu',
    paymentMode: order.paymentMode || null,
    status: order.status || 'pending_payment',
    paymentStatus: order.paymentStatus || 'pending',
    fulfillmentStatus:
      order.fulfillmentStatus || (order.status === 'confirmed' ? 'processing' : 'pending'),
    customerName: order.customerName || '',
    email: order.email || '',
    phone: order.phone || '',
    items,
    subtotal: Number(subtotal.toFixed(2)),
    totalAmount: Number(totalAmount.toFixed(2)),
    createdAt: order.createdAt ? new Date(order.createdAt).toISOString() : null,
    paidAt: order.paidAt ? new Date(order.paidAt).toISOString() : null,
    confirmationEmailStatus: order.confirmationEmailStatus || 'pending',
  };
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildOrderConfirmationEmailHtml(receipt, siteBaseUrl = 'https://www.hashanprojects.in') {
  const trackUrl = `${siteBaseUrl.replace(/\/$/, '')}/orders?txnid=${encodeURIComponent(
    receipt.txnid
  )}`;
  const rowsHtml = (receipt.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:14px;">
          <strong>${escapeHtml(item.name)}</strong>
          ${item.sku ? `<div style="font-size:12px;color:#64748b;">SKU: ${escapeHtml(item.sku)}</div>` : ''}
        </td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:center;color:#334155;font-size:14px;">${item.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#334155;font-size:14px;">${formatInr(item.unitPrice)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;color:#0f172a;font-weight:600;font-size:14px;">${formatInr(item.lineTotal)}</td>
      </tr>`
    )
    .join('');

  const orderDate = receipt.paidAt || receipt.createdAt || new Date().toISOString();
  const formattedDate = new Date(orderDate).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f7fa;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0b1f3a;padding:24px 28px;color:#ffffff;">
              <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#93c5fd;font-weight:700;">Hashan Projects</div>
              <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">Order Confirmed &amp; Payment Received</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              <p style="margin:0 0 16px;font-size:15px;color:#334155;">
                Hi <strong>${escapeHtml(receipt.customerName || 'Customer')}</strong>, thank you for your order with Hashan Projects. Your payment has been verified and your components are being prepared.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;margin-bottom:20px;">
                <tr>
                  <td style="font-size:13px;color:#475569;padding:4px 0;">Invoice No: <strong style="color:#0b1f3a;">${escapeHtml(receipt.invoiceNumber)}</strong></td>
                  <td style="font-size:13px;color:#475569;padding:4px 0;text-align:right;">Date: <strong style="color:#0b1f3a;">${escapeHtml(formattedDate)}</strong></td>
                </tr>
                <tr>
                  <td style="font-size:13px;color:#475569;padding:4px 0;">Transaction ID: <strong style="color:#0b1f3a;">${escapeHtml(receipt.txnid)}</strong></td>
                  <td style="font-size:13px;color:#475569;padding:4px 0;text-align:right;">PayU ID: <strong style="color:#0b1f3a;">${escapeHtml(receipt.mihpayid || 'Verified')}</strong></td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:18px;">
                <thead>
                  <tr style="background:#eff6ff;">
                    <th align="left" style="padding:10px 12px;font-size:12px;text-transform:uppercase;color:#1e3a8a;">Component</th>
                    <th align="center" style="padding:10px 12px;font-size:12px;text-transform:uppercase;color:#1e3a8a;">Qty</th>
                    <th align="right" style="padding:10px 12px;font-size:12px;text-transform:uppercase;color:#1e3a8a;">Price</th>
                    <th align="right" style="padding:10px 12px;font-size:12px;text-transform:uppercase;color:#1e3a8a;">Total</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:22px;">
                <tr>
                  <td style="font-size:15px;font-weight:700;color:#0b1f3a;">Total Amount Paid</td>
                  <td align="right" style="font-size:18px;font-weight:700;color:#0d9488;">${formatInr(receipt.totalAmount)}</td>
                </tr>
              </table>

              <div style="margin-bottom:22px;">
                <a href="${trackUrl}" style="display:inline-block;background:#1d63ed;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:10px;">
                  View Order &amp; Download Invoice
                </a>
              </div>

              <div style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:12px;color:#64748b;line-height:1.6;">
                <strong>Hashan Innovations Private Limited</strong><br>
                Lions Complex, Sankarankoil Road, Rajapalayam - 626 117<br>
                Phone: +91-9942431062 &middot; Email: hashanprojects@gmail.com
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendOrderConfirmationEmail(
  db,
  order,
  env = process.env,
  fetchImpl = fetch
) {
  if (!order || !order._id) {
    return { ok: false, status: 'invalid_order' };
  }
  if (order.status !== 'confirmed' || order.paymentStatus !== 'paid') {
    return { ok: false, status: 'not_paid' };
  }
  if (!order.email || !String(order.email).includes('@')) {
    return { ok: false, status: 'missing_email' };
  }

  const lock = await db.collection('orders').findOneAndUpdate(
    {
      _id: order._id,
      confirmationEmailStatus: { $nin: ['sending', 'sent'] },
    },
    {
      $set: {
        confirmationEmailStatus: 'sending',
        confirmationEmailUpdatedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  );
  if (!lock) {
    return { ok: true, skipped: true, status: order.confirmationEmailStatus || 'sent' };
  }

  const apiKey = String(env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    await db.collection('orders').updateOne(
      { _id: order._id },
      {
        $set: {
          confirmationEmailStatus: 'not_configured',
          confirmationEmailUpdatedAt: new Date(),
        },
      }
    );
    return { ok: false, configured: false, status: 'not_configured' };
  }

  const receipt = serializeOrderReceipt(order);
  const fromEmail =
    String(env.RESEND_FROM_EMAIL || '').trim() || 'Hashan Projects <onboarding@resend.dev>';
  const siteBaseUrl =
    String(env.APP_BASE_URL || '').trim() || 'https://www.hashanprojects.in';

  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [String(order.email).trim()],
        reply_to: 'hashanprojects@gmail.com',
        subject: `Order Confirmed (${receipt.invoiceNumber}) — Hashan Projects`,
        html: buildOrderConfirmationEmailHtml(receipt, siteBaseUrl),
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || data?.error || `Resend returned HTTP ${res.status}`);
    }

    await db.collection('orders').updateOne(
      { _id: order._id },
      {
        $set: {
          confirmationEmailStatus: 'sent',
          confirmationEmailId: data?.id || null,
          confirmationEmailSentAt: new Date(),
          confirmationEmailUpdatedAt: new Date(),
        },
      }
    );
    return { ok: true, status: 'sent', emailId: data?.id || null };
  } catch (err) {
    await db.collection('orders').updateOne(
      { _id: order._id },
      {
        $set: {
          confirmationEmailStatus: 'failed',
          confirmationEmailError: String(err?.message || 'Email send failed'),
          confirmationEmailUpdatedAt: new Date(),
        },
      }
    );
    return { ok: false, status: 'failed', error: String(err?.message || 'Email send failed') };
  }
}
