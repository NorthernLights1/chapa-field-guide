import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createChapa, formatETB, localPhone, parseETB, readWebhook } from './chapa.mjs';

const answering = (status, body) =>
  createChapa('test-key', { fetch: async () => new Response(JSON.stringify(body), { status }) });
const payout = { reference: 'wd_1', amountCents: 970, bankCode: 855, account: '0911234567', accountName: 'A' };

test('amounts are exact', () => {
  assert.equal(parseETB(250.5), 25050);
  assert.equal(parseETB('250.50'), 25050);
  assert.equal(parseETB(0.29), 29);
  assert.equal(formatETB(905), '9.05');
  for (const bad of ['1.234', '-1', '1e3', '', null, NaN]) assert.throws(() => parseETB(bad));
  for (const bad of [0, -1, 1.5]) assert.throws(() => formatETB(bad));
});

test('phones become local', () => {
  for (const p of ['+251911234567', '251911234567', '0911234567']) assert.equal(localPhone(p), '0911234567');
  assert.throws(() => localPhone('12345'));
});

test('webhook: raw body with escaped slashes, right header only', () => {
  const sign = (text) => createHmac('sha256', 's').update(text).digest('hex');
  const raw = Buffer.from('{"event":"payout.success","u":"https:\\/\\/x","reference":"wd_1","tx_ref":"other"}');
  assert.deepEqual(readWebhook(raw, sign(raw), 's'), { event: 'payout.success', reference: 'wd_1' });
  assert.equal(readWebhook(raw, sign(JSON.stringify(JSON.parse(raw))), 's'), null);
  assert.equal(readWebhook(raw, sign('s'), 's'), null); // chapa-signature's value
  assert.equal(readWebhook(raw, undefined, 's'), null);
  assert.throws(() => readWebhook(JSON.parse(raw), sign(raw), 's'));
});

test('payout: only a clear refusal is refused', async () => {
  const outcome = async (status, body) => (await answering(status, body).sendPayout(payout)).outcome;
  assert.equal(await outcome(200, { status: 'success' }), 'queued');
  assert.equal(await outcome(400, { status: 'failed', message: 'Insufficient Balance' }), 'refused');
  for (const s of [200, 408, 409, 429, 500]) assert.equal(await outcome(s, { status: 'failed' }), 'unknown');
  const down = createChapa('k', { fetch: async () => { throw new Error('timeout'); } });
  assert.equal((await down.sendPayout(payout)).outcome, 'unknown');
  const html = createChapa('k', { fetch: async () => new Response('<html>', { status: 403 }) });
  assert.equal((await html.sendPayout(payout)).outcome, 'unknown');
});

test('payout request is what Chapa accepts', async () => {
  let sent;
  const c = createChapa('k', { fetch: async (url, o) => { sent = { url, ...o }; return new Response('{}'); } });
  await c.sendPayout(payout);
  assert.equal(sent.url, 'https://api.chapa.co/v1/transfers');
  assert.equal(sent.headers.Authorization, 'Bearer k');
  assert.deepEqual(JSON.parse(sent.body), {
    account_name: 'A', account_number: '0911234567', amount: '9.70',
    currency: 'ETB', reference: 'wd_1', bank_code: 855,
  });
});

test('verify payout', async () => {
  const good = { status: 'success', reference: 'wd_1', amount: 9.7, charge: 0.19, currency: 'ETB' };
  const state = async (data, opts, http = 200) =>
    (await answering(http, { data }).verifyPayout({ reference: 'wd_1', amountCents: 970, ...opts })).state;
  assert.equal(await state(good), 'success');
  assert.equal(await state({ ...good, amount: 9.51 }), 'mismatch');
  assert.equal(await state({ ...good, amount: 9.51 }, { feeFromTransfer: true }), 'success');
  assert.equal(await state({ ...good, currency: 'USD' }), 'mismatch');
  assert.equal(await state({ ...good, status: 'failed/cancelled' }), 'failed');
  assert.equal(await state({ ...good, status: 'failed', reference: 'wd_2' }), 'mismatch');
  assert.equal(await state({ ...good, status: 'pending' }), 'pending');
  for (const data of [null, [null], { status: 'new' }]) assert.equal(await state(data), 'unknown');
  assert.equal(await state(good, {}, 404), 'unknown');
});

test('deposit', async () => {
  const url = 'https://checkout.example/x';
  const c = answering(200, { status: 'success', data: { checkout_url: url } });
  assert.equal(await c.startDeposit({ txRef: 'dp_1', amountCents: 2000 }), url);
  const v = answering(200, { data: { status: 'success', tx_ref: 'dp_1', amount: 20, charge: 0.5, currency: 'ETB' } });
  assert.deepEqual(await v.verifyDeposit({ txRef: 'dp_1', amountCents: 2000 }),
    { state: 'success', amountCents: 2000, chargeCents: 50 });
  assert.equal((await v.verifyDeposit({ txRef: 'dp_1', amountCents: 9999 })).state, 'mismatch');
});

test('the copy in the skill matches this client', () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const guide = read('../../plugins/chapa-field-guide/skills/chapa-field-guide/references/node-client.md');
  assert.ok(guide.includes('```js\n' + read('./chapa.mjs') + '```\n'));
});
