# 08. API Design

## Style

REST over HTTPS with OpenAPI, under `/v1`. It suits a future public API, the mobile scanner and third-party integrations better than a TypeScript-only RPC layer.

**Contract flow**

```mermaid
flowchart LR
  z[Zod schemas in packages/contracts] --> n[Nest controllers validate]
  n --> o[OpenAPI document]
  o --> c[packages/api-client]
  c --> w[web, dashboard, scanner]
```

CI regenerates the OpenAPI document and fails if the committed copy is out of date. It does not yet detect a breaking change in the document itself (doc 11).

## Conventions

| Topic | Rule |
|---|---|
| Resources | Plural nouns, such as `/v1/organizations/:orgId/events/:eventId/ticket-types` |
| Actions | Sub-resources for commands, such as `POST /v1/organizations/:orgId/orders/:orderId/refunds` |
| IDs | UUIDv7 strings |
| Money | `{ "amountMinor": 2500, "currency": "GBP" }` |
| Dates | ISO 8601 UTC, and the event carries its timezone |
| Pagination | Organiser lists page by number: `?page=2&pageSize=25&q=&sort=&dir=`, returning `items`, `page`, `pageSize` and `total`, from `pageSchema` in contracts. Orders, attendees, the audit log and the console's lists also return `nextCursor`, which sent back as `after` seeks past the last row instead of skipping (decision 569); `total` stops counting at 10,000 and then carries `isTotalCapped`. Buyer-facing feeds stay cursor based: `?limit=50&cursor=...` |
| Filtering | Explicit query parameters, in a `strictObject` schema: a parameter the route doesn't know is a 400, not ignored (decision 551) |
| Errors | RFC 9457 `application/problem+json` with a stable `code`, every one listed in `PROBLEM_CODES` (`@mela/contracts`), which a spec holds equal to the API's error classes and the apps' words are checked against (decision 1067) |
| Idempotency | **No route reads an `Idempotency-Key` header**, and none should be sent. The property is held where it can be checked instead: a checkout carries the browser's `clientKey`, unique per event, so a retry returns the very checkout it made rather than a second one; Stripe is called with keys derived from our own ids; and nine invariants are unique or partial-unique indexes rather than code. This row used to claim the header was required, which was never true |
| Concurrency | `If-Match` with a version on organiser edits, so edits don't silently overwrite |
| Correlation | `X-Request-Id` accepted and returned, and included in all logs |
| Rate limits | Standard `RateLimit-*` headers, returning 429 |
| Validation | 422 `application/problem+json` with code `VALIDATION_FAILED`, listing each field in `meta.fields` |
| Busy | 503 with code `DATABASE_BUSY` and `Retry-After: 1` when the database gave up waiting for a lock another writer held past `lock_timeout`; nothing was written, so the client may try again (decision 1072) |
| Nullable fields | Written with `orNull(...)` from contracts, never a bare `.nullable()` on an unconstrained type. The document is OpenAPI 3.0, and Zod's 2020-12 spelling for the second one reached it untranslated and published as an array (decision 297). `nullable-spelling.spec.ts` checks every schema |
| Health | `/health/live` and `/health/ready` sit outside `/v1`. Readiness returns 503 with the same body when a dependency is down |
| Sign-in | Better Auth owns `/v1/auth/*`, so those routes are not in the OpenAPI document. Nobody has a password (ADR 0015): email and password are off, so `/sign-up/email`, `/sign-in/email`, every reset and `change-password` are 404. Everyone signs in *or* up the same way, in every app: an emailed code, `/v1/auth/email-otp/send-verification-otp` with `type: "sign-in"` (the only type it sends) then `/v1/auth/sign-in/email-otp`; a texted code, `/v1/auth/phone-number/send-otp` and `/v1/auth/phone-number/verify` with `{ phoneNumber, country }`, 422 for a mobile Mela doesn't text or a placeholder address; or Google and Apple at `/v1/auth/sign-in/social` and `/v1/auth/callback/:provider`, which join the account that already has the address the provider vouches for, ending that account's other sessions if nobody had proved it. The emailed code carries a button to the page that asked, `<page>#email=…&code=…` (`signInLinkOf` in `packages/contracts`), which signs in at a press. Each session records how it began, `CODE`, `GOOGLE` or `APPLE`, and when it passed two-step. Its organization routes are closed except `set-active`, because the organizations module owns those rules. `GET /v1/sign-in-methods` is public, and says which providers have credentials |
| Two-step verification | Per session (ADR 0015, decisions 249, 270, 596): an owner, admin or finance member's protected work (refunds, payout accounts, the team) and every Mela staff route ask a session made by a code to pass the authenticator app once, `/v1/auth/two-factor/verify-totp` or `verify-backup-code` on the signed-in session, which stamps it; Google's and Apple's sessions pass as they are. 403 `TWO_FACTOR_REQUIRED` while the app isn't set up (setting it up, `/v1/auth/two-factor/enable` with `{}`, needs no password and its first code passes the session), 403 `TWO_STEP_NEEDED` once it is, unless `TWO_FACTOR_REQUIRED=off`. Reading the app's secret, new backup codes, turning it off or setting it up again are 403 `TWO_STEP_NEEDED` to a session that hasn't passed. `GET /v1/me` returns `twoFactor: { enabled, enforced, passed }`, and `needsTwoFactor` in `packages/contracts` decides it for both sides |
| Who's signed in | `GET /v1/me` returns the person, their active organisation and every membership with its role, brand colour, any suspension and the `features` Mela has on for it (decision 498), so a dashboard page needs one call for all of it (decision 286), and the `language` the dashboard speaks to them; `PATCH /v1/me` with `{ language }` changes it (decision 442); `DELETE /v1/me` with `{ confirmEmail }` deletes the account, 409 `ACCOUNT_DELETION_BLOCKED` with the organisations in `meta` while it alone owns one with something still to come (decision 767). `GET /v1/me/sessions` lists where the person is signed in, an id per session and never its token, and `DELETE /v1/me/sessions/:sessionId` ends one of their others: 404 `SESSION_NOT_FOUND` for an id that isn't theirs, 409 `CURRENT_SESSION` for the one in use (decision 843); Better Auth's `/v1/auth/revoke-other-sessions` signs out everywhere else. `GET /v1/me/preferences` returns the person's own `startPage` and whether each switchable email is on, and `PATCH` with any of them changes those and answers with all of them; neither takes a person's id, so the session alone says whose (decisions 845 and 846). `GET /v1/me/organizations` lists each organisation the person is in with their role and `isOnlyOwner`, and `DELETE /v1/me/organizations/:organizationId` leaves one: 404 `MEMBER_NOT_FOUND` for one they aren't in, 409 `LAST_OWNER` for one they alone own (decision 848). `GET /v1/organizations` lists the same memberships on their own |

## Example error

```json
{
  "type": "https://mela.co.uk/errors/insufficient-capacity",
  "title": "Not enough tickets left",
  "status": 409,
  "code": "INSUFFICIENT_CAPACITY",
  "detail": "Only 2 Weekend Passes remain.",
  "requestId": "01J9Z8...",
  "meta": { "ticketTypeId": "...", "available": 2 }
}
```

## Authorization

Every route must declare a policy. `PolicyGuard` denies anything that does not, and a test fails if a route has none. Available today: `@Public()`, `@Authenticated()`, `@RequireAbility()` and `@RequirePlatformRole()`, with `@AllowWhileSuspended()` and `@RequireFeature()` beside them (the last refuses with 403 `FEATURE_OFF` while Mela has the feature off for the organisation, decision 498), in `apps/api/src/core/authorization/policy.ts`. The others below arrive with the features that need them.

