# 12. Roadmap & Delivery Plan

This is the build order and the feature checklist. The current position, known problems and next step live in `docs/STATUS.md`. AI builds the features, and the owner tests them and inspects the code over several sessions. There are no dates or time estimates: a phase is finished when its exit test passes.

Tick a checklist item when that slice is committed. A phase is done only when the owner has verified its exit test.

## How each feature gets built

```mermaid
flowchart LR
  a[Read docs] --> b[Build one vertical slice]
  b --> c[Commit locally on main]
  c --> d{Full feature flow complete?}
  d -->|no| b
  d -->|yes| e[Owner tests and inspects]
  e -->|changes needed| b
  e -->|verified| g[Update docs]
```

1. Read the docs for the area being changed.
2. Build the feature as thin vertical slices, each working end to end.
3. Commit each slice locally on `main`, with `docs/STATUS.md` updated in the same commit. There are no feature branches or PRs.
4. When the full flow works, the owner tests it and inspects the code. This can take several sessions.
5. Fixes become more local commits.
6. Once verified, tick the checklist here and update any docs that changed. Nothing is pushed before the release gate below.

## Milestones

| Milestone | Reached when |
|---|---|
| **M1: Demo slice** | End-to-end purchase working locally in Stripe test mode. Ready to demo |
| **M2: Private alpha** | Core product complete, and a small real event has run on it |
| **MN: First Nepali event** | A real Kathmandu event sells 200 or more tickets through local wallets, scans at the door, and pays its organiser in NPR |
| **MP: First paying palace** | A real party palace runs a saait month's bookings, payments and receipts on Mela, and has paid for it |
| **MK: The Valley opens** | Phase K's K1 to K4 exit tests pass, and each launch category has 25 verified vendors in the Kathmandu Valley (decision 1090) |
| **M3: Public launch** | Self-serve sign-up is open, with all first-release features |
| **M4: Design partner** | The festival is onboarded for its 2028 on-sale. Confirm the date with them. On hold with Phases 5 and 6 (decision 1094) |

## Build order

| Phase | Focus | Leads to |
|---|---|---|
| 0 | Foundations | |
| 1 | Walking skeleton | **M1** |
| 2 | Organiser product | |
| 3 | Buyer experience and operations | |
| Release gate | First push, CI and staging | **M2** |
| 4 | Door, guest lists, reporting | |
| N | Nepal and the diaspora | **MN** |
| P | Party palaces and banquet halls | **MP** |
| M | Mobile apps: Mela Business, then Mela (doc 23) | |
| K | Functions and the marketplace (doc 24) | **MK** |
| 5 | Payment plans, paused (decision 1094) | |
| 6 | Reserved seating, paused (decision 1094) | |
| 7 | Discovery and AI assistant | |
| 8 | Hardening and launch preparation | **M3** |

Phase N comes after Phase 4 and before Phase 5 (decision 428). It has a letter rather than a number
so that Phases 5 to 8, which other docs cite, keep their numbers. **Phase P comes next, before D4's
last currencies and Phase 5** (decision 660); ticketing keeps getting fixes meanwhile.
**Phase M, the mobile apps, comes next** (decision 967), staff side first and aimed at MP; P3 and
the December visits' answers can run beside it as streams (decision 462). **Phase K, functions and
the marketplace, follows M** (decisions 1087 and 1101), and Phases 5 and 6 are paused until a paying
customer asks for them (1094). K has a letter for N's reason, and K rather than F because the 23
November audit's findings are F-numbered.

---

## Phase 0: Foundations

**Goal:** a local "hello world" through every layer, so each later feature builds on a working foundation. Everything stays on this machine until the release gate.

- [x] Run `git init -b main`, add a `.gitignore`, and commit the docs and agent setup
- [x] Add `README.md`, and add the real commands to `CLAUDE.md`
- [x] Monorepo: pnpm, Turborepo, shared config
- [x] Install the tested version set from doc 05, with no overrides or forced installs
- [x] Prove at runtime: Prisma 7 with transactions behind a transaction-mode pooler
- [x] Prove at runtime: Better Auth inside NestJS
- [x] Prove at runtime: BullMQ jobs with Redis
- [x] Update doc 05 if any tested version has to change
- [x] Scaffold `web`, `dashboard`, `api` with main and worker entry points
- [x] Docker Compose for local services, and one-command dev
- [x] Local commit hooks: lint, types, boundaries, secret scanning, affected tests
- [x] Moodboard of real sites, then pick a direction and set the tokens

**Exit test:** `pnpm dev` from a fresh clone shows an API health call on a local web page, and every check passes.

## Phase 1: Walking skeleton

**Goal:** the thinnest real purchase, through every layer. Plain UI is fine except for the event page and checkout.

**Identity and tenancy**

