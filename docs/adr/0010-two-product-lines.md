# 0010. Party-palace bookings are a second product on the same platform

**Status:** Accepted · Log: 660 to 669

## Context

Nepal's party palaces and banquet halls run their bookings from paper diaries and phone calls,
take advances in cash and by wallet, and have quiet dates that ticketed events could fill. They are
a market with no good software, and the people who run them already sell tickets for events.

## Decision

Venues are new modules beside ticketing (`venues`, `bookings`, `messaging`) on the same platform:
the same organisations, members, roles, audit log, tenancy and outbox. An organisation offers
tickets, a venue, or both, and what it offers changes its menus, not its routes. Families pay the
palace directly; Mela records the money and issues receipts but holds none of it.

## Consequences

- Palaces are sellable now, without the licences rupee ticketing needs.
- The booking book reuses the platform's guarantees: double bookings are refused by a database
  constraint (ADR 0002), and every step is one audited transaction.