`@RequireAbility(action, subject)` names what the route does rather than who may call it. The actions are `read`, `write` and `refund`, the subjects are the sixteen in `ABILITY_SUBJECTS`, and which roles hold each grant is the `GRANTS` table in `packages/contracts/src/ability.ts`, which the dashboard reads too (decision 294). A route every member may call says so as a grant every role holds, such as `@RequireAbility('read', 'Event')`, not as an empty role list.

Which events a member may touch is not part of the ability: it needs a per-request database read, so it stays in `TenantContext` and the tenant client's event scope (decision 282).

A user outside the organization gets 404 `ORGANIZATION_NOT_FOUND`, while a member with the wrong role gets 403 `FORBIDDEN`. `apps/api/test/authorization.test.ts` builds its tenant checks from the OpenAPI route list, so a new `:orgId` route is covered automatically. It also walks the live route list and asserts that every tenant route's grant is a published action and subject that at least one role holds, so a route can't quietly ask for something nobody can have.

A member of a suspended organisation can make reads, and only the writes marked `@AllowWhileSuspended()`: refunds, cancelling orders, door scans and replies to attendees. Anything else is 403 `ORGANIZATION_SUSPENDED` (decision 272). `@RequirePlatformRole()` routes answer anyone who isn't Mela staff with 404 (decision 270).

Cookie-authenticated mutations must come from an allow-listed `Origin`, enforced by `OriginGuard`.

```ts
@Authenticated()                             // any signed-in user
@Public()                                    // buyer storefront
@RequireAbility('refund', 'Order')           // organisation scoped, by what it does
@EventScoped()                               // door staff limited to one event
@BuyerToken('order')                         // signed link access
```

## Endpoint groups

**The generated `packages/api-client/openapi.json` is the list of routes, not this page.** It is
regenerated by `pnpm openapi`, and the README's count of its operations by `pnpm docs:facts`; a page
that tried to repeat it would be wrong within a week, and this one was. What follows is the **shape** — which groups exist, who may call
them, and the few rules that are not visible in a schema.

A line marked **(planned)** describes a route that does not exist yet, with the phase of doc 12
that builds it. Everything unmarked is live today, and
`apps/api/test/route-contracts.test.ts` keeps the document honest about what each one answers.

### Public

```
GET  /v1/public/events/:slug
GET  /v1/public/events/:slug/availability
GET  /v1/public/events?q=&city=&artist=&venue=&organizer=&category=&from=&to=&price=&maxPrice=&currency=&abroad=&featured=&cursor=&limit=
GET  /v1/public/cities
GET  /v1/public/cities/:slug
GET  /v1/public/artists/:slug
GET  /v1/public/venues/:slug
GET  /v1/public/organizers/:slug
GET  /v1/public/sitemap                 the artist and venue pages with something on
GET  /v1/invites/:code                   a function's public invitation (ADR 0015): its name, kind, day, setting, place and status, never its guests, people or money; 404 INVITATION_NOT_FOUND
```

Availability uses a short CDN cache of 2-5 seconds. It is advisory only, because the hold decides the truth.

The listing is one card per event at its next date, soonest first, keyset paged: `nextCursor` asks
for the page after, and is null on the last. A card's `fromPrice` is all-in and may be a minute
behind the event page (decision 523). `fromPaidPrice` is the cheapest paid ticket, set only when
`fromPrice` is free, and `featured` says staff chose the event rather than its being merely soon
(decisions 787, 788). Unknown parameters, a `maxPrice` without a `currency` and a
cursor that doesn't read back are refused with 422. An artist, venue or organiser page exists only
once something listed points at it, and answers 404 otherwise, exactly as for no such slug
(decision 526). None of these send `Cache-Control`, for the reason doc 20 gives.

### Checkout

```
POST   /v1/checkouts
GET    /v1/checkouts/:id
PATCH  /v1/checkouts/:id
POST   /v1/checkouts/:id/promo-code
DELETE /v1/checkouts/:id/promo-code
POST   /v1/checkouts/:id/payment                          { provider?, language? }, provider one of the checkout's paymentProviders
POST   /v1/checkouts/:id/payment/confirm
DELETE /v1/checkouts/:id                                cancels its open payment first; 409 PAYMENT_IN_PROGRESS once money is moving (decision 620)
POST   /v1/checkouts/:id/seats                            (planned) seating, doc 12 Phase 6
```

Tickets by phone (doc 07, decisions 453 and 454):

```
POST   /v1/checkouts/:id/phone-code                       { phone, country, channel }: texts the number a code
POST   /v1/checkouts/:id/phone-code/verify                { code }: the updated checkout, phone verified
```

A checkout says `sms`: the countries this server can text, the event currency's own country, and
the fee at home and abroad, or null on a free order or where no gateway is set up. Its totals carry
`messageFee`, which joins `total` once the number is proved. `PATCH` takes `phoneCountry` and
`phoneChannel`, and email may be empty. Starting a payment refuses `CONTACT_REQUIRED` with neither
an email nor a number proved on an order with something to pay. A code is refused
`PHONE_CODE_LIMIT` (429) past three a checkout, one a minute or five an hour a number;
`SMS_UNAVAILABLE` (503) past Mela's daily ceiling or when the gateway fails; `PHONE_UNREACHABLE`
when it refuses the number; `PHONE_NOT_TEXTABLE` (422) for anything but a mobile in a country Mela
texts; `PHONE_CHANNEL_NOT_OFFERED` (422) on a free order or a country no gateway here texts; and a
wrong, used or expired code is `PHONE_CODE_NOT_VALID`. Both routes have their own per-address
limit, ten in ten minutes. An order's detail carries `messageFee` beside `bookingFee`.

Each checkout has a secret token, so only the buyer holding it can access it. A checkout lists the ways it can be paid in `paymentProviders`; starting a payment names one, or takes the first (decision 437). Making a checkout and starting its payment both take the buyer's `language`, `en` or `ne` (decision 440).

### Buyer

```
POST /v1/ticket-lookups                 asks for a code by email, or by a mobile and its country (455)
POST /v1/ticket-lookups/verify          spends the code, and returns the orders it opens
GET  /v1/account/contacts               a signed-in account's proved contacts, its sign-in address first (1033)
POST /v1/account/contacts               asks for a code to an address or a mobile, as Find my tickets does
POST /v1/account/contacts/verify        spends the code; the contact joins this account, leaving any other
DEL  /v1/account/contacts/:id           removes one of this account's own contacts; 404 for anyone else's
GET  /v1/account/orders                 the orders the account's contacts reach, each with its open token
GET  /v1/account/family-sessions        a family session for each proved mobile a booking knows
PATCH /v1/account                      the account's own name and language, as PATCH /v1/me, on the side the storefront's session reaches (ADR 0015)
GET  /v1/account/invitations            the invitations sent to its proved mobiles and addresses, soonest first, each with its household's link (ADR 0015)
GET  /v1/orders/:code                   with a signed x-order-token: the email's, or an SMS's shorter one; says who sold it (organiserName) and how it was paid (paidWith, 866)
GET  /v1/orders/:code/tickets.pdf       with the same token
POST /v1/buyer-data                     asks for a code, with a purpose (decisions 315 and 319)
POST /v1/buyer-data/export              everything held about an email or a proved mobile
POST /v1/buyer-data/erasure             and the irreversible half, behind its own purpose
POST /v1/events/:slug/issues            public, rate limited. With x-order-token and orderCode, linked to that order
POST /v1/complaints                     public, rate limited as issue reports → {reference, dueAt} (decision 501)
POST /v1/vendor-interest                public, rate limited as issue reports: the vendor waitlist → {received} (1104)
GET  /v1/issues/:reference              with x-issue-token: status and the public thread
POST /v1/issues/:reference/messages     with x-issue-token: the reporter replies

GET  /v1/me/orders/:code                (planned) payment plans, doc 12 Phase 5
GET  /v1/me/tickets/:id                 (planned) the same
GET  /v1/me/tickets/:id/pdf             (planned) the same
GET  /v1/me/orders/:code/plan           (planned) the same
POST /v1/me/orders/:code/plan/payment-method   (planned) the same
POST /v1/me/orders/:code/plan/pay              (planned) the same
```

