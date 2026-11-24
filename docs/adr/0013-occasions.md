# 0013. A family's function is its own root, scoped to the people the family trusts

**Status:** Proposed, accepted when K1 lands · Log: 1100

## Context

The family pack (doc 22's P2) lives under a venue's booking. Delegates, households, the function's
event, gifts and the page from abroad carry the venue's `organization_id`, are reached through the
`FamilyBookings` port (decision 921), and are kept from the venue by code: no venue route reads them
but counts, and a test checks every venue response for a family's names.

Phase K (doc 24) needs what that shape can't give. A home bratabandha has no venue. A wedding has a
palace, a photographer, a decorator and a pandit, each a different organisation. A family plans
months before any of them is booked. ADR 0003 scopes data to an organisation, and a family is not
one.

## Decision

1. **An `Occasion` is a root no organisation owns.** Its host is a proven mobile, and its co-hosts
   are `OccasionMember` rows (doc 22's delegates, generalised), each proving its own number, or an
   account's proven contact (ADR 0012), with permissions. Which occasions a number reaches is read
   afresh on every request, as `FamilyReach` does now (decisions 922 and 923); nothing about it is
   stored with a proof.
2. **It is scoped like a tenant, in ADR 0003's three places.**
   - *The schema.* Child rows carry `occasion_id`, with composite foreign keys to
     `(id, occasion_id)`, so a row can't reference another occasion's parent.
   - *The client.* An occasion-scoped Prisma extension adds the occasion to every query over
     `OCCASION_MODELS` and throws on a model or operation it can't scope. `tenant-models.spec.ts`
     gains the third list, so every model is decided as a tenant's, an occasion's or the platform's.
   - *The tests.* Authorization tests derived from `/v1/me/occasions` routes prove that one
     occasion's member reaches no other occasion's rows.
3. **Organisations reach an occasion only through ports `occasions` exports.** A vendor reads a
   request's brief while it is a recipient, and its own booking's rows of the run sheet once booked.
   A venue reads counts (the headcount, arrivals), as now. No organisation's tenant client lists an
   occasion model.
4. **A palace's `Booking` gains `occasionId`**: the venue's record of its part. A booking for a
   family's mobile links to that host's occasion or makes one, which the family opens by proving
   the number, as it opens the family page today.
5. **Ticketing records stay with whoever runs the door.** A function at a venue keeps its private
   event in the venue's organisation (decision 930), so the venue's door works as now. A function
   at home gets its private event in a Mela-owned functions organisation, reached only by the
   occasion's members under the event scope `event-scope.ts` already gives staff, so the door's
   signed codes, offline vault and manifests work unchanged.
6. **One migration moves the family pack.** It makes an occasion for each booking with family data,
   its host the booking's mobile; delegates become members; households, the function's event link,
   gifts, abroad pages and blessings are re-keyed from `(booking, organisation)` to the occasion.
   Gifts are sealed against their booking's id (`giftContext`), so the migration re-seals them
   against the occasion's through `reseal-gifts.ts`. `GivenGift` is keyed by the host's number and
   stays as it is.

## Consequences

- Functions at home, and functions with several vendors and venues, work.
- The venue's separation from the family's data becomes structural, a different scope, rather than
  a rule each venue route keeps. The test that reads venue responses for families' names stays.
- There are two scoping mechanisms to maintain, and every new table is assigned to one of them or
  to the platform.
- The Mela-owned functions organisation is special: the console filters it out of lists, it pays no
  fees, its events are never listed, and no person is its member.
- The migration touches the most private data Mela holds, the sealed gifts, so it is built test
  first, proves every gift opens after it, and runs on real data only once the accountant and lawyer
  have answered doc 22's questions. Production holds only demo data until the 4 December wipe.

## Alternatives considered

- **The family as an organisation of its own.** ADR 0003 would apply unchanged, but every business
  feature (the console's lists, plans, limits, invoices, discovery) would have to exclude thousands
  of families, and co-hosts would need Better Auth memberships and accounts, which families don't
  need today.
- **Keep the family pack on the venue's booking.** No functions at home, and no vendor but the
  venue.
- **A hidden organisation per home function, for its event.** Thousands of organisations that exist
  only to hold one private event each; the event scope does the same job inside one.
