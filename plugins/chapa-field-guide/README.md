# Chapa Field Guide

A free guide for developers adding [Chapa](https://chapa.co) payments in
Ethiopia: deposits, payouts to telebirr and banks, webhooks, fees, and what test
mode cannot tell you. Each finding is marked as documented, observed or inferred.

**Unofficial. Not affiliated with or endorsed by Chapa.** Their
[documentation](https://developer.chapa.co) is the authority.

This plugin is text only: one skill with reference pages. It has no hooks,
servers or scripts, and collects no data. The code it suggests runs in your own
app and calls `api.chapa.co` with your own key.

It is documentation: it makes no payments and connects to no account. It tells
your agent not to run a live payment or payout unless you ask for that one.

Install in Claude Code:

```
/plugin install chapa-field-guide --marketplace NorthernLights1/chapa-field-guide
```

## Examples

- "Add Chapa deposits to my Express app and credit each one only once."
- "Add withdrawals to telebirr through Chapa without risking a double payout."
- "My Chapa webhook signature never matches. Find out why."

Source, tests and issues: https://github.com/NorthernLights1/chapa-field-guide

MIT licensed. By Temesgen Gebrekidan.
