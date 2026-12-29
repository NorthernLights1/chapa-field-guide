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

**Verify the raw bytes.** Chapa's sample hashes the body after parsing it and
writing it out again [D]. The signed text puts a backslash before each slash
[O], and re-serialising loses that, so the sample rejects a genuine event that
contains a slash. Checking the raw body
worked in live [O].

Handle a request in this order:

1. Read the raw body bytes. Register this route before any JSON body parser,
   which would consume them.
2. Refuse with `401` unless the header is 64 hex characters.
3. Compute HMAC-SHA256 of the raw bytes with the secret hash and compare it to
   the header in constant time. Refuse with `401` if it differs.
4. Now parse the body. Take the event name and your ID, nothing else.
5. Save the event and commit, then answer `200`. A worker then calls verify.

Load the secret from server configuration. Never write it out or ask for it in
chat.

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
