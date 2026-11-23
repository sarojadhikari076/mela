# 0006. Tickets are signed with derived keys and scan offline

**Status:** Accepted · Log: 014

## Context

A ticket is a QR code anyone can copy. Gates often have no signal. A stolen database must not let
anyone mint valid tickets, and a ticket must not be admitted twice at two gates.

## Decision

Each event's Ed25519 signing key is derived with HKDF from one secret and never stored. A ticket's
signature is verified against its own event's key and must resolve to that ticket's id, so a
swapped id fails. The door app is an installable PWA that downloads a signed manifest, admits
offline, and syncs when it can; replay is decided by a unique index on the server, and a ticket
let in at two doors while offline is flagged on sync.

## Consequences

- The signing secret is the system's most sensitive value (`runbooks/leaked-secret.md`). Since
  decision 1060 ticket keys come from `TICKET_SIGNING_KEYS` by id, so a key can be rotated and
  retired; with no list the one key is `k1`, `TICKET_SIGNING_SECRET`.
- Door staff keep working through a lost connection, and the organiser sees conflicts afterwards.
