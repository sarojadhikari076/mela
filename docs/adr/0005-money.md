# 0005. Money is integers with a currency, and the server prices everything

**Status:** Accepted · Log: 011, 432, 731

## Context

Mela sells in several currencies (pounds, dollars, rupees and more), with fees, discounts, VAT
and Nepal's entertainment tax. Floating point and client-computed totals are the classic ways a
ticketing system loses money or overcharges a buyer.

## Decision

Every amount is an integer in minor units with its currency, a `Money` from `packages/pricing`.
Fees, discounts and tax are pure functions with property-based tests. The browser sends ticket
ids and quantities, never a price; the server prices the basket, and before accepting a payment it
compares the provider's own figure with its price. Headline prices include every mandatory fee.
Amounts are written by one formatter: rupees in lakh and crore, whole unless there are paisa.

## Consequences

- Webhooks are idempotent by a unique `(provider, event_id)` index, and every provider mutation
  carries an idempotency key; re-pricing a basket starts a new payment attempt with a new key.
- A reconciliation job asks the provider about any payment that started and has no order.
