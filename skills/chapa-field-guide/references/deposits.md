# Deposits

1. Save a pending deposit with a random `tx_ref`.
2. `POST /v1/transaction/initialize`:

   ```json
   {
     "amount": "100.00",
     "currency": "ETB",
     "tx_ref": "dp_7f3a9c21e4",
     "phone_number": "0911234567",
     "return_url": "https://example.com/wallet"
   }
   ```

   Send the phone in local form, `09...`, not `+251...`.
3. Send the user to `data.checkout_url`.
4. On a webhook, and on a timer, `GET /v1/transaction/verify/{tx_ref}`.
5. On `success`, check `tx_ref`, `currency` and `amount`, then credit once.

`return_url` only brings the browser back. It proves nothing about payment.

## What to know

- **Fee:** `charge` came out of the deposit: about 2.5% on ours, so `amount` is
  what the customer paid and you receive `amount - charge` [O].
- **Customers-pay setting:** the fee is added at checkout, so the customer pays
  `amount + charge` and you receive the full `amount` [O]. Credit `amount`.
  **Verify looks the same under both settings** (`10` and `0.25` either way), so
  code cannot detect it. Subtracting the fee here charges the customer twice; we
  hit exactly that [O].
- **Failed status** is the single string `failed/cancelled` [O]. Match it, not
  only `failed`.
- **Amounts** came back from verify as JSON numbers (`250.5`) and in webhooks as
  strings (`"250.50"`) [O]. Accept both.
- **Unknown `tx_ref`:** verify answered `400`, not `404` [O].
- **Retry after a failed attempt:** in test mode, a checkout that failed once and
  was then paid still verified as `failed/cancelled` [O, twice]. In live, a
  cancelled telebirr push ended the checkout instead [O, once]. Start a new
  deposit after a failure, and keep re-verifying recently failed ones.
- **Settlement:** a deposit sat in `ledger_balance` and became
  `available_balance` by the next day [O, once].