The planned `/v1/me/*` above is **not** a signed-in buyer's account, which is `/v1/account/*`
(ADR 0012): it is the self-service surface a payment plan needs, reached by the same emailed-code
proof the lookup routes use. `GET /v1/me` is a different thing entirely — the signed-in person,
with their organisations.

### Organiser

```
/v1/organizations/:orgId                           PATCH takes any of name, brandColor, currency and offers
/v1/organizations/:orgId/vat
/v1/organizations/:orgId/profile                   GET, PUT {about, links}: the public profile (decision 527)
/v1/organizations/:orgId/readiness                 GET: steps to a first sale or booking, for the member (decision 765)
/v1/organizations/:orgId/readiness/visibility      PUT {hidden}: hides or shows the home card, for that member only
/v1/organizations/:orgId/discovery/cities          GET: the cities an event can be listed in
/v1/organizations/:orgId/discovery/venues?q=&cityId=   GET: shared venues, for the event form
/v1/organizations/:orgId/discovery/artists?q=      GET: shared artists, for the lineup
/v1/organizations/:orgId/members
/v1/organizations/:orgId/members/:memberId
/v1/organizations/:orgId/invitations
/v1/organizations/:orgId/invitations/:invitationId
/v1/organizations/:orgId/invitations/:invitationId/resend
/v1/invitations/preview
/v1/invitations/accept
/v1/organizations/:orgId/attention                 GET, the bell: alerts, and attendee report counts for roles that work reports
/v1/organizations/:orgId/orders                    a page, with every status's count under every filter but the status (1082); an event's orders too
/v1/organizations/:orgId/audience
/v1/organizations/:orgId/sales?currency=           one currency at a time; left out, the one with the most orders (decision 431)
/v1/organizations/:orgId/sales/events/export      GET, CSV of every event's takings, fee and what the organiser receives
/v1/organizations/:orgId/sales/trend?days=&currency=
/v1/organizations/:orgId/sales/events
/v1/organizations/:orgId/events/:eventId/sales/trend?days=
/v1/organizations/:orgId/events/:eventId/ticket-types/:ticketTypeId/sales
/v1/organizations/:orgId/audit-log
/v1/organizations/:orgId/stripe
/v1/organizations/:orgId/stripe/onboarding-link
/v1/organizations/:orgId/stripe/refresh
/v1/organizations/:orgId/events                    a page, with every status's count under the search; ALL leaves archived out (1082)
/v1/organizations/:orgId/events/:eventId
/v1/organizations/:orgId/events/:eventId/readiness
/v1/organizations/:orgId/events/:eventId/publish
/v1/organizations/:orgId/events/:eventId/publish-schedule
/v1/organizations/:orgId/events/:eventId/unpublish
/v1/organizations/:orgId/events/:eventId/cancel
/v1/organizations/:orgId/events/:eventId/archive
/v1/organizations/:orgId/events/:eventId/duplicate    # Takes a name and start. The end and ticket dates follow
/v1/organizations/:orgId/events/:eventId/images
/v1/organizations/:orgId/events/:eventId/images/:imageId/complete
/v1/organizations/:orgId/events/:eventId/artwork
/v1/organizations/:orgId/events/:eventId/ticket-categories
/v1/organizations/:orgId/events/:eventId/ticket-categories/starter
/v1/organizations/:orgId/events/:eventId/ticket-categories/order
/v1/organizations/:orgId/events/:eventId/ticket-categories/:categoryId   PATCH, DELETE
/v1/organizations/:orgId/events/:eventId/ticket-types
/v1/organizations/:orgId/events/:eventId/ticket-types/:ticketTypeId       PATCH
/v1/organizations/:orgId/events/:eventId/ticket-types/:ticketTypeId/move
/v1/organizations/:orgId/events/:eventId/ticket-types/:ticketTypeId/status
/v1/organizations/:orgId/events/:eventId/ticket-types/:ticketTypeId/duplicate
/v1/organizations/:orgId/events/:eventId/pools
/v1/organizations/:orgId/events/:eventId/pools/:poolId
/v1/organizations/:orgId/events/:eventId/option-groups
/v1/organizations/:orgId/events/:eventId/option-groups/:groupId
/v1/organizations/:orgId/events/:eventId/promo-codes
/v1/organizations/:orgId/events/:eventId/promo-codes/batches
/v1/organizations/:orgId/events/:eventId/promo-codes/export
/v1/organizations/:orgId/events/:eventId/promo-codes/:promoCodeId        PATCH, DELETE
/v1/organizations/:orgId/events/:eventId/sales
/v1/organizations/:orgId/events/:eventId/orders    # ?q= searches codes, names and emails
/v1/organizations/:orgId/events/:eventId/attendees
/v1/organizations/:orgId/events/:eventId/attendees/export
PATCH /v1/organizations/:orgId/orders/:orderId/tickets/:ticketId        who a ticket is for, with If-Match
POST  /v1/organizations/:orgId/orders/:orderId/tickets/:ticketId/send   emails it to that person
/v1/organizations/:orgId/orders/export
/v1/organizations/:orgId/orders/:orderId/sensitive-answers
/v1/organizations/:orgId/events/:eventId/guests                       GET ?q=&status=, POST one guest
/v1/organizations/:orgId/events/:eventId/guests/:guestId              PATCH name, email and note, with If-Match
/v1/organizations/:orgId/events/:eventId/guests/:guestId/revoke       POST, voids tickets and gives places back
/v1/organizations/:orgId/events/:eventId/guests/export                GET, CSV
/v1/organizations/:orgId/events/:eventId/guests/template              GET, CSV with this event's ticket
/v1/organizations/:orgId/events/:eventId/guests/imports/preview       POST { csv, fileName, ticketTypeId }, changes nothing
/v1/organizations/:orgId/events/:eventId/guests/imports               POST, the same plus clientKey and sendEmail
/v1/organizations/:orgId/issues                                       GET ?eventId=&status=&kind=&priority=&q=, paged
/v1/organizations/:orgId/issues/summary                               GET, open and waiting counts for the bell
/v1/organizations/:orgId/issues/:issueId                              GET with the whole thread, PATCH status, priority, assignee and link, with If-Match
/v1/organizations/:orgId/issues/:issueId/messages                     POST { body, isInternal }
/v1/organizations/:orgId/issues/:issueId/assignees                    GET, who can be given it: issue roles, and door staff on its event
/v1/organizations/:orgId/events/:eventId/issues                       POST, a found item or note the team logs
/v1/organizations/:orgId/events/:eventId/reports/sales    (planned) saved reports, doc 12 Phase 8
/v1/organizations/:orgId/events/:eventId/exports          (planned) the same, as files kept for a day
/v1/organizations/:orgId/orders/:orderId                 GET, PATCH with If-Match
/v1/organizations/:orgId/orders/:orderId/refunds          POST; 409 TICKETS_NOT_ISSUED for all but an amount until every ticket exists (decision 621)
/v1/organizations/:orgId/orders/:orderId/refunds/quote
/v1/organizations/:orgId/orders/:orderId/cancel
/v1/organizations/:orgId/orders/:orderId/resend-email
/v1/organizations/:orgId/orders/:orderId/tickets.pdf
/v1/orders/:code/tickets.pdf                             with x-order-token
/v1/organizations/:orgId/events/:eventId/refund-run      GET, POST
/v1/organizations/:orgId/events/:eventId/refund-run/retry
/v1/organizations/:orgId/events/:eventId/refund-run/report
/v1/seating-plans                                         (planned) reserved seating, doc 12 Phase 6
/v1/assistant/draft-event                                 (planned) the assistant, doc 12 Phase 7
/v1/assistant/ask                                         (planned) the same
```