- [x] Better Auth: sign-up, sign-in, sessions, by email and password, Google and Apple (Apple needs HTTPS, so it's proven at staging, and passkeys are still to come)
- [x] Forgotten password reset by emailed link, which signs out every device and emails the person afterwards
- [x] Change password on Security, which signs out other devices and emails the person. Google and Apple accounts add one by emailed link
- [x] Two-step verification with an authenticator app and backup codes, required for owners, admins and finance (doc 03 had it in M3, and doc 09 at launch)
- [x] Organizations, members, roles (invites come with Phase 2's team work)
- [x] Deny-by-default authorization guard and tenant context
- [x] Automated tenant and authorization test harness
- [x] Stripe Connect onboarding in test mode

**Selling structure**

- [x] Events and occurrences (one occurrence per event, with images and publishing still to come)
- [x] Ticket types, inventory pools
- [x] `packages/pricing` with property tests, including discounts
- [x] Inventory holds with concurrency tests (extending and converting holds arrive with checkout)
- [x] Sweeper job, outbox relay
- [x] Public event page with all-in prices (Get tickets leads to the ticket list until checkout exists)

**Paying and receiving**

- [x] Checkout API and page
- [ ] Payment Element with Apple Pay and Google Pay (cards work on real Stripe, wallet buttons are built, and the storefront's domain is registered on each connected account automatically. Proving them needs HTTPS, so this waits for staging)
- [x] Webhook intake, idempotent processing
- [x] Order creation, signed QR tickets
- [x] Confirmation email and web ticket
- [x] First k6 oversell test (100 buyers, 1 ticket, 1 sale. `pnpm load:oversell`)
- [x] Stripe test-clock proof that direct charges support payment plans (`pnpm prove:payment-plan <acct_id>`)
- [x] Record a 2-minute demo (a silent, captioned recording from `pnpm demo:record`. A narrated one is still the owner's to make)

**M1 exit test:** the owner buys a test ticket end to end on the local stack, in Stripe test mode. 100 concurrent buyers for 1 ticket yields exactly 1 sale.

## Phase 2: Organiser product

**Goal:** an organiser can run a real event alone.

- [x] Dashboard shell, navigation, command palette, with server search over events and orders
- [x] Event editor with live preview, publish flow, scheduled publish
- [x] Categories, ticket board, sales windows, releases, add-ons, per-order limits (checkout enforces them when it arrives)
- [x] Custom questions per order and per item, as option groups, answered by buyers before the hold and on the details step
- [x] Promo codes with atomic limits, entered by buyers at any step of checkout, and bulk generation
- [x] Fee modes and VAT settings (checkout stores the rate on each order when it arrives)
- [x] Image upload and organiser theming (cover, logo and ticket images, plus a brand colour from ten that the dashboard, the event page, the checkout and the organiser's emails all take)
- [x] Team invites and roles, with event managers limited to the events they're assigned, and door staff to their events and gates
- [x] Setup checklist
- [x] Duplicate event
- [x] Audit log (team changes and event lifecycle. Refunds, exports, impersonation and payout changes join it as they're built)

**Exit test:** a non-technical friend publishes an event unaided in under 15 minutes.

## Phase 3: Buyer experience and operations

**Goal:** a complete, polished purchase and aftercare experience.

- [x] Final checkout design: attendee details and accessibility (axe passes WCAG 2.2 AA on every buyer page in both themes, and a keyboard alone finishes a checkout. Phase 8's VoiceOver audit still applies)
- [x] PDF tickets, polished emails, add to calendar
- [x] Find My Tickets by email code
- [x] Order search, order timeline, attendee editing, with an attendee list and CSV downloads
- [x] Full and partial refunds, cancelling an order, on the order drawer with resend and buyer edits (a cancelled event's bulk refund is still to come)
- [x] Basic dashboard and CSV exports (Home, Finance and live updates, with CSVs of orders, attendees, guests, promo codes, refund reports and Finance's sales by event, each in the audit log. Audience has none, by decision 263)
- [x] Basic PWA scanner with manual search, as the standalone door app
- [x] Reconciliation job (open payments every 10 minutes and connected accounts hourly. The nightly financial reconciliation comes with Phase 4's financial reports)
- [ ] Usability test with five people
- [x] Stripe live mode, terms, privacy notice drafts (four legal pages are written and published, unreviewed, by decision 303. Live mode is the owner's step at the release gate)
- [ ] Limited company and legal setup begins

## Release gate: first push and deployment

Everything stayed local until the MVP was built end to end — the feature set of Phases 1 to 3. **The owner opened this gate**: the code is on GitHub, private, and deployed on `melatickets.com` (decision 388).

- [ ] Create the GitHub repository, private until the licence is decided
- [x] First push, and CI on push: full tests and security scans — green on all eight jobs
- [ ] Deploy all apps to staging, with Sentry and health checks
- [ ] Prove Prisma on Neon's pooled endpoint, by repeating `apps/api/test/transactions.test.ts` against it
- [ ] Repeat the M1 oversell test on staging
- [ ] Prove image upload on R2: a wrong size or type is refused, uploads stay private, and the API image can run `sharp`

**Exit test:** a push to `main` deploys automatically, and a stranger can buy a test ticket on a live URL.

**M2 exit test:** a small real event, even a friend's free or low-price event, sells real tickets and checks people in at the door.

## Phase 4: Door, guests and reporting

- [x] Offline manifests, offline scanning, sync with conflict flags
- [ ] Gates and live attendance (gates with ticket rules, staff per gate and live arrivals by gate are done, and the Door page now updates as people arrive)
- [x] Live updates in the dashboard: sales, holds, refunds, arrivals and event changes appear without a reload (doc 14, decisions 225 to 231)
- [x] Guest lists: manual and CSV with preview and validation (doc 14, decisions 235 to 243)
- [x] Attendee issue reports: lost and found, safety, accessibility and other problems, with an Issues inbox, threads, internal notes, assignment and linked lost and found items (built ahead of this phase at the owner's request)
- [x] Box office sale mode (built in Phase N's slice 11, decisions 456 to 458)
- [ ] Reporting read models
- [ ] Sales, promo and financial reports
- [ ] Attendee messaging

**Exit test:** a test event admits 100 simulated scans in airplane mode and syncs correctly.

## Phase N: Nepal and the diaspora

Decisions 426 to 429. Nepal and Nepalis abroad come first, alongside the UK, so this phase comes
before payment plans. Doc 02 has the research, doc 01 the positioning and doc 03 the requirements.
The diaspora half runs on the Stripe stack that exists, so it goes alongside the Nepal half.

**Ground work** (the owner's, with advisers; doc 20 lists what is waiting)

- [ ] Interviews: 30 organisers in Nepal, 10 abroad and 5 venues, and ten events watched from the door
- [ ] The Nepal company, PAN and VAT, and registration on the e-commerce portal
- [ ] Merchant agreements with written fee quotes: Khalti, eSewa, Fonepay or NepalPay QR through a bank, and ConnectIPS
- [ ] A Nepali lawyer's written view on collecting buyers' money (decision 427) and on hosting data in Nepal
- [ ] A trademark search in Nepal (decision 429)

**Order of slices.** Each is one vertical slice, committed when it passes the gate: (1) an event
sells in one currency, (2) totals add each currency apart, (3) an organiser chooses the currency,
with fees per currency and NPR's lakh and crore, (4) the payment-provider seam, (5) Khalti,
(6) eSewa, (7) Fonepay or NepalPay QR and ConnectIPS, (8) phone checkout and SMS tickets,
(9) Nepali and Bikram Sambat dates, (10) organiser checks and NPR payouts, (11) box office,
(12) invoices, tax and complaints. The diaspora's currencies arrive with (3). Slice (9) comes before
(7), which waits for test accounts from NCHL and the owner's choice of QR network (decision 438),
and is three: (9a) Bikram Sambat dates, (9b) Nepali for buyers, (9c) Nepali in the dashboard (439).
Slice (8) is three too, designed in doc 07's "Tickets by phone": (8a) SMS, which the buyer pays
for, to mobiles in seven countries through Sparrow and Twilio, and share buttons, (8b) finding
tickets and my data by a proved phone, pushed with 8a, and (8c) WhatsApp and Viber, once the
accounts exist (447 to 455).

**Shared foundation**

- [x] An event sells in one currency, and the database refuses money in any other on it (decision 430)
- [x] Currency-correct totals: the platform console and reports add each currency separately, one currency at a time on a headline or chart and one amount per currency on a row (decision 431)
- [x] Fees, price limits and the way amounts are written follow each event's currency; NPR is supported and written in lakh and crore (decision 432)
- [x] An organisation's own currency, chosen at sign-up and in Settings: new events are created in it, and a new Stripe account opens where it is paid out (decision 433)
- [x] A payment-provider seam behind checkout, refunds and reconciliation, with Stripe as the first provider. It keeps room for an organiser's own merchant account, in case decision 427 changes: a payment records the account it landed in, or none where Mela collects (decision 434). NPR payouts to organisers are slice 10

**Nepal**

- [x] Khalti, in Khalti's sandbox: paying, confirming, reconciling, and giving a late payment back (decision 436). Live needs the merchant agreement and the lawyer's view
- [x] eSewa, on eSewa's test server, beside Khalti, with the buyer choosing: paying, confirming, reconciling, and owing a late payment back by hand (decision 437). Live needs the merchant agreement and the lawyer's view
- [ ] Fonepay or NepalPay dynamic QR, and ConnectIPS
- [x] Refunds of rupee orders: a whole Khalti payment through Khalti, the rest by hand from the console (decision 465)
- [ ] NPR throughout, with lakh and crore grouping
- [x] 8a: on every event, a buyer with something to pay can have their tickets texted for a fee they pay, to a mobile in Nepal (Sparrow) or the UK, Ireland, the US, Canada, Australia or New Zealand (Twilio), proved with a code before paying, in the buyer's language; every tickets page has Send to WhatsApp and Viber; a postcode is required only for UK addresses (decisions 448, 450, 453 and 454)
- [x] 8b: Find my tickets and My data by a mobile proved at checkout, with the code by SMS (decision 455)
- [ ] 8c: tickets and codes sent by Mela through WhatsApp and Viber, once the business accounts and templates exist (decision 449)
- [x] Bikram Sambat dates beside AD, for events in Nepal, wherever a buyer sees the date (decision 439)
- [x] Nepali on the buyer's pages, from the event to the tickets, under `/ne` (decision 440)
- [x] Nepali in the buyer's emails, calendar entries and ticket PDF, in the language they bought in (decision 441)
- [x] Nepali on the pages still in English, and their emails: legal, organisers, my data, reporting a problem (decision 444)
- [x] The dashboard's language, chosen in the account menu and kept on the account, with the frame every page shares in Nepali: sidebar, header, menus, notifications, search (slice 9c part 1, decision 442)
- [x] Nepali on every dashboard page, area by area, the door app, and every email to organisers and about an account, in the reader's language (slice 9c, decisions 443 and 444); the platform console stays English
- [ ] Organiser identity checks, NPR payouts, holds for new organisers and advances for trusted ones
- [x] Box office sale mode: cash, the organiser's own QR and card at the door in the door app, priced and charged as online; allocations set aside for outlets and agents with a Seller role; tickets shown, printed at A4 or 80 mm, emailed or texted (decisions 456 to 458)
- [ ] PAN and VAT e-invoices, an entertainment-tax report, the refund policy and a complaints desk

**Diaspora**

- [ ] Prices and payouts in AUD, USD, JPY, CAD and other Stripe currencies (AUD is in, decisions 432 and 433)
- [ ] A currency chosen per event, for a touring promoter selling in two (decision 433 leaves it)

**MN exit test:** a real Kathmandu event sells 200 or more tickets through local wallets, scans at
the door, and pays its organiser in NPR, with no manual fixes in the database. Alongside it, three
diaspora organisers in two countries sell on Mela.

After the exit test, hire one Kathmandu-based operations and sales person (decision 426).

## Parallel streams (decision 462)

The rest of Phase N, Phase 7's discovery, platform controls the owner asked for, and doc 20's open
items, built as four streams at once. Each stream owns its files and its decision numbers, and
meets `main` by rebase and fast-forward (decision 462). Slices 7 and 8c wait on test accounts; Phase 7's AI assistant,
following and alerts are not in this round. Tick an item in the commit that finishes it.

**A, money (lead session, decisions 462-489)**

- [x] A1: an append-only ledger per organisation and currency, for money Mela collects (rupee
  orders) and fees owed to it (box office): sale proceeds, refunds, box office fees, payouts and
  returned payouts, and audited adjustments, unique per source so a replay changes nothing.
  Backfilled. A Payouts page with balance, held amounts, statement and CSV. Stripe orders stay out
- [x] A2: organiser identity checks: individual or company, PAN, documents in the private bucket,
  bank account encrypted; a Checks queue in the platform console; bank changes go back to review
- [ ] A3: payouts (asked for or weekly, only once checked; requested, approved, sent with a bank
  CSV, paid or failed), holds by trust level from B1's policy, advances for trusted organisers,
  and `fee_settled_at` stamped on the box office fees a payout nets. **Payouts asked for, approved,
  sent, paid or failed, and fees settled, are built (decision 466); holds by trust level, advances
  and weekly payouts wait for B1's policy**
- [x] A4: refunds of rupee orders: Khalti without sending a refund twice, eSewa through a
  refund-by-hand queue in the console (late payments too), a 7-day clock, ledger entries
- [x] A5 (slice 12): Nepal's VAT and PAN, buyers' tax invoices numbered without gaps per fiscal
  year, Mela's monthly fee invoice to organisers, the entertainment-tax report. Built as decisions
  467 to 470; Mela's door fees are a statement and a recorded payment, since Mela's own tax
  invoice waits on its Nepal PAN (doc 20)

**B, platform controls (decisions 490-519)**

- [x] B1: platform settings (typed, cached, audited) and a policy per organisation: trust level,
  limit and feature overrides, payout hold and advance limit, and fee overrides per currency in
  typed, checked columns. Orders record the fee schedule they were charged on. SMS prices and the
  public pricing page read the settings
- [x] B2: limits on organisations per account, events, ticket types, team, guest emails a day, SMS
  a day, images and sellers, lower for new organisers, refused as `LIMIT_REACHED`; usage in Settings
- [x] B3: feature toggles per organisation, with a platform-wide switch each: SMS, box office, each
  payment provider, discovery listing, guest lists, attendee reports
- [x] B4: view as organiser, read-only and audited, for 30 minutes at a time
- [x] B5: the console's Settings page, and announcements to organisers
- [x] B6 (slice 12): a complaints desk for buyers, with a 15-day clock and a console queue

**C, discovery (decisions 520-549)**

- [x] C1: cities, venues and artists shared across the platform; an event's city, venue and
  lineup; Postgres search (a `simple` tsvector and trigrams); the listing's indexes; a keyset-paged
  public search; cards with category and an all-in "from" price, one per event
- [x] C2: the home page's sections, `/events` with filters and search, city, artist, venue and
  organiser pages, in English and Nepali, with structured data and sitemaps
- [x] C3: city, venue and lineup in the event form, the organiser's public profile, and a Discovery
  page in the console to feature events and merge duplicates

**D, gaps and currencies (decisions 550-579)**

- [x] D1: bounded, single-line inputs in `packages/contracts`, strict query schemas, a refund
  request that can't contradict itself
- [x] D2: doc 20's bugs: the event's minimum age, the buyer name split, calendar folding, email
  suggestions, server field errors on forms, input lost before hydration, email dark mode
- [x] D3: keyset paging for long lists, a paged door manifest, the outbox relay's transaction, a
  checkout with no holds, `webhook_event` retention
- [ ] D4: USD, CAD, EUR, NZD and JPY (with zero-decimal amounts), and a currency per event.
  **USD, CAD, EUR and NZD are built (decisions 572 to 574); JPY and a currency per event remain**
- [x] D5: the API image's health check and size, Actions pinned by commit, the boundaries rule's
  test, docs that describe plans as built

## Phase P: Party palaces and banquet halls

Decisions 660 to 669. Doc 22 has the why, the product design, what is reused and what is new, and
the questions the visits must answer. A palace's bookings are new modules (`venues`, `bookings`,
later `hosts` and `gifts`); ticketing's checkout, pools, pricing, refunds, ledger and payouts are
not changed (decision 662). The venue is the merchant and Mela issues receipts, not VAT bills
(663, 664). Tick an item in the commit that finishes it.

**P0, ground work** (the owner's; doc 20 lists it)

- [ ] Visit 30 or more Valley palaces with P1 on a phone, and ask doc 22's eight questions
- [ ] 15 or more of the 30 name a costly money or booking incident in the past year
- [ ] Five or more prepay the founding plan. Fewer than three paying anything means stop, by the
  drop rules in the owner's research (`private/research/`)
- [ ] Count the Valley's palaces from directories and maps: 600 or more to go on
- [ ] A chartered accountant's answers to doc 22's four questions, and a lawyer's to its three
- [ ] Ask Fonepay, Khalti and eSewa whether software may request payments into each venue's own
  merchant account
- [ ] Meet the party palace federation and EVAN

**P1, the booking book.** Built to demo standard first (decision 669), on seeded data. A real
palace gives receipts from it only once the accountant confirms non-tax receipts beside its own
bill book are lawful. One vertical slice each:

- [x] P1a: what an organisation offers (tickets, a venue or both), with setup and menus following
  it; venue subjects in `GRANTS` (decisions 670 and 671)
- [x] P1b: halls and the parts they combine from, shifts, the price card (per-plate packages with
  their menus, hall rent, add-ons, peak-date prices) and booking terms (decisions 672 to 674)
- [x] P1c: saait dates as platform reference data per BS year, a console form to enter them, and
  BS 2083's loaded (decisions 665 and 676)
- [x] P1d: the calendar, phone first: BS months, hall × date × shift, saait days marked;
  enquiries logged in a few taps from a call or chat, visit and tasting appointments, tentative
  holds that lapse on their own, and the waitlist. `HallBlock`'s exclusion
  constraint written test first, with concurrent bookings of one hall part (decisions 690 to 698;
  the waitlist's message waits on P1f's seam, doc 20)
- [x] P1e: the quote: lines priced by a pure function, one all-in total with VAT inside, sent as
  a Nepali link and accepted by the family with an SMS code; confirmed when the advance is paid (decisions 699 to 703; the confirmation
  is `BookingConfirmations`, which P1f's payments call)
- [x] P1f: money in: the payment schedule with several payers, payments recorded by method and by
  who took them, a receipt only once the cashier has seen the money arrive, receipts in their own
  numbered series with the venue's bill number, voids with a reason, takings by cashier, money due
  and SMS reminders. A message can belong to a booking (decisions 720 to 727)
- [x] P1g: changes: moving the date, changing the guarantee, and cancelling by the booking's terms,
  with what is refunded or kept recorded (decisions 705
  to 710)
- [x] P1h: the function sheet (PDF and phone) and the venue's home, the forward book: today's
  functions, advances held, money due this week, saait dates sold and still free (decisions 679
  and 680)
- [x] P1i: a seeded palace with two halls that combine and a Mangsir with a booking in every
  state, so each screen is seen full, partial and empty (decision 730; the pitch is
  `e2e/palace-demo.spec.ts` and the owner's test guide's "The palace demo, in five minutes")

**P1's pages redesigned** (the pre-launch redesign's wave 2, stream V, decisions 820 to 839):

- [x] The calendar: a month grid with a halls timeline from 840 px, a week strip over the day's
  halls in words on a phone, a Day sheet with one action a slot, and its state in the address
  (decisions 820 and 821)
- [x] The bookings list: searched by name or number on the server, a tab a state with its count,
  the hall and the order, 25 a page, and what is due on each row (decision 822)
- [x] Booking detail: the step in the header, a sticky money rail (first on a phone), a share menu
  a receipt, and a cancelled booking's notice and settlement (decision 823)
- [x] The forward book: the week as the title, Log enquiry and Hold a date, one Needs you list,
  and no empty saait card (decision 824)
- [x] Takings: today, this week or this BS month, a table by cashier and way of paying, and
  WhatsApp reminders on money due (decision 825)
- [x] Function sheets: this week, the next or the BS month a heading a day, and a sheet led by
  the family, the plates, Print and Share (decision 826)
- [x] Halls and prices: rows that open their form with a menu for Remove, the usual shifts in one
  press, a first package's defaults, and copy inside doc 04's limits (decision 827)

**P1's demo standard**, for the visits: on seeded data, a manager answers "is this saait date
free?" on a phone in under ten seconds, quotes, records an advance and sends the family a Nepali
receipt link during the meeting.

**P1's exit test.** A paying palace runs every booking and payment for one run of saait dates on
Mela and retires its paper diary. Two people booking the same hall part and shift at the same
moment get one booking and one refusal, proved by a test. Every receipt names who took the money
and matches a bill in the palace's own book.

**P2, the family pack.** Built ahead of the visits, to demo standard on seeded data (decision
920, superseding 669's wait); doc 22's "The family pack" has the design. A new module, `hosts`,
reads a booking only through `bookings`' `FamilyBookings` port (921). One slice each:

- [x] P2a: the family's page, `/ne/f/<booking>`, in Nepali at 375 px: the function, its money,
  each receipt and what falls due, by BS date. Reached by a code texted to the host's or a
  delegate's mobile, Find my tickets' way and caps, and a signed seven-day proof re-checked on
  every request. The host adds delegates by name and mobile with a set of permissions (`MONEY`
  now) and removes them; a removed delegate is out on their next request. The venue's booking page
  shares the link as WhatsApp or Viber text. Test first: a number reaches only its own bookings, a
  removed delegate loses access at once, and codes are capped (decisions 922 to 925;
  `family-page.test.ts`, `e2e/family-page.spec.ts`)
- [x] P2b: households, each invited by its own signed link, shared free or texted on the venue's
  plan behind its SMS approval (738); an RSVP is a count up to those invited; the expected
  headcount is their sum; the guarantee deadline comes from the terms the family agreed (706).
  The venue reads counts only, proved by a test over every venue response (decisions 926 to 929;
  `family-guests.test.ts`, `e2e/family-guests.spec.ts`)
- [x] P2c: household passes on the function's private event (307), issued as guest orders (235):
  a ticket `admits` N (1 for every other ticket) and a scan records `people`, scanned once with
  "how many?" and held by the database; `one_admission_per_ticket` unchanged and every check-in
  test passing as it is, with concurrency and offline-merge tests for passes; manifests name no
  household; arrivals live on the venue's booking page ("312 of 340 arrived"). Late arrivals are
  added online, up to N (decisions 930 to 933; `household-passes.test.ts`,
  `family-passes.test.ts`, `door-passes.spec.ts`, `e2e/family-passes.spec.ts`, the door's
  `e2e/function-passes.spec.ts`)
- [x] P2d: the sagun ledger: a gift table on the family's page (not the door app: decision 952),
  offline in a sealed vault on the writer's own phone, for delegates with `GIFT_TABLE`; cash and
  QR side by side; totals, struck mistakes and a spreadsheet download for `GIFTS`; sealed at rest;
  never visible to the venue; carried to the family's next function with what the family gave
  (decisions 950 to 957; `gifts.test.ts`, `e2e/sagun-ledger.spec.ts`)
- [x] P2e: the page from abroad, `/ne/a/<key>`: public to whoever has its random link and showing
  the least; the family's YouTube or Facebook stream link; how to send sagun in the family's words
  and QR, which Mela never collects; blessings held for the host, rate-limited and bot-checked;
  the hall's screen cycling the ones let through; Nepali first with English (decisions 958 to 965;
  `abroad.test.ts`, `e2e/page-from-abroad.spec.ts`)

**P2's exit test.** At three real functions, counted arrivals come within 5% of plates served and
host and palace settle the bill on that number without dispute. Each family exports its ledger,
and no venue role can read a gift.

**P3, quiet dates** (decision 667). Built as part of Phase K's K7, the events marketplace; P3c's
venue page becomes the palace's vendor page in K2.

- [ ] P3a: the hall calendar holds ticketed events, and a public night made from a free slot
  blocks the hall
- [ ] P3b: Teej and other group bookings where each member pays her own share, through ticketing
- [ ] P3c: the venue's page on the storefront: halls, packages from a per-plate price all-in,
  saait-date availability, and an enquiry that lands in the booking book; guest pages link to it
- [ ] P3d: promoters' nights: a promoter's booking linked to their ticketed event, its sales
  visible to the venue, and a share of Mela's fee rebated to the palace if the test says so

**P3's exit test.** A palace sells a public night through Mela, and one promoter's night at a
palace is ticketed on Mela.

**P4, online money and the back office.** Each item only once paying venues ask for it. Its
payment links are built for every vendor in Phase K's K5:

- [ ] Payment links into the venue's own Khalti, eSewa or Fonepay merchant account
- [ ] The VAT bill: through the venue's approved billing software, or Mela's own IRD approval with
  hosting in Nepal
- [ ] Kitchen production and purchase lists from plates and menus
- [ ] Casual staff per function and a day-wage sheet
- [ ] Vendors (decorators, DJs, photographers) and their commissions
- [ ] The enquiry assistant on Messenger and WhatsApp, drafting answers a manager sends
- [ ] A photo album guests reach by QR

## Phase M: Mobile apps

Decisions 966 to 981, ADRs 0011 and 0012. Doc 23 has the design: what each app holds, the stack,
offline, push, releases and budgets. Two Expo apps, Mela Business first and aimed at MP, then Mela
(decision 967). Every exit is tested on an iOS simulator, an Android emulator and the two test
phones, against doc 23's budgets. Tick an item in the commit that finishes it.

**M0, ground work** (the owner's; doc 20 lists it)

- [ ] Apple Developer Program and Google Play developer accounts, personal for now (decision 979)
- [ ] App ids `com.melatickets.business` and `com.melatickets.app` with Sign in with Apple, and the
  Apple Pay merchant id `merchant.com.melatickets`
- [ ] Google OAuth client ids for iOS and Android, for each app
- [ ] An Expo account, and a Firebase project whose service-account key EAS uses for Android push
- [x] `api.melatickets.com` serving the API (decisions 975, 1076)
- [ ] Two test phones: an iPhone, and a low-end Android like those palace staff carry, which becomes
  the reference for doc 23's budgets
- [ ] Twelve testers for Google's closed test, while the Play account is personal

**M1, the foundation and Mela Business's shell**

- [x] `apps/business` on Expo SDK 58 with development builds; the `mobile` catalog; Metro's single
  React and its test; lint, types, boundaries, knip and duplication covering it; `pnpm gate`
  running its checks and an `expo export` (decisions 982 and 983); development builds on the
  Android emulator and the iOS simulator (decision 989)
- [ ] `packages/native`: the theme from one token source shared with the web, fonts, HeroUI Native,
  the API client with app headers, TanStack Query persisted to the encrypted database, online
  state, Sentry (done: all but Sentry, which aborts a React Native 0.88 debug build and waits for
  the release builds, decisions 987, 989 and 994)
- [x] Languages: use-intl with the forced `Intl.PluralRules` polyfill, and `@mela/i18n`'s golden
  file proved equal on Hermes on both platforms (994; on the Android emulator, all 325 cases, 1053)
- [x] The API: `better-auth` 1.7.26 with `@better-auth/expo`, the apps' trusted origins, Apple and
  Google ID tokens for the apps, direct clients counted by forwarded address (already so: decision
  589's guard trusts only the proxies' hop count without the edge secret), `GET /v1/app-versions`
  (decisions 985 and 986)
- [ ] Sign in with email and password, Google or Apple, then the two-step or a backup code; forgot
  password; accept an invitation; switch organisation and account; app lock; language and theme;
  delete account; sign out with the wipe (done: all but Google and Apple, which wait on M0's
  credentials; invitations, delete account, the wipe, refused sessions and a reinstall's
  leftovers in 994, the rest in 988-992)

**M1 exit test:** as `admin@mela.com`, on both platforms, sign in with the two-step code, switch from
Dhun Live to Utsav Party Palace and back, turn the app to Nepali, lock and unlock it, go offline and
see it say so, then sign out and find nothing of the account left on the phone. `pnpm gate` passes.

**M2, the palace's day** (what MP needs)

- [x] Today: the forward book with saait months, today's functions, dues; the app's shell, its
  tabs, header, organisation sheet, icon and splash (decision 995)
- [x] The calendar: BS month, the chosen day's halls and the halls timeline; holding a slot and
  waitlisting a taken one (decision 996)
- [x] The bookings list; enquiries logged without a slot, appointments, holds and the waitlist
  from a booking (decision 997)
- [x] A booking: the quote shared by SMS, WhatsApp or Viber; the hold; instalments; changes after
  agreement (decisions 997 and 998)
- [x] Money: recording and voiding a payment, idempotent by key; the receipt shared; takings by
  cashier; dues and reminders (decision 999)
- [x] Functions and the function sheet, printed or shared; headcount, arrivals and sharing the
  family's page (decision 1000)
- [x] Push: the `device` table, the worker's sender, a new enquiry, a payment due tomorrow, the
  morning's functions; the offer, Settings' switches and a tap opening its screen (decision 1001).
  Real delivery waits on M0's EAS project
- [x] Universal links from `app.melatickets.com`: the venue's pages, the reset and invitation
  links, a team email's switch, and the dashboard's saved passwords (decision 1002). Verified on a
  phone once M0 gives the team id and signing certificate

**M2 exit test:** on the reference Android, as a seeded member of Utsav Party Palace, log a phoned
enquiry, hold a saait date, send the quote by WhatsApp, record the Shresthas' cash payment and share
its receipt, and print the next function's sheet. A second phone gets the new-enquiry notification.
Offline, Today and the booking last opened still show, with when they were fetched.

**M3, the door**

- [x] `@mela/door-core` from `apps/door`, with its tests, and the web door running on it
  (decision 1003: the signature checked with `@noble/curves`, the sync's batches a function)
- [ ] The camera spike (decision 971) measured on both test phones, and its choice recorded
- [x] Events and functions to scan, gates, the manifest into the encrypted database, the scanner
  with haptics and sound, manual search, a whole order, undo (decisions 1005-1007)
- [x] Household passes: how many, and late arrivals (decisions 1005 and 1006)
- [x] Sync, conflicts, stats, background sending, signing out with unsent scans (decisions
  1005-1007; the background task waits for a real phone, doc 20)

**M3 exit test:** two phones on one Riverside event, one offline, both let the same ticket in; on
reconnecting, the conflict shows on both phones. A Shrestha household's pass
lets in as many as it invites, and no more. Offline on the reference Android, a code in view reaches its verdict in
300 ms or less.

**M4, box office**

- [x] Selling: events, tickets, the buyer, how they paid, idempotent by the device's key (decision
  1008)
- [x] A sale's QR printed at 80 mm or sent; the takings (decision 1008: through the phone's own
  printing; Bluetooth printers wait for the December visits)

**M4 exit test:** as `seller@mela.com` at Dhun Live, sell two tickets for cash, print one and text
the other, see both in the takings, and let one in at the door on another phone.

**R1, Mela Business to testers and the stores**

- [ ] The privacy manifest, the data safety form, listings in English and Nepali with screenshots,
  and review accounts on the live demo
- [ ] TestFlight and Play's internal testing; the 14-day closed test while the account is personal
- [ ] `pnpm release business`, a store build or an update, refused without the gate's stamp; Sentry
  release health

**R1 exit test:** a real palace's staff install Mela Business from a testing track or the store and
record a real payment on it.

**M5, the organiser on the go**

- [x] Home: sales sentence, figures, chart, needs you, coming up, recent orders, live while open
  (decision 1009)
- [x] Orders and attendees: search, the order with resend, edits, invoice and refund; audience
  (decision 1010)
- [x] Issues: inbox, replies, logging one (decision 1011)
- [x] An event: overview, lifecycle actions and the refund run, door team and gates, arrivals,
  guests with CSV import from Files, box office allocations (decisions 1012 and 1013)
- [x] Finance, payouts and statements, entertainment tax (decision 1014); push for a first sale,
  sold out and a new issue (decision 1016)
- [x] The design system on a phone, every screen of Mela Business rebuilt on one kit: shapes,
  spacing, type, plain lists, icons, skeletons, motion, FlashList, React Compiler (decision 1015)
- [x] The owner's UI review answered in both apps: grouped forms with pickers and a date and time
  sheet, tickets and categories dragged into order, the brand colour, a skeleton for each kind of
  page, bar actions and compact spacing (decision 1080; Android and a real phone still to walk)
- [x] The owner's iPhone review answered: Material 3's type sizes, long-press menus and swipe
  actions on every list, each list's count and its status pills' counts, short sheets at the foot
  over a blurred page, labels that focus their field, centred empty states, haptic toasts
  (decision 1082), walked on Android with its scrim, menu icons and no-match words (1083)

**M5 exit test:** as `admin@mela.com`, refund one ticket of a Riverside order with the two-step
code, reply to an issue, import five guests from a CSV in Files, and get the sold-out notification
when the last ticket of a type sells on the web.

**B1, buyer accounts** (the API and the storefront; can run as a stream once M1 is in)

- [x] Tests first: an account reaches only orders on contacts it proved; a typed number reaches
  nothing; staff tenancy is unchanged (decision 1033: `/v1/account/*`, `buyer_contact`)
- [x] Sign up and in: email and password, a code by email, a code by text (through `SmsSender` and
  `CodeAllowance`), Google, Apple, in the API (decision 1034); the screens come with the storefront
  and Mela
- [x] The storefront: Sign in, My tickets, My functions, proving another email or mobile
  (decisions 1046, 1047; Google and Apple wait on M0 and a callback through the storefront)
- [ ] Deletion and export through the existing erasure (built in the API and in Mela, decision
  1048, and on the storefront's account, decision 1052); doc 09 and the legal pages rewritten for
  accounts

**B1 exit test:** buy as a guest with an email, then sign up on the storefront with that email and
see the order; prove the Shresthas' host's mobile on the account and open their family page with no
other code; delete the account and find its orders kept but pseudonymised, as decision 319 says.

**B2, Mela: the foundation and tickets**

- [x] `apps/mobile` on `packages/native`, with its own tabs, fonts and icon (decision 1035: Tickets
  and Account; the icon is the web's mark, as Mela Business's)
- [ ] Sign in five ways, sign out; Find my tickets without an account (done: a code by email or
  text, a password with two-step, sign out, Find my tickets, adding and removing a contact, the
  name; Google and Apple wait on M0's client ids)
- [x] My tickets with QR codes offline; an order with its PDFs, invoice, calendar, directions and
  sharing (decisions 1035, 1036; offline proved on the simulator with the API unreachable)
- [x] Universal links from `melatickets.com` (decision 1040; the files answer once `APPLE_TEAM_ID`
  and Mela's `ANDROID_CERT_FINGERPRINTS` are set on the storefront, M0)

**B2 exit test:** signed in on a phone, open a ticket, go offline, close the app, open it again, and
show a QR that Mela Business on another phone lets in.

**B3, discovery**

- [ ] Home, events with filters, an event page, organiser, artist, venue and city pages, sharing
  (decision 1038: Discover, Search, listings by day, kind, place and price, the event page with
  its all-in bar, the four profile pages and sharing; a shared link opens in Mela, decision 1040,
  once the store builds and the storefront's files exist)

**B3 exit test:** find a Riverside event by search, share it to WhatsApp, and open the link on
another phone straight into Mela.

**B4, checkout**

- [x] Tickets, details, the phone code for tickets by SMS, a promo code, the hold's timer and an
  ended hold (decision 1039)
- [ ] PaymentSheet on the connected account with Apple Pay and Google Pay; free orders; confirming;
  the tickets in My tickets (built, decision 1039; the sheet itself not yet seen: the seed's
  organisers have no real Stripe test account)
- [ ] Khalti and eSewa through an in-app browser, behind "Coming soon" as on the web

**B4 exit test:** in Stripe's test mode, buy with Apple Pay on an iPhone and Google Pay on Android,
once as a guest and once signed in, and see the orders on the dashboard and the tickets in the app.

**B5, families and guests**

- [x] My functions and the family's page, opened by the account's mobile or a code; households,
  delegates and sharing; accepting a quote; receipts (decisions 1042, 1043)
- [x] The gift table offline, the sagun ledger, and setting up the page from abroad (decisions
  1044, 1045; the background task not yet seen to run, doc 20)
- [x] A household's invitation and pass; the page from abroad and its blessings (decisions 1043,
  1045)

**B5 exit test:** as the Shresthas' host, accept a quote, invite a household that answers in Mela,
write five gifts at the gift table offline and see them in the ledger once back online, and let a
blessing through. (Passed on the iOS simulator, 23 Nov, with the API cut off by a proxy; its test
data was removed again, doc 20.)

**B6, help and rights**

- [x] Reporting a problem and following it, complaints to Mela, my data, legal pages (decisions
  1048, 1049, 1051)
- [x] Mela's pushes: tickets ready, the day before, an event moved or cancelled, a household's
  answer, a blessing waiting, a reply to a problem, each with its switch (decision 1050; no build
  with an EAS project has received one yet, M0)

**B6 exit test:** report a problem from an order, and open the organiser's reply from its
notification. (Passed on the iOS simulator, 23 Nov: the reply's push reached Mailpit, and the
same push through `xcrun simctl push` opened the reply from a cold start; its test data was
removed again, doc 20.)

**R2, Mela to the stores**

- [ ] As R1, for Mela, with `pnpm release mobile`

**R2 exit test:** a real buyer installs Mela from the store, buys a ticket and is let in at the door.

**M6, setup on the phone**

- [x] Create an organisation (decision 1017)
- [x] Sign up (decision 1022)
- [x] The new-event wizard (decision 1023)
- [x] Tickets as reorderable lists, releases, options, pools, promotions; event settings and images
  (decision 1023; promo code batches stay the web's); an event's attendees and issues (1024)
- [x] Venue setup: halls and parts, shifts, price card, packages, add-ons, peak prices, terms
  (decision 1020)
- [x] Account settings: the profile, notifications, security with two-step set-up, connected
  accounts and devices, and organisations (decision 1017); the start page (1028)
- [x] Organisation settings: the team and invitations (decision 1018)
- [x] Organisation settings: general, plan and limits (decision 1019)
- [x] Organisation settings: branding, public profile, activity (decision 1021)
- [x] Organisation settings: payments with Stripe's onboarding in an in-app browser (1025), tax
  (1026), the rupee check (1027)

**M6 exit test:** a new organiser, on a phone only and with no help, signs up, connects Stripe in
test mode, publishes an event with two ticket types and an add-on, and a buyer buys it in Mela.

**M7, Mela's console** (decision 974)

- [x] Every `/platform` page, behind platform roles and two-step, in English (decisions 1029-1032;
  "View as organiser" stays the web's)

**M7 exit test:** as `admin@mela.com` with two-step, review a listing, mark a manual refund sent and
share a payout bank file from the phone; as `support@mela.com`, see the same pages and be refused
every action.

## Phase K: Functions and the marketplace

Decisions 1087 to 1101, ADR 0013. Doc 24 has the why, the product design, what is reused and what
is new, and the questions the field test must answer. Single-player tools first (K1), then supply
(K2), then the loop between them (K3, K4). Every slice is a whole feature across the database, the
API, the web and both apps. Mela never holds a family's money (decision 1088). Tick an item in the
commit that finishes it.

**K0, ground work** (the owner's; doc 20 lists it)

- [ ] The 30 palace visits of P0, plus about 20 vendors across the four groups and 10 families who
  hosted a function in the last year, with doc 24's questions (decision 1098)
- [ ] 12 or more of the 20 vendors say they would list, and five would prepay a founding year
- [ ] Seven or more of the 10 families say they would have posted a request
- [ ] Each category's brief fields confirmed with its vendors
- [ ] The Pro price chosen from the answers (decision 1088)
- [ ] The lawyer's answers to doc 24's seven questions, the PAN and E-commerce ones first
- [ ] The Nepal company started, for `mela.com.np`, wallets and E-commerce registration (1097)
- [x] A vendor waitlist on the storefront's `/vendors`, so interest is kept from the first visit:
  the page in Nepali and English, `?from=visit` for sign-ups taken in person, and the console's
  list with each service's count in the Valley (decision 1104)

**K0 exit test:** the four numbers above, and the lawyer's answer on listing vendors without a PAN.

**Phase A, one account, and takers apart from providers** (ADR 0014, decision 1122, approved by
the owner on 25 Nov; ADR 0015, decisions 1128-1132, the owner's call after testing A5 on 25 Nov).
Built before the rest of K1, since every family screen after it lives in the takers' side: Mela
and the storefront's `/me`. A1 to A5 built Mine in the dashboard; A7 moved it out. Each slice is
whole across the API, the web and the apps.

- [x] A1, one way to sign in everywhere (decision 1123): the dashboard's sign-in and sign-up offer
  a code by text and by email beside email and password, Google and Apple; an account with no
  organisation lands in **Mine**, which the workspace switcher lists beside its organisations;
  two-step stays for the organisation roles that need it. Google and Apple on the storefront and
  in the apps are still to build (doc 20)
- [x] A2, functions on the account (decision 1124): `/v1/occasions` and the family pack's routes
  accept an account's session and reach functions through the mobiles it has proved, by a port in
  `core`; `occasion-authorization.test.ts` runs both ways; the family proof kept only for Mela
  builds in the field
- [x] A3, Mine's functions (decision 1125): the list (planning, past, cancelled, with filters and
  search), starting one, and a function's console with tabs (overview, plan, ceremonies, guests,
  vendors and money, people), a palace booking's function with its money and delegates; the
  storefront's `/functions` and `/f` open it; Nepali and English, at a phone's width as well as a
  laptop's
- [x] A4, contacts (decision 1126): the account's households with its own tags; inviting by picking
  contacts (search, tags, many at once); a household remembers its contact; a contact's history
  (functions, answers; sagun given and received with A6's sagun book); a past function's guests
  kept as contacts; in the account's export and erasure
- [x] A5, Mela on the account (decision 1127): its Functions from the account's session, signing
  in where a family code was; the gift table writing as the account; the contacts picker and
  "Keep as contacts" on every guest list
- [x] A7, takers and providers, passwordless, invitations that travel (ADR 0015, decisions
  1128-1132): Mine leaves the dashboard for the storefront's `/me` (Home, Functions,
  Invitations, Contacts, Tickets, Account), and the dashboard welcomes an account with no
  organisation to set up its business; nobody has a password, every app signs in or up by an
  emailed or texted code (the email's button signs in at a press) or Google or Apple; two-step is
  per session for owners, admins, finance and Mela staff; contacts keep an address, and Mela
  brings them in from the phone's address book; Send invitations delivers each household's link
  by a push and the guest's Invitations, else email, else a palace's text; a function's public
  invitation at `/invite/<code>`, shared to any chat; `/app` for the app's stores
- [ ] A6, the rest of the pack in `/me` and Mela: the sagun book and gift table, the page from
  abroad; the storefront keeps only the household's link, the page from abroad and the hall screen

**A exit test:** a person with only a Nepali mobile signs up in Mela or on the storefront by a
texted code, plans a bratabandha in `/me` in Nepali on a phone, brings 50 households in from the
phone's contacts, sends their invitations (each reaching a guest with Mela in the app and the rest
by email), shares the public invitation to a chat, and invites the same 50 to a second function by
picking them; the same account opens both in Mela; the dashboard shows that person no family
screen.

**K1, the family's own function.** Eight test-first slices, in this order (decision 1105, ADR 0013
as amended). Every commit keeps the seeded palace demo working; slices 3 and 8 are the migration's
expand and contract, with a release and the owner's test between them.

- [x] K1.1, places and starting a function (decisions 1107 and 1108; the storefront's `/functions`, Mela's screens with K1.7): `places` (7 provinces, 77 districts, 753 local levels,
  their wards, from MoFAGA's list, checked in with its source); the `occasions` module with
  `Occasion`, `Ceremony` and `OccasionMember`; `core/occasion-scope` (the occasion-scoped client
  over `OCCASION_MODELS`, `@RequireOccasion`, `OccasionGuard`) beside the tenant client, sharing
  `core/scoping/scope-args.ts`; `scoped-models.spec.ts` deciding every model as a tenant's, an
  occasion's or the platform's; `POST` and `GET /v1/occasions` with the family proof; ceremony
  templates by kind; the saait finder; `occasion-authorization.test.ts` derived from the OpenAPI
  routes
- [x] K1.2, co-hosts (decision 1109; `OccasionReach` reads functions, and takes in the bookings' reach with K1.3): the host as a `HOST` member row; `OccasionReach` replacing `FamilyReach`'s
  booking-only reach; texted codes only once the host has proved their number, with a daily cap
  per host; ten co-hosts at most, held under a lock
- [x] K1.3, moving the family pack (expand; decisions 1112, 1118 and 1119): an occasion for every
  booking with family data, **taking the booking's id**, so links, pushes and gift seals stay valid
  and no gift is re-sealed; delegates become members with their ids; `occasion_id` on households,
  function events, gifts, abroad pages and blessings, filled from `booking_id`, with a trigger so
  the old release keeps writing valid rows; the family page asks the function's members who a
  number is (1118); gifts, abroad pages and blessings read through the occasion client, no tenant
  client reaching them (1119); `occasions-migration.test.ts` and `family-pack-occasions.test.ts`
  proving reach, gifts, passes and links the same before and after. Households and the function's
  event move with K1.4's passes, and the `/v1/occasions/:id` routes with K1.7's hub (1119)
- [ ] K1.4, passes and the gate at home: the Mela-owned functions organisation; a function at home
  issues its passes there (built, decision 1121: the functions organisation, a home function's
  guest list and passes, `/v1/occasions/:id/guests`, on the web and in Mela); households and the
  function's event onto the occasion client, the venue reading its headcount and arrivals through
  `OccasionCounts` (decision 1119; built, 1120); `FunctionDoor` and `TenantContext.enterFunctionDoor` so a co-host with
  `GATE` scans that one event and no other; `/v1/occasions/:id/gate/*`; a scanner screen in Mela
  from `@mela/door-core`, the scanner UI moved into `packages/native`
- [x] K1.5, the plan: template tasks timed from the day, assigned to members (decision 1110, built before K1.3), and its morning reminder push to Mela (decision 1116)
- [x] K1.6, the budget and vendors added by hand: `BudgetLine`, `OccasionVendor` and its payments,
  booked and paid totals (decision 1111; the claim text with the host's consent waits for K2's pages)
- [ ] K1.7, palace bookings and the hub: a booking links to the host's occasion only on an
  unambiguous match, else makes one; each venue's card on the function; Mela's Home tab and the
  function hub (overview, plan, vendors, guests, money, sagun, abroad), and the same on the web
  (its first steps are built: Mela's Functions tab lists the family's own functions beside the
  palace's, and a function's page shows its plan to tick off, its ceremonies and its vendors and
  money, decision 1114; Mela starts one, decision 1115, and keeps its plan, decision 1117; changing
  its details, ceremonies, vendors and people stays on the web for now); the hub's guests, sagun
  and abroad answer at `/v1/occasions/:id/…`, the `/v1/family/bookings/:id/…` routes kept as
  aliases until K1.8 (decision 1119)
- [ ] K1.8, contract: `occasion_id` NOT NULL; the old booking keys, `booking_delegate` and the
  trigger dropped; the `/v1/family/bookings` aliases removed once Mela's minimum version moves;
  ADR 0013 accepted; doc 06 updated

**K1 exit test:** a family plans a home bratabandha with no venue: four vendors added by hand with
their payments, 50 households invited, arrivals counted at the gate from a co-host's phone, and the
sagun book closed. Every seeded palace booking still works after the migration, every gift still
opens, and no venue response contains the family's data.

**K2, vendors on Mela**

- [ ] `SERVICES` in `Organization.offers`, with menus and setup following it
- [ ] `vendors`: the vendor's page, categories as reference data, areas by local level, packages,
  the portfolio with a moderation queue
- [ ] Crews and the calendar; `CrewBlock`'s exclusion constraint; blocking days by hand
- [ ] Verification levels, with the console's queue; the seller agreement accepted and kept
- [ ] Claiming a page from a family's text, with the family's booking waiting to be confirmed
- [ ] The directory and its category-by-place pages, in both languages, with "free on" a date
- [ ] Mela Business's vendor mode: Today, Leads (empty until K3), Calendar, Jobs, Me

**K2 exit test:** 100 Valley vendors live, 20 or more in each group and 30 of them from families'
texts; a family finds a vendor free on a saait and asks it for an offer; no test can book a crew
twice.

**K3, requests and offers**

- [ ] Briefs by category as shared schemas in `@mela/contracts`
- [ ] Posted and asked requests, with the host's consent to share the brief
- [ ] Matching in the worker: waves of eight, a second wave at 12 hours under three offers, closing
  at six; the cap and one live offer per vendor held by the database
- [ ] Offers from packages, with revisions; declining with a reason
- [ ] The comparison, with co-hosts' picks; accepting into a vendor booking and its crew block in
  one transaction
- [ ] `conversations`: chat between a family and a vendor, reportable
- [ ] Payments and receipts generalised from palace bookings to vendor bookings
- [ ] The run sheet, each vendor seeing its own rows; delivery dates
- [ ] The grievance form, on complaints, with the 15-day clock shown to staff
- [ ] Venue requests arrive in a palace's booking book as enquiries; its quote is the offer
- [ ] Mela's Inbox tab (offers, chats, invitations)

**K3 exit test:** in the launch categories, 80% of posted requests get three or more offers within
24 hours, and 30 vendor bookings are made; no test can exceed an offer cap or book a crew twice.

**K4, reviews and disputes**

- [ ] `reviews`: reviews of vendor bookings after delivery, and client-confirmed past jobs,
  labelled apart
- [ ] One public reply; disputes that hold a review while both sides give evidence, decided in 15
  days
- [ ] Vendor stats (rating with a prior, response rate, response time) and ranking by them
- [ ] The console's verification and review queues

**K4 exit test:** 40% of completed bookings reviewed; every dispute decided within 15 days; tests
prove a review can't exist without a real booking or a confirmed job.

**MK, the Valley opens:** K1 to K4's exit tests passed, and 25 verified vendors in each launch
category (decision 1090).

**K5, vendor Pro and Mela's own billing**

- [ ] `subscriptions`: plans, quotas, Mela's invoices to vendors with VAT once over the threshold
- [ ] Paying Mela by bank or QR into Mela's account, then by wallet once the company has merchants
- [ ] Payment links into each vendor's own merchant account, the receipt issued by the payment
  (doc 22's P4 seam)
- [ ] Insights for vendors: views, leads, win rate and response time against the category

**K5 exit test:** 50 paying vendors; a family pays a deposit through a link into a vendor's own
account and the receipt issues itself.

**K6, guests and everyday use**

- [ ] A guest's invitations in one place, from household links and proven numbers
- [ ] What I gave: the given-gifts book for every guest
- [ ] Reminders on the day; the saait calendar in Explore
- [ ] Real functions with their vendors credited, by the family's consent; share cards

**K6 exit test:** 30% of guests who open an invitation sign in, and guests start functions from it.

**K7, the events marketplace**

- [ ] Organisers' requests for an event: halls, artists, sound and light, stage, security, emcees
- [ ] Artists claim their discovery pages as vendor pages
- [ ] Palaces' public nights and Teej groups (P3)
- [ ] Corporate and college hosts, with an organisation's members as co-hosts

**K7 exit test:** a promoter books a hall and a sound crew through Mela and sells the night on Mela.

**K8, AI helpers and new cities**

- [ ] A brief drafted from one sentence in Nepali or English, with human review
- [ ] Offers compared in plain words; a suggested budget; review summaries; moderation help
- [ ] Per-account limits, logging and an evaluation set
- [ ] Planners managing their clients' functions as co-hosts
- [ ] Pokhara, then Chitwan, Butwal and the east, each through K3's liquidity test

**K8 exit test:** in the evaluation set, 70% of briefs drafted from one Nepali sentence need one
edit at most, and a second city passes K3's exit test.

## Phase 5: Payment plans

**Paused** until a paying customer asks for it (decision 1094). The sharpest differentiator. Keep it
as robust as payments themselves.

- [ ] Plan configuration and policy
- [ ] Schedule calculator with property tests
- [ ] Deposit checkout with saved payment method
- [ ] Instalment state machine, scheduler, retries
- [ ] Off-session authentication recovery flow
- [ ] Buyer self-service page
- [ ] Reminder and failure emails
- [ ] Organiser plan dashboard and forecast
- [ ] Default handling, ticket issuing rules
- [ ] Simulated full-year plan with a fake clock

**Exit test:** a Stripe test-clock run covers success, failure, recovery and default.

## Phase 6: Reserved seating

**Paused** until a paying customer asks for it (decision 1094).

- [ ] Seating model, seat inventory, atomic seat holds and concurrency tests
- [ ] Plan builder, price zones, blocked seats
- [ ] Buyer seat map, list-based alternative, live updates, best available
- [ ] Seats on tickets and in the scanner

**Exit test:** 1,000 simulated buyers contest a 500-seat plan with no double sale.

## Phase 7: Discovery and AI

**Discovery**

- [x] Public homepage, browse, filters, search (stream C, slice C2)
- [x] Event listing opt-in, moderation queue (an organiser asks to be listed and staff approve it, and an event is listed only with both, by decisions 274 and 307)
- [x] Structured data, sitemaps, Open Graph images

**Nepal and the diaspora** (doc 03's should-haves, decision 428)

- [ ] City pages for Kathmandu, Pokhara and diaspora cities (built in stream C, slice C2), and following an artist, venue or organiser, with SMS or push alerts (not in this round)
- [x] Artist pages listing dates at home and abroad (stream C, slice C2)
- [ ] Promoter links that track each promoter's sales and commission
- [ ] Group and couple tickets, and club table bookings
- [ ] A community rate for registered samaj and charities

**Platform admin** (doc 03, built ahead of this phase at the owner's request)

- [x] Organisation, event, person and order search across the platform
- [x] Approve events for discovery
- [x] Suspend an organisation, take down an event, disable an account, reset someone's 2FA, every action in the platform log
- [x] Platform revenue and health metrics, with queues and failures for whoever is on call
- [ ] View as organiser, read-only and audited
- [x] Email the organiser when they're suspended or an event is taken down (built behind `SUPPORT_EMAIL`, which needs a domain. Nothing is sent until it is set — decision 330)

**AI assistant** (the families' and vendors' AI helpers are Phase K's K8, decision 1096)

- [ ] Draft an event from a brief, with human review
- [ ] Draft an event from a poster image, in Nepali or English
- [ ] Sales questions through read-only aggregate tools
- [ ] Per-organization limits, logging, evaluation set

**Exit test:** an organiser drafts a real event page with the assistant, and approved events appear in discovery and search.

## Phase 8: Hardening and launch

The pre-launch quality pass is **finished**, and doc 18 records what it found, the guardrails it
left behind and what is still open. Its one negative result still binds: the storefront's shared
JavaScript baseline is not reachable by configuration, so decision 338 replaced the old event-page
budget with a 300 KB shared baseline and 25 KB for a page's own weight. What is left on that front
is the event page's LCP, which doc 11 and doc 16 carry.

- [ ] Waiting room, tested
- [ ] k6 runs at target load, with results published
- [ ] ZAP scan and threat-model walkthrough
- [ ] External penetration test if budget allows
- [ ] Accessibility audit with VoiceOver
- [ ] Runbooks, restore drill, alert tests
- [ ] Solicitor review of terms, privacy, plans and donations
- [ ] ICO registration
- [ ] Marketing site, pricing page, help docs (built ahead of this phase at the owner's request and rebuilt for Nepal and the diaspora by decisions 580 to 586: the overview, payments and payouts, box office, door app and a pricing page by market with its calculator, in English and Nepali. Each page has its own share card in each language (decision 587), and its Nepali is set as the cards set it (617). Help docs and analytics aren't)
- [ ] Status page and support email
- [ ] Case study draft, architecture diagrams, demo video

**Pre-launch redesign, wave 2, stream S: Account and Settings (decisions 840-859)**

- [x] Settings as pages under one layout, with path routes, Team and Activity inside, and one save
  bar per form that asks before a link leaves it (840-842)
- [x] Account › Security at `/account/security`, with signed-in devices, and Account as pages (843-844)
- [x] Account › Preferences and Notifications, saved per person, and the save bar at the foot of the page (845-847)
- [x] Account › Organisations, with leaving one, refused for the only owner (848)
- [ ] Changing the account's email, with the new address proved

**The owner's review of the storefront, 19 November (decisions 880-889)**

- [x] The event page's hero across the page, with the details and the sticky ticket panel in two
  columns under it (880)
- [x] Checkout's column on one left edge, and quiet buttons that keep their shape (881)
- [x] Every storefront page swept at 375 and 1440 px in both themes: chip rows, the organiser
  page's side column, the order page's insets, the report form's cards (882)
- [x] A line with an action beside it wraps only when the two don't fit (883)

**Launch**

- [ ] Open self-serve sign-up, with limits on new organisers
- [ ] Personally onboard the first organisers
- [ ] Post the launch and the engineering write-ups
- [ ] Review errors and funnel data daily at first

**M3 exit test:** a new organiser with no help publishes an event, and a real buyer completes a purchase.

## After launch

In priority order:

1. Fix what real users find
2. Apple and Google Wallet, ticket transfers, waitlists (the native scanner is Phase M3 now, decision 967)
3. Public API, webhooks, embeddable widget, custom domains
4. CSV import tooling and design-partner onboarding for its 2028 sales
5. Pro plan, Direct Debit plans, EU currencies, free-form seat maps
6. Doc 01's later layers: invitations, RSVPs and guest entry for private functions; photographer galleries; artist and vendor bookings; livestream tickets for fans abroad

## If scope needs cutting

The limit is no longer how fast code can be written. It's how much can be properly tested and inspected. Protect the core, and cut or defer in this order:

1. AI sales questions, keeping event drafting
2. Waiting room, if no launch customer needs it
3. Box office mode for UK events (Nepal needs it in Phase N)
4. Discovery search and filters, keeping a simple listing
5. Seating builder refinements
6. Move seating to just after launch, if it threatens payment-plan quality

Never cut: tests on money and inventory, security controls, or legal review.

## At the end of each phase

- Confirm the exit test passed
- Update this page and any docs that changed
- Record new decisions in doc 14 and new risks in doc 16
- Add an entry to the portfolio plan, which is kept outside this repository
