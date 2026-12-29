import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  computePayuRequestHash,
  getPayuActionUrl,
  verifyPayuResponseHash,
} from '../server/payu.mjs';

test('PayU test/live action URLs', () => {
  assert.equal(getPayuActionUrl({ PAYU_MODE: 'test' }), 'https://test.payu.in/_payment');
  assert.equal(getPayuActionUrl({ PAYU_MODE: 'live' }), 'https://secure.payu.in/_payment');
});

test('PayU SHA-512 request hash and response hash verification', () => {
  const key = '8hlKFp';
  const salt = 'testSalt123';
  const fields = {
    key,
    txnid: 'HP123456',
    amount: '550.00',
    productinfo: 'Hashan Projects (1 item)',
    firstname: 'Karthick',
    email: 'test@example.com',
  };
  const reqHash = computePayuRequestHash(fields, salt);
  assert.equal(reqHash.length, 128);

  const rawResp = `${salt}|success|||||||||||${fields.email}|${fields.firstname}|${fields.productinfo}|${fields.amount}|${fields.txnid}|${key}`;
  const respHash = crypto.createHash('sha512').update(rawResp, 'utf8').digest('hex');

  assert.equal(verifyPayuResponseHash({ ...fields, status: 'success', hash: respHash }, salt), true);
  assert.equal(
    verifyPayuResponseHash({ ...fields, status: 'success', amount: '1.00', hash: respHash }, salt),
    false
  );
  assert.equal(verifyPayuResponseHash({ ...fields, status: 'success', hash: 'tampered' }, salt), false);
});