### Venue

A palace's or hall's setup (doc 22, decisions 672 to 674). Every route answers only an
organisation that offers a venue (`@RequireLine('venue')`, 403 `LINE_NOT_OFFERED`); reading
needs `read Hall`, changing `write Hall` (owners and admins, decision 671). A missing or another
venue's item is one 404, `VENUE_ITEM_NOT_FOUND`.

```
/v1/organizations/:orgId/venue                       GET: halls, shifts, packages, add-ons, peak prices, terms and the currency
/v1/organizations/:orgId/venue/halls                 POST {name, seatedCapacity, floatingCapacity, partIds, rents}
/v1/organizations/:orgId/venue/halls/:hallId         PATCH (parts and rents replaced), DELETE archives; 409 HALL_IN_COMBINATION;
                                                     409 BOOKINGS_STAND_ON_IT, meta {count}, for new parts or archiving
/v1/organizations/:orgId/venue/shifts                POST {name, startMinute, endMinute}; an end past 1440 is the next day
/v1/organizations/:orgId/venue/shifts/:shiftId       PATCH, DELETE archives; 409 BOOKINGS_STAND_ON_IT for new times or archiving
/v1/organizations/:orgId/venue/packages              POST {name, pricePerPlateMinor, minimumPlates, includesHall, menu}
/v1/organizations/:orgId/venue/packages/:packageId   PATCH, DELETE archives
/v1/organizations/:orgId/venue/add-ons               POST {name, priceMinor, per: BOOKING | PLATE}
/v1/organizations/:orgId/venue/add-ons/:addOnId      PATCH, DELETE archives
/v1/organizations/:orgId/venue/peak-prices           POST {name, appliesTo: SAAIT_DATES | MONTHS, months, upliftBp, minimumPlates}
/v1/organizations/:orgId/venue/peak-prices/:peakPriceId  PATCH, DELETE
/v1/organizations/:orgId/venue/terms                 PUT {advanceBp, balanceDueDays, holdDays, guaranteeDays, cancellation, notes}
```

### Bookings

A venue's enquiries, holds, waitlist, appointments and calendar (doc 22, decisions 690 to 698). Only
for an organisation that offers a venue (`@RequireLine('venue')`). Reading needs `read Booking`
(every role at a venue but door staff and sellers); everything else `write Booking` (owners,
admins, event managers). Every step answers the whole booking. A missing or another venue's booking
is one 404, `BOOKING_NOT_FOUND`.

```
/v1/organizations/:orgId/venue/function-sheets?date&to    GET: every function on the day (today in Nepal when left out), or on every day to `to` (up to 32, 422 past that), each as its sheet, by day, shift and hall (decisions 680, 826); a run of days reads no money. Door staff too
/v1/organizations/:orgId/venue/bookings/:bookingId/function-sheet      GET: one function's sheet: hall, shift and times, family, plates guaranteed, the package's menu, add-ons, notes; `familyPhone` only for `read Booking`, `balanceDue` only for `read Receipt`. 409 NO_FUNCTION_SHEET for an enquiry, a lapsed hold or a cancellation
/v1/organizations/:orgId/venue/bookings/:bookingId/function-sheet.pdf?language   GET: the kitchen's copy, A4, `ne` by default: never any money
/v1/organizations/:orgId/venue/forward-book              GET: the venue's home (decision 679): the week's functions, holds lapsing within 48 hours, enquiries holding nothing, the waitlist (5 of each, with counts), this BS month's and next month's saait slots by hall and shift (sold, held, taken, free, passed), and the money: advances seen on bookings to come and what falls due unpaid this week
/v1/organizations/:orgId/venue/calendar?year&month       GET: a BS month, each day's slots by hall and shift (FREE, HELD, CONFIRMED, COMPLETED, BLOCKED), saait kinds, waiting counts
/v1/organizations/:orgId/venue/bookings?q&status&hallId&sort&page&pageSize   GET: a page, searched by name or a run of the number's digits, with every state's count, each row's agreed total and what is due, and the currency (decision 822)
/v1/organizations/:orgId/venue/bookings                   POST {familyName, phone, country, occasion, guests, notes, source, slot, then: NOTHING | HOLD | WAITLIST}
/v1/organizations/:orgId/venue/bookings/:bookingId        GET; PATCH {familyName, phone, country, occasion, guests, notes}
/v1/organizations/:orgId/venue/bookings/:bookingId/hold   POST {hallId, shiftId, date}: holds, or moves a hold. 409 SLOT_TAKEN, 422 SLOT_NOT_FOUND or SLOT_IN_PAST, 409 BOOKING_TERMS_MISSING
/v1/organizations/:orgId/venue/bookings/:bookingId/release           POST: back to an enquiry
/v1/organizations/:orgId/venue/bookings/:bookingId/cancel            POST {reason}: an enquiry, a hold, or a confirmed booking settled by its agreed terms (P1g)
/v1/organizations/:orgId/venue/bookings/:bookingId/move              POST {hallId, shiftId, date}: moves an agreed booking, re-quoting a different price (P1g). 409 SLOT_TAKEN
/v1/organizations/:orgId/venue/bookings/:bookingId/guarantee         PUT {plates}: a new plate count as a quote. 409 GUARANTEE_DUE, QUOTE_NOT_AGREED
/v1/organizations/:orgId/venue/bookings/:bookingId/waitlist          POST {hallId, shiftId, date}; 409 SLOT_IS_FREE
/v1/organizations/:orgId/venue/bookings/:bookingId/waitlist/:entryId DELETE
/v1/organizations/:orgId/venue/bookings/:bookingId/appointments      POST {kind: VISIT | TASTING, at, note}
/v1/organizations/:orgId/venue/bookings/:bookingId/appointments/:id  PATCH {done}, DELETE
```

A step the booking's state doesn't allow is 409 `BOOKING_STATUS_CONFLICT`; a number Mela can't text
is 422 `PHONE_NOT_TEXTABLE`.

The quote (P1e, decisions 699 to 703). The venue's routes need `write Booking`; the family's are
public, carry the link's token in `x-quote-token`, and answer a wrong token as 404 `QUOTE_NOT_FOUND`:

```
/v1/organizations/:orgId/venue/bookings/:bookingId/quote       POST {packageId, plates, addOns: [{id, quantity}], discountMinor}: a held booking's quote, replacing the open one. 409 QUOTE_ALREADY_ACCEPTED, 422 QUOTE_ITEM_NOT_FOUND, HALL_NOT_LET, DISCOUNT_TOO_LARGE
/v1/organizations/:orgId/venue/bookings/:bookingId/quote/text  POST: texts the family the link. 422 PHONE_NOT_TEXTABLE, QUOTE_NOT_TEXTED
/v1/booking-quotes/:quoteId                                     GET: the family's view, status OPEN, ACCEPTED, REPLACED or CLOSED
/v1/booking-quotes/:quoteId/code                                POST: texts a code to the booking's number. 409 QUOTE_NOT_OPEN, QUOTE_NO_PHONE; 429 QUOTE_CODE_LIMIT
/v1/booking-quotes/:quoteId/accept                              POST {code}: 422 QUOTE_CODE_NOT_VALID, 409 QUOTE_NOT_OPEN
```

A booking's money (doc 22, P1f; decisions 722 to 726). Reading it needs `read Receipt` (every venue
role but door staff and sellers); taking and voiding money `write Receipt` (finance, owners,
admins); the schedule `write Booking`. Money is taken only once the hall is held (409
`BOOKING_STATUS_CONFLICT` for an enquiry). Every step answers the booking's whole money.

