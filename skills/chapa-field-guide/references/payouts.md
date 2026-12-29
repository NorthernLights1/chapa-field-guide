# Payouts

## Flow

```
requested -> submitting -> submitted -> confirmed | failed
                  \-> unknown -> confirmed | failed   (verify or a person)
```

1. **Hold.** In one transaction, lock the balance, check it, hold the amount and
   save the withdrawal with a random `reference`. Dedupe the user's request with
   an idempotency key.
2. **Check cover.** `GET /v1/balances`, `ETB` row. Only `available_balance` can
   be sent; `ledger_balance` includes unsettled money [O].
3. **Mark `submitting` and commit**, then call once. If the process dies, the row
   shows money may have left.
4. **Record the answer** (table below).
5. **Verify** on a timer and on `payout.*` webhooks until it settles.
6. A `submitting` row with no answer after 10 minutes becomes `unknown`.

## Send

`POST /v1/transfers`

```json
{
  "account_name": "Abebe Kebede",
  "account_number": "0911234567",
  "amount": "100.00",
  "currency": "ETB",
  "reference": "wd_a8f3k2m9x1",
  "bank_code": 855
}
```

- `bank_code` comes from `GET /v1/banks`. telebirr was `855` [O]; look it up.
- For telebirr use `09...`. `+251...` got a `400`, "Account number must be
  between 4 and 18 digits" [O].
- Show the destination to the user and have them confirm it first.

| Answer | Meaning | Do |
|---|---|---|
| 200 and `"status": "success"` | queued, **not paid** | `submitted`, then verify |
| 4xx except 408, 409, 429 | refused | `failed`, release the hold |
| timeout, 5xx, 408, 409, 429, unreadable | unknown | keep the hold, verify |

This table holds only for the first and only submission. If a reference was ever
sent twice, a refusal of the second says nothing about the first.

## Verify

`GET /v1/transfers/verify/{reference}`

- `success`: match reference, currency and amount, then confirm. If they do not
  match, stop and send it to a person.
- `pending`, not found, empty data or an error: change nothing.
- `failed`, `cancelled`, `failed/cancelled`: release the hold.

"Not found" does not prove the transfer can never happen [I]. After a day, have
a person check the dashboard. A wrong "failed" pays the customer twice.

## Fees

About 2% on both of our telebirr payouts [O, twice, about 10 ETB each].
Chapa does not say whether payouts are priced separately from deposits, so ask
them for your rate on larger amounts and on banks.

Who pays depends on a dashboard setting:

| Setting | You send | Recipient gets | Your balance drops |
|---|---|---|---|
| Default: fee on top [O] | 9.70 | 9.70 | 9.89 |
| Customers pay: fee taken out [O] | 9.70 | 9.51 | 9.70 |

To make the customer pay under the default setting, hold the full amount and send
less. For a 100 ETB withdrawal with a 3% estimate: hold 100, send 97, and Chapa
charges about 1.94. Return the unused 1.06 to the customer's wallet after verify
reports the real `charge`. Show the amount they will receive before they confirm.

Under the default setting verify's `amount` equals what you sent. Under customers
pay, `amount + charge` does; pass `feeFromTransfer: true` to `verifyPayout`.
