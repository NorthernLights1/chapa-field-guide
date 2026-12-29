# Client rules

Write the client in the user's own language and style. Keep it small and server
side only. These rules carry the parts that are easy to get wrong.

## Amounts and phones

- Hold amounts as integer cents. Convert only at the edge.
- Reading: accept a number or a string with up to two decimals. Reject anything
  else rather than round it. Split the text at the point; do not multiply a float.
- Writing: always a string with two decimals, such as "9.05". Refuse zero,
  negatives and fractions of a cent.
- Turn `+2519...` and `2519...` into `09...` (and `07...` the same way). Refuse
  anything that is not ten digits after that.

## Every call

- Set a timeout (we use 20 seconds) and refuse redirects.
- A timeout, a network error or a body that is not a JSON object all mean "no
  readable answer". Chapa may still have acted. Never treat it as a refusal.
- Load the key from server configuration and fail at startup if it is missing.

## Verify, for deposits and payouts

Return one of five states. Check in this order:

1. Not a 200, or `data` is missing, a list or not an object: **unknown**.
2. `pending`: **pending**.
3. Not `success`, `failed`, `cancelled` or `failed/cancelled`, in any letter
   case: **unknown**.
4. The reference in `data` is not the one you asked for: **mismatch**.
5. One of the failed words: **failed**.
6. `success` with a readable `amount` and `charge`, currency `ETB`, and the
   amount you expect: **success**. Otherwise **mismatch**.

For a deposit compare `tx_ref`. For a payout compare `reference`, or `tx_ref`
when `reference` is empty.

Expected amount: `amount` equals what you sent. The exception is a payout when
the dashboard makes customers pay, where `amount + charge` equals it.

Return the charge as well, so it can be booked. A mismatch goes to a person.

## Starting a deposit

Return the checkout link only for a 200 whose `status` is `success`. Anything
else is unclear or refused: keep the deposit pending and let verify decide.

## Sending a payout

Return one of three outcomes, from the table in `payouts.md`: queued, refused or
unknown. Never retry inside the client, and turn off any automatic retry in the
HTTP library.

## Tests to write

- Amounts: 250.5, "250.50" and 0.29 read exactly; "1.234", "-1" and "" fail.
- A signature over the raw bytes passes, and fails after one byte changes.
- A payout timeout, a 500 and a 429 give unknown. A 400 gives refused.
- Verify with a list holding null gives unknown.
- Verify with the wrong amount, currency or reference gives mismatch.
- `failed/cancelled` gives failed.