```
/v1/organizations/:orgId/venue/bookings/:bookingId/money                       GET: total, instalments with what each still owes, paid, due, overdue, waiting, advanceCovered, payments with receipts and their links
/v1/organizations/:orgId/venue/bookings/:bookingId/schedule                    PUT {totalMinor, between: [{dueOn, shareBp}], payers: [{name, shareBp}]}; the advance and balance from the terms. 422 SCHEDULE_INVALID, 409 BOOKING_TERMS_MISSING
/v1/organizations/:orgId/venue/bookings/:bookingId/payments                    POST {key, amountMinor, method: CASH | QR | BANK | CHEQUE | WALLET, payer, reference, venueBillNumber, seen}: 201; the same key and amount, method and payer again records nothing more, another amount, method or payer 409 REQUEST_KEY_REUSED
/v1/organizations/:orgId/venue/bookings/:bookingId/payments/:paymentId/confirm POST {venueBillNumber}: the money seen; issues the receipt and texts its link. 409 PAYMENT_STATUS_CONFLICT
/v1/organizations/:orgId/venue/bookings/:bookingId/payments/:paymentId/void    POST {reason}: voids the payment and its receipt. 409 PAYMENT_STATUS_CONFLICT; 409 PAYMENT_AFTER_CANCELLATION once the booking is cancelled
/v1/organizations/:orgId/venue/takings?from&to                                  GET: by cashier, confirmed by method, waiting and voided, for Nepal days
/v1/organizations/:orgId/venue/money-due?by                                     GET: each standing booking's money owed on instalments due by the day, overdue, next due
/v1/receipts/:receiptId?language                                                GET, public, with `x-receipt-token`: the receipt as the family's link shows it. 404 RECEIPT_NOT_FOUND for a wrong key
```


### A family's functions (doc 24, ADR 0013; K1.1, decision 1107)

Owned by `occasions`. A family's authority is a mobile it proved: by the family's proof of a number
(`x-family-token`, which Mela builds in the field send), or by a Mela account's session, which
reaches functions through the mobiles the account proved (ADR 0014, decision 1124). A proof wins
when sent, so a bad one is refused rather than passed over for the session. `@RequireFamilyProof`
guards the list and a new function, `@RequireOccasion(ability)` one function's routes, which reads
afresh who those mobiles are on it, the host before a co-host. No proof and no session, or a forged
or ended proof, is 401 `FAMILY_SESSION_NOT_VALID`; a function none of the mobiles reaches is 404
`OCCASION_NOT_FOUND`, the same as one that doesn't exist; a co-host asking for what the host didn't
give is 403 `OCCASION_NOT_ALLOWED`; an account with no mobile starting a function is 409
`ACCOUNT_MOBILE_NEEDED`. `occasion-authorization.test.ts` proves them on every `{occasionId}` route,
read from the live route list, for a proof and for an account. The family page's routes
(`/v1/family/bookings/*`, the gifts and the page from abroad) take the same two, through
`FamilyCallers`.

```
/v1/occasions/codes                       POST {phone, country, language, botCheckToken}: 202 for every number; the worker texts the family code to a Nepali mobile only, within a buyer number's caps. Typed back at /v1/family/sessions (1107)
/v1/occasions/saait                       GET ?kind&from&to, public, cached an hour: the kind's saait days in up to 400 days → {known, dates}
/v1/occasions                             GET, proof: the number's functions, planning soonest first, then undated, then cancelled and done
                                          POST, proof: starts one {kind, title, date, setting, place, guestEstimate, budgetMinor} with the kind's ceremonies; the caller is its host. 422 OCCASION_DATE_PASSED, PLACE_NOT_FOUND, OCCASION_LIMIT (20 in planning)
/v1/occasions/:occasionId                 GET, VIEW: the function and its ceremonies. PATCH, PLAN: anything but the kind; ceremonies move with the day; the budget reads as null without MONEY and needs it to change (1113). 409 OCCASION_NOT_PLANNING, OCCASION_DAY_IS_VENUES for a palace booking's day, setting or place; 422 OCCASION_PLACE_REQUIRED
/v1/occasions/:occasionId/cancel          POST, the host's alone
/v1/occasions/:occasionId/ceremonies      POST, PLAN: a ceremony; 422 CEREMONY_LIMIT (12)
/v1/occasions/:occasionId/ceremonies/:id  PATCH and DELETE, PLAN; 404 CEREMONY_NOT_FOUND for another function's
/v1/occasions/:occasionId/members         GET, the host's: the host then co-hosts, with numbers. POST, the host's: {name, phone, country, permissions}; 409 MEMBER_EXISTS, 422 MEMBER_LIMIT (10), 429 MEMBER_DAILY_LIMIT (20 a host a day) (1109); 409 MEMBERS_ON_FAMILY_PAGE here, on a member and on leaving, for a palace booking's function (1113)
/v1/occasions/:occasionId/members/:id     PATCH {name, permissions} and DELETE, the host's; 404 MEMBER_NOT_FOUND, 409 HOST_STAYS for the host
/v1/occasions/:occasionId/leave           POST, any co-host: takes themselves off; 409 HOST_STAYS for the host
/v1/occasions/:occasionId/plan            GET, any member: the tasks, undone soonest first, and the people a task can go to, by name (1110)
/v1/occasions/:occasionId/plan/suggested  POST, PLAN: adds the kind's checklist tasks the plan lacks
/v1/occasions/:occasionId/plan/tasks      POST, PLAN: {title, dueOn, assigneeId}; 422 PLAN_TASK_LIMIT (60), ASSIGNEE_NOT_FOUND
/v1/occasions/:occasionId/plan/tasks/:id  PATCH {title, dueOn, assigneeId, isDone}: PLAN, or the task's own member ticking it; DELETE, PLAN
/v1/occasions/:occasionId/vendors         GET, VENDORS: every vendor, with sums and totals only for MONEY. POST, VENDORS: {category, name, phone, agreedMinor, note}; a sum needs MONEY (1111)
/v1/occasions/:occasionId/vendors/:id     PATCH and DELETE, VENDORS; a sum, or a vendor with payments, needs MONEY; 404 OCCASION_VENDOR_NOT_FOUND
/v1/occasions/:occasionId/vendors/:id/payments      POST, MONEY: {amountMinor, paidOn, method, note}; 422 VENDOR_PAYMENT_LIMIT (30)
/v1/occasions/:occasionId/vendors/:id/payments/:id  DELETE, MONEY
/v1/occasions/:occasionId/guests          GET, GUESTS: the headcount, the households and canText, for any function, a palace's or one at home (1121)
/v1/occasions/:occasionId/households      POST, GUESTS: {name, invited, phone, country, email}; 422 HOUSEHOLD_LIMIT (600). PUT and DELETE …/households/:id; POST …/:id/text, a palace's only: 409 GUESTS_NOT_TEXTED at home
/v1/occasions/:occasionId/invitations     POST, GUESTS, 202: {householdIds?} those named, or every household not sent yet → {queued, unreachable}. The worker delivers each household's link the best way Mela has: a push and the guest's Invitations when an account proved its mobile or address, else an email, else a palace's text; each then says how it was sent (`sent: {at, via}`) (ADR 0015, 1131). 409 OCCASION_NOT_PLANNING
/v1/occasions/:occasionId/invite-link     POST, GUESTS: the function's public invitation, `{url, code}`, made the first time (1132)
/v1/contacts                              GET, an account's: its contacts and the tags it uses. POST: {name, invited, phone, country, email, tags} (1126)
/v1/contacts/import                       POST: {country, contacts: [{name, phone, email}], tag} from the phone's address book, at most 500, only those the person picked → {added, alreadyKept} (ADR 0015)
/v1/contacts/:contactId                   GET with its history, PATCH, DELETE; 404 CONTACT_NOT_FOUND for another account's
/v1/occasions/:occasionId/budget          GET, MONEY: each service's planned, agreed and paid, and the totals
/v1/occasions/:occasionId/budget/:category  PUT, MONEY: {plannedMinor}, null takes the line away
/v1/places                                GET, public, cached a day: Nepal's provinces, districts and local levels with their ward counts
```

