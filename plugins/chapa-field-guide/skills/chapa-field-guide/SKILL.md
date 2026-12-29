---
name: chapa-field-guide
description: Integrate or debug Chapa payments in Ethiopia (api.chapa.co) - deposits and hosted checkout, payouts, withdrawals and transfers to telebirr or banks, verify calls, webhook signatures, balances, fees and test mode. Use when code or a question mentions Chapa, CHASECK keys, tx_ref, x-chapa-signature, or withdrawing to telebirr through Chapa.
license: MIT
---

# Chapa field guide: deposits and withdrawals

Unofficial guide. Labels: **[D]** in Chapa's docs (read October 2026), **[O]**
observed in October-November 2026, **[I]** inferred. Chapa may have
changed since. If something disagrees, tell the user and test it.

## Read what the task needs

- Taking money in: `references/deposits.md`
- Sending money out: `references/payouts.md`
- Webhook endpoint: `references/webhooks.md`
- An odd error, test mode, or planning a launch: `references/findings.md`
- Writing code: `references/node-client.md` has a tested Node client. Copy or port it.

## Calls

Base `https://api.chapa.co`. Test and live share it; the key decides. Send
`Authorization: Bearer <secret key>` from the server only.

| Purpose | Call |
|---|---|
| Start a deposit | `POST /v1/transaction/initialize` |
| Verify a deposit | `GET /v1/transaction/verify/{tx_ref}` |
| Send a payout | `POST /v1/transfers` |
| Verify a payout | `GET /v1/transfers/verify/{reference}` |
| Bank codes | `GET /v1/banks` |
| Balance | `GET /v1/balances` |

## What Chapa charges

| | Fee we saw | Example |
|---|---|---|
| Deposit | about 2.5%, taken out of the deposit [O] | customer pays 100, you receive about 97.50 |
| Withdrawal to telebirr | about 2%, on top by default [O] | send 100, your balance drops about 102 |

Seen on telebirr: 0.50 on a 20 ETB deposit, and 0.19 on a 9.70 ETB withdrawal
(twice). Rates can change and can differ by account or bank. Never hardcode one:
quote with a configurable estimate (we use 3%, a little above the real fee) and
book the `charge` that verify reports.

A dashboard setting decides who pays: Settings > Account Settings has one
dropdown for transaction fees and one for transfer fees. Your code must match it.
Read the fee section of the deposits or payouts file before writing amounts.

## Rules that protect money

1. Create a random reference and commit it to the database before calling Chapa.
   Never reuse one.
2. Give value only after a verify call matches the reference, currency and
   amount. Never on a redirect, a callback or a webhook body alone.
3. Submit each payout once. A timeout, a 5xx or an unclear answer means unknown:
   keep the money held and verify. Do not resend and do not refund.
4. Make crediting and refunding idempotent: change status and ledger in one
   transaction, under a row lock.
5. Poll verify on a timer as well as taking webhooks. Webhooks get lost.
6. Store money as integer cents. Never do float arithmetic on it.
7. Load keys from server configuration. Keep them out of the app, the repo, the
   logs and this chat.

Do not run a live payment or payout unless the user asks for that exact one.
