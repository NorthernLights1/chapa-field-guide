# Findings and launch checks

## Test mode cannot prove payouts work

Observed October 2026:

- A test transfer answered "queued", but verify returned `data: [null]`, for real
  and made-up references alike.
- Sending the same reference twice was accepted twice.
- The balance stayed 0 after test deposits.

## Errors

| Seen | Likely cause |
|---|---|
| `Account number must be between 4 and 18 digits` | `+251...` instead of `09...` |
| `Insufficient Balance` just after a deposit | it has not settled; check `available_balance` |
| `Invalid transaction reference` (400) on verify | Chapa does not know that `tx_ref` |
| Webhook signature never matches | wrong secret hash, or the body was parsed first |
| No webhooks | **Receive webhook** is off, or the URL is on another business |

## Not known

Ask Chapa in writing if your design depends on one of these:

- what a live transfer with an already used `reference` does
- whether "not found" on a payout is ever final
- the fee schedule and settlement times for your account

## Launch checks

1. Live deposit of a small amount; verify matches and is credited once.
2. Replay its webhook; nothing is credited again.
3. Cancel a deposit; it ends as failed.
4. Wait for `available_balance`, then send a small live payout to yourself.
5. Compare what arrived, verify's `charge` and the balance change.
6. Block the payout response in staging; the withdrawal becomes `unknown`, stays
   held and is not resent.
7. Keep a float: payouts spend settled money only.
8. Check which licences your business needs. Chapa approval is not one.