### The family's page

Doc 22, P2a (decisions 922 to 925), owned by `hosts`. Public: a family has no account. A code
texted to the mobile proves it, and the answer, `{token, expiresAt}`, is the browser's proof of the
number for seven days, sent as `x-family-token`. Every call decides afresh which bookings the
number reaches, as host or delegate, so a booking it doesn't reach is the same 404
`FAMILY_BOOKING_NOT_FOUND` as one that doesn't exist, and a missing, forged or ended proof is 401
`FAMILY_SESSION_NOT_VALID`. Only the host changes delegates (403 `NOT_THE_HOST`).

```
/v1/family/codes                                        POST {phone, country, language}: 202 whether or not the number is known; the worker texts a code to a host's or delegate's number at an approved venue. 422 PHONE_NOT_TEXTABLE, 503 SMS_UNAVAILABLE
/v1/family/sessions                                     POST {phone, country, code}: {token, expiresAt}. 422 LOOKUP_CODE_NOT_VALID
/v1/family/bookings                                     GET: every booking the number reaches, held, confirmed, completed or cancelled, the soonest first, each with who the reader is on it
/v1/family/bookings/:bookingId                          GET: the function, the plates agreed, the money with each receipt's link for the host or a delegate with MONEY, and the delegates for the host
/v1/family/bookings/:bookingId/delegates                POST {name, phone, country, permissions}: 201. 409 DELEGATE_IS_HOST, DELEGATE_EXISTS; 422 DELEGATE_LIMIT, PHONE_NOT_TEXTABLE
/v1/family/bookings/:bookingId/delegates/:delegateId    PATCH {permissions}; DELETE: 204, removed and kept as history. 404 DELEGATE_NOT_FOUND
```

A family's guests (P2b, decisions 926 to 929): the host or a delegate with `GUESTS` (else 403
`FAMILY_NOT_ALLOWED`); each household answers on its own link, with `x-invite-token`; the venue
reads counts only.

```
/v1/family/bookings/:bookingId/guests                                GET: {headcount, households: [{id, name, invited, phone, rsvp, textedAt, link}]}
/v1/family/bookings/:bookingId/households                            POST {name, invited, phone, country}: 201. 422 HOUSEHOLD_LIMIT, PHONE_NOT_TEXTABLE
/v1/family/bookings/:bookingId/households/:householdId               PUT {name, invited, phone, country}: 409 INVITED_BELOW_ANSWER; DELETE: 204. 404 HOUSEHOLD_NOT_FOUND
/v1/family/bookings/:bookingId/households/:householdId/text          POST: texts the link once a number, on the venue's plan. 409 HOUSEHOLD_NO_PHONE, 422 INVITE_NOT_TEXTED, 503 SMS_UNAVAILABLE
/v1/household-invitations/:householdId                               GET, public, with x-invite-token: the invitation and its answer. 404 INVITATION_NOT_FOUND
/v1/household-invitations/:householdId/rsvp                          PUT {count}: 409 RSVP_CLOSED, 422 RSVP_ABOVE_INVITED
/v1/organizations/:orgId/venue/bookings/:bookingId/headcount         GET, read Booking: households, invited, answered, coming, awaiting, awaitingInvited, guaranteeBy, isOpen, arrived
```

Household passes (P2c, decisions 930 to 936): `GET …/guests` gives each household `hasPass`, and
the headcount `arrived`, the people the door let in, null before the function has an event. A
household's invitation carries `pass: {qrSvg, code, admits}` while the booking is confirmed and it
has one; opening it issues a pass still due (decision 935). Passes have no route of their own: the
worker issues and revokes them as the booking changes (decision 934).

`GET /v1/family/bookings/:bookingId` also answers `headcount`, for every reader of the page.

The sagun ledger (P2d, decisions 950 to 957), owned by `gifts`, on the same proof. Writing takes
`GIFT_TABLE` or `GIFTS` and any live proof; reading the ledger, the family's book and its erasure
take a proof made in the last day, else 401 `FAMILY_PROOF_NOT_FRESH` (955). Without the permission
it is 403 `GIFTS_NOT_ALLOWED`; the family's book is the host's alone.

```
/v1/family/bookings/:bookingId/gifts/ops                POST {ops: [{op: WRITE, key, giver, method, amountMinor, note, writtenAt} | {op: STRIKE, key}], up to 50}: 200 {results: [{key, outcome: WRITTEN | STRUCK | REFUSED}]}, each write kept once by its key. 409 GIFT_TABLE_CLOSED for a function not confirmed or completed; 422 GIFT_LIMIT past 2,000 entries
/v1/family/bookings/:bookingId/gifts                    GET: {currency, totals, entries, given}, newest first; for the host each entry's earlier gifts by household and what the family gave (`given`), null for a delegate. DELETE: 204, the host erases the family's whole book
/v1/family/bookings/:bookingId/gifts/given              POST {household, method, amountMinor, note, givenOn}: 201, the host notes what the family gave. 422 GIVEN_GIFT_LIMIT
/v1/family/bookings/:bookingId/gifts/given/:givenId     DELETE: 204. 404 GIVEN_GIFT_NOT_FOUND
```

The page from abroad (P2e, decisions 958 to 965), owned by `abroad`. The host's routes are on the
family's proof and the host's alone (403 `NOT_THE_HOST`); the public ones take the page's key, and
a wrong key, a closed page and a cancelled function are one 404 `ABROAD_PAGE_NOT_FOUND`.

```
/v1/family/bookings/:bookingId/abroad                         GET: {isOpen, key, streamUrl, sagunNote, sagunQrUrl, blessings}, waiting blessings first; closed and keyless before the first save. PUT {isOpen, streamUrl, sagunNote}: the first save makes the key. 409 ABROAD_PAGE_CLOSED opening a function not confirmed or completed; 422 for a stream not on YouTube or Facebook over https
/v1/family/bookings/:bookingId/abroad/blessings/:blessingId   PATCH {status: SHOWN | HIDDEN}. 404 BLESSING_NOT_FOUND
/v1/family/bookings/:bookingId/abroad/qr                      POST {contentType, sizeBytes}: {uploadId, uploadUrl, uploadHeaders, expiresAt}, to PUT the image straight to storage. DELETE: takes the image down. 409 ABROAD_PAGE_CLOSED before the first save
/v1/family/bookings/:bookingId/abroad/qr/:uploadId/complete   POST: checks, re-encodes and publishes it. 409 SAGUN_QR_NOT_UPLOADED, 422 INVALID_IMAGE
/v1/abroad/:key                                               GET, public: the page, the least about the function and the newest 100 shown blessings
/v1/abroad/:key/screen                                        GET, public: the family, the occasion and the shown blessings, for the hall's screen
/v1/abroad/:key/blessings                                     POST, public {name, message, botCheckToken}: 202, waiting for the host. 403 BOT_CHECK_FAILED once Turnstile has keys; 422 BLESSING_LIMIT past 500; five per address in ten minutes
```

### Check-in

```
/v1/organizations/:orgId/checkin/events                               GET, events this person may scan, with their gates
/v1/organizations/:orgId/events/:eventId/gates                        GET, POST
/v1/organizations/:orgId/events/:eventId/gates/:gateId                PATCH, DELETE archives
/v1/organizations/:orgId/events/:eventId/staff                        GET, with door staff to choose from
/v1/organizations/:orgId/events/:eventId/staff/:userId                PUT gates, DELETE
/v1/organizations/:orgId/events/:eventId/checkin/scans               POST, a QR credential or a ticket id, a gate once there are gates, a client id that makes a retry safe, and `people` (1 unless a household's pass, up to its `admits`; 422 PEOPLE_ABOVE_PASS). The answer's `admission` is `{scanId, people}`
/v1/organizations/:orgId/events/:eventId/checkin/scans/:scanId/people  POST {people}: late arrivals added to a pass's admission, online only. {people, admits}; 409 PASS_FULL, 404 ADMISSION_NOT_FOUND
/v1/organizations/:orgId/events/:eventId/checkin/search?q=            GET, no contact details or money
/v1/organizations/:orgId/events/:eventId/checkin/stats                GET: `admitted` admissions, `arrived` people, `total` people the valid tickets admit
/v1/organizations/:orgId/events/:eventId/checkin/tickets/:ticketId/undo     POST
/v1/organizations/:orgId/events/:eventId/checkin/manifest?since=&limit=&afterTicket=&afterScan=  GET, everything or what changed, never cached; with `limit` (at most 5,000) in pages, following `next` (decision 568)
/v1/organizations/:orgId/events/:eventId/checkin/sync                 POST, up to 500 offline scans, safe to repeat; each scan's `people` is held to what its ticket admits
```

