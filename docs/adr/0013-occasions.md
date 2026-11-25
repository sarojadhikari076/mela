# 0013. A family's function is its own root, scoped to the people the family trusts

**Status:** Proposed, accepted when K1 lands · Log: 1100, amended by 1105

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

1. **An `Occasion` is a root no organisation owns.** Its people are `OccasionMember` rows: the host
   as role `HOST`, holding every permission, and up to ten co-hosts (doc 22's delegates,
   generalised) with permissions `PLAN`, `VENDORS`, `MONEY`, `GUESTS`, `GATE`, `GIFT_TABLE` and
   `GIFTS`. `GATE` lets a co-host count arrivals without reading the guest list, as door staff do.
   Each member proves their own number, or an account proves it (ADR 0012). Which occasions a
   number reaches is read afresh on every request from the live member rows, which the family page
   asks too (decisions 922, 923 and 1118); nothing about it is stored with a proof.
2. **It is scoped like a tenant, in ADR 0003's three places.**
   - *The schema.* Child rows carry `occasion_id`, with composite foreign keys to
     `(id, occasion_id)`, so a row can't reference another occasion's parent.
   - *The client.* An occasion-scoped Prisma extension (`core/occasion-scope/`) adds the occasion
     to every query over `OCCASION_MODELS` and throws on a model or operation it can't scope; it
     shares its argument rewriting with the tenant client. `scoped-models.spec.ts` replaces
     `tenant-models.spec.ts` and decides every model as a tenant's, an occasion's or the
     platform's; `Booking`, which carries both, is an `OCCASION_LINK` the tenant client never
     follows.
   - *The tests.* Authorization tests derived from the `/v1/occasions` routes prove that no proof
     is refused, a stranger is told nothing exists, and one occasion's member reaches no other's.
3. **The routes are `/v1/occasions`, with the family's proof**, not `/v1/me`, which means a
   Better Auth user. `@RequireOccasion(ability)` checks the proof, loads the member and enters the
   occasion's scope; a number that reaches nothing is told 404, as the family page is today.
4. **Organisations reach an occasion only through ports `occasions` exports.** A vendor reads a
   request's brief while it is a recipient, and its own booking's rows of the run sheet once booked.
   A venue reads counts (the headcount, arrivals) through `OccasionCounts`. No organisation's tenant
   client lists an occasion model.
5. **A palace's `Booking` gains `occasionId`**, written only through `FamilyBookings.link()`, which
   `occasions` calls, so `bookings` never imports `occasions`. A booking for a family's mobile links
   to that host's occasion only when exactly one planning occasion fits its day, or makes one,
   which the family opens by proving the number. Once the host has proved their number, a venue
   correcting the booking's number changes only the booking's contact, not who hosts the function
   (this amends decision 923).
6. **Ticketing records stay with whoever runs the door.** A function at a venue keeps its private
   event in the venue's organisation (decision 930), so the venue's door works as now. A function
   at home gets its private event in a Mela-owned functions organisation. Its co-hosts with `GATE`
   scan it through a `FunctionDoor` port that enters that one event's scope with no membership
   (`TenantContext.enterFunctionDoor`), and a scanner screen in Mela built on `@mela/door-core`, so
   the signed codes, offline vault and manifests are the door's own. Mela's existing
   `function-gate` screen proves a family's number; it is not a door.
7. **One migration moves the family pack, in two halves.** The expand half makes an occasion for
   each booking with family data **with the booking's own id**, and each delegate a member with the
   delegate's id, then fills `occasion_id` beside the old keys, with a trigger so a release still
   running the old code writes valid rows. Because the ids are kept, gift seals (`giftContext`
   binds the id), shared links and pushes in flight stay valid, and no gift is re-sealed;
   `resealGifts` stays for key rotation. The contract half, released after the owner has tested
   the first, drops the old keys, the delegates' table and the trigger. `GivenGift` is keyed by the
   host's number and stays as it is.

## Consequences

- Functions at home, and functions with several vendors and venues, work.
- The venue's separation from the family's data becomes structural, a different scope, rather than
  a rule each venue route keeps. The test that reads venue responses for families' names stays.
- There are two scoping mechanisms to maintain, and every new table is assigned to one of them or
  to the platform.
- An occasion made from a booking shares its id, which couples two identities. Only booking-made
  occasions do, and a test holds gift contexts to the occasion's id.
- No transaction can span the occasion and tenant clients, as each throws on the other's models, so
  steps that cross them compensate, as `FunctionPasses.issue` already does.
- The Mela-owned functions organisation is special: the console filters it out of lists, it pays no
  fees, its events are never listed, no person is its member, and view grants refuse it. Its audit
  log collects every family's gate actions, by code only.
- The migration touches the most private data Mela holds, the sealed gifts, so it is built test
  first and proves every gift opens after it, and runs on real data only once the accountant and
  lawyer have answered doc 22's questions. Production holds only demo data until the 4 December
  wipe.

## Alternatives considered

- **The family as an organisation of its own.** ADR 0003 would apply unchanged, but every business
  feature (the console's lists, plans, limits, invoices, discovery) would have to exclude thousands
  of families, and co-hosts would need Better Auth memberships and accounts, which families don't
  need today.
- **Keep the family pack on the venue's booking.** No functions at home, and no vendor but the
  venue.
- **A hidden organisation per home function, for its event.** Thousands of organisations that exist
  only to hold one private event each; the event scope does the same job inside one.
- **Re-sealing every gift under a new occasion id.** Possible through `resealGifts`, but it makes
  `openGift` try two contexts until the run finishes, which keeping the booking's id avoids.
