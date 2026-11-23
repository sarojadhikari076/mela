# 0012. Buyers have accounts, which reach orders through the contacts they prove

**Status:** Accepted · Log: 973

## Context

Buyers have had no accounts. A code sent to an email address, or to a mobile proved at checkout,
finds their tickets (decision 455), and a link's token opens one order. A native buyer app needs
tickets and family pages to follow a person to a new phone, and the owner wants one account across
the web and the app.

## Decision

Buyers can sign up and in on the storefront and in Mela in five ways: email and password, a code
by email, a code by text, Google and Apple. A buyer account is a Better Auth user with no
organisation. It reaches the orders placed with the contacts it has proved, and the family pages
its proved mobile opens. No order is moved, merged or re-pointed. Guest checkout, Find my tickets
and every link keep working without an account.

## Consequences

- Decision 455's rule holds: a number typed on an order reaches nothing until it is proved, and the
  address an order was placed with decides who reaches it.
- A proof lasts a year (decision 1059): numbers are reissued, so a contact proved longer ago
  reaches, exports and erases nothing until a new code proves it again.
- Deleting an account runs through the existing erasure, and Apple requires it inside the app.
- Texted codes cost money and invite SMS pumping, so they go through `CodeAllowance`'s limits and
  `SMS_COUNTRIES` only, and app sessions last 60 days.
- Doc 09's privacy rows and the legal pages change when this is built (doc 12's B1).