### Box office

Doc 07, "Box office", decisions 456 to 458:

```
/v1/organizations/:orgId/box-office/events                            GET, events this person can sell at, what they can sell, each at its all-in price
/v1/organizations/:orgId/events/:eventId/box-office/sales             POST { key, lines, payment, buyer?, language? }: a sale; the same key answers with the same sale
/v1/organizations/:orgId/events/:eventId/box-office/report            GET, takings by seller and how paid, and Mela's fee owed; one's own for anyone who can't set places aside
/v1/organizations/:orgId/events/:eventId/allocations                  GET, PUT { userId, items: [{ ticketTypeId, quantity }] }: one seller's, whole or not at all
/v1/orders/:code/tickets.pdf?format=receipt                           the tickets at 80 mm wide, one slip each, for a counter's thermal printer
```

A sale is refused `BOX_OFFICE_CLOSED` (409) once the event is over or unpublished,
`NOT_ALLOCATED` (403) to a Seller selling what wasn't set aside for them, `ALLOCATION_SOLD_OUT`
(409) past their allocation, `INSUFFICIENT_CAPACITY` (409) past open stock,
`REQUEST_KEY_REUSED` (409) for a key already spent on other tickets, another way of paying or
another event (decision 1057), and `PHONE_NOT_TEXTABLE` or
`SMS_UNAVAILABLE` for a number. An allocation is refused `NOT_A_SELLER` (422) for a member who
isn't event-scoped, `ALLOCATION_BELOW_SOLD` (422), and `INSUFFICIENT_CAPACITY` (409) past what is
left. Orders lists and details carry `doorPayment`, and details `soldByName`.

### Payouts

Decision 463. For the owner, admins and finance (`read PayoutAccount`):

```
/v1/organizations/:orgId/ledger                          GET, a balance per currency: available, held and when it is released, door fees owed, collected
/v1/organizations/:orgId/ledger/entries?currency=&page=  GET, the statement in one currency, newest first, with each row's order, event and release date
/v1/organizations/:orgId/ledger/export?currency=         GET, CSV of the whole statement, oldest first
```

### Organiser checks

Decision 464. The owner writes (`write PayoutAccount`); admins and finance read:

```
/v1/organizations/:orgId/payout-check                          GET; PUT (If-Match, 0 for none) the details, never sent back with the account number
/v1/organizations/:orgId/payout-check/documents                POST { kind, fileName, contentType, sizeBytes }: a signed upload link
/v1/organizations/:orgId/payout-check/documents/:id/confirm    POST, once the file is in storage
/v1/organizations/:orgId/payout-check/submit                   POST, refused ORGANIZER_CHECK_INCOMPLETE (422) with meta.missing
/v1/platform/organizer-checks?status=&page=                    GET, staff's queue, waiting first
/v1/platform/organizer-checks/:id                           GET, with each document behind a five-minute link
/v1/platform/organizer-checks/:id/reveal-account            POST, ADMIN, logged
/v1/platform/organizer-checks/:id/decision                  POST { decision, note }, ADMIN; a note of 10+ characters to refuse or ask for changes
```

### Refunds to send

Decision 465. Any member of staff reads; an admin marks:

```
/v1/platform/refunds?view=waiting|done&page=   GET, refunds sent by hand, waiting oldest first, each with its due date
/v1/platform/refunds/:id/sent                  POST { reference }, ADMIN: sent from the wallet's portal; settles it
/v1/platform/refunds/:id/failed                POST { reason }, ADMIN: couldn't be sent; fails it with the reason
```

Order details' refunds carry `byHand`. A refund already settled answers `REFUND_NOT_WAITING` (409).

### Payouts

Decision 466. The owner asks and takes back (`write PayoutAccount`); admins and finance read. Any
member of staff reads the console's queue; an admin moves a payout:

```
/v1/organizations/:orgId/payouts?page=          GET, newest first, each naming its bank and last four
/v1/organizations/:orgId/payouts                POST { clientKey, currency, amountMinor? }: everything available when left out; the same clientKey again returns the same payout, with another currency or amount 409 REQUEST_KEY_REUSED
/v1/organizations/:orgId/payouts/:id/cancel     POST, only while REQUESTED
/v1/platform/payouts?status=&page=              GET, one status at a time (REQUESTED by default), longest waiting first
/v1/platform/payouts/:id/approve                POST, ADMIN; refused PAYOUT_NOT_ALLOWED while the check isn't approved
/v1/platform/payouts/export                     POST { payoutIds }, ADMIN: the bank file, text/csv; moves them to SENT
/v1/platform/payouts/:id/paid                   POST { reference }, ADMIN
/v1/platform/payouts/:id/failed                 POST { reason }, ADMIN
/v1/platform/payouts/:id/cancel                 POST { reason }, ADMIN, before it is sent
```

A move the payout's state doesn't allow answers `PAYOUT_NOT_MOVABLE` (409). The ledger summary's
`hold` says the policy: `{ basis: 'EVENT_END' | 'PAYMENT', days }`.

### Door fees owed

Decision 470. Any member of staff reads; an admin records:

```
/v1/platform/door-fees?page=                          GET, per organisation and currency, longest owed first
/v1/platform/door-fees/:id/paid                       POST { currency, reference }, ADMIN; :id is the organisation
/v1/organizations/:orgId/ledger/door-fees?currency=   GET, CSV of every door sale's fee and when it was settled
```

### Invoices

Decision 468. Order details and the buyer's order carry `invoice` (`kind`, `fiscalYear`,
`number`, `issuedAt`) or null.

```
/v1/orders/:code/invoice.pdf?language=en|ne                         GET, x-order-token; the buyer's
/v1/organizations/:orgId/orders/:orderId/invoice.pdf?language=      GET, read Order
```

```
/v1/organizations/:orgId/tax/entertainment?from=&to=&rateBp=          GET, read VatSettings; per event, with a total
/v1/organizations/:orgId/tax/entertainment/export?from=&to=&rateBp=   GET, the same as CSV
```

Decision 469: `rateBp` is 0 to 5000, the platform's default when left out; days are the
organisation's country's.

`PUT /v1/organizations/:orgId/vat` holds a rupee organisation to a nine-digit PAN at 1300 or 0
basis points, and a pound one to a UK VAT number at 2000, 500 or 0 (decision 467).

### Live updates

```
/v1/organizations/:orgId/live    GET, text/event-stream, any member
```

Server-Sent Events. The stream opens with `ready`, carrying `retry: 3000`, then sends `signal` messages holding a list of `{ topic, eventId }`, at most one a second, and a `ping` every 25 seconds. A `ready` with `resync: true` means signals may have been missed. Topics are `orders`, `inventory`, `checkin`, `refunds`, `events` and `issues`, and `LIVE_TOPIC_ABILITY` in `packages/contracts` says who hears each. Door staff limited to some events only hear those. A signal never carries data: the screen asks its usual route again. The stream ends after 5 minutes so the guard runs again, and each user may hold 10 at once (429 after that). When the API stops, its streams end, and one asked for while it is stopping gets 503 `LIVE_RESTARTING`, so the browser reconnects to the process that replaces it (decision 460). See doc 14, decisions 225 to 231.

