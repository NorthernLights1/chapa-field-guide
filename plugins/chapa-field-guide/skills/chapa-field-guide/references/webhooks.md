# Webhooks

Set the URL and a secret hash in the dashboard, and turn **Receive webhook** on.
Nothing was sent until it was on [O].

## Signature

| Header | Contains | Use |
|---|---|---|
| `x-chapa-signature` | HMAC-SHA256 of the event body | **yes** |
| `chapa-signature` | HMAC-SHA256 of the secret under itself | **no** |

Chapa's docs say either header is enough [D]. Do not accept `chapa-signature`
alone: it is the same on every request, so it proves nothing about the body.

**Verify the raw bytes.** Chapa's sample hashes `JSON.stringify(req.body)` [D].
The signed text writes `/` as `\/` [O], and re-serialising loses that, so the
sample rejects a genuine event that contains a slash. Checking the raw body
worked in live [O].

`readWebhook` is in `node-client.md`.

```js
import { readWebhook } from './chapa.mjs';

app.post('/webhooks/chapa', express.raw({ type: '*/*' }), async (req, res) => {
  const event = readWebhook(req.body, req.get('x-chapa-signature'), 'YOUR_WEBHOOK_SECRET');
  if (!event) return res.sendStatus(401);
  await saveEvent(event);   // commit first; a worker then calls verify
  res.sendStatus(200);
});
```

Load the real key from an environment variable. Never write it out or ask for it
in chat.

Register this route before any `express.json()`, which would consume the body.

## Events

- `charge.success`, `charge.failed/cancelled`, `charge.refunded`,
  `charge.reversed`: your ID is `tx_ref`
- `payout.success`, `payout.failed/cancelled`: your ID is `reference`

## Rules

- No timestamp is signed, so replays look valid. Dedupe, and always verify.
- Take only the event name and your ID from the body. Read amounts from verify.
- Without a `200`, Chapa retries every 10 minutes, up to 10 times over 72 hours
  [D]. Events we refused with `401` were not seen again unless resent from the
  dashboard [O], so keep the polling job.

## Debugging

The dashboard shows each attempt: open the transaction, then Webhooks. It has
the payload, headers, your answer and a Resend button [O]. If nothing arrives,
check you are in the right business: each has its own URL [O].
