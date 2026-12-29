# Chapa Field Guide

A free agent skill for developers integrating [Chapa](https://chapa.co)
payments in Ethiopia. It gives your coding agent the exact calls, plus the
behaviour we only found by running real payments.

**Unofficial. Not affiliated with or endorsed by Chapa.** Their
[documentation](https://developer.chapa.co) is the authority. Every finding here
is dated and marked as documented, observed or inferred.

## What it covers

- Deposits: hosted checkout, then verify
- Payouts to telebirr and banks, without paying anyone twice
- Fees we saw, and the dashboard setting that can charge customers twice
- Webhooks: which signature header to trust, and why to use the raw body
- What test mode cannot tell you
- Rules for writing a safe client, and a small tested Node one in `examples/node`

## Install

Claude Code:

```
claude plugin marketplace add NorthernLights1/chapa-field-guide
claude plugin install chapa-field-guide@northernlights1
```

Codex: run `codex plugin marketplace add NorthernLights1/chapa-field-guide`,
then install it from `/plugins`.

Any other agent: copy `plugins/chapa-field-guide/skills/chapa-field-guide` into its skills folder.

Then ask, for example: "Add Chapa withdrawals to telebirr to my app."

## What it runs

Nothing by itself: no hooks, no server, no telemetry. The plugin is text
only. The example client in `examples/node` calls only `api.chapa.co`, and only
when you run it with your own key.

Run its tests, which use no network:

```
node --test examples/node/chapa.test.mjs
```

## Before you go live

Money moves for real. Make one small live deposit and one small live payout
before opening to customers, and check fees and settlement with Chapa.

## Corrections

Chapa may have changed since these notes were made. Open an issue with what you
saw and the date. Remove keys, phone numbers and transaction references first.

## Author

Built by [Temesgen Gebrekidan](https://et.linkedin.com/in/temesgen-gebrekidan-080aa210a), a developer in Ethiopia working on payment integrations.
Work enquiries: temesgen.gebrekidan@massivedynamic.dev

MIT licensed.