### Platform console

```
/v1/platform/overview                                 GET, staff
/v1/platform/organizations                            GET, staff
/v1/platform/organizations/:id                        GET, staff
/v1/platform/organizations/:id/suspend                POST {reason}, admin
/v1/platform/organizations/:id/reinstate              POST, admin
/v1/platform/organizations/:id/notes                  POST {body}, staff
/v1/platform/events                                   GET, staff
/v1/platform/events/:id/discovery                     POST {decision, reason?}, admin
/v1/platform/events/:id/take-down                     POST {reason}, admin
/v1/platform/events/:id/restore                       POST, admin
/v1/platform/users                                    GET, staff
/v1/platform/users/:id                                GET, staff
/v1/platform/users/:id/sign-out                       POST, staff
/v1/platform/users/:id/disable                        POST {reason}, admin
/v1/platform/users/:id/enable                         POST, admin
/v1/platform/users/:id/reset-two-factor               POST {reason}, admin
/v1/platform/users/:id/platform-role                  PUT {role}, admin, never your own
/v1/platform/orders                                   GET, staff
/v1/platform/audit-log                                GET, staff
/v1/platform/system                                   GET, staff
/v1/platform/system/queues/:name/retry                POST, admin
/v1/platform/settings                                 GET, staff
/v1/platform/settings/:key                            PUT {value, reason}, admin
/v1/platform/organizations/:id/policy                 GET, staff; PATCH {…, reason}, admin
/v1/platform/organizations/:id/fee-overrides          POST {currency, percentBp, fixedMinor,
                                                        capMinor, validFrom?, validTo?, reason}, admin
/v1/platform/organizations/:id/fee-overrides/:overrideId/end   POST {reason}, admin
/v1/platform/organizations/:id/view                   POST {reason}, staff → {expiresAt}
/v1/platform/view/end                                 POST, staff
/v1/platform/announcements                            GET, staff; POST {…, reason}, admin
/v1/platform/announcements/:id/end                    POST {reason}, admin
/v1/platform/saait-dates?year=                        GET, staff: a BS year's saait dates and the years with any
/v1/platform/saait-dates                              POST {kind, year, month, days}, admin: 200 {added};
                                                      422 SAAIT_DAY_NOT_IN_MONTH for a day the month lacks
/v1/platform/saait-dates/:id/remove                   POST {reason}, admin
/v1/platform/discovery                                GET, staff: the featured shelf, listed events, cities
/v1/platform/discovery/featured                       PUT {eventIds}, admin: the whole shelf, in order
/v1/platform/discovery/artists?q= and venues?q=       GET, staff: candidates to merge
/v1/platform/discovery/artists/:id/merge              POST {intoId}, admin
/v1/platform/discovery/venues/:id/merge               POST {intoId}, admin
/v1/platform/discovery/cities                         POST {slug, name, nameNe, countryCode, timezone}, admin
/v1/platform/discovery/cities/:id                     PUT, the same but the slug stays, admin
/v1/platform/complaints                               GET ?filter=open|overdue|mine|resolved, staff
/v1/platform/complaints/:id                           GET, staff
/v1/platform/complaints/:id/assign                    POST {isMine}, staff
/v1/platform/complaints/:id/replies                   POST {body}, staff; emailed to the buyer
/v1/platform/complaints/:id/resolve                   POST {reason}, staff; again changes nothing
/v1/platform/vendor-interest                          GET ?category=&area=, staff; with counts by service (1104)
```

Viewing an organisation (decision 499) lets the member of staff call that organisation's read
routes as an admin for 30 minutes; every write is 403 `READ_ONLY_VIEW`, and `GET /v1/me` returns
`viewing: { membership, expiresAt }` until it ends.

A setting's value is checked against its own key's schema, so a refusal lists fields under
`value.`; a key that isn't a setting is 404. A fee override that overlaps another for the same
currency is 409 `FEE_OVERRIDE_OVERLAPS`, and one starting in the past is 422
`FEE_OVERRIDE_IN_PAST` (decisions 490 and 494). `GET /v1/public/fees` is public and cached for a
minute: Mela's standard fee and SMS prices per currency, which the storefront's pricing page
quotes. `GET /v1/organizations/:orgId/plan`, for every member, is the organisation's trust level,
its fee in each currency with where it comes from, which the dashboard's price previews use, and
each limit with how much is used (today's for a daily one, null for a per-event one). A create, a
publish, an invitation or a send that would pass a limit is 409 `LIMIT_REACHED` with
`meta: { limit, used, max }` (decisions 496 and 497); the console's policy read carries the same
limits. `GET /v1/organizations/:orgId/announcements` gives a member Mela's notices showing to
the organisation that they haven't dismissed, and `POST /v1/announcements/:id/dismiss` puts one
away for that person (decision 500).

Across every organisation. Each change writes an append-only `platform_audit_entry` in its own transaction. `GET /v1/organizations/:orgId/events/:eventId` also takes an event's slug, which the dashboard's addresses use (decision 275).

An event's `POST` and `PATCH` take `cityId`, `venueId` and `lineup` (`[{artistId | null, name}]`), each optional, so an edit that leaves one out keeps it. A null `venueId` with a city finds or makes the venue named in `venueName` there; a chosen venue brings its city. An unknown city, venue or artist is 422 `UNKNOWN_PLACE`. The event's own `GET` answers with its `lineup`; other reads leave it empty (decision 532). `GET /v1/organizations/:orgId/events/:eventId` also takes an event's slug, which the dashboard's addresses use (decision 275).

### Inbound webhooks

```
POST /v1/webhooks/stripe            # Snapshot events from connected accounts, such as payments
POST /v1/webhooks/stripe/accounts   # Thin v2 account events
```

Both are `@ApiExcludeController`, so neither is in the generated document: Stripe calls them and
there is no client to describe them to. That is why `route-contracts.test.ts` lists them as its
only two exemptions.

Stripe refuses to send both kinds to one destination. Each deployed destination has its own secret: `STRIPE_WEBHOOK_SECRET` and `STRIPE_ACCOUNT_WEBHOOK_SECRET`.

The handler verifies the signature against the raw body, stores the event and an outbox entry in one transaction, acknowledges with 204, then processes it on a queue. Stripe retries slow or failing endpoints, so heavy work must not happen in the request.

### The mobile apps (doc 23)

Mela and Mela Business call the API at `https://api.melatickets.com` directly, not through a
frontend's `/v1` proxy (decision 975). Better Auth's Expo client keeps the session cookie in the
secure store and sends it as a header, with `expo-origin` naming the app's scheme; every other rule
is the web's. A change that carries a session and no `Origin` passes the origin guard only when
`x-mela-app` names a Mela app (decision 985).

```
x-mela-app: <business|mobile>/<version> (<ios|android>)    on every request from an app; logged
GET    /v1/app-versions               public, a minute's cache: {minimum: {business, mobile}} (986)
POST   /v1/me/devices                 {app, platform, pushToken, language} → {id}: registers this phone for push
                                      for the session's account, or updates it; it goes with its session (1001)
```

Buyer accounts (decision 973, doc 12's B1) add Better Auth's phone-number and email-code sign-in
under `/v1/auth`, and a buyer's own reads, which answer only for orders on contacts the account has
proved:

```
GET /v1/me/orders                     orders reached through the account's proved emails and mobiles
GET /v1/me/functions                  the family pages its proved mobiles open
```

## Public API and outbound webhooks

Scheduled for after launch, but designed for now.

- API keys per organization, hashed at rest, with scopes.
- Webhook subscriptions signed with HMAC, delivered with retries.
- Example events: `order.paid`, `order.refunded`, `ticket.checked_in`.

Publish these from the same outbox so no second eventing system is needed.
