# 0007. Stripe Connect direct charges, behind a provider seam

**Status:** Accepted · Log: 008, 427

## Context

Organisers should be the merchant of record and receive their money directly, with Mela's fee
taken at the source. Nepal's buyers pay with Khalti and eSewa, which have no equivalent of Connect:
Mela would collect and pay organisers out itself, which needs a Nepal company, merchant agreements
and a lawyer's view.

## Decision

In the UK and abroad, payments are Stripe Connect direct charges with an application fee, on the
organiser's connected account (Accounts v2). Every provider is a `PaymentProvider` (an abstract
class in the payments module), so checkout, reconciliation and refunds don't know which one
they're talking to. Khalti and eSewa are built behind it and run in their test environments until
the paperwork exists; the storefront shows only what is live.

## Consequences

- Adding a provider is an adapter and its tests, not a change to checkout.
- A provider that can't send refunds (eSewa) records what is owed for support to return by hand.
