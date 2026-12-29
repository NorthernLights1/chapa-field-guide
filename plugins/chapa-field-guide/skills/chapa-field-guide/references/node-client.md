# Node client

Node 18+, no dependencies. Save it in the user's server code as `chapa.mjs`, or
port it to their language. Amounts are integer cents.

Create it once with `createChapa(secretKey)`. Load the real key from an
environment variable. Never write it out or ask for it in chat.

```js
// Unofficial minimal Chapa client. Node 18+, no dependencies.
// Amounts are integer cents. Server side only.
import { createHmac, timingSafeEqual } from 'node:crypto';

const FAILED = new Set(['failed', 'cancelled', 'failed/cancelled']);

/** "250.50", "250.5" or 250.5 to 25050. Throws rather than round. */
export function parseETB(value) {
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string' || !/^\d{1,12}(\.\d{1,2})?$/.test(text)) {
    throw new Error('not a decimal ETB amount');
  }
  const [birr, cents = ''] = text.split('.');
  return Number(birr) * 100 + Number(cents.padEnd(2, '0'));
}

export function formatETB(cents) {
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('cents must be a positive integer');
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

/** +2519..., 2519... or 09... to 09..., the form Chapa accepts. */
export function localPhone(phone) {
  const local = String(phone).replace(/^\+?251/, '0');
  if (!/^0[79]\d{8}$/.test(local)) throw new Error('not an Ethiopian mobile number');
  return local;
}

/**
 * Checks x-chapa-signature over the raw body. Returns { event, reference }, or
 * null if it is not authentic. Take nothing else from the body: call verify.
 */
export function readWebhook(rawBody, signature, secret) {
  if (!secret) throw new Error('webhook secret is required');
  if (!Buffer.isBuffer(rawBody)) throw new Error('pass the raw body Buffer, not parsed JSON');
  if (!/^[0-9a-f]{64}$/i.test(signature ?? '')) return null;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  if (!timingSafeEqual(Buffer.from(signature, 'hex'), expected)) return null;
  const body = JSON.parse(rawBody.toString('utf8'));
  const payout = String(body.event).startsWith('payout.');
  return { event: body.event, reference: payout ? body.reference : body.tx_ref };
}

export function createChapa(secretKey, { fetch: fetchFn = fetch, timeoutMs = 20_000 } = {}) {
  if (!secretKey) throw new Error('secret key is required');

  // Returns null when there is no readable answer, so Chapa may have acted.
  async function call(method, path, body) {
    try {
      const res = await fetchFn(`https://api.chapa.co${path}`, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
        headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
      });
      const json = await res.json();
      return json && typeof json === 'object' ? { http: res.status, json } : null;
    } catch {
      return null;
    }
  }

  // state: success | failed | pending | unknown | mismatch
  async function verify(path, reference, matches) {
    const answer = await call('GET', path + encodeURIComponent(reference));
    const data = answer?.json.data;
    if (answer?.http !== 200 || !data || typeof data !== 'object' || Array.isArray(data)) {
      return { state: 'unknown' };
    }
    const status = String(data.status).toLowerCase();
    if (status === 'pending') return { state: 'pending' };
    if (status !== 'success' && !FAILED.has(status)) return { state: 'unknown' };
    if (!matches.reference(data)) return { state: 'mismatch' };
    if (status !== 'success') return { state: 'failed' };
    try {
      const amountCents = parseETB(data.amount);
      const chargeCents = parseETB(data.charge);
      const ok = data.currency === 'ETB' && matches.amount(amountCents, chargeCents);
      return { state: ok ? 'success' : 'mismatch', amountCents, chargeCents };
    } catch {
      return { state: 'mismatch' };
    }
  }

  return {
    /** Save txRef before calling. Returns the checkout URL, or null if unclear or refused. */
    async startDeposit({ txRef, amountCents, phone, returnUrl }) {
      if (!txRef) throw new Error('txRef is required');
      const answer = await call('POST', '/v1/transaction/initialize', {
        amount: formatETB(amountCents), currency: 'ETB', tx_ref: txRef,
        phone_number: phone && localPhone(phone), return_url: returnUrl,
      });
      return answer?.http === 200 && answer.json.status === 'success'
        ? answer.json.data?.checkout_url ?? null
        : null;
    },

    verifyDeposit({ txRef, amountCents }) {
      return verify('/v1/transaction/verify/', txRef, {
        reference: (d) => d.tx_ref === txRef,
        amount: (amount) => amount === amountCents,
      });
    },

    /**
     * Call once per reference, ever, after committing it as "submitting".
     * queued: not paid yet, verify it. refused: nothing left, release the hold.
     * unknown: keep the hold and verify; never resend.
     */
    async sendPayout({ reference, amountCents, bankCode, account, accountName }) {
      if (!reference) throw new Error('reference is required');
      const answer = await call('POST', '/v1/transfers', {
        account_name: accountName, account_number: account, amount: formatETB(amountCents),
        currency: 'ETB', reference, bank_code: bankCode,
      });
      if (!answer) return { outcome: 'unknown' };
      const { http, json } = answer;
      if (http === 200 && json.status === 'success') return { outcome: 'queued' };
      const refused = http >= 400 && http < 500 && ![408, 409, 429].includes(http);
      return { outcome: refused ? 'refused' : 'unknown', message: json.message };
    },

    /** feeFromTransfer: true when the dashboard makes customers pay the fee. */
    verifyPayout({ reference, amountCents, feeFromTransfer = false }) {
      return verify('/v1/transfers/verify/', reference, {
        reference: (d) => (d.reference || d.tx_ref) === reference,
        amount: (amount, charge) => amount + (feeFromTransfer ? charge : 0) === amountCents,
      });
    },
  };
}
```
