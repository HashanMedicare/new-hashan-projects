import crypto from 'node:crypto';

export function isPayuConfigured(env = process.env) {
  return Boolean(
    env.PAYU_MERCHANT_KEY &&
      env.PAYU_MERCHANT_KEY.trim() &&
      env.PAYU_MERCHANT_SALT &&
      env.PAYU_MERCHANT_SALT.trim()
  );
}

export function getPayuMode(env = process.env) {
  const mode = String(env.PAYU_ENV || env.PAYU_MODE || 'test').trim().toLowerCase();
  return mode === 'live' || mode === 'production' ? 'live' : 'test';
}

export function getPayuActionUrl(env = process.env) {
  return getPayuMode(env) === 'live'
    ? 'https://secure.payu.in/_payment'
    : 'https://test.payu.in/_payment';
}

function sha512Hex(input) {
  return crypto.createHash('sha512').update(input, 'utf8').digest('hex');
}

export function computePayuRequestHash(fields, salt) {
  const {
    key = '',
    txnid = '',
    amount = '',
    productinfo = '',
    firstname = '',
    email = '',
    udf1 = '',
    udf2 = '',
    udf3 = '',
    udf4 = '',
    udf5 = '',
  } = fields;
  const raw = `${key}|${txnid}|${amount}|${productinfo}|${firstname}|${email}|${udf1}|${udf2}|${udf3}|${udf4}|${udf5}||||||${salt}`;
  return sha512Hex(raw);
}

export function verifyPayuResponseHash(params, salt) {
  if (!salt || !params || !params.hash) return false;
  const {
    status = '',
    udf1 = '',
    udf2 = '',
    udf3 = '',
    udf4 = '',
    udf5 = '',
    email = '',
    firstname = '',
    productinfo = '',
    amount = '',
    txnid = '',
    key = '',
    additionalCharges = '',
    hash = '',
  } = params;

  const base = `${salt}|${status}||||||${udf5}|${udf4}|${udf3}|${udf2}|${udf1}|${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
  const raw = additionalCharges ? `${additionalCharges}|${base}` : base;
  const expected = sha512Hex(raw);

  const a = Buffer.from(expected.toLowerCase(), 'utf8');
  const b = Buffer.from(String(hash).trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
