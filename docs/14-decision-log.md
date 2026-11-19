# 14. Decision Log

Every decision, numbered, with what it was chosen over and why. Code comments cite the numbers
("decision 432"), so look one up here before reopening it. The architecture's load-bearing
decisions are written up as ADRs in [`docs/adr/`](adr/), each with its context and consequences.

A new decision goes at the end, as `### NNN. The decision, in one sentence`, then one paragraph:
`**Instead of:** the alternatives rejected **Why:** the reason`. A decision that replaces an
earlier one says so, and the earlier entry gains *Superseded by NNN.*

### 001. Modular monolith

**Instead of:** Microservices **Why:** One developer, and core flows need one transaction. Module boundaries keep extraction possible

### 002. pnpm + Turborepo monorepo

**Instead of:** Separate repos **Why:** Shared contracts, atomic changes, one CI

### 003. Two Next.js apps

**Instead of:** One app with route groups **Why:** Isolates storefront speed and failures from dashboard weight

### 004. Prisma 7

**Instead of:** Drizzle, TypeORM **Why:** Owner's choice: excellent tooling and migrations, plus existing experience. Critical capacity logic uses raw SQL

### 005. REST + OpenAPI

**Instead of:** tRPC, oRPC, GraphQL **Why:** Serves web, mobile and a future public API with one contract

### 006. Zod shared schemas

**Instead of:** class-validator **Why:** One validation language across client, server and docs

### 007. Better Auth

**Instead of:** Clerk, Auth.js **Why:** Self-hosted, no per-user cost, built-in organisations, passkeys and 2FA. Data stays in our database

### 008. Stripe Connect direct charges, Accounts v2

**Instead of:** Destination charges **Why:** Organiser is the seller, carries refund and dispute impact, and it matches Stripe's SaaS guidance

### 009. Capacity counters in PostgreSQL

**Instead of:** Redis counters **Why:** Single source of truth with transactional guarantees. Move hot reads to Redis only if tests prove the need

### 010. Transactional outbox

**Instead of:** Publish after commit **Why:** Prevents lost side effects after a crash

### 011. Integer minor units for money

**Instead of:** Decimals **Why:** Exact and simple. Rounding stays explicit

### 012. Shared schema multi-tenancy

**Instead of:** One schema per tenant **Why:** Simple operations. Defence in depth through scoping and tests. RLS to be evaluated later

### 013. BullMQ

**Instead of:** pg-boss **Why:** Mature delayed jobs and Nest integration, with Redis needed anyway

### 014. Web scanner first, native later

**Instead of:** Native at launch **Why:** Ships a complete product sooner. Offline work carries over

### 015. Signed QR credentials

**Instead of:** Random lookup codes **Why:** Offline verification

### 016. HeroUI + TanStack Table (TanStack replaced by decision 151)

*Replaced.* **Instead of:** shadcn/ui **Why:** Owner's preference. Free core is enough, with custom data grids on TanStack

### 017. PostgreSQL search at launch

**Instead of:** Typesense, Algolia **Why:** One less service until scale demands one

### 018. Managed containers + Vercel

**Instead of:** AWS with Terraform, single VPS **Why:** Lowest operational load for one person at this budget, and containers stay portable

### 019. Stripe-only at launch

**Instead of:** Several payment providers **Why:** Covers cards, wallets and pay by bank. Keep a small provider interface for future additions

### 020. Public repository

**Instead of:** Private **Why:** Recruiters can inspect the code

### 021. Licence: AGPL-3.0, verbatim in `LICENSE` at the repository root

**Instead of:** Source-available, all rights reserved, MIT, or Apache-2.0 **Why:** Anyone may read the code and learn from it, which is the point of a public portfolio repository. The network clause in section 13 is what makes it fit a commercial SaaS: running a modified copy as a network service obliges you to offer that service's users its source, so a competitor cannot take this codebase, change it and host it as a closed product. Source-available would have the same commercial effect and is not open source, so it loses the inspection value; a permissive licence gives the code away with no reciprocity at all. The owner keeps the copyright, so Mela itself is not restricted by its own licence and can be relicensed or dual-licensed later. Do not copy code from Hi.Events or pretix, which are AGPL with additional terms: study their behaviour and write our own implementation

### 022. TypeScript 6

**Instead of:** TypeScript 7 **Why:** `@thallesp/nestjs-better-auth` supports up to 6. Tested with a clean install and strict compile

### 023. NestJS 11

**Instead of:** NestJS 12 **Why:** `nestjs-zod` supports up to 11, so 12 can't install cleanly. Tested with a clean install and strict compile

### 024. Compatible versions over latest

**Instead of:** Always use the newest **Why:** Newest stable versions that fit together, with no overrides, forced installs or pre-release versions. See doc 05

### 025. One `main` branch, no PRs

**Instead of:** Feature branches and PRs **Why:** AI builds and the owner verifies. Each slice is committed locally, and pushed when the full feature flow is complete and tested

### 026. `docs/` in the repository is the single source of truth

**Instead of:** Notion **Why:** Versioned with the code, free, and readable by AI with no connector. One place for people and AI to check before any work

### 027. Phases and exit tests, no dates

**Instead of:** Calendar timeline **Why:** AI build speed makes human-style estimates meaningless. Progress is measured by verified exit tests

### 028. `CLAUDE.md`, `docs/STATUS.md` and a Stop hook carry context between sessions

**Instead of:** Briefing each session by hand, or machine-local memory **Why:** Context loads automatically, travels with the repo, and the hook catches missed updates

### 029. Exact versions in one pnpm catalog, with strict peer dependencies

**Instead of:** Version ranges per package **Why:** Makes the version policy a tool failure instead of a habit. The whole set moves together, from one file

### 030. ESM everywhere, with shared packages compiled to `dist/`

**Instead of:** Packages consumed as TypeScript source **Why:** NestJS can't import TypeScript at runtime. One compiled form works for both the API and Next.js

### 031. Build the API with `tsc`, without `@nestjs/cli`

**Instead of:** Nest CLI **Why:** The CLI pins a webpack version its own dependencies have outgrown, so it fails a strict install. It adds nothing we use

### 032. `@prisma/adapter-pg` for Neon, with PgBouncer in the local stack

**Instead of:** `@prisma/adapter-neon` **Why:** Our containers are long-running, so plain TCP fits. The same driver talks to Neon's pooled endpoint and local PgBouncer, so local behaviour matches production

### 033. `@hey-api/openapi-ts` for the API client

**Instead of:** `openapi-typescript` + `openapi-fetch` **Why:** `openapi-typescript` only accepts TypeScript 5. Doc 05 asks for a generated client, not a specific tool

### 034. Hold ESLint at 9

**Instead of:** ESLint 10 **Why:** Compatible wins: `eslint-config-next`'s plugins don't accept 10. A cost, because npm marks 9 as unsupported. See doc 16

### 035. One `.env` at the repository root for local development

**Instead of:** One file per app **Why:** One place to look, and one command creates it. Hosts set real environment variables

### 036. One API image for HTTP, worker and migrations

**Instead of:** A separate migration image **Why:** Build once and promote the same image. The Prisma CLI becomes a production dependency

### 037. Stay local until the MVP is built end to end

**Instead of:** Deploy from Phase 0 **Why:** Owner's choice: get the product right before running infrastructure. No hosting cost or pipeline upkeep yet. The cost is no off-machine copy and late proof of CI and Neon. See doc 16

### 038. Stay close to HeroUI's default look

**Instead of:** A heavily themed custom design system **Why:** Owner's choice: the defaults already look good. Direction comes from a few tokens and event imagery, which keeps upgrades cheap

### 039. Stage: a dark public site modelled on Shotgun, as a named theme on HeroUI's dark theme

**Instead of:** Clean and light (Luma), photo-led (Humanitix) **Why:** Owner's choice. It suits festivals and music, and it stays a handful of tokens. The dashboard keeps default HeroUI

### 040. Follow the system theme on the dashboard with a small inline script

**Instead of:** `next-themes`, as HeroUI's docs suggest **Why:** No user toggle is needed yet, so this avoids a dependency and a client wrapper around every page. Swap it if a toggle is added

### 041. Use HeroUI components wherever one exists, with plain HTML only for layout

**Instead of:** Mixing HeroUI with hand-styled elements **Why:** Owner's choice: one look and accessible behaviour for free, and it follows decision 038

### 042. Build the backend and dashboard first, then the storefront, as end-to-end slices of API, backend and UI

**Instead of:** Following doc 12's Phase 1 list top to bottom **Why:** Owner's choice. Phase 1's buyer items wait until the organiser side is complete

### 043. Argon2id at OWASP's minimum cost, through `@node-rs/argon2`

**Instead of:** Better Auth's default scrypt, or 64 MiB as in its docs **Why:** Doc 09 requires Argon2id. 19 MiB suits small containers and limits sign-in as a way to exhaust memory. Each hash records its cost, so it can rise later

### 044. Rate limit auth through a custom Redis store

**Instead of:** Better Auth's `secondaryStorage` **Why:** `secondaryStorage` would also move sessions out of Postgres. The custom store only holds counters, atomically

### 045. The dashboard checks the session with `GET /v1/me` on the server

**Instead of:** A Next.js proxy that only looks for the cookie **Why:** Revoked sessions stop working straight away, and an outage shows an error rather than a false sign-out. It costs one API call per page

### 046. Two-column auth pages, with an Unsplash concert photo and a provisional logo

***Superseded by 318**.* **Instead of:** A centred card, or a generated image **Why:** Owner's choice. The photo is now a test fixture only, `apps/dashboard/e2e/fixtures/photo.jpg`, by [Teagan Methorst](https://unsplash.com/photos/people-standing-on-stage-with-lights-1444c7XkWCQ), under the Unsplash License, which needs no attribution. Its crowd is in silhouette. Swap it, and `packages/ui/src/logo.tsx`, when brand assets exist

### 047. Build the command palette from HeroUI parts and React Aria's `Autocomplete`

**Instead of:** `cmdk`, as doc 04 first suggested **Why:** Decision 041: HeroUI first. No new library, and the keyboard behaviour comes from React Aria

### 048. Add Playwright now, ahead of Phase 3

**Instead of:** Manual browser checks **Why:** Owner's choice. It found a 404 in its first run that a manual pass could have missed

### 049. The organizations module owns organizations and members, and Better Auth's organization routes are closed except `set-active`

**Instead of:** Calling Better Auth's organization API from the dashboard **Why:** Those routes would be a second way in that skips our schemas, roles and tenant guard. Better Auth still keeps the active organization on the session

### 050. Someone outside an organization gets 404, and the wrong role gets 403

**Instead of:** 403 for both **Why:** Doc 06: a wrong tenant behaves like a missing record, so nobody can probe which organizations exist

### 051. The active organization is a session preference, and API routes always take `:orgId`

**Instead of:** Reading the tenant from the session **Why:** Authorization never depends on session state, and a stale or missing choice falls back to the first membership

### 052. Build the Prisma tenant extension with events

*Done.* **Instead of:** Building it with organizations **Why:** It needed a tenant-owned table to scope. It's now `TenantPrismaService`

### 053. Event routes sit under `/v1/organizations/:orgId/events`

**Instead of:** `/v1/events/:id`, as doc 08 first listed **Why:** The tenant is checked before any event is looked up, and the route-driven authorization tests cover them automatically

### 054. Event web addresses come from the name and don't change on rename

**Instead of:** Asking the organiser, or following the name **Why:** Shared links keep working, and the form stays short. A clash adds a short suffix

### 055. Finance and door staff can read events, and only owners, admins and event managers can change them

**Instead of:** Hiding events from them **Why:** Door staff need event details. Limiting event managers to assigned events comes with team invites in Phase 2

### 056. Fees are passed on to the buyer by default, stored per event

**Instead of:** Absorbed by default **Why:** The organiser setting is a Phase 2 item, and something had to be the default. Passing on means organisers receive the price they set, and buyers still see one all-in price. Change it in `Event.feeMode`

### 057. An absorbed fee stops at the ticket price, and paid tickets start at 50p

**Instead of:** Letting the fee exceed the price **Why:** Stripe refuses an application fee above the charge. Below 50p a ticket would be mostly fees

### 058. Pools and ticket types are separate things to set up

**Instead of:** Hiding pools behind a capacity box on each ticket **Why:** Shared capacity is a launch feature, and a ticket can draw from two pools. If first-time testers struggle, add a shortcut that creates a pool with the ticket

### 059. One seeded local account, shared by the owner and AI sessions

**Instead of:** Throwaway accounts per session **Why:** Owner's choice: both see the same data. Its password is below the sign-up minimum, so the seed writes it directly and refuses anything but a local development database. Never reuse it anywhere real

### 060. Holds are a service for checkout to call, with no public route of their own

**Instead of:** A holds endpoint **Why:** Doc 08 has none: buyers reach holds through `POST /v1/checkouts`. The tenant and buyer limits belong there

### 061. Hold transactions wait up to 30 seconds for a connection

**Instead of:** Prisma's default of 2 seconds **Why:** Queueing is normal in an on-sale rush, and failing fast would turn a busy moment into errors. Review with the k6 results

### 062. The outbox and `Clock` live in `core`

**Instead of:** An outbox module **Why:** Every module needs them, and `core` can't depend on modules

### 063. Categories are required, and are the columns of the ticket board

**Instead of:** Optional grouping, or columns by status **Why:** Organisers think in "VIP, Camping, Parking". Status is derived, so a card couldn't be dragged into one anyway. An event starts with no categories and picks a starter set

### 064. What an item is lives on the item, not its category

**Instead of:** Add-on categories, as pretix does **Why:** Dragging a card between columns must never change what was sold. Categories only group

### 065. Store the organiser's intent as `status`, and derive `salesState`

**Instead of:** One stored status, updated by jobs **Why:** Scheduled, sold out and ended change with the clock and every sale. A stored flag would drift, and doc 04 says urgency cues are only ever true

### 066. A ticket's own limit is a dedicated inventory pool

**Instead of:** A separate stock column **Why:** Holds and the oversell constraint already work on pools, so one mechanism guards everything. An early bird can have its own limit and still count towards site capacity. Dedicated pools stay out of the shared list. Replaces the first half of decision 058's trade-off

### 067. A move says where a card lands, and the server renumbers under a row lock

**Instead of:** Clients send positions, or fractional ranks **Why:** A slightly stale board still does what the organiser meant. Categories hold few cards, so renumbering is cheap. Moves don't change `version`, so dragging can't conflict with an open editor

### 068. `@dnd-kit/core` and `sortable` for the board

**Instead of:** React Aria's drag and drop, `@dnd-kit/react` **Why:** React Aria can't nest a sortable list of cards inside sortable columns cleanly, so this is the exception to decision 047. `@dnd-kit/react` is still 0.x

### 069. Keyboard users move items with arrow keys on the handle, directly

**Instead of:** dnd-kit's `KeyboardSensor` **Why:** The sensor scrolled the board instead of moving the item near an edge. Direct moves are predictable, announce themselves and keep focus. A "Move to" menu covers touch

### 070. HeroUI Pro's public docs are the UI reference, and we build our own version on free HeroUI

**Instead of:** Buying Pro, or designing each screen from scratch **Why:** Owner's choice. Pro's patterns are studied, and none of its code or assets are copied

### 071. Breadcrumbs and the nested event menu are parallel routes, with named routes in each slot

**Instead of:** A client effect that fills them in, or one catch-all in the slot **Why:** Both render on the server, so the event name is there on first paint. A catch-all at a slot's root claims every URL, including sign-in, and turns them into 404s. A slot with no match keeps its old content, so `@eventnav` has empty pages for the other sections

### 072. The bell lists live conditions from `GET /organizations/:orgId/attention`

**Instead of:** An inbox with read state **Why:** An alert clears itself once it's dealt with, so there's nothing to store or dismiss. An inbox can come with real events to report

### 073. The ticket manager is a full-height page outside the event header

**Instead of:** Keeping the board under the header and tabs **Why:** The board needs the height. Only columns scroll, so a title and "Add ticket" are always in reach. The event header, overview and capacity live in the `(detail)` route group

### 074. HeroUI's Netflix preset is the theme for every app, with its values unchanged

**Instead of:** Default HeroUI on the dashboard with Stage's white buttons on the storefront, as decision 039 had it **Why:** Owner's choice. One accent everywhere, and swapping theme stays a paste from HeroUI's builder. Replaces 039's colours and the "default HeroUI" part of 038. Stage keeps the storefront's type and layout

### 075. Add `next-themes` for the dashboard's System, Light and Dark control

**Instead of:** Extending the inline script from decision 040 **Why:** Decision 040 said to swap once a toggle existed. It handles storage, tabs and system changes without a flash, and replaces that script

### 076. Every drawer opens from the right through `SideDrawer`, including phone navigation

**Instead of:** Sizing each drawer where it's used, and keeping navigation on the left **Why:** Owner's choice. A width on HeroUI's `DrawerContent` silently moves the drawer left, so one component keeps it off that element

### 077. One concept, the option group, covers variants, modifiers and custom questions

**Instead of:** Separate variants, modifiers and doc 08's `/questions` **Why:** They differ only in type, price and stock. Organisers learn one thing, and checkout handles one thing

### 078. A required option needs a choice with no extra cost

**Instead of:** Adding the cheapest choice to the headline price **Why:** Otherwise buyers would meet a mandatory cost after the headline, which rule 7 and the DMCC Act forbid

### 079. Only per-ticket options can have a price or stock

**Instead of:** Letting per-order options charge **Why:** An order has no item to attach a price to, and fees are charged per ticket. A paid extra on an order is an add-on

### 080. A choice's stock is a dedicated inventory pool

**Instead of:** A stock column on the choice **Why:** Decision 066's reasoning: holds and `pool_not_oversold` already work on pools, so one mechanism guards everything

### 081. A ticket counts as sold out when a required option has run out

**Instead of:** Leaving it on sale and failing at checkout **Why:** Doc 04 says availability cues are only ever true. It's derived, and only counts when every choice in the group has stock

### 082. Sensitive answers go to owners, admins and event managers, and are deleted 30 days after the event

*Provisional.* **Instead of:** Keeping them with the order **Why:** Data minimisation. Organisers need them to run the event and rarely after. The period needs the solicitor's view (doc 16) before answers exist

### 083. Presets fill the editor, and there's no preset route

**Instead of:** A route like the category starters **Why:** Options need adjusting, such as adding stock, so an organiser should see one before it's saved. Unlike categories, an unchanged preset is rarely what they want

### 084. Two buckets: private uploads and public images

**Instead of:** One public bucket **Why:** A raw photo would be readable, with its location data, until it was processed, and for good if never completed

### 085. Sign the length into the upload address

**Instead of:** Presigned POST with a size policy **Why:** A presigned PUT doesn't limit size by default, and this keeps one simple request. The API checks the size again before reading. R2 must be proved at the release gate

### 086. `media` sits below `events` and `catalog`, and has no routes

**Instead of:** A media controller **Why:** It would need `events` to check the event, while `events` needs `media` for addresses, which is a cycle

### 087. Image addresses come from ids, and files never change

**Instead of:** Storing a URL, or joining `media` **Why:** Lists stay one query, files can be cached forever, and a new host only changes one setting

### 088. Artwork saves straight away and doesn't change `version`

**Instead of:** Putting it in the event form **Why:** Decision 067's reasoning: it can't conflict with an open editor. An upload needs an event, so it can't be part of creating one. A ticket's image does save with the ticket, because a new ticket can use the event it's in

### 089. Use SeaweedFS locally

**Instead of:** MinIO **Why:** The MinIO images are gone from Docker Hub and quay.io. It's local only, and R2 stays the deployed choice

### 090. The event overview shows no revenue or sales-over-time chart until orders exist

**Instead of:** Multiplying sold by price, seeded history, or an empty chart **Why:** `stock.sold` belongs to a pool, not a ticket, so any such figure would be false. Real charts from pools, sales states and sales windows fill the space instead

### 091. Event lifecycle rules live in `catalog`'s `EventLifecycleService`, on top of a state machine in `events`

**Instead of:** All of it in `events` **Why:** `events` can't see tickets, and readiness and "has sales" need them. `events` still owns the transitions

### 092. An event goes back to draft only while nothing is sold or held, and cancelled and archived are final

**Instead of:** Free movement between states **Why:** Going back is for mistakes. After a sale, only cancelling can stop sales, because buyers are owed something. Unpublish wasn't in the original brief, but with no undo a mistaken publish could only be cancelled

### 093. Publishing requires a description, a ticket someone can buy, a refund policy and an event that hasn't ended. A summary and cover are recommended

**Instead of:** Requiring images **Why:** A free community event shouldn't need artwork. Doc 09 requires buyers to see the refund policy before purchase. Connected payouts joined the required list with decision 123

### 094. Build team invites before duplicate event, promo codes or the storefront

**Instead of:** Those three **Why:** Decision 042 keeps the organiser side first. Only owners could exist through the product, promo codes can't be redeemed until checkout, and this brings email, which forgotten password and verification wait on

### 095. Invitation links are an HMAC of the id and a stored nonce, in the URL's fragment

**Instead of:** A random token stored hashed, in the path **Why:** Nothing in the database, Redis or the outbox can rebuild a link, the worker needs only an id, and a fragment never reaches a server log

### 096. Local email uses Mailpit's HTTP send API through `EmailSender`

**Instead of:** Adding nodemailer, or Resend now **Why:** No new dependency. Resend replaces it at the release gate, behind the same class

### 097. Owners can't be changed or removed yet

**Instead of:** A last-owner check **Why:** With no route that touches an owner, an organisation can't lose its last one, even in a race. Transferring ownership comes later as its own flow

### 098. Duplicating an event lives in `catalog`, copies everything live in one transaction, and copies image files

**Instead of:** Sharing image rows, or copying tickets only **Why:** `catalog` already sits above `events`, `inventory` and `media`. An image belongs to one event and its address comes from its id, so sharing would need a schema change. Files are copied first so nothing can point at a missing one

### 099. Any status can be duplicated, and a copy asks only for a name and a start

**Instead of:** Only published events, or asking for every date **Why:** Last year's archived event is the usual starting point. Moving every date by one gap keeps early-bird windows in step with the event

### 100. The audit log is written in the action's own transaction, not through the outbox

**Instead of:** An outbox consumer **Why:** An action can't succeed unrecorded, and the log can't claim something that was rolled back. A log that could miss entries isn't evidence

### 101. Triggers enforce append-only

**Instead of:** Only revoking grants, as doc 06 first said **Why:** Grants need a separate runtime role, which doesn't exist locally. A trigger holds for every role today, and both can apply after the release gate

### 102. Entries copy the actor's name and email, and have no foreign keys

**Instead of:** Joining to the user **Why:** History must stay true after someone is renamed or leaves. It does mean personal data stays in the log, so doc 16 asks how long to keep it

### 103. Discounts apply per ticket, and a fixed amount comes off each ticket

**Instead of:** A fixed amount off the order, spread across lines **Why:** Fees are per ticket, so each ticket stays a whole amount, with no shares of pennies to allocate or refund

### 104. One use is one order, and uses are reserved like holds

**Instead of:** Counting tickets, or counting only at payment **Why:** Counting at payment would let a limit of one be promised to many buyers at once

### 105. A used code's name and discount are locked, and it can only be paused

**Instead of:** Free editing **Why:** Reports must be able to say what a code gave away

### 106. Door staff can't read promo codes

**Instead of:** Decision 055's read access for all members **Why:** A code is worth money, and the door has no use for one

### 107. Fee mode can change at any time on an editable event, and only affects future sales

**Instead of:** Locking it after the first sale **Why:** It's the same kind of change as editing a price. Orders keep what they were charged, and the change is audited

### 108. VAT is one organisation-level number and rate, with no number meaning not registered

**Instead of:** A rate per event or per ticket **Why:** Doc 03 asks for one setting per organisation. A database check stops a rate existing without a number. Per-ticket rates can follow if the accountant says mixed rates are needed

### 109. VAT rates are a fixed list of 20%, 5% and 0%, and VAT numbers are checked for format only

**Instead of:** A typed rate, or asking HMRC **Why:** A typo in a typed rate would misreport tax. HMRC's checker is an outside service, so it waits until this is reviewed by an accountant

### 110. Owners and admins change VAT, finance can only read it, and other roles can't see it

**Instead of:** Letting finance change it **Why:** Doc 03 gives finance orders, refunds and reports. A wrong rate changes what's reported as owed, so it stays with the people who run the organisation

### 111. A scheduled event stays a draft with `publish_at` set, and "Scheduled" is derived

**Instead of:** A new `SCHEDULED` status **Why:** Same reasoning as decision 065. Nothing else about a draft changes, so the state machine doesn't grow

### 112. Scheduling must pass the same checks as publishing now, and they're checked again at the time

**Instead of:** Checking only at the time **Why:** An organiser finds out straight away. The second check stops an event going live after something has come undone

### 113. A scheduled publish that isn't ready stays a draft, drops its time and alerts the organiser

**Instead of:** Retrying every minute until ready **Why:** An on-sale at a surprising moment is worse than a late one. The organiser picks the new time

### 114. Scheduled work is audited as a system actor, `Mela` with `Automatic` in place of an email

**Instead of:** Crediting whoever scheduled it **Why:** They didn't do it at that moment, and they may have left. Their scheduling has its own entry

### 115. Preview lives in the dashboard behind sign-in, with no shareable link

**Instead of:** A signed public preview link **Why:** Nothing needs one yet, and a public link to an unpublished event is a new thing to secure. It can follow if organisers ask

### 116. The buyer's page is `EventPage` in `packages/ui`, fed text that's already worked out

**Instead of:** Building it twice **Why:** The storefront will render the same component, so a preview can't drift from the real page

### 117. Public event routes live in `catalog`, and run as the tenant the slug belongs to

**Instead of:** Starting the `discovery` module now **Why:** They need tickets, options and prices, which `catalog` owns. `discovery` arrives with listing and search

### 118. Event details are cached for a minute, with no revalidation endpoint yet

**Instead of:** Doc 05's internal revalidation call on every edit **Why:** That needs a shared secret and an event for every edit. Live availability is never cached, so sales state is always current. Add it if a minute proves too slow

### 119. Buyers see an all-in price that includes the cheapest required option still in stock

**Instead of:** The ticket's own price **Why:** Settles the risk in doc 16: a headline must be a price someone can really pay

### 120. Public responses never say how many tickets are left

**Instead of:** Showing stock, or "only 5 left" **Why:** Organisers' sales figures aren't public. Any scarcity message should be the organiser's choice

### 121. Cancelled events keep their public page, and drafts and archived events answer as missing

**Instead of:** Removing cancelled pages **Why:** Ticket holders follow the link to find out what happened

### 122. Only an owner can connect Stripe, while admins and finance can read the status

**Instead of:** Letting admins connect **Why:** Doc 03 keeps payouts with the owner, and Stripe collects the legal identity of whoever completes it

### 123. Publishing needs active payouts only if a non-archived ticket can take money. Both card payments and payouts must be active

**Instead of:** Requiring Stripe for every event **Why:** A free community event has nothing to pay out. A paused paid ticket counts, because resuming it has no second check

### 124. `payments` owns a `payment_account` table of Stripe's last reported state, and publishing reads that, not Stripe

**Instead of:** Columns on `organization`. Calling Stripe at publish time **Why:** Keeps payments data in its module, and a Stripe outage can't stop an organiser publishing

### 125. Webhooks are stored with an outbox entry in one transaction, and the worker fetches the account each time

**Instead of:** A direct BullMQ job. Trusting the event **Why:** A Redis failure after storing would otherwise lose the event, because the retry looks like a replay. Thin events carry no state anyway

### 126. Until an account is active, an owner's return or visit to Settings asks the API to refresh, as well as webhooks

**Instead of:** Webhooks alone **Why:** The return can beat the webhook, Stripe can finish its review after the return, and a missed webhook mustn't leave an account stuck

### 127. A secret key must be a test key outside production, and missing keys leave the app running

**Instead of:** Requiring keys at boot **Why:** Staging can't charge real cards by mistake, and everyone can run the app without a Stripe account

### 128. Checkout's token is an HMAC of its id, sent in a header and kept in `sessionStorage`. A wrong token answers 404

**Instead of:** A stored random token. A cookie **Why:** A double click can be given the same token without storing a secret, and a closed tab ends access

### 129. Each line's answers apply to all its tickets, so two sizes are two lines

**Instead of:** One answer per ticket **Why:** Keeps quantities simple until attendee details arrive in M2

### 130. Checkout asks only per-ticket choice options for now. Text, whole-order and health questions wait for attendee details

*Replaced by 178.* **Instead of:** Storing answers now **Why:** Doc 03 puts these in M2, and health data needs doc 09's access limits first

### 131. A checkout row is written before its holds, and removed if they fail

**Instead of:** Holds first **Why:** `client_key` is unique, so a parallel repeat can't hold capacity twice

### 132. Payment events carry only ids. `checkout` fetches the PaymentIntent and checks account, checkout and amount before anything is sold

**Instead of:** Trusting the event **Why:** Doc 07's rule for out-of-order events, and it lets the webhook and confirmation page share one path

### 133. The confirmation page can finish a paid order by asking the API, which asks Stripe

**Instead of:** Webhook only **Why:** The browser still decides nothing, and a missed webhook can't leave a paid buyer with no tickets

### 134. A paid checkout finishes even after it expired or was cancelled. It takes the tickets again, or refunds with our fee returned

**Instead of:** Always refunding **Why:** The money has moved, and most late payers can still have their tickets. The conditional update means this can't oversell

### 135. A domain event reaches every consumer, and a failing one fails the job for a retry

**Instead of:** One handler per topic **Why:** `hold.expired` has two consumers. Handlers already cope with repeats

### 136. Our receipts replace Stripe's, and a payment's parameters never include buyer details

**Instead of:** Sending `receipt_email` **Why:** A changed email would break the idempotent replay of the same payment

### 137. Ticket keys are derived from one secret per event and key id, not stored

**Instead of:** Encrypted keys in the database **Why:** A backup alone can't forge tickets, and there's nothing to migrate. Losing the secret voids every ticket, so it must be backed up with care

### 138. Guests open orders by a link with an HMAC token in its fragment

**Instead of:** Email codes first **Why:** Doc 03 puts code lookup in M2. A fragment never reaches a server log. Anyone with the link can see the tickets, and the email says so

### 139. Tickets are issued by the worker from `order.paid`, before the email

**Instead of:** Issuing in the payment transaction **Why:** A failed mail server can't delay or undo a sale, and the email always leads to real tickets

### 140. Revenue and sales totals come from orders, never from stock

**Instead of:** Multiplying sold by price **Why:** Follows decision 090 and doc 04's rule that only true totals are shown

### 141. "You receive" is what buyers paid less our fee, labelled as before Stripe's fee

**Instead of:** Fetching Stripe's fee for each charge **Why:** Stripe's fee is only known per charge, after the balance transaction. Saying what's excluded keeps the figure true

### 142. Door staff can't read orders

**Instead of:** Letting them search orders **Why:** Orders hold names, emails and money, and doc 03 gives the door attendee search, which comes with check-in

### 143. Seeded events get generated orders that add up to their hand-set sold counts

**Instead of:** Leaving 1,240 sold with no orders **Why:** Revenue would otherwise contradict Sold on the screen the owner tests first

### 144. Local Stripe and k6 tools run from their official Docker images

**Instead of:** Installing them on each machine, or `stripe login` **Why:** The key in `.env` is enough, the versions stay current, and nothing is installed on the host

### 145. Snapshot and thin webhooks have separate routes and secrets

**Instead of:** One route for both **Why:** Stripe refuses to forward both to one destination, which a real run found

### 146. The first k6 test ends by reading sold and orders from the API

**Instead of:** Trusting the script's counters **Why:** A counter proves what the script saw, and the exit test is about what was sold

### 147. Apple Pay and Google Pay sit above the card form, and other express methods stay off

**Instead of:** Letting Stripe show everything **Why:** Doc 04 puts express pay first, and doc 03 only plans these two for M1

### 148. The demo recording is scripted and silent, with captions

**Instead of:** Recording by hand **Why:** Anyone can remake it after a change. Doc 15's narrated version stays with the owner

### 149. Field and text contrast is fixed in tokens, on top of the preset

**Instead of:** `variant="secondary"` screen by screen **Why:** The preset's field has no border and a card's fill, so it vanished on a card. Measured values give text 4.5:1 and a field's edge 3:1 on every surface. This replaces the "preset unchanged" rule for these values only

### 150. Organiser tables page by number, with a total

**Instead of:** Cursors everywhere, as doc 08 first said **Why:** People jump to a page and read a total, and a tenant's lists are small enough for an indexed `OFFSET`. Buyer-facing feeds keep cursors

### 151. One `DataGrid` on HeroUI's Table, shaped after Pro's, and TanStack Table and Query are gone

**Instead of:** TanStack Table, as decision 016 said **Why:** The server sorts and pages, so a table library would have nothing to do. Neither package was imported anywhere

### 152. A list's search, filters, sort and page live in its address, and the server applies them

**Instead of:** Filtering in the browser **Why:** The old events list filtered only the page it had loaded, so an event on page 2 looked like it didn't exist

### 153. Event cards open the overview, and the details drawer is gone

**Instead of:** Keeping the drawer **Why:** Owner's request. It repeated what the overview already shows

### 154. Every sales total leaves out refunded and cancelled orders

**Instead of:** Counting all orders **Why:** They aren't sales. Worked out in SQL, so totals no longer load every order into memory

### 155. A sales chart's day is the event's calendar day, and quiet days are zero

**Instead of:** UTC days, or leaving gaps **Why:** A sale at 11pm in Bristol belongs to that evening, and no sales on a day is a true zero, unlike a missing reading

### 156. Recharts only where a pointer helps, with plain HTML and SVG elsewhere

**Instead of:** Recharts for every chart **Why:** It measures itself in the browser, so every chart painted a beat late. Capacity and sparklines now arrive with the page

### 157. Orders and Audience are organisation-wide pages, and a buyer is an email address

**Instead of:** Waiting for buyer accounts **Why:** Guests have no account to group by. The latest name on an address is shown

### 158. System status moved from the dashboard home to Settings

**Instead of:** Leaving it on Home **Why:** It's for checking the local stack, and Home should answer doc 04's three questions

### 159. The storefront has a theme control, and starts dark

**Instead of:** Dark only, as doc 04 said **Why:** Owner's request, and it answers the sunlight risk in doc 16. Stripe's form follows through hex copies of our tokens

### 160. Event pages are one column, with tickets edge to edge

**Instead of:** Two columns with a sticky panel **Why:** Owner's request. A bar pinned to the bottom carries the basket instead

### 161. Checkout asks every buyer for a phone number and a billing address, and orders keep them

**Instead of:** Asking only when a payment needs it **Why:** Owner's request. Only organiser roles that can read orders see them. Retention still needs the solicitor (doc 16)

### 162. Ticket QR codes travel as inline CID attachments, with the door code as text

**Instead of:** Hosted images **Why:** A credential in a URL would reach logs and image caches. Support in webmail is uneven, so the code and the tickets link always work without the image. Not yet tested on real Gmail or Outlook

### 163. Fields follow the Netflix preset exactly, with no border, and only text keeps a contrast fix

**Instead of:** Keeping decision 149's 1px edge **Why:** Owner's request. The border also made every field 38px beside 36px buttons, which is why controls in a row looked wrong. This replaces decision 149 for fields. A danger button keeps the preset's red too, and only danger text stays lighter

### 164. On a raised surface, fields take `--default` through tokens scoped to cards, drawers, dialogs and tables

**Instead of:** `variant="secondary"` screen by screen **Why:** The preset's field has a card's fill, so it needs a different one there. Tokens can't be forgotten on a new screen. It's the same colour as HeroUI's secondary variant, so it matches the theme builder

### 165. Fields are 40px below `md`, like buttons

**Instead of:** HeroUI's 36px fields beside 40px buttons on a phone **Why:** A field and a button in a row must be one height at every width

### 166. Three kinds of link: `TextLink`, `ActionLink` and `BackLink`

**Instead of:** One link style **Why:** A link beside a heading competed with it, and a link inside a sentence had a weight of its own

### 167. The sidebar has an event picker, and the event's pages stay under it everywhere

**Instead of:** Nesting the event under Events only while you're inside it **Why:** Owner's request. The `@eventnav` slot is gone. The picker's list comes from the layout, the last event is in a cookie, and switching keeps you on the same kind of page

### 168. Editing an event is a Settings page with tabs, and images moved there from the overview

**Instead of:** The edit drawer **Why:** Owner's request. Only creating an event still uses a drawer. It stays one form with one Save, because the API saves an event whole with one version check

### 169. Organisation settings are tabbed, and a tab lives in the address through the History API

**Instead of:** Client state, or a server render per tab **Why:** A link can open a tab, such as Payouts from the checklist, and changing tab costs no request

### 170. A `DataGrid` fills a `ListPage`, with a fixed header, and its paging in `Table.Footer`

**Instead of:** Letting the page scroll **Why:** Owner's request. Paging was below the fold on every long list

### 171. Picking several things is one searchable field, on HeroUI's Autocomplete

**Instead of:** Lists of checkboxes, and bordered cards after Pro's Checkbox Button Group **Why:** Owner's request. A long list pushed the rest of the form out of view. It replaces the bordered cards in the ticket drawer

### 172. Choosing a ticket opens a details drawer, with its figures from a new sales route

**Instead of:** Going straight to the editor **Why:** Owner's request. Sold and revenue come from orders, and stock shows only what's left, because a shared pool's sold count isn't one ticket's (doc 04)

### 173. Search work moved up from M3: a sitemap, `robots.txt`, a manifest, share images, favicons and Event structured data

**Instead of:** Waiting for Phase 7 **Why:** Owner's request. Structured data is written on each request, so its status and price can't lag behind the page. The icons use the provisional mark until the brand is decided

### 174. Coming back to an event page keeps the basket, and Continue starts a new hold

**Instead of:** Reusing the last checkout **Why:** Next keeps the page's state in an `Activity`, so a finished attempt's key would reopen a checkout that may be gone. The earlier hold lapses by itself

### 175. `Segmented` slides with React Aria's `SelectionIndicator`, in place of a filled selected button

**Instead of:** Measuring positions ourselves **Why:** Owner's request, after Pro's Segment. It's the same part HeroUI's own Tabs use, so it respects reduced motion and has no layout code of ours

### 176. Tick boxes and radios keep a 1px edge, and radios are round

**Instead of:** Following the preset exactly, as fields do **Why:** A field has text to show where it is. An empty tick box on the storefront measured almost nothing against the page, and a buyer has to find it to confirm their age. A square radio reads as a tick box

### 177. Organisations and events share one `SidebarPicker` on HeroUI's Autocomplete

**Instead of:** A dropdown for organisations **Why:** Owner's request. The two looked like different kinds of control, and the dropdown's menu was see-through inside the phone drawer. A second `ListBox` in that popover repeats the first, so actions are rows in the one list

### 178. Per-item questions are asked beside the ticket before the hold, once per item. Whole-order questions are asked on the details step

**Instead of:** One answer per line. A separate options step **Why:** Owner's request. A choice can carry a price or stock, so it has to be known before the hold. Items with the same answers share a line, so decision 129 still holds on the server

### 179. Add-ons appear under the tickets once one that offers them is chosen, on the event page

**Instead of:** A step of their own after tickets **Why:** A hold covers the whole basket at once, so an extra step would need a second hold. Removing a ticket takes away the extras it allowed. An add-on with no parents goes with any standalone ticket, which the basket used to refuse

### 180. An order keeps answers as `order_answer` rows in the buyer's words, and a checkout keeps them as JSON

**Instead of:** Linking to the option and choice **Why:** Options can be edited or removed after a sale, and an order must explain itself for years. A checkout is short-lived, so it doesn't need rows

### 181. Health-related answers have their own route, stay out of `choice_names`, and are deleted 30 days after the event

**Instead of:** Filtering by role inside one route **Why:** The policy is written on the route, so it can't be forgotten on a new reader, and nothing printed on a ticket or email can hold them. A daily job also clears closed checkouts after 30 days, which covers abandoned ones

### 182. A promo code can be changed at any step. A payment already started is cancelled first, or the change is refused if the money is moving

**Instead of:** Updating the PaymentIntent. Locking the code once payment starts **Why:** Stripe's amount and ours must never differ, or a buyer could pay and get no order. A cancelled intent can't be paid, so there's no window. `payment_attempt` gives the replacement a new idempotency key

### 183. A code applied before the email is known takes a stand-in customer hash, and the per-customer limit is checked when the email arrives

**Instead of:** Only offering codes after the details step **Why:** The summary sits beside the details form, so buyers try a code first. If the limit is reached, their details stay saved and the code is removed

### 184. Order details are a drawer over the list, opened by `?order=`, and order routes moved up to the organisation

**Instead of:** A page per order **Why:** Owner's request. An order id is unique and tenant-scoped, so asking for its event added nothing, and the organisation-wide list and shared links only have the id. A history call opens it, so the list behind doesn't reload

### 185. Bulk codes are ordinary promo codes with a `batch_name`, so a batch is found, downloaded and paused together

**Instead of:** A table of batches. Codes with no grouping **Why:** Every rule, limit and report already works on a code. A name is all a batch needs, and generating again under the same name adds to it. Batches aren't copied when an event is duplicated, because they're handed out for one event

### 186. Promo lists filter and page in the database, and state filters are written in SQL in `promoState`'s order

**Instead of:** Filtering in memory, as before **Why:** That assumed few codes per event. A batch can be 2,000, and an event 20,000

### 187. Generated codes use eight characters from an alphabet with no I, L, O, 0 or 1

**Instead of:** Longer or hex codes **Why:** They get read aloud and typed off cards. About 852 billion combinations per prefix, with guessing limited by the route's rate limit

### 188. A CSV cell starting with =, +, - or @ gets a leading apostrophe

**Instead of:** Trusting the data **Why:** Buyer names reach these files, and a spreadsheet would run such a cell as a formula

### 189. API rate limits count per route, by session when there is one and by address otherwise, in Redis, and fail open

**Instead of:** Counting everyone by address. Failing closed **Why:** Pages render on the Next server, so an address alone would treat all organisers as one. A Redis outage shouldn't stop an on-sale, and capacity is protected by the database regardless. Public event reads and webhooks are exempt until a CDN sits in front

### 190. `RATE_LIMITS` defaults to on, and local `.env` files turn it off

**Instead of:** Off by default **Why:** A deployment that forgets the setting stays protected. Local tests all come from one address, and would trip it

### 191. An attendee is an issued ticket, shown with the buyer's name until attendee details arrive

*Replaced by 207.* **Instead of:** Waiting for attendee details **Why:** Organisers need a door list now. Add-ons have no ticket, so they aren't people on it

### 192. Downloads never hold health-related answers

**Instead of:** A tick box to include them **Why:** Doc 09 leaves them out unless asked for, and a file can't be recalled once it's on someone's laptop. Add a deliberate, audited export if organisers need one

### 193. ⌘K asks the server past two letters, for events and orders

**Instead of:** Loading everything on open **Why:** The list on open stops at 25 events, and orders can run to thousands. Results still pass through the palette's own filter, so each carries what was matched as keywords

### 194. Refunds are their own `refunds` module, not part of `payments`

**Instead of:** Doc 05's original home in `payments` **Why:** `catalog` imports `payments`, and refunds need `orders`, `ticketing`, `inventory` and `promotions`, so that placement makes a cycle. Stripe calls still live behind `PaymentGateway`

### 195. A refund settles from any of the request, the webhook or a sweep, whichever is first, by asking Stripe

**Instead of:** Finishing only on the webhook, as doc 07 first said **Why:** Webhooks only reach a laptop while `stripe:listen` runs, and most refunds succeed straight away. The organiser sees the result at once, and a lost webhook or dead request still finishes

### 196. A promo use comes back when a whole order goes back, and stays on a partial refund

**Instead of:** Always, or never **Why:** With the whole order gone nothing used the code. A partial refund's order still happened, and giving the use back would let one person use a limited code repeatedly

### 197. Cancelling an order voids tickets and moves no money, and needs a fully paid order

**Instead of:** Cancelling also refunds **Why:** Doc 06's states only allow it from `PAID`, and refunding is a separate decision with its own amount and fee choices. It also serves free orders and no-refund policies

### 198. The booking fee is a choice on each refund, and on by default. A refund by amount never returns it

**Instead of:** An organiser-wide policy **Why:** Doc 07 leaves this to the organiser, and each case differs. Stripe prorates `refund_application_fee`, so the amount returned is read from Stripe, never worked out here

### 199. Refunds and cancelling are for owners, admins and finance. Editing a buyer, resending and downloading are also for event managers

**Instead of:** One list for everything **Why:** Doc 03 gives finance refunds, and moving money isn't an event manager's job. Looking after a buyer is

### 200. Organisers can download a working PDF, which is audited, though order details never show a credential

**Instead of:** Buyers only **Why:** The owner asked for it, for buyers who lost their email. Each download is in the audit log, because the file gets someone in. Door staff can't reach it

### 201. PDF tickets use PDFKit, with one A4 page per ticket, and go with the email

**Instead of:** Headless Chrome. `pdf-lib` **Why:** No browser in the API image, and PDFKit embeds PNGs directly. A page each lets a group split them up, and it covers tickets past the email's limit of 20

### 202. A resent email goes to the address on the order, through the outbox

**Instead of:** Letting staff type an address **Why:** Tickets can't be pointed at a stranger in one step, because changing the address is an audited edit. Resends stop once an order is refunded or cancelled

### 203. Cancelling an event doesn't refund anyone. An owner, admin or finance starts the bulk refund from the event's page

**Instead of:** Refunding as soon as `event.cancelled` arrives, as doc 07 first implied **Why:** Event managers can cancel, and decision 199 keeps money from them. It also lets an organiser check their Stripe balance first, because the money leaves it

### 204. A bulk refund returns everything left, booking fees included, and never puts places back on sale

**Instead of:** Asking each time **Why:** The organiser cancelled, so the buyer didn't get what they paid for. The event can't sell anyway

### 205. A run is one row per event, advanced by a repeating sweep, not a job per order

**Instead of:** Queueing every order **Why:** A sweep picks up after any crash, and Stripe's limits are respected by going one at a time. Progress comes from the refund rows

### 206. An order's timeline is its own `order_event` table, written in the same transaction as each change

**Instead of:** Reading it from the audit log, or working it out from the order's dates **Why:** The audit log is for owners and admins and leaves out what the system does, and a date column loses every resend. Emails are recorded after they send, so it only says what really went

### 207. Attendee details are optional on each ticket, and a blank ticket stays the buyer's

**Instead of:** Requiring a name on every ticket **Why:** Most buyers buy for themselves or a group they'll walk in with, and checkout has enough fields. One ticket keeps the form behind a button

### 208. An attendee's email holds only their own tickets, with no order link, price or address

**Instead of:** Sending them the buyer's email, or a link to the order page **Why:** The order link opens every ticket on the order, so forwarding it to one guest would hand over everyone's. Tickets for one address go in one email

### 209. Sending a ticket on doesn't void the buyer's copy

**Instead of:** Reissuing a new QR code for the attendee **Why:** It's the buyer's to pass on, not a transfer. Doc 03's transfers are a separate feature, and the first scan wins

### 210. Find My Tickets emails a one-time code, and answers the same whether or not an address has orders

**Instead of:** A magic link, or saying "no orders found" **Why:** A code can't be opened by a mail scanner, and a page that says no would tell anyone who has bought what. Nothing is emailed to an address with no orders

### 211. Find My Tickets only finds orders bought with that address, not tickets sent to it

**Instead of:** Including attendees **Why:** An order's token opens every ticket on it, so an attendee would see the whole group's. Their own email already has their ticket

### 212. The scanner lives in the dashboard at `/scan`, and installing the dashboard opens it

*Replaced by 220.* **Instead of:** `apps/web`, as doc 05 first said **Why:** Door staff already sign in on the dashboard. The storefront has no sign-in, and sharing a session across subdomains waits for the release gate

### 213. The basic scanner has no service worker and needs a connection

**Instead of:** Caching the shell now **Why:** A manifest is enough to install. A cached scanner with no signal could suggest it's checking tickets when it isn't. Doc 12 puts offline in Phase 4

### 214. The server checks each QR signature, for now, and door staff can undo an entry

**Instead of:** Checking in the browser, or no undo **Why:** Online, the server has to answer anyway, and the browser holds no keys until manifests exist. A mis-tap in search shouldn't turn someone away

### 215. Door search shows names, ticket, door code and order code, and no email, phone, address, money or health answer

**Instead of:** Reusing the attendee list **Why:** Decision 142 keeps orders from door staff. Search can match an email, and never shows one. What the gate needs from health answers is left for the solicitor's answer in doc 16

### 216. jsQR reads the camera, in every browser

**Instead of:** `BarcodeDetector` **Why:** Safari doesn't have it, and one path is one thing to test

### 217. Door staff limits are enforced twice: the guard refuses a route under an unassigned event, and the tenant client filters every event-owned model

**Instead of:** Checking in each service **Why:** One forgotten check would show another event. The tenant client already scopes by organisation, so the same place scopes by event

### 218. Gates are optional, and a gate with no tickets listed takes every ticket

**Instead of:** Every event has a default gate **Why:** Most small events have one door, and shouldn't have to set one up

### 219. An archived gate's staff fall back to any gate, rather than none

**Instead of:** Leaving them with no gate **Why:** Closing a gate mid-event shouldn't lock someone out of the scanner

### 220. The scanner is its own app, `apps/door`, at its own address

**Instead of:** The dashboard's `/scan` (decision 212) **Why:** It installs as its own app with a worker scoped to it, loads a fraction of the dashboard's code on a weak signal, and can be locked down separately. It signs in to the same API, so it needs `DOOR_URL` in the API's trusted origins

### 221. Every scan tries the server first, for 2.5 seconds, before the phone decides

**Instead of:** Deciding on the phone, then telling the server **Why:** Online, only the server knows about every door. A client id made on the phone means a scan that timed out but arrived is counted once when the queue syncs

### 222. The phone checks signatures with WebCrypto's Ed25519

**Instead of:** A JavaScript library **Why:** Every current browser has it, and it adds nothing to download

### 223. Offline scanning stops 12 hours after the phone last reached the server

**Instead of:** A separate short-lived door session **Why:** It bounds a lost or revoked phone without a second kind of session. The normal session still ends as usual

### 224. The phone's data is encrypted with a key it can't export, and the worker caches the app, never the API

**Instead of:** Plain IndexedDB, or caching API replies **Why:** Names and door codes stay unreadable to anyone copying files, and one place, the vault, holds and wipes them

### 225. Live updates arrive over Server-Sent Events at `GET /v1/organizations/:orgId/live`, fed by Redis pub/sub with one channel per organisation

**Instead of:** WebSockets, or polling each page **Why:** Signals only go one way. SSE is plain HTTP through proxies, reconnects by itself and needs no new library. Doc 07 already chose it for seat maps

### 226. A live signal says only what changed, a topic and an event id, and the screen asks its usual route again

**Instead of:** Sending the changed rows **Why:** The stream can never show anyone more than the route would, and there's no second copy of each view to keep in step. Each topic has its own roles, and door staff only hear their events

### 227. Signals are published after the transaction commits, never inside it, and publishing never fails the change

**Instead of:** Going through the outbox **Why:** The outbox relay runs every 5 seconds, which is too slow for a sale to appear. A signal sent before commit could be read before the change exists. A lost signal only leaves a screen behind until the next one, a reconnect, or a reload

### 228. The server batches each connection's signals into one message a second, and a page reads again at most every 3 seconds, and not while it's hidden

**Instead of:** A message per change **Why:** An on-sale can hold 200 places a second. Without both limits, every watching dashboard would multiply that load on the API

### 229. One tab per browser holds the stream, chosen with a Web Lock, and shares it with other tabs over a BroadcastChannel

**Instead of:** A stream per tab **Why:** Browsers allow six connections to a host over HTTP/1.1, so a few dashboard tabs would starve every other request

### 230. Only pages that read refresh on a signal, listed in `apps/dashboard/src/lib/live-routes.ts`. Forms and the ticket board don't

**Instead of:** Refreshing every page **Why:** A refresh hands a form the newest `If-Match` version, so saving could overwrite someone else's change without a conflict. A refresh mid-drag would move cards

### 231. A live stream ends after 5 minutes and the browser reconnects through the guard, and a Redis reconnect tells every screen to catch up

**Instead of:** Checking membership on each signal **Why:** A removed member stops hearing within 5 minutes at no cost per signal. Anything published while Redis was away is gone, so screens read again

### 232. The marketing site lives in `apps/web` at `/organisers`, `/pricing` and `/organisers/check-in`, and `/` stays the buyers' listing

**Instead of:** A separate marketing app, or marketing at `/` **Why:** One domain and header for buyers and organisers, no extra app to deploy, and buyers who land on `/` still find events. DICE and Shotgun split fans and organisers the same way

### 233. Marketing figures are built from product parts in HTML, and every price on them comes from `packages/pricing`

**Instead of:** Screenshots or illustrations **Why:** They follow the theme, stay sharp, add no image weight, and can't show a fee the platform doesn't charge

### 234. The marketing site names no competitors and shows no testimonials or customer logos

**Instead of:** Ticket Tailor's savings comparisons **Why:** Doc 02's figures come partly from a competitor and change often, and comparative claims need checking before they're public. There are no customers yet, so proof is what's tested instead

### 235. A guest is an order of kind `GUEST` for £0, with no checkout, and its tickets are ordinary issued tickets

**Instead of:** A separate guest table, with tickets that belong to no order **Why:** Tickets, the door manifest, search, the attendee list, PDFs, emails and the timeline all start from an order. A second kind of ticket owner would need each of them changed, and the door couldn't tell the two apart anyway. CHECK constraints keep a guest free and only a guest without a checkout

### 236. Guests take places from the ticket's pools, through the same conditional update as a sale, with no override

**Instead of:** Guests outside capacity, or an organiser override **Why:** Capacity is usually a licence or safety limit, and a guest is a body through the gate. A full ticket refuses a guest with the same error a buyer gets. An organiser who wants room raises the capacity, or makes a guest ticket with its own limit

### 237. Sales figures, Orders, Audience, Finance and exports leave guests out. Attendees, the door, capacity and Sold include them

**Instead of:** Counting guests as £0 sales **Why:** A guest isn't a sale or a customer, and £0 orders would lower every average. Sold comes from the pools, which hold real places, so it counts guests. The guest list shows how many places it has given

### 238. A CSV import is read again on confirm, adds every ready row or none, skips duplicates and rows with problems, and is made safe to repeat by a client key

**Instead of:** Trusting the preview, or adding row by row **Why:** A preview can be stale or edited. All or none means a file that runs out of places can be fixed and sent again. Skipping duplicates, by email or else by whole name, means uploading the same file twice adds nobody twice, and the client key covers a double click or a lost reply

### 239. The API's JSON limit is 1 MB, and a guest upload is sent as text inside JSON, up to 512 KB and 2,000 rows

**Instead of:** Multipart upload, or the 100 KB default **Why:** A festival's guest list fits easily. No multipart route keeps doc 16's `multer` advisory unreachable. One limit for every route is simpler than one per route, and the rate limits still apply

### 240. A guest's name or note can't start with = or @, and every CSV we write escapes =, +, - and @

**Instead of:** Refusing + and - as well **Why:** "+1 from the band" is a normal note. Decision 188's escaping already protects every download, so refusing on the way in only needs the characters no real name starts with

### 241. A guest is emailed only when asked, per guest or per import, and gets a guest email with no receipt or refund policy. Taking a guest off emails nobody, always gives the places back, and is refused once they've been let in

**Instead of:** Always emailing, or reusing the buyer's email **Why:** Many guests are collected at the gate by name, and some have no email. A receipt for £0 reads as a mistake. Nobody paid, so the places always go back, and someone already inside shouldn't vanish from the door's history

### 242. Owners, admins and event managers manage guests, finance reads the list, and door staff only see guests in the door app

**Instead of:** Letting finance add guests **Why:** Giving away places is an event decision, not a money one. Door staff need guests at the gate, which the manifest gives them, but not the list's notes

### 243. A guest can have any entry ticket that isn't archived, whether or not it's on sale, and isn't asked its options

**Instead of:** Only tickets on sale **Why:** A guest pass is usually unlisted or paused. Options such as sizes are for buyers, and an organiser can note anything else

### 244. Open payments are reconciled every 10 minutes, after 5 minutes' grace, through the webhook's own `fromPayment`

**Instead of:** Doc 07's hourly, or a second code path **Why:** A buyer whose webhook went missing waits minutes, not an hour. Only checkouts with a payment and no order are asked about, so a run is cheap. Sharing the webhook's path means the same checks on account, amount and checkout, and a race still writes one order

### 245. A payment still unpaid an hour after it started, on an expired or cancelled checkout, is cancelled at Stripe and cleared from the checkout

**Instead of:** Leaving it open and asking about it forever **Why:** The buyer no longer holds the places, so a late payment would only be refunded. Cancelling keeps each run small. A payment whose money is already moving can't be cancelled, so it's asked about again and still ends in an order or a refund

### 246. Every connected account is refreshed from Stripe each hour, and the webhook uses the same code

**Instead of:** Only refreshing when an owner opens Settings **Why:** Finance and admins saw a stale status until an owner looked, and a missed account webhook was never caught. Changes are recorded as Mela, like the webhook's

### 247. Two-step verification uses an authenticator app and backup codes, and email codes stay off

**Instead of:** Codes by email or text **Why:** An email code is only as safe as the inbox, which a password reset will one day also use. Texts cost money and can be hijacked. Backup codes cover a lost phone

### 248. Google and Apple never join an existing account by themselves. Someone with a password connects them on Security, while signed in

**Instead of:** Better Auth's default, which joins a same-email account **Why:** No email is verified yet, so someone could make an account with another person's address and a password, then keep access once the real owner signed in with Google. Linking needs the same email on both sides

### 249. 2FA is required for owners, admins and finance who sign in with a password, through `TWO_FACTOR_REQUIRED`, on unless set off. Accounts that only use Google or Apple aren't asked

**Instead of:** Requiring it for every account, or challenging social sign-ins too **Why:** Doc 09 names those roles, because they move money and change the team. Better Auth only challenges password sign-ins, and an account with no password has no password to steal. Local machines set it off, so seeded accounts and browser tests sign in with a password. The guard and the dashboard share `needsTwoFactor`

### 250. The API registers the storefront's domain for Apple Pay and Google Pay on each connected account, during the account refresh, and saves it once both are active

**Instead of:** Registering it once on the platform, or by hand in Stripe **Why:** Payments are direct charges (decision 008), so Stripe only shows wallets on a domain registered on the organiser's own account. The webhook and the hourly run already refresh accounts, so a new organiser gets wallets within the hour, and a domain Stripe couldn't check yet is retried

### 251. Apple's client secret is signed with Node's own crypto at boot, lasting 180 days

**Instead of:** Adding `jose`, or pasting a token made by hand **Why:** Node signs ES256 directly, so no new dependency is needed. A pasted token expires silently. Every deploy restarts the API, and doc 16 tracks the limit

### 252. Better Auth's origin and redirect checks stay on in tests, through `disableOriginCheck: false`

**Instead of:** Its default, which skips them under `NODE_ENV=test` **Why:** The test of a sign-in sending someone to another site passed for the wrong reason until this was set. Tests must prove what production does

### 253. A password reset is emailed by the worker with our own link, `/reset-password#token`. The token is stored hashed, carried encrypted in the outbox, lasts 30 minutes, works once, signs out every session, and a second email says the password changed

**Instead of:** Better Auth's `url`, which puts the token in a query string, or sending from the request **Why:** A fragment never reaches a server or a log, as with invitations. A hashed token is useless in a copy of the database, so the outbox mustn't hold it readable either. Sending from the worker retries a failed email. Better Auth already answers unknown addresses in the same time. The second email lets someone whose account was taken over find out. A Google-only person who resets gains a password, which the link has proved they may set

### 254. Every email shares one frame in `packages/emails/src/components`: the near-black Stage header with the logo and a red rule, a white card, and a footer saying who sent it and why. Buyers' event emails open with the artwork and the event's name in wide uppercase Archivo, as on the storefront. Account and team emails are calm, with a small label and a sentence-case heading. Tickets are stubs, with the QR code on white in every theme

**Instead of:** A template per email, or a hosted email builder **Why:** One frame keeps every email on brand and makes a new one mostly copy. The split follows doc 04: exciting for fans, calm for organisers. The page stays light, because most clients ignore dark mode, and Apple Mail gets dark colours through classes. Web fonts load where a client allows, over system fallbacks, and the door code stays text for blocked images

### 255. Each module sends the emails its own changes cause, and organisations own a `team.notice` topic that other modules write to. It picks who hears by role: failed scheduled publishes go to owners, admins and event managers, and payout changes to owners and finance

**Instead of:** A `notifications` module now, or each module finding the team itself **Why:** Only `organizations` knows roles, and it sits below `events` and `payments`, so they can write a notice in their own transaction without a cycle. A `notifications` module (doc 05) waits for preferences and attendee messaging, which are what it would own

### 256. One reminder per order, sent between 30 and 2 hours before the event, by a job every 15 minutes. Orders paid in the last 12 hours, refunded or cancelled ones, and guests added without email are left out. It links to the tickets and carries no QR code, and goes to the buyer only

**Instead of:** A QR code in the reminder, a fixed time of day, or reminding named holders too **Why:** The tickets page shows each ticket as it is now, and a forwarded reminder can't let anyone in. A window far longer than the gap between runs catches up after downtime. A buyer who just paid has the confirmation already. Holders have their own ticket email, and reminding them is attendee messaging (doc 12, Phase 4)

### 257. Account emails come from Better Auth's database hooks, which only queue an outbox event after Better Auth's write commits: a welcome on sign-up, and a notice when two-step verification is turned on or off or Google or Apple is connected or removed. A provider added within 2 minutes of sign-up is how they signed up, so it sends nothing. A failure to queue is logged, not thrown

**Instead of:** Better Auth's `hooks.after` on each path, or emailing from the request **Why:** Database hooks see the change itself, whichever route made it. Someone whose account is taken over hears at the address the intruder hasn't changed. A missing notice must never turn a sign-up or sign-in into an error

### 258. Someone sent a ticket by the buyer is emailed when that ticket is refunded or its order cancelled, without the amount, and a buyer refunded for paying too late is emailed

**Instead of:** Telling only the buyer **Why:** Otherwise a holder found out at the door, and a late payer saw a charge and a refund with no word from us. The money belongs to the buyer, so the holder hears only that the ticket stopped working, and who to ask

### 259. `pnpm emails:preview` renders every email from the fixtures in `packages/emails/src/fixtures.ts`, and `--send` delivers them to Mailpit. Every send carries a tag naming the email

**Instead of:** React Email's own preview server **Why:** The fixtures also drive the tests, so every email is checked for the frame, a preview line and escaping. React Email's server downloads its own app at run time. Tags filter Mailpit now and Resend later

### 260. Every email says it's a service email with no marketing, and has no unsubscribe link

**Instead of:** An unsubscribe link on every email **Why:** Doc 09: transactional email carries no marketing, so there's nothing to leave. Marketing email, when it comes, needs consent and its own unsubscribe

### 261. Changing a password needs the current one, a different new one, and always signs out every other session, through Better Auth's `/change-password` with our rules in its before hook. A Google or Apple account adds a password through the emailed reset link, not a form

**Instead of:** Letting the person choose to stay signed in elsewhere, or Better Auth's server-only `setPassword` behind a new route **Why:** Someone changing their password usually thinks someone else knows it, so leaving the other sessions open would defeat the point. A session alone mustn't be enough to add a password to an account that has none, because whoever finds an unlocked laptop could keep a way in. The reset link proves the inbox, as decision 253 already allows

### 262. Buyer pages are checked with axe against WCAG 2.2 AA in both themes, with reduced motion on, excluding Stripe's frame and React Aria's announcer. The hold isn't extendable, and warns in words and to screen readers 2 minutes before it ends

**Instead of:** Checking only dark, waiting out each fade, or letting buyers extend a hold **Why:** Both themes are offered to buyers, and the light one hid a dark-mode bug: the contrast fixes in `theme.css` overrode `.dark`, so dark pages had grey text at 3.5:1. A fade-in frame isn't what anyone reads, and reduced motion is a real setting. Stripe tests its own form. WCAG 2.2.1 allows a fixed limit when it's essential, and a hold is what keeps capacity fair, so it warns instead

### 263. Every CSV of orders, attendees, guests or sales is recorded as `DATA_EXPORTED`, with what it held, its scope and its row count. Audience has no download until buyers can agree to marketing. Downloads stay synchronous for now

**Instead of:** Recording nothing for reads, exporting Audience, or doc 09's expiring signed links now **Why:** Doc 09 lists exports with refunds and role changes, because a list of buyers leaving the building is what a privacy complaint asks about. Rows never go in the log, so it can't become a copy of them. A list of every buyer's email is a mailing list, and nobody agreed to marketing (doc 09, PECR). The largest file is one event's orders, which builds in a request, and signed links come with Phase 4's reporting module

### 264. Attendee reports are issues in their own `issues` module, about one event, with a thread of messages. Lost and found are kinds of issue, linked to each other

**Instead of:** A lost-and-found module apart from other problems, or a third-party helpdesk **Why:** One inbox is what an event team works through on the day, and a lost bag and a broken toilet are triaged the same way. A helpdesk would hold buyers' data outside the platform and know nothing of orders or door staff. A link between a lost report and a found item is all matching needs

### 265. Anyone can report from a published event's page, up to 30 days after it ends. A report from a buyer's tickets page sends the order token and is marked as from a ticket holder. Reports are limited to 5 per 10 minutes per address, and carry a hidden field that must stay empty

**Instead of:** Only ticket holders, or an email code before reporting **Why:** People who lost something are often not the buyer, and neighbours and parents report problems too. An email code would stop someone reporting a safety problem quickly. The limit, the trap field and the 30 days keep spam small, and organisers can close a report as spam

### 266. A reporter follows their report by private link, `/issues/:reference#token`, whose token is an HMAC of the issue's id and a `link_version`

**Instead of:** A random token stored as a hash, or accounts **Why:** Each email to the reporter needs the link, and a hashed token can't be rebuilt, so it would have to travel encrypted or be stored. Signing the version means nothing secret is stored and a leaked link is replaced by raising it. The fragment never reaches a server or a log, as with orders and invitations. Reporters have no accounts

### 267. Owners, admins, event managers and door staff on their events work issues. Finance can't read them

**Instead of:** Only managers, or everyone **Why:** Door staff run the information point and the lost property table on the day. Finance has no need for reporters' details or what they wrote, which can be health or safety information

### 268. A safety report starts urgent and emails the owner, admins and event managers through `team.notice`. Other reports appear in the Issues inbox, the bell and live updates, with no email. The reporter is emailed on receipt, on each reply and when it's resolved or closed

**Instead of:** Emailing the team about every report, or nobody **Why:** A festival can take hundreds of reports in a day, and email for each would be ignored. Safety is the one that can't wait. The form says the inbox isn't watched around the clock and to call 999 or tell staff on site if anyone is in danger

### 269. Internal notes, assignment and priority are never shown to the reporter. Status changes are, as a line in the thread. Issue changes are kept in their own thread, not the audit log

**Instead of:** Recording every issue change in the audit log **Why:** The thread already records who did what and when, and is what the team reads. The audit log is for actions on money, access and personal data, and issues would bury them

### 270. Mela's own staff have a platform role on their user, `ADMIN` or `SUPPORT`, outside every organisation. Support reads everything, signs people out and keeps notes. Admins also suspend, take down, decide listings, disable accounts, reset 2FA and grant platform roles, never their own. Anyone else gets a 404 from `/v1/platform` and the console. Staff need 2FA wherever owners do

**Instead of:** Better Auth's admin plugin, a special organisation, or one all-powerful role **Why:** The plugin's impersonation and bans don't match doc 03's read-only, audited support, and an organisation would mix staff into tenant rules. Two roles let most of the team help organisers without being able to stop one selling. A 404 tells an outsider nothing. Refusing your own access means Mela always keeps an admin

### 271. The `platform-admin` module reads across every module's tables through its own read model, and writes only through the owning module, in one transaction with its platform log entry

**Instead of:** A read method on every module, or writing directly **Why:** Doc 05's rule 2 keeps a module's writes to its tables. Back-office reads span them all, as reporting's read models will, and twenty new methods would only pass queries through. Writing through the owner keeps each table's rules in one place

### 272. A suspended organisation sells nothing and its event pages go, but its team can still sign in, read, refund, cancel orders, scan and answer attendee reports, through `@AllowWhileSuspended()`. A taken-down event loses its page and sales in the same way, and keeps its lifecycle. Both ask for a reason the organiser sees

**Instead of:** Locking the team out, or blocking every write **Why:** Buyers who already paid must still be refunded or let in, so the people who do that can't be locked out. The policy guard refuses other writes in one place, and public reads leave out both, which also stops checkout

### 273. A disabled account loses every session, and Better Auth's `session.create.before` hook refuses its next sign-in with `ACCOUNT_DISABLED`, whichever way it signs in

**Instead of:** Checking on every request, or deleting the account **Why:** One check where sessions are made covers passwords, Google, Apple and 2FA. Deleting would lose the orders and audit history tied to the person

### 274. A published event appears in Mela's own listings only once staff approve it. Its link works either way. Events that were live before review are listed

**Instead of:** Listing everything, or reviewing before an event can sell **Why:** Doc 03 asks for approval before discovery. Holding sales back would punish every organiser for a few bad ones, and the link is how most tickets sell. A takedown is the tool for a harmful event

### 275. Dashboard pages name an event by its web address, `/events/<slug>`. The API's event read accepts either, scoped like every read, and old links by id move to the address. No event can take the slug `new`

**Instead of:** Ids in URLs, or a separate dashboard slug **Why:** Slugs are unique across the platform already and never change after creation, so the address is readable and stable. Every other route keeps ids, so pages look the event up once. `/events/new` is a page of its own

### 276. A job's failure reason is shown to staff with Stripe and webhook keys and bearer tokens removed, and cut to 500 characters

**Instead of:** Showing reasons as they are, or not at all **Why:** A test found Stripe's error quoting a masked key. Doc 09 keeps secrets on the server, and a stack of failures is what someone on call needs to see

### 277. An organiser who closes their Stripe account, or removes Mela from it, reads Disconnected for good. `v2.core.account.closed` and `account.application.deauthorized` set `disconnected_at`, and no later event, refresh or hourly run changes that account again. Connecting from Settings makes a new Stripe account in the same row, and orders keep the old account's id for refunds

**Instead of:** Deleting the row, or reading Stripe's state again **Why:** Stripe won't show a closed account, and a late capability event mustn't make it look active. One row per organisation keeps every lookup simple, and orders already carry their own account, so refunds don't depend on the current one

### 278. A deployment's first platform admin comes from `grant-platform-role`, a command in the API image that gives an existing, enabled account a role and writes a platform log entry as Command line, naming the operator. It isn't limited to the first admin

**Instead of:** A seeded admin, an environment variable naming admins, or a command that only works once **Why:** Seeding refuses production on purpose, and an environment list would grant power with no record. Anyone who can run the command can already change the database, so a once-only rule would add no protection and would get in the way of recovering a locked-out team

### 279. A client's address is decided once, by Express's `trust proxy`, from `TRUSTED_PROXIES`: empty trusts nobody, a number trusts that many hops, a list names addresses or ranges. The API copies the result into `x-mela-client-address`, overwriting anything sent, and Better Auth reads only that header

**Instead of:** Better Auth's own `trustedProxies` beside Express's setting, or its default headers **Why:** Two settings could disagree, and Better Auth's default believes a single X-Forwarded-For value from anyone, so with no proxy configured a client could pick a new address for every sign-in attempt. A test proved that. One decision feeds our limits, Better Auth's limits and the audit log

### 280. One Content Security Policy builder, in `@mela/ui/content-security-policy`, serves all three Next.js apps. The dashboard renders per request, so `proxy.ts` gives each response a nonce with `strict-dynamic`. The storefront and door app keep `'unsafe-inline'` for scripts, because cached event pages and the offline shell can't carry a fresh nonce, and lock down everything else. Styles allow inline everywhere, because HeroUI and React Aria set style attributes

**Instead of:** Nonces everywhere, Next's experimental SRI, or no policy **Why:** Nonces would make every event page render per request, giving up decision 118's caching at on-sale peaks. SRI is experimental and doesn't cover Next's inline scripts. A policy that still restricts script origins, connections, frames and framing stops most of what XSS would do next, and the dashboard, where organisers' data lives, gets the strict one

### 281. When an event with Stripe payments is cancelled, the owner, admins and finance are emailed once with what's owed, and the bell lists `REFUNDS_OWED` first until it's all returned. The refunds module listens to `event.cancelled`, and the bell reads what's owed from it

**Instead of:** Refunding automatically, or a daily reminder **Why:** Decision 203 keeps the refund a person's choice. Nobody being told left buyers waiting on someone remembering. The bell clears itself when the money is back, so it can't nag about something done, and one email avoids the noise a daily one would make

### 282. Event managers are scoped to their assigned events exactly as door staff are, through `event_staff` and the tenant client's event scope. Whoever creates or duplicates an event is assigned to it in the same transaction, with the id made before the insert so the scope can include it. Only owners and admins assign or remove an event manager, and managers have no gates

**Instead of:** A separate table for managers, or managers seeing every event **Why:** Doc 03 asks for it, and one mechanism keeps one set of rules and tests. A manager who could assign managers could give themselves any event, so that stays with the roles that see everything anyway

### 283. A daily worker job removes images nobody uses: uploads never completed after a day, and ready images no event or ticket shows after 30 days. Each row is deleted only while it still matches, then its file

**Instead of:** Deleting an image the moment it's replaced, or keeping everything **Why:** Order emails link to the cover in public storage, so deleting at once would break pictures in emails already sent. Keeping everything grows storage without end and fills an event's 200. Deleting the row first means a storage failure leaves a stray file, never a missing picture

### 284. Dashboard links in team emails go through `/switch?org=…&to=…`, a route handler that makes the organisation active through Better Auth on the server, passes on any cookie it sets, and redirects. `to` and sign-in's `next` accept only a path inside the dashboard, checked by `safeReturnPath`

**Instead of:** An organisation in every dashboard URL, or a client page that switches **Why:** Putting the organisation in every URL would touch every route. A client page depended on React streaming its content in, and in a browser it sometimes never ran. A server redirect has no page in between and works without JavaScript

### 285. Browser tests run against production builds of the three Next.js apps, three files at a time, with Better Auth's limits following `RATE_LIMITS` like ours, so they're off locally. Each page load waits for a `data-hydrated` marker and for streamed sections. The dashboard's server allows the API 10 seconds, not 3

**Instead of:** One file at a time against `pnpm dev`, fixed waits, or more workers **Why:** Against the dev server the suite took 23 minutes, 10 of them one hung page, and four workers there failed 38 tests as pages compiled under load. Production builds took the serial run to 7 minutes and three workers to about 4½. Typing before hydration was the common flaky failure. A 3-second limit turned any brief stall into an error page for real organisers too, while a stopped API still fails at once

### 286. The dashboard's shell costs as few API calls as it can. `GET /v1/me` carries the person's memberships, so every server render, prefetch and refresh makes one call for who you are, not two. It lives in `organizations`, which sits above `identity`. The attention reply carries the issue counts too, null for a role that doesn't work reports, so the bell is one call. Pages share one cached list of the newest 100 events for the sidebar, event filters and Finance's names. Long lists of event links, such as event cards and Finance's rows, prefetch on hover, focus or touch rather than when they scroll into view

**Instead of:** A combined shell endpoint, caching API replies in the Next server, client-side fetching for the bell and sidebar, or turning prefetch off **Why:** A production browser run made 5,460 calls from the dashboard's server, and `/v1/me` and `/v1/organizations` alone were a third. Each event link's prefetch renders the event's header, which asks the API three or four times, and a live update's refresh prefetches every visible link again, so an Events page of 30 cards cost about 100 calls per refresh. One shell endpoint would cross four modules for one screen. Caching tenant data in the Next server keyed by cookie is a leak waiting to happen, and loading the bell in the browser makes it pop in after the page. Hover prefetching is Next.js's own pattern for large lists, and keeps the sidebar's links instant

### 287. Code that is genuinely the same lives in one shared place. Labels for shared enums and pure rules go in `packages/contracts`, which `packages/emails` now depends on for role names. The React Hook Form text field and the hook for browser-only values go in `packages/ui`, while components only one app uses, such as `Fact`, stay in that app's `components`. Prisma's constraint codes go in `core/database/prisma-errors.ts`. The door's and dashboard's Better Auth messages stay separate

**Instead of:** Leave each copy where it is, or one `shared` package for everything **Why:** Three text fields had already drifted: one defaulted to optional, one took a `ReactNode` hint, one showed 4 rows. Two order status maps disagreed on whether Paid is shown. One place each means a fix lands everywhere, and contracts already held the other label maps. The auth messages differ on purpose, because door staff are told to check their signal

### 288. Storefront images go through `next/image`, resized for each screen from the one stored copy. Only the storage's own address is allowed, and Next.js may fetch from a local address only when the storage itself is on localhost. `EventPage` in `packages/ui` takes an `Image` component, so the storefront passes `EventImage` and the dashboard's preview keeps plain images. The blurred backdrop asks for a 64-pixel copy. `packages/contracts` is marked free of side effects, and limits a buyer's page needs live in a Zod-free `limits.ts`, so the event page no longer downloads every schema. The home page's list of events renders on request, from the minute-long cache

**Instead of:** Store several sizes at upload, a Cloudflare image loader, or keep plain images **Why:** Covers are stored at up to 2400 pixels, and a phone needed about a tenth of that. Next.js already resizes, caches and serves WebP, with no new service, and a loader can replace it at the release gate if Vercel's image pricing says so. The preview runs in the dashboard, whose image settings would need the storage too, for no gain while editing. One constant pulled 47 KB of Zod and schemas into the event page. A home page built while the API was down said nothing was on sale until a visit a minute later refreshed it

### 289. No automated test writes to the development database. `pnpm test:e2e` drops and creates a `mela_e2e` database for each run, pooled by its own PgBouncer, with Redis database 1 and its own buckets, all from a committed `.env.e2e` that `scripts/e2e.sh` exports over `.env`. Only `pnpm test:e2e:dev` still uses the owner's data

**Instead of:** Cleaning up after each run, a `TRUNCATE` between runs, or a second set of containers **Why:** The suite had been removing its own events, and still left 296 organisations, 326 users and an append-only audit log in the database the owner reads, with a Playwright teardown as the only thing standing between a test and their data. A database that is thrown away needs no cleanup code to be correct, and sharing the running containers costs nothing: the drop, the migrations and the seed together take about twenty seconds. The dev path stays because quick iteration against a running `pnpm dev` is worth having, and `pnpm db:reset` is the way back

### 290. Turborepo tasks name the environment variables they need: `build` takes `API_URL` and `STORAGE_PUBLIC_URL`, which the Next.js apps bake in, and `seed` takes `DATABASE_URL` and `STORAGE_*`

**Instead of:** `globalEnv`, or calling the package scripts without Turborepo **Why:** Turborepo's strict environment mode filters a task's environment to what it declares, so the browser suite's first run seeded the owner's database while reporting success. Naming them per task also makes the build cache honest: a build that bakes a storage host should miss the cache when that host changes

### 291. `pnpm db:reset` drops the development database, replays the migrations, empties both storage buckets and reseeds. It asks for the word "reset", and refuses a non-local database, a database whose name contains `e2e`, and a running `pnpm dev`

**Instead of:** `prisma migrate reset`, or leaving it to be done by hand **Why:** Prisma's reset leaves storage behind, and image keys are made from a media id, so every reseed would add another set of unreferenced objects with no row left to sweep them. The guards are there because this is the one command in the repository whose whole purpose is to destroy data

### 292. The seed keeps one event in each state a screen has to work in: Riverside Festival 2027 full, Moonlight Jazz Night partial and published, Community Picnic empty with no categories, pools or tickets. The owner also belongs to a second organisation, Lantern Rooms, with no events at all, dated after the first so it never becomes the active one

**Instead of:** One rich event, or making the thin cases by hand when needed **Why:** Empty states, readiness checklists and "add your first" screens are where a new organiser starts, and they were the only screens nobody could see without emptying something by hand. Moonlight is seeded published because the browser suite had come to depend on an owner having published it in a shared database, which a throwaway database exposed at once. The dashboard falls back to the earliest membership, so the second organisation's `createdAt` is set explicitly rather than left to two statements in the same millisecond

### 293. `docs/STATUS.md` stays under 80 lines. The owner's test scripts move to doc 19 and the problem register to doc 20, neither of which an AI session loads

**Instead of:** One status file, or moving it all into Git history **Why:** It had grown to 812 lines, about a fifth of the words in `docs/`, and every session paid for all of it to learn one thing: what to do next. The test scripts and the problem register are both worth keeping and both wanted only when someone asks for them

### 294. One `GRANTS` table in `packages/contracts` decides what a member may do, read by the API's guard and by the dashboard's pages. Routes say `@RequireAbility(action, subject)` with the actions `read`, `write` and `refund` and sixteen subjects, never a role list. The table is keyed by role, so adding one to `ORGANIZATION_ROLES` without deciding what it may do is a compile error. CASL's `Ability` builds it, never `createMongoAbility`. Which events a member may touch stays in `TenantContext`

**Instead of:** A typed permission map of our own, `nest-casl`, or `@casl/prisma` **Why:** Fifteen role constants were spread across five contract files and read again by hand in sixteen dashboard pages, so a route and the button that called it could disagree and nothing would say so. CASL earns its place as one vocabulary both sides speak, not for conditions: no rule here has any, which is why the plain `Ability` is enough and `@ucast/mongo2js` never reaches a bundle. The event scope can't move in — it needs a per-request database read, it would pull the Mongo matcher back, and it still wouldn't scope the raw sales queries of decision 282. `nest-casl` can't install under `strictPeerDependencies`, and `@casl/prisma` would bring back the forgettable filter the tenant client exists to prevent

### 295. The write action is called `write`, and `@casl/react` is not installed

**Instead of:** CASL's own `manage` action, and its React provider **Why:** `manage` is a wildcard that matches every other action, so `write Order`, which event managers hold, would have carried `refund Order`, which decision 267 keeps from them. The spec that compares the table against the old role sets caught it before a single route moved, which is the whole reason that spec was written first. The React package has no consumer: every role check in the dashboard is in a server component and reaches the client as a `canEdit` prop. Revisit it when a client component has to decide from a role

### 296. The dashboard's data fetching is hybrid. Server components keep the first paint and `router.refresh()` keeps them current; TanStack Query serves the parts that load themselves — drawers, anything that polls — and a live signal drops the cached reads it made stale on the same three-second beat as the refresh. `LIVE_TOPIC_OPERATIONS` maps a topic to the operations it affects, because the generated query key is flat and has no prefix to invalidate by. The checkout keeps none of it

**Instead of:** Client-side fetching throughout, SWR, or keeping the hand-rolled effects **Why:** Four screens each had an effect, an `attempt` and a counter they bumped to reload, and a `useLiveSignal` hook that reloaded them by hand; two of them also polled. A cache is what those are, written out longhand. Server components stay because they are what makes the dashboard's first paint fast and its data current without a client round trip. The checkout is single-owner and sequential with nothing shared, so a cache would only add a way for it to be wrong

### 297. A nullable value in a contract is written `orNull(z.string())`. `inner.nullable()` stays correct for an inner type that already has a format, a pattern or a bound

**Instead of:** A bare `.nullable()` everywhere, or post-processing the OpenAPI document **Why:** Zod collapses a nullable value with no other constraint into `type: ['string', 'null']`, which is JSON Schema 2020-12, and nestjs-zod 5.5.0's OpenAPI 3.0 downgrade translates only the `anyOf` spelling. The array form reached `@nestjs/swagger` untouched and was published as `type: 'array'`: 28 fields were wrong in the document and in every generated client, among them a checkout's `clientSecret`, `orderToken` and `promoCode`. Post-processing the document can't work, because by then the shape is indistinguishable from a real array of strings. Fixing the cause is one helper and one spec that walks every exported schema

### 298. `packages/api-client` has a second entry point, `@mela/api-client/query`, holding the generated TanStack Query options and the live-topic map. Only the dashboard imports it

**Instead of:** One entry point, or a separate package **Why:** Re-exporting them from `.` put `@tanstack/react-query` in reach of the storefront's import graph and added 84 KB to its chunks, on the app that has the byte budget. The storefront and the door app cache nothing, so they have no use for a dependency their buyers would download. An entry point costs two lines of `exports`; a package would need its own build, lint and test setup for one generated file

### 299. The five tables that carried `organization_id` or `event_id` with no foreign key to the parent now have the composite key doc 06 mandates: `order_answer`, `order_event`, `refund`, `refund_run` and `scan`, plus `issue`'s order and `scan`'s occurrence. `order`, `ticket` and `occurrence` carry the matching unique constraints. `occurrence` also gains an index on `starts_at`

**Instead of:** Leaving it to the tenant client, or doing it after launch **Why:** Nothing stopped a row naming one tenant's order and another tenant's organization, and the tenant extension can only filter what a query asks for, not what a write stores. Every copy was correct, so the migration backfills nothing and the constraints were added against the seeded database to prove it. After real sales it would be a backfill with money attached. `audit_log` and `platform_note` keep no foreign key on purpose: both outlive the organisation they describe. The index is what stops the public front page scanning every occurrence on the platform

### 300. A published outbox event is deleted seven days after it was published, in batches, by the daily retention job. An unpublished one is never deleted, however old

**Instead of:** Keeping every row, or passing a hash instead of an address **Why:** Payloads hold personal data: a buyer's address on `ticket_lookup.requested`, and the ciphertext of a reset token that stops being valid after 30 minutes. Doc 18 proposed passing the email hash instead, which cannot work: the handler has to send an email to that address, and ask whether it has orders. Ageing the rows out fixes the retention problem without making the handler impossible. A week is long enough to explain last week's incident from the events themselves. An unpublished row is work the relay still owes, so no age makes it safe to delete

### 301. Sentry reports from the servers only: the API's two processes and the three Next.js apps' server side. No browser SDK, in any app. `ProblemDetailsFilter` reports a 5xx itself rather than adding `SentryGlobalFilter`, and every BullMQ processor extends `ReportingWorkerHost`, which reports a job's last failed attempt and no earlier one

**Instead of:** The full SDK in every app, or `SentryGlobalFilter` beside our own filter **Why:** The browser SDK is about 35 KB on an event page already 108 KB over doc 11's budget, and it would need the content security policy opened to Sentry's ingest host on the pages decision 280 keeps strictest. Server components, route handlers and the API are where an error costs a sale. Two global filters would make the order between them decide what a client sees, and a 4xx is the client being told something, not a fault. Reporting every attempt would bury the failures that matter, since a job that fails twice and then succeeds is the queue working

### 302. `EmailSender` delivers to Resend wherever `RESEND_API_KEY` is set and to Mailpit otherwise, in one class rather than two providers behind a token. Production refuses to boot without the key

**Instead of:** A provider token with two implementations, the `resend` SDK, or an `EMAIL_PROVIDER` switch **Why:** `EmailSender` is injected in eight modules, and a factory in each would be ceremony for a choice made once at boot. Resend's send is one POST with a bearer token, so the SDK would add a dependency to the version set for a `fetch` call we already make for Mailpit. A deployment that forgets the key would take real money and send no ticket, which is why the boot fails instead of logging. The `EMAIL_FROM_NAME` and `EMAIL_REPLY_TO` settings exist because a buyer's reply has to go somewhere (doc 16)

### 303. Four legal pages live in the storefront: `/terms`, `/organiser-terms`, `/privacy` and `/cookies`, rendered from one `LegalDocument` component so the pages hold words and nothing else. The trading entity's name and registered details come from `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS`. A buyer accepts at the moment of commitment — one line above the Pay button, and above Get tickets on a free order — not with a tick box. There is no cookie banner

**Instead of:** A tick box at checkout, Markdown files, a hosted policy generator, or a banner to be safe **Why:** UK law needs the terms available before purchase and the trader named on the site; it does not need a tick box, and the "Pay £41.30" button already carries the obligation to pay the regulations ask for. A tick box on the last step costs sales and proves nothing more. The entity is not decided yet (doc 16), so it comes from settings rather than from a code change later. One component keeps the prose tags in one file, which is also what doc 18's native-JSX guardrail needs. No banner because there is nothing to consent to: the buyer's path sets no cookies at all, only a checkout token in session storage and a theme preference, and a banner asking a question with one answer would be theatre. The text is a draft and unreviewed, which doc 20 records

### 304. An organisation can be renamed by its owner and admins. The slug never changes with it

**Instead of:** Renaming both, or regenerating the slug from the name **Why:** The name is on every email, every PDF ticket and every event page, and it was permanent, which is wrong for a business that incorporates or rebrands. The slug is an address: doc 05 reserves `/o/<slug>` for the organiser page, and an address that moves breaks every link to it. Finance and the event-scoped roles are kept out, because this changes what buyers see everywhere at once, and the ability spec asserts exactly that

### 305. Deployment is the platforms' own Git integration, not a deploy workflow of ours. Each Next.js app carries a `vercel.json` with its install command, its filtered build command and `turbo-ignore`; the API and worker are two Railway services from the same image, with migrations in the api service's pre-deploy command. Both platforms are set to wait for CI

**Instead of:** A GitHub Actions workflow that builds an image, pushes it to a registry and deploys it **Why:** Vercel and Railway both deploy from GitHub already, and a workflow of ours would add secrets to store, a registry to pay for and a second thing to debug on launch day, for the same result. Migrations as a pre-deploy command is what makes doc 10's "migrations before the new version rolls out" true without orchestrating it ourselves, and it is the one place they can run on a direct connection. Waiting for CI is what stops a red push reaching buyers, which the Git integration would otherwise do in parallel with the tests. Revisit when there is a staging environment to promote an image through

### 306. Launch observability is Sentry and the hosts' own logs. Doc 10's Loki, Tempo, Prometheus, Grafana and PostHog stay the target, not a release-gate requirement

**Instead of:** Standing the whole stack up before the first sale **Why:** With one organiser, the questions those tools answer can be answered by reading Sentry and Railway. Standing up five services first would be a week spent on a dashboard nobody is looking at, and each one is additive later. The trade is accepted explicitly: there are no metrics, no traces and no funnel data at launch, so the first performance question will be answered slowly

### 307. Listing on Mela's own pages is opt-in. `event.is_listed` is the organiser's request, off by default, and an event is listed only when it is both requested and approved by staff. The review queue, its badge and the public list all require both; the platform event search gains a `listed` filter so staff can still find anything

**Instead of:** Staff approval alone, or opting out **Why:** A private event — a wedding, a members' night, a school play — is published to sell through its own link, and staff approving it put it on the home page and in the sitemap without its organiser ever asking. Opt-out would mean the first such organiser finds out by being listed. Off by default also means the review queue holds only events someone wants listed, which is less work for staff and keeps them away from private events. Approved events were backfilled to requested, so nothing listed today disappeared, and the seed asks for both so the home page isn't empty

### 308. How much one buyer can hold is limited by counting their open, unexpired checkouts: three per device and ten per address. The device key is made once per browser and kept in `localStorage`; the address comes from the API's own client-address header. The address half follows `RATE_LIMITS`, like every other per-address limit

**Instead of:** Counting hold rows, a Redis counter, or a cookie **Why:** Doc 07 asks for this before release and it did not exist. Counting checkouts is the same thing from a buyer's side and one indexed query, and it heals itself: a lapsed checkout stops counting with nothing having to remember to decrement it, which a Redis counter would need and would get wrong on a crash. A cookie can't be set from a cached event page. The device key is defeatable by a script clearing storage, which is honest and is why the address limit and a bot check exist; the bot check is the half that is not built, because it needs Cloudflare keys and sits on the buyer's path (doc 20)

### 309. An organiser's brand colour is one of ten, not a colour picker. The ten live in `packages/contracts/src/branding.ts` as OKLCH plus hex, each measured so white text on it passes AA and the colour itself stands out from both the light and the dark page by 3:1. `Organization.brandColor` stores the name; `theme.css` holds ten `[data-brand='…']` blocks that set `--accent`, and the apps set `data-brand` on the shell. Primary buttons take the colour, which doc 04 previously said they never would

**Instead of:** A free hex with a contrast solver at run time, a theme stored as CSS, or keeping branding to the page glow only **Why:** A free hex is a promise we cannot keep: deriving a readable scale at run time means shipping colour maths to every page and still arguing with an organiser about the result. Ten measured colours make readability a test (`branding.spec.ts`) rather than a hope, and `brand-theme.spec.ts` keeps the stylesheet in step with the list. Static CSS means no style tag per request, no flash and no run-time work. Overriding `--accent` was chosen over a parallel `--brand` token because every HeroUI component already reads `--accent`, so one declaration brands buttons, links, focus rings, chips and charts at once; the owner asked for the colour to reach "events and dashboard and everything", which supersedes the earlier rule. Mela's own surfaces — sign-in, the platform console, marketing — carry no `data-brand` and stay red

### 310. The brand colour reaches email through a React context in `packages/emails`, set by `EmailLayout` from an optional `brand` prop, with the hex coming from the same list in contracts. An email with no organiser keeps the house red

**Instead of:** Passing a hex into every block, or leaving emails red **Why:** Mail clients read neither CSS variables nor a class on an ancestor, so each accent has to be written into its own element's style attribute; a context is how a button four levels down learns the hex without every template threading it. Contracts already holds the palette, and `packages/emails` already depends on contracts, so no new package is needed — which also answers where the shared hex constants live (doc 16) for the organiser palette, though the six preset constants are still duplicated

### 311. Tailwind's `--radius-sm`, `--radius-md` and `--radius-lg` are derived from `--radius` in `theme.css`, as HeroUI already derives `xs`, `xl`, `2xl`, `3xl` and `4xl`. `rounded-lg` is the card's own radius

**Instead of:** Leaving the gap, or replacing every `rounded-lg` with `rounded-3xl` **Why:** The preset leaves those three at Tailwind's defaults, so a hand-made `rounded-lg` box had 8px corners beside a HeroUI Card's 6px, on nearly every screen. Deriving them puts every corner on one ladder and keeps the class names people reach for. Mapping `lg` to the card's radius means a bordered box on a page matches the card it stands in for

### 312. A page whose main thing should fill the window uses `PageFill`, which carries `data-page-fill`; `ListPage` is that component. `EmptyState` takes `isFill`, so a section with nothing in it is as tall as the list it replaces

**Instead of:** A height class per page, or leaving empty sections short **Why:** Three places had copied the same `flex h-full min-h-0 flex-col` string and a fourth had not, which is why an empty Options tab was a small dashed box above a field of background. One component means the event layout's `has-data-page-fill` test has one thing to look for

### 313. The storefront's bar pinned to the bottom measures itself into `--sticky-bar-height`, and the site footer leaves that much room below itself

**Instead of:** A fixed `pb-24` on the page, or making the bar sticky in the flow **Why:** The bar is fixed, so the document does not know it is there, and a constant on `main` did nothing for the footer, which lives in the layout: the last two rows of links sat underneath it. The bar's height is not a constant either — it grows when it carries an error and falls to zero when it is hidden above `lg` — so it is measured. A sticky bar in the flow cannot be full-bleed inside the page's centred column

### 314. `pnpm test:e2e` runs on its own ports — 3100 to 3102 and 4100, from `.env.e2e`. `pnpm dev` no longer has to be stopped for it. Every URL in the specs comes from each app's `support.ts`, defaulting to the dev ports so `pnpm test:e2e:dev` is unchanged. The dev API still restarts for about two seconds during the run's build, and that is accepted

**Instead of:** Keeping the port guard, building the API into its own `dist-e2e`, a git worktree for the run, or a Docker Compose stack **Why:** A run is about ten minutes and the owner is the only tester, so the suite and the owner were competing for one machine. Nothing about the isolation was hard, because the data side was already done — own database, own PgBouncer, Redis database 1, own buckets — and the API already took every URL from the environment, so `OriginGuard`'s CSRF allow-list follows the ports with no special case. `turbo.json` gains the app URLs in the build hash, so a run cannot be handed a cached build with the dev ports baked into its prerendered pages. **`API_DIST=dist-e2e` was built and then reverted**: it did stop e2e replacing the `dist` a running `pnpm dev` watches — measured, zero files touched — but the dev API restarted anyway, because Node's `--watch` reacts to the new directory appearing under `apps/api/` on macOS. It also broke a fresh checkout, since turbo's `seed` task depends on `build` but `apps/api`'s seed script runs `dist/seed.js`, which that build no longer produces. So it cost an environment variable, a cache key and a second build tree to fix nothing. A worktree would double the checkout and still share the ports; a Compose stack would mean a second definition of the whole app

### 315. A buyer's right of access is self-service, at `/my-data`, and proved with an emailed code rather than an account. The purpose — `tickets` or `privacy` — goes into both the address hash and the code hash, so the two live as separate rows of the one `ticket_lookup` table and neither code can be spent as the other. The export is assembled in a `privacy` module and the file is built in the browser

**Instead of:** A new table with its own mechanism, a `purpose` column on `ticket_lookup`, reusing the ticket-lookup code as-is, or a signed session token after verifying **Why:** Buyers have no accounts, so the only address proof that exists is the lookup code, and a second copy of that mechanism would be a second place to get rate limiting, attempt counting and the equal-answer-for-every-address rule wrong. Putting the purpose in the hash gets one row per purpose under the table's existing unique constraint, so there is no migration and no column to forget to filter on; the alternative column would have meant changing a unique constraint on a buyer-path table. Reusing the code as-is was rejected outright: a code emailed to find tickets would then open someone's whole record, and `verify` consumes it, so one code could not serve both anyway. The file is built in the browser from the response, so no export is stored anywhere to be leaked or to need its own retention rule. Sensitive answers are included, unlike an organiser's export (doc 09): they are going to the person who gave them. An organiser's internal notes on a report are left out, because those are the organiser's words and the reporter was never shown them

### 316. The storefront's two heroes stand on a WebGL field of ticket stubs that fills with the brand colour as an event sells out and settles back for the next on-sale. Plain three.js 0.187 in `apps/web` only, behind a dynamic import and an `IntersectionObserver`, with no React Three Fiber and no drei. The gradient the heroes already had is the fallback and the first paint

**Instead of:** React Three Fiber with drei, a video or Lottie file, a tiny WebGL library such as OGL, raw WebGL2, or keeping the gradient **Why:** A ticketing platform's hero should say what the product does, and ours makes one hard claim — capacity shared across tickets, filling live, never oversold — which is exactly what a field filling up draws. The abstract alternatives decorate. R3F and drei were rejected on what they buy here: the scene is one mesh, one shader and one draw call, so a component tree buys nothing and costs a second renderer, a reconciler, ten packages and a React-version constraint on top of three.js. Raw WebGL2 would save three.js's weight and cost a renderer to maintain, which is not a trade a two-hero feature earns. A video cannot take the theme, the organiser's colour or the pointer, and would weigh more. The gradient staying as the floor is what makes the whole thing safe: no WebGL, data saver, a weak device, a chunk that never arrives or a visitor who never scrolls to the hero all leave the page exactly as it was, so nothing about this is on the critical path of a sale. Doc 11's budgets cover the event page and checkout, and neither imports it

### 317. No animation library is installed in any app. Motion is one stylesheet, `packages/ui/motion.css`, which `theme.css` imports, plus `arriveAfter` and `AnimatedNumber` in `packages/ui`. Four durations, four easings, and utilities that each carry their own `prefers-reduced-motion` guard

**Instead of:** `motion` (formerly Framer Motion), GSAP, `tw-animate-css` beyond what HeroUI already pulls in, or no system at all **Why:** Listing what the apps actually need settles it: scroll reveals, state feedback, bars drawing, a figure rolling, a ticket printing and a route change. The platform does all but one of those now — scroll-driven animations became Baseline in October 2026, `@starting-style` handles enter, React Aria and HeroUI already own dialog and drawer exits, and React 19.3 ships `ViewTransition` with no Next.js flag. `motion` is 20-35 KB gzip in each of three apps for the one case left, and the event page is already 108 KB over doc 11's budget. The figure that rolls is forty lines. What was missing was never a library but a vocabulary, so the spend went there: `motion.spec.ts` fails the build on a hand-written `duration-200` anywhere in the three apps, and on anything that moves without saying what reduced motion does, which is the part a library would not have given us either. Revisit if layout or shared-element animation is wanted beyond what view transitions can express

### 318. The auth pages are one centred column on the hero field, and the stage photograph is gone. `HeroField` moves to `packages/ui` and is reached at `@mela/ui/hero-field`, a subpath rather than the barrel; it renders the canvas alone, and each page brings its own ground behind it. This supersedes decision 046

**Instead of:** Keeping the photograph, keeping the two columns with the field in the right half, or copying the component into the dashboard **Why:** The photograph said nothing about the product, it was the one image in the system nobody could change, and it pushed every form into half a screen. The field says what Mela does and is the same field as the two front doors, so arriving at sign-in from the marketing pages is continuous. A copy in the dashboard would be the same WebGL scene maintained twice, which doc 11 rules out, so it moved to `packages/ui`. The subpath matters more than it looks: exported from the barrel, three.js was emitted into the **door app's** build as well — 130 KB an offline scanner at a gate can never use — because the barrel statically imports the component that dynamically imports the scene. A subpath makes an app say that it wants a WebGL field, and a build proves it: three.js is absent from the door entirely and is in no initial payload anywhere. The glow moved out of the field for the same reason: a hero's decoration is not every page's. A centred form sits in the middle of the field rather than above it, so the page's own colour is pooled under it — the page colour and not a translucent card, because doc 04 rules out glassmorphism and a form has to be readable before it is fashionable

### 319. Erasure pseudonymises rather than deletes, and has a code of its own. A buyer's name, address, phone, checkout answers and the name on each ticket go; the order keeps its code, its totals, its fees and its payment. The replacement address is `erased-<hmac>@erased.invalid`, derived from the real address with `TICKET_SIGNING_SECRET`, so one person's orders still group as one person. Free text somebody wrote — a lost-property report, an organiser's note on it, a guest note, an order's timeline — is scrubbed term by term rather than blanked. `erasure` is a third `LOOKUP_PURPOSES` member, so the code that downloads a copy cannot erase anything. A sign-in account goes with the data unless it belongs to an organiser's team or carries a platform role, and then it is kept and the page says so

**Instead of:** Deleting the rows outright; one `privacy` code for both halves; blanking free text instead of scrubbing it; a random pseudonym per order; refusing the whole erasure when the address runs an organisation **Why:** Doc 09 asks for personal fields to be pseudonymised while financial records are kept, and deleting an order would take the money with it: a refund, a chargeback or an HMRC question can arrive years later against an order nobody can explain. A random pseudonym per order would make one buyer look like several in a finance report, and a reversible one would not be erasure; an HMAC of the address under the signing secret is the one option that is stable per person and unguessable without the secret. Blanking a lost-property report would destroy the organiser's record of a coat somebody is still looking for, which is their data as much as the reporter's, so the identifiers come out and the record stays. The separate code is decision 315's reasoning applied to the irreversible half: a code asked for to "download your data" must not be spendable on erasure if its owner is talked into handing it over. Refusing an organiser's erasure outright would leave the buyer with nothing, so their buyer data goes and the account they run events with is left, which is a thing they can act on

### 320. A ticket outside its entry window is refused at the door, with a `OUTSIDE_WINDOW` scan outcome of its own. The rule is one pure function in contracts, `isWithinEntryWindow`, so the server and a phone with no signal cannot disagree; both ends of the window are inclusive; and it is judged on when the person arrived, not when the scan reached the server. The manifest carries every window in full, in a delta as well as a full download. The `checkin` module gets the windows from `catalog`'s `TicketTypesService`, never from `ticket_type` itself

**Instead of:** Leaving the fields as documentation and telling organisers to use gates; two outcomes, `TOO_EARLY` and `TOO_LATE`; leaving the window off the manifest so an offline scan still admits; judging a synced scan at sync time **Why:** The fields have been in the schema and on the ticket form since the catalog was built, and a field that says when a ticket admits and then admits anyway is worse than no field. Gates are a poor substitute: they are about where someone goes in, not when, and a one-gate event has none. One outcome with the window attached beats two, because the door can then say "this ticket admits from 10am until 11pm", which is what the person at the gate needs to tell them, and `TOO_EARLY` alone does not. Leaving it off the manifest was the compromise doc 18 expected, and it turned out not to be needed: the windows are a handful of rows for an event, so the phone can hold them all and the two paths stay identical — the thing that has kept the offline path trustworthy. Judging a synced scan at sync time would record someone who walked in while their pass was good as turned away, which is simply untrue

### 321. A finished checkout is celebrated with a burst of ticket stubs in three dimensions, thrown by the same instanced-quad technique as the hero field and reached at `@mela/ui/ticket-fall`. The flight is closed-form and ballistic, so the landing time is a quadratic root and the burst reports when it ends; the loop stops there and leaves a still drift. Reduced motion gets no canvas and no chunk at all, rather than the still frame the hero field gives. The clock only advances while the tab is visible. The order code seeds it

**Instead of:** `canvas-confetti` or `tsParticles`; reusing the hero field; a still frame under reduced motion; linear air drag; a fixed burst size **Why:** Confetti from a library would be paper streamers on a page whose whole shape language is a notched ticket stub, and a second runtime dependency for one screen when the one we have already draws that stub. Drag looks marginally more like paper and has no closed-form landing time, so a burst using it cannot prove it ever stops — and this is a page a buyer leaves open with their order code on it, so stopping is the property that matters; the flutter and tumble do what drag would have done for the eye. A frozen burst is motion with a picture attached and says nothing, unlike the field's still, so reduced motion gets none of it and saves the 130 KB as well. A card payment can send a buyer out to their bank's app, so a clock that ran while the tab was hidden would celebrate to an empty room. Seeding from the order code makes a buyer's burst their own and lets the spec assert on the stubs a given order gets

### 322. Boundary rule 2 is enforced by `apps/api/src/module-tables.spec.ts`, with ownership declared rather than derived, and the two directions judged differently: a module writing another module's table is forbidden and the list of exceptions is meant to stay empty, while reading one is allowed where the entry says why. Stale allowances fail the spec too

**Instead of:** One rule for both directions; deriving ownership from the Prisma schema files; a dependency-cruiser rule; leaving it to review **Why:** The audit measured 7 foreign tables across 24 call sites, with refunds writing `order.status`, `order.refunded_minor` and `order_item.refunded_quantity` — so the module that owns the order's state machine was no longer the one driving it. Treating reads and writes alike would have made the list unshrinkable: a refund run asking which orders it still owes is an honest join, and moving that query into `orders` would put `refund.run_id` into a module that must never hear of refunds. Ownership cannot be derived, because the schema is filed by subject and not by module: `IssuedTicket` and `TicketLookup` are declared in `orders.prisma` and belong to `ticketing`. dependency-cruiser sees imports, not table names, so it cannot see this at all. Failing on a stale allowance is what makes it a ratchet: fixing a site tells you to delete its line. Proven by breaking it — a `transaction.order.updateMany` added to catalog fails with `catalog:Order`

### 323. Every route declares its success response explicitly: `@ZodResponse` where there is a JSON body, `@ApiNoContentResponse()` or `@ApiAcceptedResponse()` where there is none, `@ApiProduces` for a stream. `@HttpCode` is never relied on to imply it

**Instead of:** Declaring it only where the document was wrong, or trusting `@nestjs/swagger`'s inference **Why:** `@nestjs/swagger` infers a success response from `@HttpCode`, but only while no method-level `@ApiResponse`-family decorator has written to that metadata first. So documenting a route's **failures** silently removes its success. Measured on 6 November 2026: of 25 routes with an explicit `@HttpCode` and no success decorator, the 6 that also carried a method-level `@ApiParam` or `@ApiProblems` shipped in `openapi.json` with no success response at all, and the 19 without them were fine — the document got worse the more carefully the errors were documented. Declaring it everywhere removes the dependency on that inference rather than patching the six it had already bitten. `test/route-contracts.test.ts` checks both the decorators and the document they produce, including that no operation promises two different success statuses

### 324. `src/seed.ts` is a 24-line entry point that refuses a non-local database, opens a client and runs what the arguments ask for; the seeding itself is `src/seed/run.ts`, exported. `apps/api/test/seed.test.ts` runs it against a database of its own on the integration container, then runs it a second time and asserts nothing changed

**Instead of:** A static check for nested creates passing a tenant column; running `node dist/seed.js` as a subprocess; seeding the shared integration database **Why:** The seed broke `pnpm test:e2e` for two sessions while `pnpm check`, `pnpm build`, 817 integration tests and `tsc` all passed, because a nested `create` passed `organizationId` under a parent owning a composite relation: the generated type is `create?: XOR<A, B> \|A[] \|B[]`, and TypeScript's excess-property check does not reach the elements of the array form. Only an **empty** database reaches that path, and `pnpm db:seed` on an already-seeded database skips it, so it kept reporting success. A static check would cover that one shape and nothing else, while the schema has forty composite relations. A subprocess would need `dist` built first and would prove the build rather than the code. Seeding the shared database would leave 1,240 orders in front of every other test. A database of its own costs 24 seconds and catches the whole class — proven by putting the exact bug back, which `tsc` still accepts and this fails on. The second run is what `pnpm db:seed` has always promised and nothing checked

### 325. Native `p` and `h1`–`h6` are an ESLint error in the three apps and `packages/ui`; HeroUI's `Paragraph` and `Heading` are the form. `dl`, `dt`, `dd`, `ul`, `ol` and `li` stay native, because HeroUI 3 ships no component for them. Long-form prose that wants the plain tags goes inside HeroUI's `Prose`, or turns the rule off for its own file with a reason

**Instead of:** Leaving it as a ratchet with a falling baseline; converting everything to `Prose`; restricting the list tags too **Why:** The audit's complaint 5 was mostly wrong — there is not one native `button`, `input`, `select`, `textarea`, `a`, `label`, `table` or `img` anywhere — but typography was real: 206 native tags beside 78 `Paragraph` and 27 `Heading`. Measuring it turned the item from a consistency tidy-up into a defect: `<p className="text-sm">` is Tailwind's `text-sm`, line-height 1.25rem, while `<Paragraph size="sm">` is HeroUI's `typography--body-sm`, line-height 1.5rem — so body copy was set at two different rhythms and which one a reader got depended on the file. A ratchet would have left that live. `Prose` everywhere was rejected because it styles `p` at `leading-7` and `ul` at `my-4 ps-6`, which would fight a page that has its own scale; `legal-document.tsx` is exactly that page and is the one file the rule is off for, as decision 303 anticipated. 201 sites in 61 files converted, and the four most-changed pages were checked by eye

### 326. CI gains three jobs: knip for unused files, exports and dependencies; jscpd for copy-and-paste, gated at 2.8% against a measured 2.68%; and Lighthouse CI 0.15.1 for doc 11's budgets, as per-page non-regression gates rather than the targets. The browser suite is sharded three ways. `@lhci/cli` is 0.15.1, not the 0.16.0 doc 18 and doc 11 name

**Instead of:** `size-limit` for the budget; one unsharded browser job; raising jscpd's thresholds until the figure looked good **Why:** Doc 11's stated measurement method no longer exists — Next.js 16 prints no byte column — so a budget needs a tool that measures what a browser downloads, and Lighthouse gives LCP in the same run, which `size-limit` does not. 0.16.0 cannot be installed: it pulls `proxy-agent` 6.5.0 while `@puppeteer/browsers` wants `>=8.0.1`, and `strictPeerDependencies` is on, so the install fails rather than warning — which is the policy working. Non-regression gates because the event page is 344.8 KB of script against a 200 KB budget and 4.72s LCP against 2.0s: a gate set at the target would be red on every commit and would teach everyone to ignore it. jscpd keeps its own default thresholds deliberately; raising them to 12 lines and 80 tokens hid two thirds of the clones and would have made the number look better without changing anything

### 327. The warning ratchet is per-file counts in `.eslint-ratchet.json`, checked by `scripts/lint-ratchet.mjs`: a file's count may fall and may not rise, and a fall that is not recorded fails too. `lint-staged` no longer passes `--max-warnings 0`

**Instead of:** `--max-warnings 0` on staged files, which the guardrail pass first built; a single repository-wide total; fixing all 272 warnings first **Why:** `--max-warnings 0` on the files you touch conflates adding a warning with editing a file that already had some, and the difference matters: removing one unused `export` keyword from `issues.service.ts` demanded that a 382-line service be split and a complexity of 31 be brought under 12 before the commit could land. A check that expensive on a one-word change is one people pass with `--no-verify`, and then it guards nothing. A single total would hide a file doubling while another improved. Fixing all 272 first would be a flag day, which is exactly what the guardrail pass set out to avoid. Failing on an unrecorded fall is what keeps the file honest: without it, slack accumulates and a warning can come back later unnoticed. Proven both ways — a function long enough to trip `max-lines-per-function` fails with `1 → 2`, and the same file untouched passes

### 328. Byte budgets are measured by `scripts/measure-page-js.mjs` — the scripts a page's own document references plus the chunks it preloads, gzipped — and not by Lighthouse. Lighthouse keeps the timings and the category scores

**Instead of:** Lighthouse's `resource-summary:script:size`; `@next/bundle-analyzer`; parsing the build manifest **Why:** The replacement method had to be chosen because Next.js 16 prints no byte column, and the obvious one does not hold still: `resource-summary` counts whatever the run fetched, and Next.js prefetches the routes whose links are on screen, so one unchanged build of the event page measured 344.8 KB over 18 scripts and then 432.0 KB over 27. A budget on a number that moves is worse than no budget, because the first red build is blamed on the tool. The analyzer is a report to read, not a gate to fail. Counting the document's own scripts and preloads is deterministic, needs no dependency, and draws the line where it belongs: a prefetch is the next page's weight

### 329. Doc 18's three Phase 6 levers were measured and two are rejected. `optimizePackageImports` for `@heroui/react` cost 8 KB; `sideEffects: false` on four workspace packages cost 12 KB by splitting the page from 18 chunks into 24; `next/dynamic` on `OptionField` saved 7.5 KB and stays. The event page is 311.3 KB against a 200 KB budget, and closing that gap needs a product decision, not configuration

**Instead of:** Landing all three because the plan named them; raising the budget again without saying so **Why:** Doc 18 estimated the three would reach 215 to 240 KB. Measured, two of them go the wrong way: tree-shaking hints change how a bundler groups modules, and more, smaller chunks compress worse and cost more per-chunk overhead than the shaking saves. The measurements are kept in doc 11 so the next session does not try them again. What remains is React DOM at 71.9 KB gzip and React Aria at about 97 KB on that page, so 200 KB means the event page not using HeroUI — against decision 041, and the owner's call rather than a refactor's

### 330. The four platform actions that change what somebody can do now email them, through an outbox notice written in the action's own transaction. Nothing is sent unless `SUPPORT_EMAIL` is set, and the skip is logged. An organisation's suspension and an event's takedown go to the owner and admins; disabling an account and resetting two-step verification go to that person alone

**Instead of:** Sending without an appeal address; a banner only, as today; telling the whole team **Why:** Doc 18's Phase 7 item 6 was blocked on the owner for a good reason: each of these emails tells somebody that something of theirs has stopped working, and one with nowhere to reply is worse than the banner in the dashboard, because it ends the conversation instead of starting it. Building it behind the setting means the code, the copy and the tests are done and the only thing missing is the address — rather than four emails still to write on the day a domain appears. Finance and the event-scoped roles are left out of the organisation notices because they cannot act on them; the person whose own account was disabled is the only one whose access changed, so nobody else is told. The notice shares the action's transaction, so an email can never claim something that did not happen, and restoring or reinstating sends nothing, because nothing stopped working

### 331. The bot check on the path to a purchase is Cloudflare Turnstile, in managed mode with `interaction-only`, and both halves are off until their keys exist: the storefront loads nothing and renders nothing without `TURNSTILE_SITE_KEY`, the API requires no token without `TURNSTILE_SECRET_KEY`, and the content security policy allows `challenges.cloudflare.com` only when the site key is set. A verify call that cannot reach Cloudflare lets the buyer through

**Instead of:** Shipping it on; a self-hosted proof of work such as Altcha; hCaptcha; leaving the item until a key arrived **Why:** Doc 18 named three reasons this waited, and tying everything to the keys answers all three: a deployment with no bot check does not carry the policy allowance for one, nothing extra reaches the buyer's path, and the night before an on-sale is not the first time the code runs. Failing open on a network error is deliberate: the check exists to make hoarding expensive, not to stand between a paying customer and a ticket when a third party is down, and the per-device and per-address limits (decision 308) still apply underneath. `interaction-only` means most buyers see nothing at all. Two implementations were tried and are recorded in the component because each looks right: `next/script`'s `onReady` fires when the tag has run rather than when the API is usable, leaving `window.turnstile` defined and no widget on the page; and `turnstile.ready()`, which Cloudflare documents for this, **throws** when the script was loaded with `async` — it is for code running before the script, not after

### 332. Integration tests build their request bodies from `apps/api/test/support/payloads.ts`: `eventPayload`, `ticketTypePayload` and `buyerPayload`, each typed as its contract schema's input type and each taking an override object. 702 lines of copied setup went with them

**Instead of:** Leaving the literals, a fixture file of finished objects, or making the schemas' nullable fields optional **Why:** The ticket-type body needs 22 fields because the schema makes a nullable field explicit rather than optional — right for the dashboard, which must not quietly forget one, and miserable for a test: 22 files carried the same 14 lines of `null` and a test about `maxPerOrder` had the other 21 fields in front of it. jscpd counted 131 of 229 clones in that one folder. Overrides rather than finished fixtures because a test's subject should be the only thing at its call site, and `z.input` rather than `z.infer` because a schema's defaults are optional on the way in. Typing them against the contracts is the part that pays later: a renamed field breaks the build in one place instead of becoming a 400 in 22 files nobody reads back to the schema. The rewrite computed each file's overrides by diffing its literal against the base, so it preserved behaviour by construction — 880 tests passed unchanged

### 333. A test that substitutes `EmailSender` takes it from `fakeEmails()` in `apps/api/test/support/emails.ts`, and a hand-assembled handler takes `NO_REGISTRY` and `orderPaidHandler()` from `support/handlers.ts`

**Instead of:** Leaving the fourteen stand-ins, or booting `WorkerAppModule` with the sender overridden so Nest assembles the handlers **Why:** `EmailSender` is a class with private fields, so no object literal satisfies it and the cast is unavoidable — but fourteen separate casts meant a method added to `EmailSender` would be a type error in no file at all, and the tests would keep passing against a sender the product no longer has. One cast is one place to break. Booting the worker is the better-looking answer and was rejected: its modules start queue consumers, and 52 other files share the database and the queue, which is the interference `support/database.ts` was written for. `worker-app.test.ts` already covers the gap hand-wiring leaves. `reset()` uses `mockClear` rather than `mockReset`, because the latter drops the implementation and then an awaited send resolves to `undefined`

### 334. Money becomes a decimal string for a download through `minorToDecimal` in the contracts, which divides the integer and pads the remainder. `(minor / 100).toFixed(2)` is gone from all four services

**Instead of:** Leaving it, `Intl.NumberFormat`, or a decimal library **Why:** The expression was written out six times and converted money to a float on the way to an accountant's spreadsheet — correct for the amounts this product sees, and doc 00's rule 1 exists so nobody has to work that out again. `Intl.NumberFormat` is for a person reading a page and brings a locale's grouping and currency symbol, which a CSV cell must not have. A decimal library is a dependency for one division. It takes `bigint` and `number` both, because a figure totalled in SQL arrives as one and a single order's total as the other, and it throws on a fraction of a penny rather than rounding it away, because that is a bug upstream

### 335. `apps/api/vitest.config.ts` maps `#core/*` to `src/core/*.ts` with a `resolve.alias`, and coverage floors sit on money, inventory, auth and tenancy only, at the integer floor of what was measured

**Instead of:** `ssr.resolve.conditions: ['source', …]`, a global threshold, per-file thresholds, or leaving coverage unmeasured **Why:** `resolve.conditions` was asking for the `source` condition in Vite's _client_ environment, which a `node` project never reads, so every suite ran `dist/core/**` and 26 files read 0% coverage while being exercised by every test. `ssr.resolve.conditions` is the documented fix and breaks 57 suites, because the condition reaches every dependency; the alias moves one specifier and nothing else, and the suites now need no build at all. The floors are floors and not targets: doc 11 says coverage is not a target, and a threshold on a module nobody has thought about is a number somebody raises to make a build pass. `perFile` is off, because one thin file with an uncovered branch should not stop a release. `core/authorization` is gated at 100 on purpose — a line of the deny-by-default policy layer that nothing exercises is a rule nobody has checked

### 336. The storefront's components are tested in Vitest browser mode, in a real Chromium, with msw for the network, and `pnpm test` runs them. A journey a buyer takes stays in Playwright; a state a buyer can reach comes here

**Instead of:** jsdom with Testing Library, more Playwright e2e, or leaving `apps/web` with no tooling of its own **Why:** Everything in the storefront is HeroUI, which is React Aria underneath, and React Aria decides what it does from what the browser reports — focus, pointer type, computed styles, `aria-activedescendant` as a list is walked. A test that passes against jsdom's approximation of those tells a buyer nothing. More e2e was the other option and it is the expensive one for a _case_ rather than a journey: a hold that runs out is fifteen real minutes and a refused promo code is another seeded event, where both are a prop or an msw handler here, and 22 of these run in three seconds. They are in `pnpm test` rather than a command of their own because a guardrail nobody runs decays, which is doc 18's whole premise; the cost is one `playwright install chromium` that `pnpm test:e2e` already asked for. The msw worker is served from `test/public` and not `public/`, because `next build` copies `public/` into the deployed site and a request interceptor is not something a ticket buyer should be able to fetch

### 337. `@typescript-eslint/naming-convention` is an error, not a ratchet, and every key and method of an object or type is exempt from it. `jsx-no-leaked-render` is rejected

**Instead of:** A ratchet at doc 18's expected 35, the rule without the exemptions, or adopting `jsx-no-leaked-render` as planned **Why:** Configured naively the rule flagged 594 things, nearly all of them React components being PascalCase. Narrowed to what is ours it flagged 50 — and every one of those 50 was a name from somewhere else: Prisma's `_sum` and `_count`, Turnstile's `expired-callback`, the kebab-case email template names Resend sees as tags, a `Record` keyed by a contract's enum. Exempting object and type members, and `UPPER_CASE` on a destructured environment parameter, leaves zero, which is what lets it be an error — stronger than the ratchet doc 18 expected, and what the rest of `CHECKED_STANDARDS` is. `jsx-no-leaked-render` went the other way: its bug class is `{count && <X/>}` rendering a literal zero, and the relaxed `strict-boolean-expressions` already on the ratchet catches that (proved on a three-line component), so its 326 extra warnings are all the `{name && <X/>}` case, which React renders as nothing. Adopting it meant either a 326-entry baseline or an auto-fix that makes 326 call sites wordier for no change in behaviour

### 338. The storefront's JavaScript budget is two numbers, not one: a shared baseline of 300 KB gzip measured on `/terms`, and each page's own weight on top of it, gated at 25 KB for the event page. The single 200 KB event-page budget is withdrawn

**Instead of:** Raising the one budget to ~320 KB, keeping 200 KB and staying permanently over it, or rewriting the event page without HeroUI **Why:** Thirteen of the event page's seventeen chunks are files every other page loads, so the total was never a measurement of the page. A route rendering one `<main>` and importing nothing measures 301.4 KB, and stripping the header, footer and `ThemeProvider` out of the shared layout made `/terms` **bigger** (300.3 KB), because fewer shared chunks means less deduplication — the third time a split has cost bytes here. So 200 KB was 100 KB below an empty Next.js 16 page and unreachable, and doc 11's stated remedy — the event page not using HeroUI — was aimed at the wrong thing: the page's own contribution is 18.1 KB and HeroUI sits in the baseline. Two numbers also gate the thing that can actually regress: a heavy dependency added to a buyer-facing page, which the old total would have hidden inside 300 KB of framework. Getting under the baseline means changing decision 003 or 041, not a page. `scripts/measure-page-js.mjs --shared-with` does the separation

### 339. The event's Orders list is the one table that reads from the query cache, and it keeps its first paint through `initialData` rather than `prefetchQuery` with a `HydrationBoundary`. Audience, the audit log, Finance and the platform console stay server components

**Instead of:** Accepting the lost first paint, building server-side hydration with `prefetchQuery`, or leaving every table on the server **Why:** It is the only table anybody watches while tickets sell, and the only one where a row arriving a beat sooner is worth anything; the others would give up a first paint for nobody. `HydrationBoundary` is the pattern doc 18 sized, and it exists to fetch _inside_ the query client on the server — but this page has already fetched, through `getApiClient()`, which forwards the reader's cookie and whose `API_URL` is an internal address in a real deployment. The generated query key carries `baseUrl`, so a prefetch through that client would key the rows where the browser never looks and the cache would be seeded under one name and read under another, silently. Passing the page the server already has as a prop means one fetch, one key, and the key is the browser's own. Everything that matters stays on the server: the organisation and the event, the role check, the list parameters and the first page of rows

### 340. `@mela/i18n` normalises a zero UTC offset to `GMT`, and the same six assertions are made twice — in Node by `format.spec.ts` and in Chromium by `apps/web/src/lib/zone-names.spec.ts`

**Instead of:** Formatting every date on the server and sending the string, leaving the zone name off, or trusting `Intl` to agree **Why:** `Intl.DateTimeFormat`'s short zone name comes from whichever ICU the runtime was built with, and Node's says `GMT` where Chromium's says `GMT+0` for `Europe/London` in winter. That is the only disagreement in six cases — `BST`, `CEST`, `GMT-5`, `GMT+5:30` and `UTC` all match — and it was enough to make React throw away every row of the Orders table it had just hydrated. The browser suite caught it, which is the second time it has caught something a reading would not have. Normalising in one place means any component may format a date in the event's timezone without a hydration risk, where sending formatted strings from the server would put presentation in the API contract. The assertions are duplicated because a spec can only see its own runtime: one file cannot prove two ICUs agree, and the pair fails if either upgrade moves a spelling

### 341. The press is two curves, not one: `--duration-instant` on `--ease-exit` going down, `--duration-base` on `--ease-overshoot` coming up, in the `press` utility, applied to every control that commits. Four more utilities carry the rest — `swap-slot` and `swap-label` are fixed stacks keyed on `data-show`, and `work-rail` is an indeterminate rail whose traverse is `--duration-slow * 4`

**Instead of:** Leaving HeroUI's press as it is; one curve for both directions; a fifth duration token for the rail; a determinate progress bar; `motion` or GSAP for the sequencing **Why:** HeroUI's `.button` ships `transform 250ms var(--ease-smooth)`, and `--ease-smooth` is plain `ease`. Doc 04 gives a press 70ms and says anything slower reads as lag, so every button in all three apps was answering a finger 3.5x slower than our own rule, on a curve that starts slowly — the worst shape a press can have. A `@utility` lands in Tailwind's `utilities` layer and `.button` in `components`, so the fix wins on layer order and needs no specificity fight. The stacks exist because swapping a 16px padlock (which carries HeroUI's `-mx-0.5`) for a 16px spinner (which that rule excludes) grew the icon slot by 4px and slid the label sideways at the exact moment a buyer commits. The rail is indeterminate because a card can take one second or eight and nothing in the browser knows which, so a bar that filled would be inventing a number; its traverse is a composition of the scale rather than a new token, which keeps the vocabulary at four durations and `motion.spec.ts` green. Each button gets only the part that is true of it: Pay and a free order's Get tickets are commits, Continue holds the tickets and leaves so its arrow goes out to the right, and `StartLink` is an `<a>` to the dashboard, so it has no pending state at all and only leans

### 342. Every primary and tertiary button in the storefront is a ticket: two notches bitten out of its sides, as a `mask` on a layer behind the button, declared in `apps/web/src/app/globals.css`. This supersedes the pending-only `stub-notch` and `stub-punch` utilities, which are removed

**Instead of:** Masking the button itself; background-coloured circles over the edges; an SVG border-image; putting it in `theme.css` for all three apps; applying it to every variant including ghost and outline **Why:** Doc 04's shape language is a notched stub — the hero field's crowd is drawn with it, the confirmation throws confetti made of it, `print-ticket` tears one off — and the place a visitor is actually being asked to buy a ticket is the one place it had never been used. A mask clips everything an element paints, the focus ring included, so masking the button would take the ring off every keyboard user's primary action; the colour moves to a layer behind, and the button keeps its own box and its own ring. Circles the colour of the page were the first attempt and are a lie that only holds on a solid background: on the marketing hero the field shows through the real cut-out, which is the proof the mask is right. It lives in the storefront's own stylesheet because the dashboard and the door app share `theme.css` and an admin table's Save button is not a ticket. Ghost and outline are small inline actions — Change tickets, Report a problem — and spending the shape on those would wear it out

### 343. The Pay button holds a field of ticket stubs on a 2D canvas: lying on its floor at rest, blown about by a moving pointer, turning as a tornado while the bank is being asked, and settling back down when a card is refused. The physics is a pure module with a spec of its own, and the loop stops asking for frames once the stubs are still

**Instead of:** three.js, reusing `ticket-fall`'s instanced renderer; a WebGL context of its own; a CSS-only treatment; a video or Lottie; no field at all **Why:** The storefront already owns a stub renderer, but it is three.js behind a subpath that decisions 316 and 318 deliberately kept off the event page and checkout, and loading 130 KB of it on the page where someone is about to pay — on top of an LCP that is already a known problem — would undo exactly the line those decisions drew. Thirty sprites in a 320x64 box is also not what an instanced SDF shader is for. Canvas 2D does it in one file with no dependency and no second WebGL context, drawing the same silhouette `stub-sdf.ts` describes. The tornado is the pending state because it is honest: nothing knows how long an issuer takes, so the field turns without ever claiming progress. Splitting the maths out is what let a spec find the bug that mattered — gravity was being re-applied to stubs already lying on the floor, leaving a permanent 0.06 bounce that would have kept thirty stubs asking for frames for as long as the checkout stayed open, which is the one promise doc 04 makes about the confirmation burst and this field now keeps too

### 344. The Pay button's field is a quasi-steady falling-plate model, not a particle toy: air is a velocity field and drag acts on motion relative to it; drag and lift depend on the plate's angle to the flow (`C_D` to 2 face-on, `C_L` peaking near 1.2 at 45°); a rotational circulation term drives the flutter; ambient turbulence is curl noise; and a separate term peels a stub off the floor. One call is one fixed 1/60s step

**Instead of:** Keeping the radial push with linear damping; tuning the old constants harder; a spring-to-target vortex; a physics library such as Matter.js or Rapier; a pre-baked sprite sheet or video of real paper **Why:** The first version looked wrong for reasons tuning could not reach. It pushed stubs away from the pointer, but a hand moving across a desk does not repel paper radially — it drags a pocket of air and the paper goes where the air goes, so the force had to come from relative wind rather than from a point. It damped linearly, which reads as syrup where a thin plate is dominated by quadratic drag. It ignored orientation entirely, and orientation is the whole character of paper: edge-on it slices, face-on it catches, and the lift that comes off a plate at an angle is why paper swoops instead of dropping. And its rotation was an invented term, where work on freely falling plates finds the circulation dominated by the plate's own angular velocity — put that back and a stub flutters and flips instead of holding one angle. The vortex became a rotating air field for the same reason: springing each stub to a place on a circle made them march in formation, while giving the air a rotation lets them find their own radius, lag and overshoot. Curl noise rather than plain noise because the curl of anything is divergence-free, so the stubs cannot collect in the gutters plain noise creates (Bridson, Hourihan and Nordenstam, 2007). The peel term is the one piece that is not ordinary aerodynamics: a stub lying flat is edge-on to a gust running over it and the model correctly gives it almost nothing, which is also true of paper on a desk, so the suction that lifts a leading edge until it catches is modelled separately. A library was rejected on weight for one 320x64 box and because none of them model a thin plate's orientation-dependent lift, which is the only thing that made this look like paper. The fixed step came with it: the model is written in units of one step, so a 120Hz display ran the whole field at double speed

### 345. The field is a shallow space seen in perspective, and the marketing pages' Start selling link carries it too. Each stub has a `depth`: its floor is further up the button, it is drawn smaller and dimmer, and the array is sorted back to front. The count comes from the button's width, the floor is slightly dished so a swept field recovers, and `.ticket-floor` paints the same two lines the physics rests them on

**Instead of:** A darker band at the bottom; one fixed stub count; letting the gust transport them freely; leaving the field to the Pay button alone; real 3D through WebGL **Why:** A dark strip is not depth: it reads as a shadow on a flat button, where the point is to look _into_ a shallow box with a floor. Perspective does it with three cheap things — distance decides where a stub rests, how big it is drawn, and how much light reaches it — and sorting the array once at creation gets the overlap right for nothing, because `depth` never changes. One fixed count made the 420px Pay button sparse and the 186px marketing link a solid mat, so it follows the width. The dish is the one unphysical part and it earns its place: a sustained gust herds everything into a wall, which is true of tickets on a tray and awful on a button somebody hovers a hundred times, so the floor returns them over a second or two and then lets them sleep. Three numbers were found by arithmetic rather than by eye, including the one that mattered: at a third of its final value the peel lift came to 0.41 against gravity's 0.42 and nothing ever left the floor, which looks like a taste problem and is not one

### 346. The floor inside a button is lit by a lamp — an oval pool of light thrown down onto a dark floor — rather than shaded by a horizontal gradient, and the stubs are lit by that same lamp, with contact shadows only where there is light to block. `LAMP` in `ticket-field.tsx` and the ellipse in `.ticket-floor` carry the same geometry

**Instead of:** The horizontal band it replaces; a vignette alone; lighting only the floor and leaving the stubs lit by distance; a baked image of a lit floor **Why:** A horizontal gradient can only say that the bottom of a button is darker. A circle of light on a floor, seen from in front, is an oval, and painting that is what makes the inside read as a space with something shining into it rather than as a slab with a shadow on it. Lighting the stubs from the same source is what stops them looking pasted into the scene: a ticket at the edge of the pool has to go dark, and its shadow has to disappear with the light that cast it, or the eye reads two different scenes at once. The first attempt was too timid to see at all — white at 20% over a saturated red barely moves it, and there was no dark for the light to sit in — which is worth recording because the fix was not a better colour but a darker floor to put the light against. The top of the button keeps the ordinary accent: making the whole button darker, tried earlier, took the storefront's primary call to action off the colour every other one uses

### 347. The product is renamed from TicketPulse to Mela, including the `@mela/*` package scope, the seeded accounts (`admin@mela.com`, password unchanged), the Compose project, database, storage buckets and every identifier

**Instead of:** Keeping the name; renaming the display name only and leaving `@ticketpulse/*` in the code **Why:** The name had to carry a two-sided marketplace across the UK and Nepal, not just UK ticketing, and "TicketPulse" names only the first of those. _Mela_ is the Sanskrit-rooted word for a gathering that is also a market, which is what the product is becoming. Renaming the display name alone would have left the old name in every import line, so it was done as one mechanical pass over all 657 tracked files — 1,574 occurrences, three rules: `TicketPulse`→`Mela`, `ticketpulse`→`mela`, which covers the `@ticketpulse/` scope. The Compose project name changing means Docker treats the stack as new and creates fresh volumes, so the old `ticketpulse_*` volumes are orphaned rather than destroyed and nothing had to be migrated

### 348. The mark is a canopy: two bays of a market stall, drawn in `currentColor`, with the valance overhanging the roof by four units each side

**Instead of:** A shirorekha wordmark, a garland, a gate, a field of ticket stubs, an M in a box **Why:** A mela is a market and a market is a row of stalls, so the canopy is the only candidate that is a picture of the thing being built rather than of a festival. Its bay tiles, which turns the mark into a system: two bays is the logo, N bays is the marketplace texture, one bay per category. The overhang is not decoration — drawn flush, the shape reads as two mountains, and five proportion studies showed the overhang is what makes it an awning, because an awning overhangs its frame and a mountain does not. The valance's eight bites are the product's own ticket notch from `stubPath()`, taken at half the band's depth exactly as the stub takes them at half the edge's

### 349. Marigold is a dark-surface colour and the accent stays red. `--brand-marigold` is `oklch(78% 0.167 72)`, its text is always `--brand-marigold-ink`, and it is never a fill on a light background

**Instead of:** Replacing the house red with marigold; dragging marigold dark enough to carry white **Why:** Measured, not argued. Marigold's problem is worse than white text: at `#f8a300` it is **1.89:1 against the light page**, below the 3:1 WCAG 1.4.11 asks of a control's own edge, so on white it does not read as a shape at all. There is no compromise available — at `#a96b00`, where white reaches 4.29, ink is 4.28 and _both_ fail; push past that dead band and you arrive at `AMBER` `#a36700`, already in the palette, which is a brown. On dark it is 9.86:1 and ink on it is 8.60:1, better than white on red's 4.67:1. Red is the only warm colour that carries white at 4.5:1, so keeping it meant `branding.ts`, the ten organiser colours and the duplicated email and Stripe hexes did not move at all. Vermilion and marigold is also the actual colour pair of a mela

### 350. The storefront's title template carries the site name: `template: '%s · Mela'`

**Instead of:** Leaving each page to append the name itself **Why:** `template: '%s'` is a no-op, which is why 13 pages hand-appended the site name — and did it with two different separators, `·` and `|`. One template means a page sets only its own title and the separator can never disagree. The `openGraph` and `twitter` titles do not pass through the template, so the event page keeps an explicit `shareTitle` or a shared card would read as a bare event name

### 351. The storefront emits an `Organization` and a `WebSite` on every page, tied by `@id`

**Instead of:** Leaving only the per-event `Event` data **Why:** `eventStructuredData` described each event but nothing described the publisher, so a crawler had no way to tell that every event on the site comes from one seller. The `WebSite` points at the `Organization` by `@id`; an event's own `organizer` stays the organiser, not us. The logo points at `public/icon-512.png` rather than the app icon, because Next fingerprints `icon.svg` into a hashed path and schema.org needs a URL that stays put. **Each block now carries an id** -- `site-ld`, `event-ld`, `faq-ld` -- because a page can hold more than one, so "the ld+json script" stopped being something you can point at. Two e2e tests had assumed exactly one and broke the moment the second appeared: one read the first block and got the site graph where it wanted the FAQ, the other hit a strict-mode violation. They were right to break, and they now select by id

### 352. Order codes are now `ME-XXXXXX`, not `TP-XXXXXX`, and the email templates' CSS prefix is `ml-`, not `tp-`

**Instead of:** Leaving both, since neither spells the old name out **Why:** The three-rule rename could not see these: `TP` is an abbreviation, not the string `ticketpulse`, and it was found only by reading an order code on a rendered marketing page. An order code is the most customer-facing string the product has — it is on every ticket, in every confirmation email, and people read it out at a gate — so leaving `TP-` would have shipped the old brand to buyers. `ME` was chosen over `ML` because both of its letters are in `order-code.ts`'s own `ALPHABET`, which deliberately excludes `I`, `L`, `O`, `0` and `1` as easily confused; a prefix using `L` would have contradicted the rule the rest of the code follows. Changing it is free now and would be a data migration after launch, since existing codes would keep the old prefix forever

### 353. `scripts/e2e.sh`'s leftover-worker guard reads the worker's parent command line, not only its own

**Instead of:** Dropping the guard; matching on the run's own pid file **Why:** The guard told `pnpm dev`'s worker from a leftover run's by looking for `--watch` in the worker's command line, but `node --watch` runs the script in a child process whose own argv has no `--watch`. So the dev stack always presented a worker that looked like a leftover and every run was refused — which defeats the separate ports, whose whole purpose is to let the owner keep testing during a run. A worker is now reported only when neither it nor its parent is under `--watch`. The bug was pre-existing and surfaced because this slice was the first to run the suite with `pnpm dev` up

### 354. A React Aria collection item rendered by a ternary carries a `key` on each arm, so React cannot reuse the instance and change its `id`

**Instead of:** Rendering both items and hiding one; giving the menu a `key` that changes with the event's state; selecting by index instead of id **Why:** `{x ? <DropdownItem id="restore"/> : <DropdownItem id="take-down"/>}` is two elements of the same type in the same position, so React reconciles them as one instance and updates its props -- including `id`. A collection node's id is fixed for its lifetime, so this threw `Cannot change the id of an item`, dropped the whole platform console into its error boundary, and made `platform.spec.ts` fail about a quarter of the time with no 4xx or 5xx anywhere, because the failure was entirely client-side. It was intermittent because it only throws while the previous render's node is still mounted. `x ? <Item/> : null` was never at risk, since null unmounts; the hazard is two elements of the same type in the two arms, and a repo-wide scan found only this one real instance. The fix is 14 runs green where the same command gave 2 failures in 8

### 355. The storefront's buttons are not tickets, and no button holds a field of stubs. The notch mask in `apps/web/src/app/globals.css`, the `TicketField` canvas and its physics module are deleted; `press`, `swap-slot`, `swap-label` and `work-rail` stay

**Instead of:** Keeping the notch and dropping only the canvas; keeping the field on Pay alone; making the shape opt-in per button **Why:** The owner looked at it and did not want it — on a product whose whole delivery model is that they test what is built, that is the deciding input, and decisions 342 to 346 were taste the owner had not yet seen. The split is kept honest: the flourishes go, and the part of the same work that fixed real defects stays, because `press` corrects a 250ms press this doc had already called lag and the stacks stop a button resizing under a finger at the moment of commitment. `globals.css` is back to a single `@import`, which is what it was before decision 342. The shape language is not weakened by this: it is still the hero field's crowd, the confirmation's burst, `print-ticket` and the logo's eight bites — it simply stopped being the button as well. `stub-sdf.ts` stays, because the logo's docstring and two scenes depend on it

### 356. An onward icon goes after the words, a naming icon before them, and a back icon is a leading left arrow

**Instead of:** Leaving each button as it was; putting every icon on the left; dropping the arrows **Why:** Three storefront buttons had an arrow at the front, and on a full-width button that reads as badly as it sounds: `→ Get tickets`, with the arrow pinned left and the words centred. Decision 341 had already said Continue "holds the tickets and leaves so its arrow goes out to the right", and the event page did that — the checkout's own Continue did the opposite, which makes this a bug against a recorded decision rather than a new opinion. `my-data`'s "Use a different address" went further and pointed a **right** arrow at a step backwards, where the checkout's "Change tickets" two screens away uses a left one. One rule settles all of them

### 357. `swap-slot` zeroes HeroUI's icon margin, and a `swap-label` wording may carry its own icon

**Instead of:** Nudging the icon up 4px at each call site; accepting the drop; dropping the fixed stacks **Why:** HeroUI puts `margin: 4px -2px` on an svg inside a button. Decision 341 worked around the `-2px`; the `4px` was never dealt with, and it put every slotted icon **4px below the label's centre** — a 24px margin box centred in the slot's 16px area overflows downwards. It is measured, not eyeballed: icon mid 738 against button mid 734 on the event page's Continue, now 0. The slot already fixes the geometry, which is the whole reason it exists, so zeroing the margin inside it is the fix at the right level. The second half is the gap: a stack is as wide as its widest wording, so an icon beside the _stack_ sits a variable distance from the _words_ — about 50px on `Get tickets` against `Getting your tickets…`. Letting a wording carry its own trailing icon puts the two together and keeps the stack's promise, since every wording stays mounted and the widest still fixes the width

### 358. The app icon stays marigold on all fifteen icons, though the interface is red

**Instead of:** Making the icon tile the house red; a red tile with a marigold mark; marigold only on the maskable icons **Why:** The owner asked why the favicon is yellow when everything in the app is red, was given the trade-off and chose to keep it. The split is the one decision 349 already drew: **marigold is the identity colour and red is the action colour**, and an app icon is identity rather than an action, so it is the one place marigold is supposed to lead. Decision 349's contrast finding does not argue against it either — that `#f8a300` is 1.89:1 against a light page rules it out as a _UI fill_, where the edge of a control has to read as a shape at 3:1; an icon tile carries its own `--brand-marigold-ink` at 8.60:1 and is never asked to be a control. The cost is accepted and worth naming: the browser tab does not match the colour of the product it opens, and a red tile would have been the more literal choice

### 359. Below `sm`, a `SideDrawer` is the whole screen, at the page's own `p-4` gutter. Phone navigation keeps HeroUI's 85vw

**Instead of:** Leaving HeroUI's `w-80 max-w-[85vw]`; full-bleed at every width; full-bleed including the nav **Why:** HeroUI's right-placed panel is `w-80 max-w-[85vw]`, which on a 375px phone is 318.75px, and inside its `p-6` that leaves **271px of content**. Measured in that space: the order drawer's four actions took three rows, a buyer's email broke after `@example.co`, the ticket drawer's 2x2 figures had 123px a cell, and the 57px of list still showing behind was too narrow to read or to aim at. Full-bleed with the page's own 16px gutter gives 343px, a quarter more, and a drawer on a phone is the only thing being looked at, so the strip of page behind bought nothing. The nav drawer is the exception on purpose: you are navigating _from_ a page, so seeing it is the point. The classes use `max-sm:`, not an unprefixed `w-full`, so they cannot collide with the `sm:` widths whatever order Tailwind emits them in

### 360. An overlay's header stops short of its close button, and that button's hit area grows where the pointer is coarse

**Instead of:** Leaving the overlap; moving the close button out of the header's line; making the button visually bigger **Why:** HeroUI positions `.drawer__close-trigger` over the dialog at `end-4 top-4` and gives the header no room for it, so a heading box ran the full width and a long title passed under the cross -- measured at 343px of heading against a button at 335..359. `pe-8` clears the 24px button at both paddings a dialog uses, `p-6` and the drawer's `p-4`. The button is also 24px square, under the 44px doc 04 asks of a touch target, and it is now the only way out of a full-screen sheet; an invisible `::after` at `inset: -10px` under `(pointer: coarse)` widens what a finger can hit without moving a pixel. It is scoped to drawer, modal, alert-dialog and sheet, which stand alone in a corner -- not to every `.close-button`, because a chip's would then overlap its neighbour's

### 361. Breadcrumbs truncate, the crumb between the section and the current page gives way first, and the navbar's search field opens out at `lg` rather than `md`

**Instead of:** Clipping the crumbs with `overflow-hidden`; dropping ancestors into a "..." menu; letting every crumb shrink equally **Why:** `.breadcrumbs__item` is `shrink-0` in HeroUI, and the navbar's crumb slot is a `min-w-0` block, so at tablet width the trail was 222px of content in a 206px box and painted **over** the live indicator and the search field beside it. Letting crumbs shrink and truncate fixes the overlap; which one gives way is the design. The first names the section and the last names the page you are on -- both short, both worth reading -- so the weights (`shrink-[9999]` for a middle crumb against `shrink` for the last) hand the loss to the event's name and only start on the last when the middle has nothing left. That alone left "Events > R... > Attendees", which is legible but mean, and the cause was the other half: the crumbs appear at `md` and so did a 256px search field. Moving the field's expansion to `lg` fits the whole trail at 768px with room to spare, and a tablet has no Cmd-K to advertise anyway

### 362. The storefront's event page clips with `overflow-clip`, not `overflow-hidden`

**Instead of:** Removing `scale-110` from the glow; `-inset-x-[5%]` instead; `overscroll-behavior` **Why:** The glow behind the top of an event page is `scale-110`, so it reaches 5% past each edge, and `overflow-hidden` clips an overflow **but still makes the box a scroll container**. Jumping to `#tickets`, or focusing a quantity button, scrolled that article 19px to the right and left it there: `scrollLeft: 19`, `scrollWidth: 394` against `clientWidth: 375`. On a phone that is the entire left gutter, so "TICKETS" lost its T and the sticky bar's price lost a digit -- on the one page every buyer lands on. `overflow: clip` clips without a scrollport, so nothing can scroll it, and it leaves the `fixed` basket bar and the `isolate` stacking the article already depends on exactly as they were. The glow keeps its bleed

### 363. A list toolbar's filters fill the row on a phone

**Instead of:** Leaving them at `min-w-40`; one filter per row; hiding filters behind a button **Why:** Each filter was `w-auto min-w-40` in a wrapping row under a full-width search field, so two 160px selects sat left with a ragged 23px of nothing beside them, and a third dropped to its own line at the same width. `grow basis-40` wraps on the same 160px but fills whatever line it lands on: two side by side from about 350px, each full width below that. From `sm` they are their own width again, so nothing changes on a desktop

### 364. A rate limit counts a _verified_ session, never the cookie as sent

**Instead of:** Resolving the session through Better Auth in the guard; tracking by address alone; reordering the global guards **Why:** `getTracker`'s return value _is_ the client's identity, so reading the raw `better-auth.session_token` let a caller mint a fresh bucket per request by varying it -- no session needed, because nothing checked one existed. That defeated every limit at once: promo-code guessing, order-code probing, checkout creation, the live stream. Address-only loses the reason the session tracker exists, because organisers' server-rendered reads all leave the Next server from one address. Resolving properly is the clean answer and is unavailable: `AuthGuard` runs _after_ the throttler (proven by test, not assumed -- the first attempt at this put every organiser in one bucket), and `AuthModule` is not global, so its service cannot be injected into `core` without inverting the module boundary. So `core/rate-limit/session-cookie.ts` verifies the cookie's own HMAC against `BETTER_AUTH_SECRET`: zero I/O, forging needs the secret, and it fails closed to the address. It is the one place that depends on Better Auth's cookie format rather than its API, and `rate-limit-tracker.test.ts` holds both halves so a release that changes the format fails loudly instead of degrading quietly

### 365. `domain-events` runs ten jobs at once; every sweep stays at one

**Instead of:** Leaving BullMQ's default of 1; a queue-wide rate limiter; a separate queue per consumer **Why:** BullMQ defaults to concurrency **1**, so the queue a buyer waits on -- ticket issuing and the confirmation email are consumers of it -- was strictly serial. The relay offers up to 100 jobs every 5 seconds, 20 a second; a job is a write and usually an email at 150-300ms, so one at a time drains 3 to 7 a second and the queue grows for as long as an on-sale lasts. Ten drains 33 to 66. Safe at that width because delivery is already at least once, every consumer is idempotent, and the two handlers needing a tenant open their own `cls.run()` scope. A limiter would be the wrong tool: most jobs are email, but ticket issuing shares the queue and a buyer should not queue behind a mailing, and Resend answering 429 is already a retry with backoff. The periodic sweeps keep the default deliberately -- a sweep must not overlap itself

### 366. Failed jobs are kept for a week and a ceiling, not for ever

**Instead of:** `removeOnFail: false`, as it was; deleting on failure **Why:** Keeping every failure reads as the safe choice, but Redis runs `noeviction`, so an unbounded failed set does not degrade -- it fills the instance and takes the queue down with it. One permanently-broken handler writes five records per occurrence and a job that fails hourly never stops. `{ age: 7 days, count: 10_000 }` keeps the diagnosis and loses the outage, and `ReportingWorkerHost` has already reported the last attempt to Sentry by then, so nothing depends on the record itself

### 367. Production refuses to boot with its own controls switched off

**Instead of:** Trusting the defaults; a warning in the log **Why:** `RATE_LIMITS` and `TWO_FACTOR_REQUIRED` both default to `on`, so forgetting them is safe -- but `.env.example` ships both `off` for local work, and a deployment made by copying that file would have run with no sign-in limits and no two-step verification for owners, admins and finance. Nothing about a running API would have looked wrong, which is exactly why a warning is not enough. Two `.refine`s beside the `RESEND_API_KEY` one, and `payouts.test.ts` proves each

### 368. An organiser's order and ticket reads go through the tenant client, never an `organizationId` comparison

**Instead of:** Comparing the organisation after reading; a policy check on the route **Why:** Comparing `organizationId` afterwards is the organisation half of the check and leaves out the event half, and an event manager is scoped to their assigned events (doc 03). None of `tickets.pdf`, the attendee edit or the attendee resend carries an `:eventId`, so `PolicyGuard` never got to look -- a manager assigned to one event could pull a PDF of **working signed QR credentials** for another, rewrite that attendee's address and mail the live ticket to it. `Order` and `IssuedTicket` are both event-scoped, so the tenant client answers nothing, which reads as a missing order. The read moved to `OrdersRepository.findForOrganizer` so it stays in the module that owns the table (`module-tables.spec.ts` asked for that)

### 369. A refund selection may not name the same ticket or item twice

**Instead of:** De-duplicating silently; checking only in the contract **Why:** `ticketIds.map(...)` resolved a duplicate twice, so `valueOfTickets` counted it twice: one £90 pass quoted at £186.50 while settlement voided the single ticket, and the order's refunded total moved by the inflated figure. Duplicate `items` entries each passed `quantity <= left` separately and summed past it, then violated the check constraint and 500'd the transaction. Refused in **both** the shared schema and the domain, because what follows turns a list into an amount and money is not somewhere to trust one boundary. Silent de-duplication would have hidden a caller's bug in a refund

### 370. Logs carry a request's path, never its query string and never an address

**Instead of:** Redacting `q` by name; leaving it and relying on log retention **Why:** pino-http's default serializer logs `url` whole plus `remoteAddress`, and the organiser search boxes put PII in the query: `/orders?q=ada@example.com` wrote a buyer's address into every log line for that request, as did `/audience`, `/attendees`, `/members` and check-in search. Redacting `q` by name would miss the next parameter somebody adds. An IP is personal data under UK GDPR too, so doc 11's rule rules it out as well, and a request is followed by its id instead

### 371. A declined 3-D Secure return goes back to the payment form; a slow one keeps waiting

**Instead of:** Treating the confirmation timeout as a failure; retrieving the PaymentIntent with Stripe.js **Why:** `hasPaid` read the _presence_ of `redirect_status`, which is `succeeded`, `pending` **or `failed`**. A declined buyer therefore entered the confirmation poll, which waits for the checkout to leave `OPEN` -- and a declined payment never does. After thirty seconds the page told them their tickets would be emailed, which was untrue; the parameter stayed in the address so a reload went straight back in; and nothing led to the form again, so the hold simply ran out. Only `succeeded` and `pending` wait now. The timeout copy is deliberately **left alone**: it is right for the case it was written for, a slow bank or a late webhook on a payment that did go through, and guessing "declined" there is how somebody gets charged twice

### 372. Three periodic sweeps get a partial index each

**Instead of:** A composite index per table; leaving them, since the tables are small today **Why:** `deleteClosed`, `organizationsWithOpenPayments` and the outbox retention delete each had **no index that could serve them** -- `checkout`'s three indexes lead with `device_key`, `client_address` or `organization_id`, and `outbox_relay_idx` is partial on `published_at IS NULL`, the exact complement of the retention query. So each ran a sequential scan of a table that only ever grows, on a timer. The predicates are fixed in code, so a partial index matches exactly and stays small, as `hold_sweep_idx` already does. `organizationsWithOpenPayments` also became a `groupBy`: Prisma's `distinct` is not always pushed into SQL, and reducing in the client meant reading the whole backlog to produce a short list

### 373. The display font ships weight only

*Superseded by 423.* **Instead of:** `preload: false` on it; a self-hosted subset **Why:** `axes: ['wdth']` asked Google for a width axis that nothing uses -- no `font-stretch`, no `font-variation-settings`, no width utility anywhere in the repository -- so every byte of it was downloaded and ignored. `next/font` includes just `wght` by default precisely to keep the file small. It matters because the storefront's two fonts are 114 KB of the requests racing the event page's cover image, and that image is the LCP element at 5 KB: it waits for bandwidth, not for bytes of its own. Dropping the preload was the alternative and costs a visible swap on every heading, which this does not

### 374. Recharts loads when a chart is on screen

**Instead of:** Leaving the static import; charting with SVG by hand **Why:** It is the heaviest dependency in the dashboard and was a static import in the first load of `/`, `/finance`, an event's page and the platform console -- one of which is where every organiser lands after signing in. `ssr: false` costs nothing that was not already true: Recharts measures its container in the browser, so the component always rendered a skeleton on the server and swapped in on mount, and that same skeleton is now the loading state. The metric configuration moved to a module neither half has to import Recharts to read

### 375. Back steps through filters, sort and paging, but not through typing

**Instead of:** `push` for everything; `replace` for everything, as it was **Why:** Doc 04 promises a list view that can be shared _and_ a working back button, and `ListScope` used `replace` for all of it. `push` on the debounced search field leaves one history entry per pause in a word, so Back would walk the letters rather than leave the search. So the search field replaces and every discrete change -- filter, Clear filters, sort, page, page size, chart range -- pushes. The cost: the first keystroke's `replace` overwrites the unsearched list, so Back from results leaves the page rather than returning to it unsearched. This changes behaviour on every dashboard list

### 376. The door app's screens use the theme's measured colour pairs

**Instead of:** Keeping the Tailwind swatches; raising only the one that failed **Why:** `bg-amber-600` with `text-white` on the "Already used" screen measured **3.19:1** -- the `text-xl` holder name, the `text-lg` "Let in ... by ..." and the `text-base` prompt all need 4.5 and all failed, on a duplicate-scan screen read in daylight at a gate. The `--success`/`--warning`/`--danger` pairs in `theme.css` are measured (10.0, 11.2 and 6.3 in the door's always-dark theme), so the fix is to stop bypassing them. `green-700` and `red-700` did pass, and went too, because a hard-coded swatch beside a token is the thing that drifts

### 377. A full-screen scan result holds focus with native `inert`

**Instead of:** React Aria's `FocusScope`; `aria-hidden` on the rest **Why:** The result is `fixed inset-0` but the tab bar and the camera beneath it stayed focusable and in the accessibility tree. `FocusScope` is the usual answer and would mean adding `react-aria-components` to `apps/door`, which depends on neither it nor a HeroUI re-export of it; `inert` is typed in React 19's own types, removes the subtree from focus _and_ from the tree, and needs nothing new. The cost is a fragment around the return so the overlay is a sibling of the inert `<main>`

### 378. Drag handles are 32px, matching the buttons beside them

**Instead of:** 44px per doc 04; the coarse-pointer `::after` of decision 360 **Why:** A bare 16px grip fails WCAG 2.5.8's 24px floor and was the only drag activator on touch for a board column. 32px is exactly the `size="sm"` menu and Add buttons next to it, so the card row's existing `-my-1.5` absorbs it and the column header's `h-12` does not move. Doc 04's 44px would need the neighbouring HeroUI buttons raised too, which is a design change rather than a fix, and decision 360's invisible `::after` would reach 44px by overlapping the adjacent menu button by 6px and stealing part of its target. Doc 04 and these controls still disagree, which doc 16 records

### 379. Success is announced through one shared `Announce`, as failure is through `Problem`

**Instead of:** `aria-live` per site; a toast for everything **Why:** `Problem` gave failures `role="alert"` and the success half had nothing: a promo code applied, a data download finished and a Find-my-tickets step changed with no announcement, and the dashboard's "1-20 of 97" was not a live region. One `sr-only` polite region in `packages/ui` keeps the contract in one place -- including that it must be rendered empty while there is nothing to say, because a region that arrives already holding its words is not announced

### 380. `apps/api/build.sh` is POSIX `sh`, and `@mela/config`'s ESLint plugins are devDependencies

**Instead of:** `apk add bash` in the image; leaving the manifest as it was **Why:** **The API image could not be built at all**, and had not been since `build.sh` arrived (decision 314): the script is `bash build.sh` and `infra/docker/api.Dockerfile` builds on `node:alpine`, which ships BusyBox and no bash, so it died with `sh: bash: not found`. CI's `image` job would have failed on the very first push, with no deployable API behind it. Installing bash would fix it; the script needed nothing bash gives — `[[ ]]` became `[ ]` and `pipefail` went, because there is no pipe in it. Separately, `turbo prune` keeps `@mela/config` in the image because the API lists it to lint with, so that package's own `dependencies` were installed into a production container; moving its plugins to devDependencies took 40 MB off and is right for a package that is `private`, never published, and only ever used by a workspace that installed its devDependencies anyway. Proven by building the image and running it: `sharp` works (libvips 8.18.7), all four entry points are present, the Prisma CLI is where `runbooks/first-deployment.md` expects it, and booting with no configuration fails fast naming every missing variable

### 381. CI's parallelism is set per environment, and a task generates what it judges

**Instead of:** Lowering `turbo.json`'s concurrency for everyone; adding retries to the browser suite; `apk add bash` **Why:** Five faults, all of which only a checkout that has never been built can show, and none of them a product defect. **The browser jobs had no `.env`**, so the seed refused with "The seed only runs in development, not undefined" -- its local-only guard working correctly against a fresh checkout, which `.env.e2e` layers over rather than replaces. **The checks job was OOM-killed, not failing**: `turbo.json` runs 20 tasks at once, which suits this machine and not a private repository's 2 cores and 7 GB, and the log said "Force killed Turborepo tasks" then "Killed" with 39 of 49 tasks done and no error reported. Turborepo's own guidance is turbo.json for the default and a system environment variable for a per-environment override, so `TURBO_CONCURRENCY` caps the runner and the repository keeps its 20. `E2E_WORKERS` was capped to 1 by the same reasoning and then **put back**: the browser failure it was aimed at happened again with a single worker, which disproved it (decision 382). **`api-client` and `db`'s `turbo.json` replaced the root tasks rather than extending them**, so `build`, `lint`, `typecheck` and `test` silently lost `^build` and stopped waiting for `@mela/contracts` — invisible here because its `dist` was always lying around. **`lint` judged `as Route` against route types it never generated**: `next typegen` lives in the `typecheck` script, so on a runner `Route` degraded and eight necessary assertions read as unnecessary; each app's `lint` generates them itself now, which is correct however it is invoked rather than correct only in an order nothing enforced. **And the browser jobs uploaded nothing**, because both configs use `reporter: 'list'` and the artifact step named `playwright-report`, which is never written — so the first browser failure in CI came with no trace, which is the one thing that step is for. Retries were rejected: a flake that is retried away is a race nobody reads, and `my-data.spec.ts` and `tickets.spec.ts` were both real races found by looking

### 382. A browser test follows a link through `followLink`, which presses again if the page did not move

**Instead of:** Retrying the whole test; a stronger hydration mark to wait on; reading the `href` and navigating instead **Why:** `platform.spec.ts`'s "won't let you change your own access" failed on CI's shard 2 three times while that shard passed locally 71 of 71, and capping `E2E_WORKERS` at 1 did not change it. The uploaded trace settled it: Playwright logged "click action done ... navigations have finished", the URL never left `/platform/users`, no RSC request for the person page followed, and the DOM did not change again for the whole 10 seconds. **The click was lost, not slow.** A link inside a client component is a real `<a href>` in the server's HTML long before `next/link` has mounted and claimed it; React's delegated listener at the root suppresses the browser's own navigation, and the Link handler that should have taken its place does not exist yet, so nothing moves and nothing retries. The trace times the window exactly: `data-hydrated` set at 0.98s, the click at 1.32s, and that row's own Link first prefetching -- so first mounting -- at 1.91s. `data-hydrated` cannot close it, because `HydrationMarker` sits in the root layout and reports the shell; that is now written on the marker and on the test helper that waits for it, since believing otherwise is what left this one click unguarded. Reproduced locally at 20x CPU throttling, where a bare click leaves the URL unchanged for three seconds and `followLink` arrives -- so the fix was measured, not guessed. One named helper carries it because `openEventMenu` and `chooseFilter` were already retrying this same race and `openHarbour` was avoiding it by reading the `href`, which it no longer needs to; `openEvent`, used by nine specs, goes through it too. Retrying the whole test stays rejected for decision 381's reason: this waits on the one thing that was racing, and says which

### 383. The history was rewritten with `git filter-repo`, keeping all 222 commits

**Instead of:** Squashing the history into one commit; leaving it and never going public; a new repository **Why:** The working tree had stopped naming the design partner and had dropped `docs/15-portfolio-career-plan.md` (decision 021), but **both were still in the history**, so making the repository public would have published them however clean `main` looked. Squashing would have removed them too, and thrown away the 222-commit record of how this was built, which is part of what the repository is for. `filter-repo` removes the file from every commit and replaces the name with `[design partner redacted]`, which says what happened instead of pretending the sentence was always that way. Bounded first: the name was in exactly one file across all history, `docs/01-product-vision.md`, and in no commit message, so nothing else needed touching. Proven after the fact from a **fresh clone of the remote**, not from local state: 222 commits, the file absent from every commit, the name in no blob of any commit, and `HEAD`'s tree hash byte-identical to the tree before the rewrite -- so the rewrite changed history and nothing else. A full `git bundle` of the old history was taken first and verified as complete. A dead branch, `claude/ui-ux-custom-branding-dc1c70`, was deleted beforehand: it held no commits of its own and a mirror push would have published it. **And GitHub was made to forget**, because a force push does not do that by itself: the old objects stay reachable by their SHAs until it garbage-collects, and asking Support is slow and uncertain, so the repository was deleted and recreated instead. That cost nothing here -- no issues, pull requests, stars, secrets, variables or environments to lose, all checked first, and the same URL afterwards. Proven rather than assumed: the pre-rewrite head and the original first commit both 404 on the API while the rewritten head resolves. Private, `main`, the description and the AGPL licence all came back, and CI ran green on it

### 384. A browser-test-style trap in the release gate: the integration harness names the database, so the gate's proof ran against a container

**Instead of:** Honouring `DATABASE_URL` itself; a second vitest project for remote runs **Why:** `runbooks/first-deployment.md`'s first and most important proof passed `DATABASE_URL=<neon pooled>` to `transactions.test.ts`, and `test/support/env.ts` then did `Object.assign(process.env, { DATABASE_URL: inject('databaseUrl') })` -- **overwriting it with the testcontainer it had just started**. The command would have gone green without touching Neon, which is the worst kind of gate: one that cannot fail. It stands in front of every sale, because interactive transactions, repeated parallel queries and advisory locks behind a transaction-mode pooler are what inventory and money depend on. The fix is `TARGET_DATABASE_URL`, deliberately a different name: `DATABASE_URL` is in every `.env` on every machine, so honouring that one would let a stray value point the whole suite at a real database, while this has to be typed by someone who means it. **Then run for real, and proven from the database rather than the test's exit code:** Neon `billowing-sky-39347654`, **PostgreSQL 18.6**, `aws-eu-west-2`, 42 migrations applied, 46 tables, 5 of 5 tests passing, and the advisory-lock test's row reading `25` -- 25 parallel writers serialised on Neon's pooled endpoint. The three rows it wrote were deleted afterwards, by their 2030 expiry, because a proof should not leave test data in a production table. This answers doc 16's two Neon questions, which are now out of it. One more trap on the way: Neon's roles list leads with `authenticator`, `anonymous` and `authenticated`, which Neon Auth created and nothing here uses; the owner is `meladb_owner`, and taking the first role would have run every migration as a role with no privileges

### 385. Redis on Railway is a plain image service with an explicit start command, not a template

**Instead of:** Railway's Redis template; `serviceCreate` and trusting the defaults **Why:** BullMQ needs two things that a template decides for you behind the scenes: `maxmemory-policy noeviction`, because an evicted key is a lost job rather than a cold cache, and persistence, because a restart without it drops every queued ticket email. So the service is `redis:8.10-alpine` with `sh -c 'redis-server --maxmemory-policy noeviction --appendonly yes --dir /data --requirepass "$REDIS_PASSWORD"'`, a volume on `/data`, `sleepApplication` false and `restartPolicyType: ALWAYS` — every one of those choices written down here rather than inherited from a template nobody can read later. **The trap, and it nearly shipped:** `serviceInstanceUpdate` sets configuration without redeploying, so the running container was still the one from `serviceCreate`. Its own startup log said `WARNING: Redis does not require authentication` — no password, no AOF, defaults throughout, while the API believed it was configured. `serviceInstanceRedeploy` applied it, and the new log proves it: the no-auth warning is gone and it creates `appendonly.aof` files on start. **Configuration set is not configuration applied, and the startup log is the only thing that knows which.** Also worth the next session's time: a Railway **workspace** token cannot answer `query { me }` or any `github*` query, because neither is workspace-scoped. That makes the CLI's `whoami` and `list` both report `Unauthorized` on a perfectly good token, and it is why the API is driven here through GraphQL directly. And **infer nothing from an accepted write on this platform**: `serviceCreate` takes a GitHub repo name without checking access, so creating a service from a repository Railway cannot reach succeeds, and only `serviceInstanceDeploy` ever tests it. That is the same shape as the configuration-without-redeploy above, and as a GraphQL 200 carrying "Not Authorized"

### 386. Production refuses to boot sending from a reserved domain

**Instead of:** Validating `EMAIL_FROM` as an email address; checking the domain is verified at Resend; leaving it, since it has a default **Why:** `EMAIL_FROM` defaults to `hello@mela.local`, and **the default is the fault**. `RATE_LIMITS` and `TWO_FACTOR_REQUIRED` also default, but to the strict side, so forgetting them is safe; forgetting this one meant the API booted, answered `/health/ready`, and then failed at Resend on every ticket, confirmation and refund email — the failure as far from its cause as it gets, and decision 302 already refuses to boot without `RESEND_API_KEY` for exactly this reason. Found while reading the env schema against a real deployment's variables rather than from a test. `.local`, `.localhost`, `.test` and `.invalid` are reserved by RFC 2606 and RFC 6762 and can never carry mail, so the rule names a certainty; whether a real domain is _verified_ belongs to Resend, and guessing at deliverability would refuse valid addresses. Validating the format was rejected too: Resend accepts `Name <addr>`, and tightening that was not the bug. Proven by removing the guard and watching the four cases fail, because a test that cannot fail is the thing this session keeps finding

### 387. Railway's pre-deploy command is argv, not a shell line

**Instead of:** `sh -c` as the command; dropping the pre-deploy migration; a `railway.json` in the repository **Why:** The runbook's `cd /repo/packages/db && node_modules/.bin/prisma migrate deploy` failed **every** api deployment in the pre-deploy step and produced **no logs whatsoever**, which is the hardest kind of failure to read: the build succeeded, the image was pushed, and then nothing. The command itself was never wrong — run inside the built image against Neon it connects, finds 42 migrations and exits 0, which ruled out the binary's path, the pruned devDependencies and the TypeScript config in one go. What settled it was replacing the whole command with a bare `echo`: the deployment reached `DEPLOYING`, so the mechanism worked and the shell did not. Railway splits the string into arguments and execs it, so `cd` is not a program and `&&` is not an operator. `sh -c` was the obvious alternative and Railway **rejects it as invalid input**, which is why the fix is prisma's own `--config` flag instead of a change of directory. Keep the shape in mind rather than the incident: this platform takes writes it does not validate and runs strings it does not interpret, so nothing here is confirmed until something observable changes

### 388. The domain is `melatickets.com`, with `melatickets.co.uk` beside it, at Cloudflare Registrar

**Instead of:** `mela.tickets`; `mela.show`; a coined name with a free `.com`; waiting for trademark clearance before buying anything **Why:** Doc 16 had asked which domain is Mela's since before there was a deployment, and `SUPPORT_EMAIL`, Resend and the legal pages all waited on the answer. **Every short `mela.*` is registered to somebody else** — checked at the registries over RDAP rather than at a reseller, because a reseller's "available" is a sales page: `mela.co.uk`, `mela.uk`, `mela.io`, `mela.co`, `mela.fm`, `mela.live`, `mela.events`, `mela.app` and `mela.studio` all resolve to somebody, and `getmela.com`, `joinmela.com`, `hellomela.com` and `usemela.com` are taken too. `melatickets.com` answers 404 at Verisign's RDAP and `melatickets.co.uk` 404 at Nominet's, which is the authoritative answer rather than a guess. **`mela.tickets` is free and the perfect fit, and was rejected on price:** the registry prices `.tickets` as a premium TLD at roughly $310 the first year and $350 to $760 every year after, forever, which is not a commitment to make before a single ticket has been sold. `mela.show` was the real alternative — short, on-theme, and non-`.com` is normal in this market, as doc 16 itself notes of `dice.fm`, `lu.ma` and `shotgun.live`. `.com` won because the storefront is where a stranger types their card details, and doc 00 is UK-first, so the `.co.uk` beside it is cheap insurance in the home market rather than a second site. Cloudflare Registrar because it sells at cost with no renewal markup, includes WHOIS privacy, and R2 and the DNS are there already, so the registrar, the zone, the mail forwarding and the buckets end up in one account. **Buying before trademark clearance is deliberate and bounded:** a registration is about £10 a year and is not use of the name in public, so it holds the name while doc 16's solicitor question is answered, and costs £10 if the answer is no. Nothing in the code needed the name, because the hostname layout is environment variables — **but three defaults did name `mela.co.uk`, a domain somebody else owns**: the privacy page's "Email `privacy@mela.co.uk` about anything on this page", the contact address on the legal pages, and `PROBLEM_TYPE_BASE`, which put `https://mela.co.uk/errors/...` in the `type` of **every** RFC 9457 error response the API has ever sent. All three now name `melatickets.com`. The `/v1` proxy stays rather than being replaced now that a parent domain exists: it works, `pnpm test:e2e` proves it, and `crossSubDomainCookies` would be a code change whose only gain is one sign-in covering `app.` and `door.` (doc 20). **In the event only the `.com` was registered**, on 9 November 2026: the owner's call was to buy the `.co.uk` at launch rather than hold it through the trademark question, which is the same bet in the other direction and costs nothing while the repository is private

### 389. A production build is refused when a setting it bakes in is missing

**Instead of:** Checking at runtime; a zod schema per app, like the API's; leaving it, since the host's settings are visible in its dashboard **Why:** A value read at build time does not fail when it is absent — **it ships**. The app builds, deploys, answers 200, and is quietly wrong. That happened **twice in one afternoon** on the same deployment: `DASHBOARD_URL` was correct in Vercel's settings and absent from the build, so "Start selling, free" sent organisers to the old `*.vercel.app` dashboard for hours; and `/privacy` published `privacy@mela.co.uk`, a contact address on a domain somebody else owns, from a build older than the fix. Neither produced an error anywhere. The dashboard has the same shape of failure already written down, where `STORAGE_PUBLIC_URL` missing from `img-src` leaves every cover blocked while the storefront shows the same image perfectly. **A runtime check cannot help**, because the value is inlined at build time and by the time anything runs there is nothing left to check; the API's zod schema is the right tool for a server that boots, and a Next build is not that. So the check runs where the value is read, in `next.config.ts`, and **only for a production build** — `next dev` stays forgiving because a missing value there is visible in seconds, not in a month. Each app owns its own list, because what is fatal differs: the door app needs only `API_URL`. Same reasoning as decision 386, which refuses to boot on a reserved `EMAIL_FROM` rather than failing later at Resend: when the failure cannot be seen from the thing that failed, refuse where it is still obvious. **Proven in both directions**, because a guard that cannot fire is the thing this repository keeps finding: blanking `DASHBOARD_URL` refuses the build naming the setting and what it would have broken, and a normal build still passes 31 static pages. CI is untouched — it copies `.env.example`, which defines all four. One trap found by running the proof rather than reasoning about it: the helper first lived in `apps/web/src/lib/` and could not be imported at all, because Next compiles the config to `next.config.compiled.js` at the app root where a relative `./src/...` path does not resolve. It lives in `@mela/ui/required-build-env` instead, which is the pattern `content-security-policy` already set

### 390. Every build-time setting is declared in `turbo.json`, because strict env mode strips what is not

**Instead of:** Turning strict env mode off; declaring `*`; scoping decision 389's guard so it never runs during `typegen` **Why:** Turbo runs each task with only the variables that task's `env` list names. `build` named six and **`typecheck` named none**, and both gaps cost real time. **`LEGAL_CONTACT_EMAIL` and `LEGAL_PRIVACY_EMAIL` were in neither list**, so they were stripped from _every_ build however often they were set on the host — which is why `melatickets.com/privacy` kept publishing `privacy@mela.co.uk`, a contact address on a domain somebody else owns, and why setting it correctly in Vercel changed nothing at all. Two wrong diagnoses came before the right one: a stale build, then `turbo-ignore` cancelling. Both were real and neither was this. Separately, `next typegen` runs inside `typecheck` and loads `next.config.ts`, so decision 389's guard refused a Vercel build reporting all four settings missing on a deployment that had every one of them — alarming, and correct: the task really could not see them. The fix is one list of fifteen on both tasks, **found by grepping `process.env` across the three apps rather than from memory**, which also caught `STORAGE_ENDPOINT`, whose absence `runbooks/first-deployment.md` already describes as failing every image upload with nothing in the log but a CSP line in the browser console. Turning strict mode off was rejected because turbo hashes a task's declared env to decide a cache hit: an undeclared variable means a build with the wrong value can be _served from cache_, which is this bug with a longer life. Declaring `*` is the same hole. Scoping the guard around `typegen` was rejected because it treats the alarm as the fault — and the guard is not what found this anyway: turbo had been warning about the undeclared variables in every build log, under a hundred lines of lint output nobody read until a build failed

### 391. HeroUI's typography and chip presets are corrected in `theme.css`, not at each call site

**Instead of:** Passing `align="center"` and `whitespace-nowrap` at every call site; a wrapper component around `Paragraph` and `Chip` **Why:** Four UI faults the owner found, three of them one fault wearing different clothes: **a preset that sets on the element what the page should be allowed to set around it.** `Paragraph`, `Heading` and `Label` all default to `align="start"`, and that default writes `text-align: start` on the element itself, so a class beats inheritance and **a centred container never reached its own text** — `EmptyState` centred its box, its icon and its action and left-aligned the sentence between them, and so did every panel built the same way. `align` is passed nowhere in this repository, so the class only ever appears as a default nobody asked for, and making that default `inherit` is a correction rather than a behaviour change; `center`, `end` and `justify` are untouched. The `.chip` preset leaves `white-space: normal`, so under width pressure "On sale" broke into "On" over "sale" while `rounded-2xl` kept the radius — a pill turned into a tall blob, measured going 20px to 40px in a squeezed cell and back to 20px under `nowrap`. The checkout hold timer is the same shape in its own component: at 320px the under-two-minutes warning made a three-line, 64px `rounded-full` pill of ragged left-aligned text, now centred and balanced. Fixing these at the call sites was rejected on arithmetic — fourteen sites for the alignment alone, every one of them a place the next person must remember — and a wrapper component was rejected because it leaves the raw HeroUI component importable and correct-looking. The fourth was ours, not the preset's: the collapsed sidebar's switcher put its thumbnail **7.5px left of every nav icon**, because `autocomplete__value` is `flex: 1 1 0%` and fills the trigger, so the trigger's own `justify-center` never reached the thumbnail inside it. Measured, not eyeballed: 20 against 27.5, and 27.5 for both afterwards

### 392. Touch targets are widened where the pointer is coarse, not everywhere

**Instead of:** Widening them for every pointer; leaving them, since WCAG's spacing exception covers them **Why:** Doc 04 asks 44px of a touch target and the storefront's header and footer links were 18px — on the one part of the page a buyer reaches for when something has gone wrong, across every storefront page. WCAG 2.5.8's spacing exception arguably covers them at 8px apart, which is exactly why this needed a decision rather than a reflex: the standard's floor and a thumb's are different numbers, and doc 04 already chose the thumb's. The footer's growth is scoped to `pointer-coarse`, so a phone gets a real target and the footer keeps the density the owner approved under a mouse — proven in both directions, 44px with touch emulation and an unchanged 18px without. The header is unconditional because its row is already 56px, so the taller box moves no text and costs no layout

### 393. A long address breaks at its own joints, through one `Breakable`, not at `break-all`'s mercy

**Instead of:** A card layout below `sm`; truncating with an ellipsis; leaving `break-all` as doc 20 recorded it **Why:** At 320px the dashboard's tables rendered `sam.seacole.379@example.com` as `sam.sea` over `cole.379` over `@exampl` over `e.com` — four lines of shredded text in the column a person scans to find somebody. `break-all` was doing it deliberately, and the reason was sound: it makes a column's minimum width one character, which is the only thing that lets these tables fit a phone at all. So the fix keeps that and removes the shredding, which turns out to be two separate properties. `overflow-wrap: anywhere` (`wrap-anywhere`) keeps the one-character minimum and differs from `break-all` in the one way that matters — **it breaks mid-word only when there is nowhere else to go** — and `<wbr>` after each `@`, `.`, `_`, `+`, `/` and `-` supplies the somewhere elses. The same address now comes apart as `sam.` `seacole.` `379@` `example.` `com`: every line ends at a joint. A `<wbr>` is an opportunity rather than a character, so it adds nothing to the text, copies as nothing, and a screen reader reads through it. **Truncating with an ellipsis was rejected** because it needs `nowrap`, which puts the whole address back into the column's minimum width and undoes the thing `break-all` was there for. **The card layout stays rejected for now** — doc 20 calls it the honest fix and doc 16 has it as an owner decision; this is the cheap half of that answer, and it does not block the expensive half. Seventeen call sites went through one component rather than seventeen class changes, because the next table will have an email in it too. The typechecker earned its keep on the way: one of the seventeen, the platform console's owner, is nullable, and the old markup had been rendering an empty `<span>` for an organisation with nobody on it

### 394. A component in the shell is sized by its own container, not the window, on Material 3's size classes

**Instead of:** Keeping viewport breakpoints and adding more of them; measuring width in JavaScript with a `ResizeObserver`; a separate mobile route **Why:** The dashboard felt cramped on a tablet and worse on a laptop, and the arithmetic says exactly why. A table's width is the window less the sidebar (`w-60`, 240px, arriving only at `lg`) and the page padding, so **window 768 and window 1024 both hand it 736px** — the sidebar turns up at precisely the width that was meant to pay for more columns. Every `lg:table-cell` therefore revealed a column into a space that had not grown by one pixel. The mirror image: collapsing the sidebar hands back 184px and **no window breakpoint can notice a sidebar**, so the room appeared and nothing spent it. The fault was never the breakpoints' values, it was measuring the wrong thing, which is why adding more of them was rejected. `DataGrid` now names a container and queries that; the 40 column priorities went from `sm`/`md`/`lg` to `roomy`/`wide`/`widest`, deliberately **not** window names, because reading them as window names is what caused this. The thresholds are **Material 3's window size classes** (compact under 600, medium to 839, expanded to 1199, large above), chosen because Material defines them against _the window an app has been given_ rather than the device — the same correction, from a standard rather than from taste. Proven by measurement at one window: at 1024 with the sidebar open the table is 717px and shows five columns; collapsed it is 901px and shows six. **Below 600px a row stops being a row and becomes a card**, because three columns in 358px is a table's remains, and keeping them alive is what forced `break-all` to shred addresses (decision 393 made that readable; this removes the need). The card is not a reduction: it has vertical room a column has not, so it carries **every** field, including ones only a wide table reached — on a phone the orders list now shows Status and the paid date, which the cramped table hid, and the address fits on one line. Information parity is the rule: a phone is a different shape, never a worse account. The card is **the same markup restyled**, which took two attempts and the second one is the decision: rendering a table _and_ a list and hiding one is the obvious way, and it puts every value in the document twice, where `display: none` does not help because the values are still there. The e2e suite found it immediately — _strict mode violation: resolved to 2 elements_, one in the list and one in the grid — and a test runner tripping over that is the cheap version of a screen reader or a scraper doing it. So: one row, one set of values, told to sit differently, with each line's label painted from `content: attr(data-label)` rather than written as a `<span>` per cell, for the same reason. **A `ResizeObserver` was rejected** too: it measures after paint, so every load would show a frame of the wrong layout, while a container query has the answer before the first one

### 395. Occasional actions go behind one button; what a drawer is opened to do stays in the open

**Instead of:** Leaving five buttons to wrap; shrinking them; a bottom sheet on a phone **Why:** Five buttons across the top of the order drawer wrapped onto **three lines**, which presents five equally weighty choices and is none of them -- Refund, Download tickets, Resend email, Edit buyer and Cancel order all shouting at the same volume, in the narrowest container in the app. Someone opens an order to refund it or to send the tickets again; downloading a PDF, correcting a buyer's name and cancelling are occasional, and occasional work belongs behind one button rather than in front of the frequent work. Those three moved into a `⋯` menu, cancelling keeping its `danger` variant there, and the row is **one line, 36px, at any width** instead of three at a drawer's. Letting it wrap was rejected because wrapping was the symptom, not the problem, and shrinking the buttons would have taken them under doc 04's 44px on a touch screen to fix a problem of priority with a problem of size. Found by the owner on the deployed site, not by a test, which is the honest note here: `pnpm check`, `pnpm build` and 176 e2e tests were all green on a drawer that looked like that. **Amended:** Download stayed in the row as "Download", because on a free order the menu would hide the only other action

### 396. A list's chrome gets one row each on a phone: search, filters behind a counted button, pagination as a row

**Instead of:** Letting the toolbar wrap; shrinking every control until it fits; a separate mobile route **Why:** On a phone the orders page spent **five rows on chrome before a single order** -- a title, chips, a date, a `⋯` alone on a row, tabs, a search, a status filter, a Download -- and the tickets board and promotions were worse. Four fixes, each from the same question: what does this control cost, and what does it earn? **Filters move into a sheet behind one button carrying the number applied**, which is the usual answer for a list on a phone (search is what people reach for; a filter is an occasional, deliberate trip; a count says what is on without spending a line saying it) and it gives each filter a full-width control with its label instead of a half-width select cut to fit. **Pagination stays a row**: PatternFly's guidance for a narrow pagination bar is previous and next with the per-page selector and **no numbered links**, which are what wrapped it onto three rows and are the part a thumb is worst at; they return as soon as the footer can hold them. The per-page select also took a _field's_ height, `min-h-10`, beside 32px buttons -- a tall pill next to small text -- and now takes the buttons'. **The event header stops wrapping on a phone**, where the actions are one 44px menu that was taking a whole row. **The tickets board's controls give way by what each can afford**: the search shrinks and grows, the select takes a narrower width where "All tickets" still reads, and the button keeps its icon and hides its word _as `sr-only`, so the word stays the accessible name_ rather than disappearing. Shrinking everything uniformly was rejected because it takes the search under a usable width to save a button's label; a mobile route was rejected for the reason doc 04 gives throughout -- one screen at two sizes, not two screens. Every one of these was found by the owner on a real phone after `check`, `build` and 176 e2e tests were green, which is the note to keep

### 397. A dense list of text links takes WCAG 2.2 AA's 24px target; 44px is for a control

**Instead of:** Keeping 44px everywhere a finger lands (392); 44px rows with the list's gap removed **Why:** Decision 392 gave footer links a 44px box on a coarse pointer. Both goes at it were wrong for the same reason: a footer link is 18px of text, so a 44px box pads it with 13px of nothing above and below, and the space _between_ two links ends up larger than the space between a heading and the list under it -- the grouping inverts and three lists read as a scatter. WCAG 2.2's **2.5.8 Target Size (Minimum, AA) asks 24px** and is written for exactly this case; 2.5.5's 44px is AAA and is what buttons, nav items and header controls use. So the box is 24px at every pointer and the list keeps its 8px: a 32px pitch, the same on a phone and under a mouse, and one that can be _seen_ by resizing a window, which a `pointer-coarse` rule cannot. 392 still holds for controls

### 398. A list with nothing in it renders no table at all

**Instead of:** `renderEmptyState` inside the table, with the table stretched to fill it **Why:** A heading row over an empty list names columns with no values under them, and on a phone it is five headings wide in a 358px box that then scrolls sideways over nothing. It is also the only way the message is centred at every width: a table is as tall as its rows, so an empty one sits at the top of a scroll container that fills the page, and the desktop fix -- `h-full` on the table, letting the cell's `vertical-align` do the rest -- does nothing in card mode, where the table and its body are already `display: block` and no table box is left for a percentage height to resolve against. That is why it looked right on a laptop and wrong on a phone. The frame, the footer and the pager stay, so a list does not change shape between one row and none

### 399. A section's action sits beside its title; the description runs under both

**Instead of:** One wrapping row holding the title block and the action **Why:** The three in one wrapping row read well only while they fit. The sentence on Gates is three lines wide on a phone, so the row wrapped and "Add gate" landed below the prose at the start of its own line, a long way from what it adds to and aligned with nothing. A title and an action are both short and always fit a row together at any width this dashboard is used at; the prose is the part that wants the full width. One `SectionHeader` rather than a shape each place copies, so a card, a panel and the capacity page cannot drift apart again

### 400. The capacity list is cut in the dashboard, not the API

**Instead of:** Paging `GET .../pools`, with a second read for the pages that need every pool **Why:** `GET .../pools` is the event's whole set of shared limits, and two other pages need all of it at once: the overview adds the pools into its capacity headline, and the ticket board offers every pool when a ticket is attached to one. A paged endpoint hands both page one, which would have made the overview's totals quietly wrong the day an event had more pools than a page -- and the honest fix for that is a second endpoint, for a list an organiser writes by hand, one pool per shared limit. So the read stays whole and `slicePools` cuts it, with the same address parameters, the same toolbar, grid and pager, and a unit test. It also makes `available` sortable and filterable, which it is not in Postgres: it is `capacity - held - sold`, so the database would need raw SQL or a generated column. If pools ever stop being hand-written, `listPoolsQuerySchema` is already the API's query

### 401. Orders filter on a range of calendar days, written out as dates

**Instead of:** A named range such as `range=7d`; an instant rather than a day **Why:** An organiser reconciling a weekend thinks in days, not instants, and an instant would make one link mean different orders to two people. A named range has the same fault twice over: "last 7 days" means a different week to whoever opens the link, and a download taken from the list would not match the list it was started from. So the presets write `from` and `to` out, and the button still reads "Last 7 days" while the dates say which week. A day is the **event's own** calendar day on an event's orders and the **UK's** across an organisation, because that is the clock each list already prints its times on. The bounds become instants in the service (`dayRange`, with a unit test over both clock changes) rather than `(paid_at AT TIME ZONE ...)::date` in SQL, because this read goes through the tenant client and raw SQL has no tenant scoping

### 402. Every drawer carries its own close button

**Instead of:** A close button in each drawer's header; relying on the backdrop and Escape **Why:** A drawer closes on Escape, which a phone has no key for, and by pressing the page behind it -- and decision 359 made a drawer below `sm` the whole screen, so there is no page behind it to press. A filter sheet, an order, a ticket, a promo code or a guest import opened on a phone had nothing on it that would shut it. HeroUI ships `DrawerCloseTrigger` and `SideDrawer` was never rendering one, so it goes there rather than into fourteen headers a new drawer would have to remember, and `drawer__header` keeps that corner clear for it. 44px below `sm`, where it is the only way out and a thumb is what presses it; HeroUI's own size from `sm`. Its name is **"Close"**, not "Close <drawer>": naming it after the drawer put the drawer's own words inside it, so "Close Add option" and the Add option that submits the form became two controls with the same name in one dialog -- ambiguous to anything matching by name, which is both what the browser suite reported and what a screen reader user would meet. The dialog carries the name; the button says what it does

### 403. A list's toolbar is one row at every width, and it buys that row by dropping words before values

**Instead of:** A fixed-width search; one breakpoint for every toolbar; letting it wrap **Why:** Three things were competing for one row and none of them would give. The search was a fixed 288px it would not hand back; the filters came inline at the toolbar's medium width whether two or four of them fitted; and every action's word appeared at the same moment. On an **iPad** that put Orders at 288 + 331 + 119 and 32 of gaps -- **770 in 736** -- with Download alone on a second row, and Promotions two rows from 840 all the way to about 1,000. Now the search flexes between 8rem and 18rem and takes what is spare; **filters** come into the row at medium while there are two, and wait for expanded when there are three or more, since a select is about 110px and the row has roughly 330 to spare at 600; and a **word on a button**, Clear filters included, waits for large, because an icon plus an accessible name still says what an action does while "All statuses" or "8 Nov – 9 Nov" cannot be read off an icon at all. Measured at 1,200 every toolbar clears with 250px to spare. A 1440 laptop with the sidebar open is 1,152 and keeps the icons; collapsing the sidebar buys the words

### 404. A row on a phone is a ledger line, not a list of labelled values

**Instead of:** Keeping `data-label` beside every cell, which is what the guides say **Why:** Printing the column's name beside each cell is the standard advice -- USWDS requires a `data-label` per cell in its stacked table, and uxpatterns lists "cards, key-value pairs" as the mobile view -- and it is what this did: five labels a card, repeated down the page, with nothing to say which number mattered. Those guides are about not losing data on a small screen, not about a list anyone wants to use. These are transaction lists, and Material's own list guidance puts the most distinguishing content on the left and the least on the right, with a leading mark and a trailing amount and **no labels at all**: where a thing sits and how it is set already say what it is. So a cell declares a `card` slot -- `title`, `amount`, `meta`, `state`, `actions`, `off` -- and `globals.css` lays the row out as a wrapping flex line: name and figure on the first, the muted pieces joined by `·` on the second. Orders went from five labelled lines at 120px to two at 73px, eight rows on a phone instead of five. The heading row goes `sr-only` rather than `display: none`, so the column names stay in the accessibility tree and the cells still have headers to be read against -- which is what pays for dropping the visible labels. `on-card-hidden` and `on-card-only` let a cell drop an email or add the word a bare figure needs

### 405. A drawer leads with the figure it was opened for, and its breakdown reads as a sum

**Instead of:** Keeping one flat list of labelled values with two of them bold **Why:** A row on a phone stopped labelling its values (404); a drawer is the opposite case -- one record read in detail -- so the labels stay and earn their place. What did not work was the shape: an order's total was the fourth of seven identically set lines, told apart only by being bold, and a drawer is opened to find out what an order came to and whether it went through. So the amount and its status lead, and the breakdown below groups into sums: a rule and weight on each line the ones above it add up to, and money going the other way written as a subtraction rather than as a plain figure, which had made the Mela fee look like an addition. `Fact` gained `isTotal` so the ticket drawer's price block marks its own total the same way, and `apart` figures are `tabular-nums` so a column of money lines up. The issue drawer's facts split on the **drawer's** width now, not the window's: `sm:grid-cols-2` gave a 448px drawer two columns on a laptop and one on a phone held sideways

### 406. An overlay's close button and its heading sit on the column its content sits on

**Instead of:** Leaving HeroUI's inset; nudging each drawer by hand **Why:** Every overlay in the preset -- drawer, modal, alert dialog -- pads its dialog `p-6` and then pins its cross `absolute end-4 top-4`, so the button sits **8px outside** the heading below it and the fields below that. It shows as soon as a drawer is a form, which is most of them. Corrected once in `theme.css` for all three, with the header keeping a 40px lane clear; `side-drawer.tsx` goes full-bleed at `p-4` below `sm` and moves its own cross to match. The other half was ours: ten forms inside a scrolling dialog body took `p-1` so a focus ring would not be clipped and skipped the negative margin that pays it back, setting every field 4px inside its own heading -- HeroUI's `.drawer__body` does it correctly with `p-[3px] -m-[3px]`, and `.ring-gutter` now does the same. The first attempt at that paid the padding back with `-m-1` on the form, which is the wrong element: the negative margin pulled the form's edges past the body it scrolls in, and a box wider than the box it scrolls in is a scrollbar -- a horizontal one, and a vertical one to go with it. The forms carry nothing now, and the 11px a scrollbar had been taking out of the content went with it

### 407. `pnpm check` ends with `knip` and `duplicates`, and the gate names `pnpm coverage` in place of `pnpm test:integration`

**Instead of:** Leaving CI as the only place they run; a pre-push hook; lowering the orders floor to 88 so the commit passed **Why:** The first commit pushed after the release gate opened went red on `main` for two things no local command was asking about: two exports nothing imported, and `src/modules/orders/**` 1.19 points under its branch floor. Both take seconds to find and seconds to fix, and both cost a round trip through GitHub instead. `coverage` rather than `test:integration` because it runs that same suite and holds the floors too, so the four commands are now exactly what CI runs. A hook was rejected for the same reason doc 18 rejected one before: `check` is already the thing to run, and a hook that runs it on every commit makes small commits expensive

### 408. A defensive branch gets a test that forces it, not an exemption

**Instead of:** Deleting the fallback as unreachable; exporting `offsetMs` to test it directly; an istanbul ignore comment **Why:** `offsetMs` reads the UTC offset out of a string `Intl` formats, and every timezone on this runtime answers "GMT+00:00" or the like, so the guard against a name it cannot parse is unreachable in practice -- which is what put the orders module under its floor. Deleting it would turn a future ICU spelling change into `NaN` and an `Invalid Date`, silently breaking every list that filters by day; an ignore comment would hide exactly the kind of line the floor exists to find. The test stubs `Intl.DateTimeFormat.prototype.formatToParts` for one assertion and pins the contract: a zone the platform will not describe is treated as UTC. The docblock claimed a zone on UTC reports a bare "GMT", which no zone does, and now says what is actually true

### 409. A grid cell that shows a value gets `min-w-0`, and an identifier wraps with `break-all`

**Instead of:** Truncating the release to a short SHA; `overflow-hidden`; a one-column layout for the card **Why:** The platform console's Configuration card drew the deployment's 40-character commit SHA straight over "Production" in the cell beside it: a grid item's minimum width is its content's, and a SHA has nowhere to break, so the cell grew past its column and the two strings overlapped. Found on the live console, not by any test. Truncation was rejected because the console exists to answer "which commit is this?" and half an answer is worse than a wrapped one; the card's "Latest migration" row already wraps a long identifier the same way, so this is the existing pattern applied where it had been missed. The six fields became a typed list, so a seventh cannot reintroduce the bug by being written by hand

### 410. Every dialog, drawer and alert is one HeroUI Sheet, from the right on a pointer and up from the bottom on a phone

**Instead of:** Keeping `Modal`, `Drawer` and `AlertDialog`; a CSS-only responsive drawer; one rule for literally every overlay **Why:** Three overlay primitives meant three sets of geometry, three close-button fixes in `theme.css` and no responsive behaviour at all: a drawer was 85vw of a phone whatever it held. HeroUI 3.2.7 added `Sheet` — React Aria's scroll-snap sheet, with native swipe, partial detents and stacking — and it was already in the installed package, with `sheet.css` already in the `@heroui/styles` entry, so this cost no upgrade. **HeroUI provides no responsive placement**: `placement` is a single value on the root that reaches every part through context and ends as React Aria's scroll `position`, and their docs say to do the breakpoint logic yourself. A CSS answer is ruled out by `sheet.css` in as many words — "Do not set transform or position on the panel; that fights the scrollport" — so `useIsCompactWindow()` drives the prop, at doc 04's Material 600 rather than Tailwind's 640, so the repo keeps one set of thresholds. Three shapes over one `SheetShell`: `SheetPanel` replaced `SideDrawer` and its 12 callers, `ConfirmSheet` replaced **seven** hand-rolled copies of the same `AlertDialog` skeleton, and `FormSheet` replaced `FormDialog`, which was deleted rather than kept as a pass-through. Confirmations stay bottom-anchored at every width rather than following panels to the right: a blocking question is not beside the work, and a side rail says the opposite. `role="alertdialog"` is kept, which is both correct and what the e2e suite selects on, and `AlertDialogIcon` came across unchanged because it takes no context from its old parent. The primitive also absorbed the lifecycle: it holds itself open through React Aria's exit and only calls the caller's `onClose` on `onAnimationEnd`, so twelve panels gained an exit animation without one call site changing its state. **Two traps, both now commented in `sheet.tsx`:** a bottom sheet is laid out with `overscrollPadding` cancelled by an _inline_ `margin-bottom`, so a `mb-2` class never lands and a capped card sits flush with its rounded corners off-screen — `isDetached` turns that padding off and needs a width cap beside it, or detached is full width; and `[data-expanded]`, which is what lets the body scroll, only arrives when an `IntersectionObserver` sees the whole panel, so a sheet taller than its window never scrolls. Found by eye in the browser, not by any test, which is the second time running that the real bug was invisible to the suite (409)

### 411. Waiting for a page is reported by one indeterminate rail under the header, fed by a counted registry that every waiting component publishes to

**Instead of:** A determinate bar that eases to ~90% and holds, as YouTube and nprogress do; patching `history.pushState` and intercepting anchor clicks (`nextjs-toploader`); `useLinkStatus` alone on each link; a spinner in the header; leaving it to `loading.tsx` **Why:** Two waits had nothing on screen at all. A route that has not been prefetched yet shows nothing between the click and the paint, and a change that keeps the same segment — a filter, a sort, a page, a day range — re-renders in place, so no loading boundary is ever remounted. **Indeterminate, because decision 341's argument applies unchanged**: a route can take 200ms or four seconds and nothing in the browser knows which, so a bar that filled to a percentage would be inventing one. It borrows `rail-run` rather than bringing its own keyframes, so the product has one sweep and not two that nearly match. **The registry is what makes it honest.** The usual recipe patches `history.pushState` and listens for anchor clicks, which fires on same-page anchors, ends on a timer rather than on the work finishing, and cannot see a `router.push` inside a transition or a search-param change at all. Here nothing guesses: a publisher is a component that already knows it is waiting from an official API — Next's `useLinkStatus` for a link, React's `useTransition` for everything else — and the store counts them, so a link click and a list still filtering cannot switch each other off. **Two thresholds, because a rail with neither is worse than no rail**: nothing paints for `--duration-base`, so the prefetched navigations that are most of them stay silent, and once up it stays for `--duration-slow * 2`, so work finishing just after the delay cannot flash. Both are compositions of the scale, for the reason `work-rail` composes its traverse. **An external store, not state in the provider**, which wraps the whole shell: holding the count in `useState` would re-render every page in the app each time a link began or finished waiting, to move two pixels. It is `aria-hidden` like `work-rail`, because Next's route announcer already reads the new page's title and a list already announces what its filter found through its `role="status"` count; a third voice on every click is noise. Reduced motion gets a still, full-width bar rather than nothing, which is where it departs from `work-rail`: a button has a label that changes and a page has none, so hiding it would leave those people with the frozen screen they already had. `AppLink` replaces `HoverPrefetchLink` so the report cannot be forgotten at a new link site: one house anchor now owns both the prefetch policy and the pending report

### 412. A background live refresh gives way to a navigation the person asked for, and the page rail's counter is what it asks

**Instead of:** Letting the beat win and re-issuing the navigation after it; shortening `REFRESH_GAP_MS` so beats interleave; dropping `router.refresh()` in favour of query invalidation alone; making `page-rail.spec.ts` immune by blocking the live stream **Why:** The first CI run that included `page-rail.spec.ts` failed on it, and it was not the flake the suite's other failures have been. `router.refresh()` refetches from the root, which makes it **a new transition**, and Next writes the new address only once React commits a navigation — `useLinkStatus` is documented as pending "before history updates" for exactly that reason. So a beat landing before that commit supersedes the navigation. **One beat is not the bug, which is why this took a measurement rather than a reading of the code:** with the guard removed, a single posted signal cost the navigation a round trip and it still landed, 7.9s against 5.4s. What breaks it is a _stream_ of beats while each refetch takes longer than the gap -- every beat supersedes the one before it before React can commit, so there is never a moment with nothing in flight and the address is never written at all. The trace says it in full: `/audience?page=2&_rsc=…` was requested **four times**, the first with the page segment marked `refetch` (the navigation) and the rest with the **root** marked `refetch` and no `next-url` (a refresh), each starting the instant the one before it finished, with `/`, `/events`, `/orders` and `/issues` re-prefetched on the same beat because a refresh clears the router cache. The beat was 3s because `REFRESH_GAP_MS` is 3s, and the test delays every `_rsc` by 3s, so there was never a gap in which React could commit and the address never changed. Note that the refreshes fetched `?page=2` themselves: the router's canonical URL had already moved, so the beats were carrying the navigation's own work and still could not land it. **CI did not invent the conditions.** Three spec files run side by side against one organisation, so another file's orders were real signals — the failure snapshot's own audience table lists `bulk-…`, `find-…` and `attendee-buyer-…` buyers stamped the minute it failed. The product bug is the same one without the artificial delay: on a slow connection, which is the case the rail exists for, a busy on-sale starves the navigation for as long as it keeps selling, and one organiser clicking page 2 while another sells a ticket is all it takes. **Deferring costs nothing**, which is what makes it the fix rather than a workaround: a navigation is itself a server render, so the page it lands on already carries everything the refresh would have fetched. The whole beat waits, the cached reads with it, so the two still land together rather than showing one change and then another. **The counter behind the page rail is the right authority** because it is already the app's register of "the person is waiting for a page": every hand-rolled navigation publishes to it through `useProgressRouter` or `ListScope`, and `AppLink` through `useLinkStatus`, so the beat asks something that knows rather than guessing — and `LiveProvider` keeps the plain router (411), so it never reports to the counter itself and cannot starve its own beat. It reads `isBusy`, **not** `isShowing`: the rail's two thresholds are late by design and slow to go by design, and both would answer wrongly here, since work that will land in 50ms still must not be interrupted and work that finished 200ms ago is in nobody's way. `whenIdle` is one-shot and holds its waiters in a set, so a stable `useEffectEvent` callback registering on every beat that passes leaves one waiter rather than a pile, and the beat runs the moment the page lands instead of waiting out another gap. The regression test drives the signal itself over the `BroadcastChannel` `connectLive` already uses to reach an organisation's other tabs, because a test whose answer depends on what else is running is worse than no test — which is precisely what the accidental version of it was

### 413. Every foreign key carries the tenant, and a fixed vocabulary in a text column is held by a CHECK

**Instead of:** Leaving the four single-column keys, since the tenant client already scopes every query; converting `scan.result` to a PostgreSQL enum **Why:** A read of the whole schema found doc 06's claim that every child key includes `organization_id` was false in four places: `scan.gate_id`, `refund.run_id`, `order.guest_import_id` and `ticket.order_id` named their parent by id alone. Nothing wrote a wrong pair, but the database is the final guard (rule 5), so each is now composite. `scan.result`, `scan.method` and `webhook_event.status` were text that only TypeScript constrained; a CHECK costs the same migration a new enum value would and needs no column rewrite, and `scan-vocabulary.spec.ts` fails if the contract and the SQL disagree. Same migration: indexes for `refund(event_id, status)` and `issue(related_issue_id)`, both filtered on with nothing to serve them; a redundant descending index on a primary key dropped; `CheckoutStatus` renamed to `checkout_status` like every other enum. `issue.related_issue_id` stays single-column because its `SET NULL` cannot be composite without nulling the tenant; the service checks the event

### 414. The default currency and the home timezone are each spelled once, and a lint rule keeps the frontends from spelling them again

**Instead of:** A grep in CI; leaving it, since only GBP is sold **Why:** Doc 11 forbids hard-coded business values and doc 18 measured zero in the API, but never measured the apps: 26 literals of `'GBP'` and `'Europe/London'` across the dashboard and storefront, each a site a second currency would silently miss. `DEFAULT_CURRENCY` in `packages/contracts` is derived from `SUPPORTED_CURRENCIES`; `HOME_TIME_ZONE` in `packages/i18n` already existed and nothing imported it. `no-restricted-syntax` in `eslint/next.js` refuses both literals in app source, tests excepted. The rule is declared after the typography block and once per extension, because `no-restricted-syntax` replaces its options: declared first, it covered `.ts` and silently missed every `.tsx`. Same pass over the shared packages: `packages/i18n` builds each `Intl` formatter once instead of once per table cell, and `formatMoneyCompact` now divides by the currency's own minor units as `formatMoney` did, instead of a literal 100; `packages/api-client`'s 697-line `index.ts` became `client.ts`, `problems.ts` and five `reads/*` modules behind the same exports

### 415. The door app's service worker excludes the API by path, and its cache version rotates when what it may hold changes

**Instead of:** Relying on `Cache-Control: no-store` from the API; clearing Cache Storage on sign-out **Why:** When the browser began calling the API through each app's own `/v1` proxy (389), the API became same-origin, and the worker's "everything else on this origin" branch began caching it: the manifest, the stats, the event list and the session. That put attendee names in plain Cache Storage beside the encrypted vault, and with no signal the worker replayed the cached session and manifest as fresh answers, so `checkedAt` and `lastContactAt` were renewed and the 12-hour offline limit never arrived. `cache.put` ignores `no-store`, so the header is no defence. `VERSION` went to `door-v2` so `activate` deletes what was already stored. Sign-out does not clear the cache: it holds only the shell now, and deleting it would leave a phone with no signal unable to reload the sign-in screen. `door.spec.ts` asserts the shell is cached and nothing under `/v1` is

### 416. The refund sweeper tries each refund alone, least recently tried first, and gives up at 12 hours

**Instead of:** An attempt counter with a fixed maximum; leaving a refund pending for ever and alerting on age **Why:** The sweep read the 50 oldest pending refunds across every tenant and stopped at the first throw, so one refund on a disconnected account was first again every minute and no later refund on the platform was swept; fifty such refunds filled the batch for good, and their refund run never finished. `swept_at` orders the batch, each refund has its own `try`, and Stripe's permission error is treated as a refusal. Giving up is tied to Stripe's 24-hour idempotency window rather than to a count: inside it a resend cannot double-refund and outside it it can, so 12 hours is the last moment it is safe to keep trying. Found with it: pino serialises an error only under `err`, and 11 call sites logged `{ error }`, which prints `{}`; they are renamed and `eslint/nest.js` refuses the spelling

### 417. Starting payment asks again whether the event is still selling

**Instead of:** Trusting the check made when the checkout was created; cancelling every open checkout when an event is cancelled **Why:** A checkout lives up to 25 minutes, and an event cancelled, suspended or taken down inside them could still be paid for: `startPayment` checked the checkout and the payout account, never the event. It now refuses with `TICKETS_UNAVAILABLE`, for free orders too, before anything reaches Stripe. Sweeping open checkouts on cancel would also work but leaves the same hole for any path that forgets to. Same batch, from the audits: guest add and import have their own rate limits; the ticket board shows the API's refusal instead of calling it a connection failure; the order page distinguishes no signal from a bad link; `StatusScreen` is a block, not a second `main`, inside a shell; a section header under an event is an `h2`; `ConfirmDialog` takes its status and its decline label, so restoring something is no longer red with "Keep"

### 418. A route anyone may call is rate-limited by address, and only a route that needs signing in is limited by session

**Instead of:** Checking the session against the database in the throttler; a Turnstile check on every public write **Why:** The tracker was the signed session cookie wherever one was present. A signature proves a session once existed, not that it still does, and a session is free to make, so one account signing in repeatedly got a fresh allowance each time on exactly the public routes whose limits exist to stop guessing and unwanted email: the report form, the ticket lookup, promo codes, checkout. Reading the route's own policy settles it with no lookup: `public` counts by address, everything else by verified session, which organisers still need because every server-rendered read leaves the Next server from one address. The existing test for "two people at one address are counted apart" used a public route and so asserted the hole; it now uses a signed-in one, beside a new test that two real sessions on a public route share one count. Same batch: Stripe's account-creation key now includes the account being replaced, because a reconnect under the first key is answered from Stripe's memory with the closed account; and `encryptOAuthTokens` is on, since Google's and Apple's tokens were stored in the clear and read by nothing

### 419. A paid checkout that can't become an order is refunded, whatever the reason; a promo change and a payment start are fenced by the payment attempt

**Instead of:** A row lock across the Stripe call; logging a mismatch and leaving it for a person; marking the checkout refunded before calling Stripe **Why:** A succeeded payment whose amount differed from its checkout's price was logged and answered `ignored`, so the money stayed captured with no order, and nothing ever looked at it again. It was reachable: a promo code applied in one tab while another started payment could save the code after the payment, or the payment after the code. Now `savePromo` refuses once a payment is attached and starts a new `paymentAttempt`, and `savePaymentIntent` saves only under the attempt it priced, so exactly one of the two wins: a lost code change answers `PAYMENT_IN_PROGRESS` and gives its use back, a lost payment start is cancelled at Stripe and answers `CHECKOUT_CHANGED`. A mismatch that still arrives is refunded. `retrievePayment` now reads what the charge has had back, and any refund at all means no order, which closes the crash window between refunding a late payment and recording it: the next webhook or reconciliation finds the money gone back and marks the checkout, where before it could write an order for it. Refunding stays before marking, because marked first a crash would leave money kept with nothing left to look at it. The buyer's notice now carries what was paid and why (`SOLD_OUT` or `NOT_ISSUED`); notices written before carry neither and read as sold out. Same batch: hold expiry, the outbox relay and the media sweep repeat while a batch comes back full, under a time budget inside their interval (`core/queue/batches.ts`), and reminders walk every event and every owed order by id cursor rather than the first 100 events and 200 orders; erasure rewrites a timeline in a statement per 500 entries with a 30-second limit, since one update per entry crossed the network once each; the checkout token is verified before the database is read, and the lookup code is compared in constant time

### 420. An event's catalog is read once a request, a door sync reads once a batch, and the hot paths are held to a statement budget

**Instead of:** Prisma's `relationJoins`, which loads an `include` in one statement; caching the catalog in Redis **Why:** Counting what Prisma sent, on a modest event: a buyer's ticket list was 27 statements, starting a checkout 43, and syncing a door phone about 17 a scan, so 500 offline scans waited on some 8,500 queries in a row. Locally each takes microseconds, which is how it went unseen; on the deployed database each is a network hop. The cause was the same in all three: each service read its own copy. `CatalogSnapshots` reads an event's tickets, pool stock and options once and hands them to the views, prices and basket; checkout views take the event and questions their caller already holds and look for an order only on a finished checkout; a basket's holds are inserted in one statement after the pools are taken in id order, which stays one update each because that order is what prevents a deadlock; sync reads its tickets, earlier scans, gates and entry windows once a batch and keeps each admission its own transaction, because that insert settles a race with another door. Now 13, 26 and 17 plus 3 a scan, and `query-budgets.test.ts` fails on a new round trip and lists what was sent, with `QueryLog` standing in for `PrismaService`. `relationJoins` would cut further but is a preview feature, which doc 05 rules out. Same batch: the sales trend's day filter is two instants on `paid_at`, which its index serves, rather than a computed local date; a slug under `:eventId` anywhere but the event read is refused by `PolicyGuard` as a missing event, where it reached a uuid column as a 500 on some 80 routes. Found doing it: **`useOwnDatabase` had never worked.** `ConfigModule` validates the environment at import, before a file changes `DATABASE_URL`, so the hold, refund and reconciliation tests swept the shared database with the clock moved forward, and the "flake" doc 20 recorded in `checkout.test.ts` was a live hold expired mid-test; `createHttpApp` now reads the URL when it builds the app, `assertOwnDatabase` proves it, and `checkout.test.ts` and `checkout-payment.test.ts`, which run the hold sweep too, have their own as well, since two sweeps on one database pass over each other's locked rows

### 421. The lint ratchet runs in the job that builds the packages, and the currency codes live apart from the schemas

**Instead of:** Building the packages a second time in the quality job; reading the currency from each page's own data **Why:** The first push of this pass failed two CI jobs that `pnpm check` never could. The ratchet had been added to the quality job, which installs and builds nothing, so every type-aware rule saw `@mela/contracts` as an error type; it now runs in the checks job after `turbo run lint`, which has built them. And the event page's own JavaScript went from under 22 KB to 49.4 KB, because decision 414 had the ticket picker import `DEFAULT_CURRENCY` from `@mela/contracts`, and that constant sat in `catalog.ts` beside its zod schemas: a bundler drops whole modules, so the page took every schema and zod with it. `currency.ts` holds the two constants with no import at all, re-exported as before, and the page is 16.4 KB again. Measured locally the way CI measures it, against production builds

### 422. Every source file is under the 300-line rule, split along the seams it already had

**Instead of:** Raising the limit; splitting by size alone, at whatever line came next **Why:** 47 files were over it: 17 in the API, 19 in the dashboard and 11 in the storefront, door and emails. Each was split where its responsibilities already divided. Check-in's judging of one ticket is `ScanJudge`, and `CheckinService` keeps the use cases. An issue edit is worked out by a pure `planTriage`, which took `update` from a complexity of 31 to a few lines and gained unit tests. The sales figures are `SalesReaderRepository`, beside the orders reader they shared a file with. Repositories' row mapping moved to `*-rows.ts`, the seed's full-state event to its own file, and `createAuth` to named builders. In the apps, forms, hooks, columns, dialogs and panels became their own files. Pure moves: no markup, class, copy, ARIA or data changed, and the ratchet fell from 267 warnings to 233, every new file at zero. The two frontend halves were done by two agents in parallel, each held to typecheck, lint and tests for its packages, and the gate run on the whole

### 423. The storefront loads the display font's width axis again

**Instead of:** Dropping `font-stretch: 125%` from the Stage theme instead **Why:** Decision 373 removed `axes: ['wdth']` on the belief that nothing used it, but `theme.css` sets the Stage theme's `h1` and `h2` at 125%, which doc 04 calls "full width", and a browser draws a width the font doesn't have at normal width. So live event pages lost their wide headings while the dashboard's preview, which loads the axis, kept them, and the preview no longer showed the page. The axis costs bytes on the event page; doc 04's type is the design, and the LCP budget is watched (doc 20)

### 424. Icon buttons, pending buttons, row menus and view changes each have one shared component; every app response carries the security headers

**Instead of:** Fixing each call site in place **Why:** The second pass's frontend findings. `IconButton` gives all 25 icon-only buttons a tooltip (doc 04), `RowMenu` replaces ten copies of the "⋯" menu, `PendingButton` 28 copies of the spinner-for-icon button, and `useFocusOnChange` moves focus to the heading when a drawer, panel or step replaces itself. Errors are announced: a multiple-choice question is a `CheckboxGroup`, the age box is checked in the form, and the payment wait speaks its outcome. Phone cards and the order summary restyle one markup instead of rendering a value twice. Reads run in parallel or through the query cache rather than in effects. Headers come from `securityHeaders` on every response, with a `Permissions-Policy`; `connect-src` names no API, and the HTTPS upgrade follows the app's own address. The door's worker caches a build's files at install, one cache per build

### 425. A comment says what must stay true and why; how it was found goes in the commit and here

**Instead of:** Leaving the stories, which are true of their day **Why:** About 300 comments across the API, packages, scripts and the three apps told how a bug was found, what the code used to do, or before-and-after numbers. A reader can't tell which of those still hold, and more than 20 were already false: wrong decision numbers, renamed classes and tests, counts that had moved, a bot check called missing that was built. Each now states the rule in the present tense and names its decision. Migration SQL keeps its history, because editing a migration changes its checksum. One comment described a live bug, the console reporting Mailpit everywhere, and the code was fixed instead (doc 11)

### 426. Nepal and Nepalis abroad become Mela's first market, alongside the UK, as two tracks run together

**Instead of:** The UK alone, as doc 01 had it; or Nepal alone first, with the diaspora after **Why:** The owner is relocating to Nepal and wants to build the business there. Stripe doesn't operate in Nepal, so the Nepal track needs its own wallets. Meanwhile about 0.8 to 1 million Nepalis live in countries Stripe supports and buy tickets for Nepali tours and community events through generic tools, and a ticket there earns about four times what a Kathmandu ticket does (doc 02). The diaspora track needs little new code, so it starts with the Nepal one, not after it. In Nepal the first segment is Kathmandu's club and gig scene; stadium events wait for a track record, because wallets hold them through exclusive deals. One Kathmandu-based operations and sales person is hired after the first Nepali event (doc 12's MN). The one-stop vision of invitations, galleries and bookings comes after, as doc 01's layers. The UK design partner is unchanged

### 427. In Nepal, Mela collects buyers' payments and pays organisers out in NPR, pending a Nepali lawyer's view

*Accepted, pending legal advice.* **Instead of:** Each organiser connects its own wallet merchant account, and Mela invoices its fee **Why:** Most small Nepali organisers have no merchant account, and only collecting lets Mela guarantee a refund when an event is cancelled, which is the trust gap doc 02 records. Nepal Rastra Bank licenses payment work, and whether holding money for organisers needs a licence is unanswered (doc 16). So the payment-provider seam keeps the organiser's-own-account route open in case the answer is no. This narrows decision 019 (Stripe only at launch) for Nepal; decision 008's direct charges stay for Stripe countries

### 428. Doc 12's Phase N, Nepal and the diaspora, is built before payment plans and reserved seating

**Instead of:** Phases 5 and 6 first, as planned **Why:** Payment plans answer UK festival prices. On tickets of NPR 500 to 3,000 they solve nothing, so they wait for large diaspora festivals. Phase N takes a letter so that Phases 5 to 8, which other docs cite, keep their numbers. Its first slice makes the platform console and reports total each currency separately, since `platform-sales.ts` adds every sale as GBP (doc 16), and that one change unblocks NPR and the diaspora's currencies together. Box office sale mode moves from Phase 4 into Phase N, because Nepal sells at counters and at the gate

### 429. The name stays Mela in Nepal and abroad, if a Nepal trademark search is clean

*Accepted, pending the search.* **Instead of:** A more distinctive name before launching in Nepal **Why:** मेला, "fair", is understood at once by every Nepali at home and abroad. The ordinary word that makes it a weak mark in the UK (doc 16) is weaker in Nepal, where events are routinely called a mela and a "Creator's Mela" app exists. So it needs a distinctive logo mark and the Nepal clearance doc 16 already lists

### 430. An event sells in one currency, held by the database: every ticket, choice, promo code, checkout, order and refund carries its event's currency through a composite key

**Instead of:** Checking it in code only; or a currency per organisation **Why:** Phase N brings NPR and the diaspora's currencies, and every per-event sum (sales, refund runs, refunds owed, the attention list) added `amount_minor` on the assumption that only GBP existed. `event.currency` with a key `(event_id, currency)` → `event(id, currency)` on the six money-carrying tables makes that assumption a fact: a row in another currency cannot be written, and the event's currency cannot change once anything refers to it, so a draft can still be switched. The keys are `NO ACTION` rather than `RESTRICT` so a draft deleted with its tickets is checked after the cascade. The API says no first, with `CURRENCY_MISMATCH` (422) from `assertEventCurrency` on ticket, option and promo-code writes, and everything that shows one event's or one order's money now reads the currency from the row rather than `SUPPORTED_CURRENCIES[0]`. Per event rather than per organisation, because one touring promoter can sell Kathmandu in NPR and Sydney in AUD (doc 01). Left for the next slices, deliberately: totals across events, which decision 431 makes per currency, and the organiser choosing a currency, which is when the dashboard's forms stop sending `DEFAULT_CURRENCY`

### 431. A total across events adds each currency apart: a headline or chart shows one currency at a time, chosen with `?currency=`, and a row across events carries one amount per currency

**Instead of:** Converting to one currency at a rate; or a currency per organisation **Why:** Decision 430 made one event one currency, so what remained were the sums across events: an organisation's Home, Finance and audience, and the platform console's overview, organisations and their top five. Converting would put an exchange rate nobody chose into money an organiser is paid in, so nothing is converted and nothing is added. A headline or chart answers in one currency, as Stripe's dashboard does: the response says which (`currency`) and every one with sales (`currencies`, most orders first), `?currency=` chooses, and left out it is the currency with the most orders (`reportCurrency`). The dashboard shows a currency switch beside the range only when there are several, so a one-currency organiser sees nothing new. A row that spans events, an organisation in the console or a buyer in the audience, has `gross`, `platformFee` or `spent` as one amount per currency, the main one first, shown side by side (`formatAmounts`). Sorting the audience by spending sorts by the main currency, because amounts in two can't be compared, and Finance's events list the currency on screen first, each ranked by takings. AUD is the second supported currency, for a seeded Sydney organiser (Saptarangi Events) whose six orders give the console a second currency. The console's days are `DEFAULT_TIMEZONE`'s, no longer a `'Europe/London'` literal

### 432. Fees, price limits and the way an amount is written follow each event's currency, and NPR is supported

**Instead of:** One schedule and one limit in minor units for every currency **Why:** 35 minor units and a cap of 500 are pence and pounds; read as paisa they would charge a rupee ticket nothing, and a £10,000 limit would refuse a NPR 15,000 season pass. `feeScheduleFor(currency)` in `packages/pricing` gives each currency its own schedule, all doc 01 hypotheses: GBP the Standard plan, AUD the same plan in dollars (1.5% + A$0.65, capped at A$10), NPR the Nepal plan (5%, no fixed part, capped at NPR 1,000), meant to carry the wallet's cost once Mela collects (427). `priceLimits(currency)` in `packages/contracts` gives the cheapest paid price and the dearest, NPR 10 to NPR 20 lakh, and the API checks a price, a choice and a fixed discount against its own currency's. `formatMoney` writes rupees as Nepal does when no locale is named, grouped in lakh and crore and marked Rs ("Rs 1,20,000.00"), from `en-IN`. The ticket, option and promo forms take the event's currency instead of `DEFAULT_CURRENCY`, so their limits, messages and fee preview are the event's. An NPR event can be priced but not yet sold: Stripe is not Nepal's, and Nepal's wallets are Phase N's later slices. A new event is still created in `DEFAULT_CURRENCY` until an organisation has a currency of its own, the next slice. The UK marketing pages keep quoting the Standard plan

### 433. An organisation has a currency of its own: chosen when it is made and in Settings, it is what each new event is created in and where a new Stripe account opens

**Instead of:** A currency chosen on each event's form; or pounds as the default at sign-up **Why:** Decision 430 put the currency on the event, so what was left was where a new event gets one. `organization.currency` (`CHAR(3)`, backfilled from each organisation's events, the most used first, else GBP) is chosen on the create-organisation form with no default, because it is also where the Stripe account opens and an account can't move country: a Sydney samaj that tapped past pounds would be paid out as a UK account. Owners and admins change it in Settings, which reaches only the events made after and is audited as `ORGANIZATION_CURRENCY_CHANGED`; an event keeps its own. `EventsService.create` copies it, and a duplicate keeps its source's. A new Stripe account opens where the currency is paid out (`stripeRegion`): GB settling in `gbp` for pounds, AU in `aud` for Australian dollars, and nowhere for rupees, which Stripe doesn't settle. Connecting in rupees is refused (`PAYOUTS_NOT_OFFERED`, 422) and the payouts card says why, and the publish check for payouts counts as met only when the event's own currency has a region too, so a paid rupee event can't go on sale even on an account opened in pounds until Nepal's wallets arrive (slice 10). An existing account is resumed wherever it was opened. Choosing per event, for a touring promoter selling Kathmandu in rupees and Sydney in dollars (doc 01), is left for later: today they change the organisation's currency between the two

### 434. Payments go through a provider seam: each currency names the provider that sells in it, and every checkout, order and refund records which provider took the money, its reference there, and the account it landed in

**Instead of:** Khalti beside the Stripe calls, chosen by `if` on the currency; or one gateway class every provider implements in full, accounts and onboarding included **Why:** Phase N's slice 5 adds Khalti, which works nothing like Stripe: Mela collects (427), so there is no organiser account; the buyer is sent to Khalti's page and back; and a lookup confirms the payment, not a webhook. `PaymentProvider` is the part of a provider that checkout and refunds use: who an organisation's payment would be made out to (`payee`: its own Stripe account, or none where Mela collects, read once and handed to the start so a payment asks for the account once), starting a payment and saying how the buyer confirms it, reading it back, cancelling it, giving it all back, refunding part of it, and how much of Mela's fee has gone back. `PaymentProviders` picks one by currency (`forCurrency`: Stripe for pounds and Australian dollars, none for rupees yet) and finds one by name. Stripe Connect's own work, opening and onboarding accounts, wallet domains and webhooks, stays Stripe's, behind `StripeApi`. The money rows lose Stripe's names: `payment_intent_id` is `payment_reference`, unique with `payment_provider`; the order's `stripe_account_id` is `payment_account_id`; and `stripe_refund_id` is `provider_refund_id`. A checkout now keeps the account its payment was started on, so cancelling or reconciling it after the organiser reconnects Stripe asks the account that holds it (doc 20 had this broken), and a webhook naming any other account is ignored. Starting a payment answers with a `confirmation` that is a union by provider (only `STRIPE` today: publishable key, account and client secret), so the storefront gains one case per provider. Stripe's webhook payloads in the outbox keep their shape, so events queued before a deploy still parse. The publish check for payouts asks the providers instead of `stripeRegion`

### 435. Everything an organiser reads is in the currency it is about: a figure before any sale is in the organisation's own currency, a price field names its currency's sign, and a note says when sales are in another

**Instead of:** Converting existing sales to the new currency; or leaving the screens as they were **Why:** The owner switched Riverside Events to rupees and still saw pounds everywhere, rightly confused. Its pounds are what it sold in and are never converted (431), so the figures stay, and `SalesCurrencyNote` on Home and Finance now says so when the organisation's currency has no sales but others do. Four slips from decision 432 are fixed: the ticket and option forms said "Price (£)" and "Extra cost (£)" on any event, so they now take `currencySymbol` (Rs, A$, £, as `formatMoney` writes it); the storefront's basket total was always formatted as pounds; and refund entries in the audit log were written as pounds, so a refund's audit entry now carries its currency, with older ones read as pounds, the only currency sold before. An organisation that has sold nothing answers in its own currency (`reportCurrency`'s `fallback`, read only then), so a new rupee organiser starts at Rs 0.00. The sales chart's y-axis measures its labels (`width="auto"`), because "Rs 16.5K" did not fit a width set for "£22K". Event-level copy says "any payment processing fee", since Nepal's 5% already includes it. The seed adds Dhun Live, an invented Kathmandu promoter selling in rupees with a catalogue and 96 orders (`seedKathmandu`), and a seeded event can name its currency and timezone, so every screen can be checked in Rs

### 436. Rupees are paid through Khalti, the second payment provider: Mela collects, a checkout has at most one open Khalti payment, and only a whole late payment is refunded through it until rupee payouts

*Accepted, for the sandbox until Khalti's merchant agreement and the lawyer's view (427).* **Instead of:** Khalti's checkout widget in the page; or starting a fresh Khalti payment each time Pay is pressed **Why:** `KhaltiPayments` is a `PaymentProvider` for NPR over Khalti's ePayment API (KPG-2): `initiate` gives a `pidx` and a `payment_url`, the buyer pays on Khalti's page and comes back to the checkout with `?pidx&status`, and `lookup` is the only answer trusted, as Khalti requires. Its payee is Mela (`accountId: null`, 427), and it can charge only where `KHALTI_SECRET_KEY` is set, so a server without one keeps rupees unsold as before. Khalti can't cancel a payment link, which lives for 60 minutes, so a second link started while the first is open could be paid with nothing pointing at it, and Mela would keep money with no order. So a checkout keeps its open payment's link (`checkout.payment_url`): pressing Pay again goes back to the same link while Khalti says it can still be paid, a new one replaces it only once Khalti says it expired or was cancelled, and a promo change waits until then (`PAYMENT_IN_PROGRESS`, as for a Stripe payment whose money is moving). There is no webhook: the return to the checkout and reconciliation's lookup after five minutes are how a payment is heard of. Khalti's refund API has no idempotency key and returns no id, and Mela's own fee and the organiser's share are payout questions (slice 10), so the only refund made through it is a whole late payment, which can't be repeated into a second; an organiser can't refund a Khalti order yet (it reads as not refundable, and a cancelled event's run leaves it for a person), recorded in doc 20

### 437. Rupees can be paid through eSewa as well as Khalti, and the buyer chooses; a checkout never has two payments open, and what eSewa took that can't become an order is owed back by hand

*Accepted, for eSewa's test server until its merchant agreement and the lawyer's view (427).* **Instead of:** eSewa only for the buyers who ask; starting a new eSewa form each time Pay is pressed; letting a buyer switch wallet with the first payment still open; a refund queue in the platform console now **Why:** `EsewaPayments` is a `PaymentProvider` for NPR over eSewa's ePay v2. Nothing is sent to eSewa to start a payment: the API signs a form (HMAC-SHA256 over the total, the transaction id and the merchant code, checked against eSewa's test server, which turns any other signature away with 400) and the buyer's browser posts it, so the storefront's CSP gains eSewa's two form hosts in `form-action`. eSewa's status check, which needs the id and the exact total, is the only answer trusted; a stored payment keeps only the reference, so the transaction id carries the total: `<checkout>-<attempt>-<random>-<paisa>`. eSewa refuses an id it has seen ("Duplicate transaction UUID"), so each form is new, and a posted but unpaid one stays `PENDING` (at least 19 minutes on the test server) and could still be paid: while it is, starting another, through either wallet, is refused with `PAYMENT_STILL_OPEN`, as a second could be paid too and Mela would keep money with no order. A form never posted, or one eSewa let go, reads `NOT_FOUND` and is replaced. With two wallets for one currency, `PaymentProviders.offered` lists those set up for the checkout's currency (from the environment alone, so every checkout view carries `paymentProviders`), `POST /checkouts/:id/payment` takes `{ provider }`, and leaving it out takes the first, as before. Nothing is asked of a wallet until the buyer picks it, and changing wallet lets the first payment go only once its provider says it can never be paid. eSewa has no refund call, so `PaymentProvider.sendsRefunds` is false: a paid checkout that can't become an order is still closed as refunded, with `byHand` on its notice, the buyer is told the money is on its way back to their eSewa account, and `SUPPORT_EMAIL` is asked, first, to send it from eSewa's merchant portal; without that address it is logged as an error. An organiser can't refund an eSewa order, as with Khalti (436)

### 438. Phase N's slice 9, Nepali and Bikram Sambat dates, comes before slice 7, QR and ConnectIPS, and the QR network waits until the owner has spoken to a bank

*Accepted, at the owner's choice.* **Instead of:** Building ConnectIPS now from its docs against a stand-in, as Khalti was; building ConnectIPS and QR together from docs alone **Why:** Khalti and eSewa had test servers anyone can use; nothing in slice 7 does, so it would be built blind and reworked once real test accounts arrive. What was found, so nobody researches it again: **ConnectIPS** (NCHL, official docs at doc.connectips.com) is a form posted to `/connectipswebgw/loginpage` with `MERCHANTID`, `APPID`, `APPNAME`, `TXNID` (at most 20 characters, unique, a repeat is refused with 403), `TXNDATE` (DD-MM-YYYY), `TXNCRNCY`, `TXNAMT` in paisa, `REFERENCEID`, `REMARKS`, `PARTICULARS` and a `TOKEN` signed SHA256withRSA with the merchant's PFX certificate; its success and failure addresses are fixed when NCHL registers the merchant, and it adds only `TXNID` to them; `validatetxn` and `gettxndetail` (basic auth, a signed token over `MERCHANTID,APPID,REFERENCEID,TXNAMT`) answer `SUCCESS`, `FAILED` or `ERROR`, and `ERROR` means both never started and left without the OTP; there is no refund call; test accounts come by email from connectIPS support. **NepalPay QR** (NCHL, documented on the same site) makes a dynamic QR through NPI's `/qr/generateQR` with basic auth and the same kind of signed token, and a payment is heard of through NCHL's websocket or a confirmation API Mela would expose. **Fonepay** carries most of Nepal's QR payments but publishes no developer docs; its web payment (an HMAC-SHA512 signed redirect) and dynamic QR specs come with a merchant agreement through a bank

### 439. An event in Nepal gives its date in Bikram Sambat too, after the AD one, wherever a buyer sees it; slice 9 is three: these dates, then Nepali on the buyer's pages and emails, then the dashboard

**Instead of:** BS alone for Nepal; BS for every Nepali event, abroad as well; our own month table; Intl, which has no Bikram Sambat calendar **Why:** Nepal dates things in BS, and a poster says "Chaitra 6", so a buyer checks a ticket against it. AD stays first, because the payment, the email and every other system speak it, and BS follows as "· 6 Chaitra 2083 BS": on the event page, the home page's cards, checkout, the tickets page, the ticket PDF and the order emails, through `formatEventStart` and `withBikramSambat` in `@mela/i18n`. Only for a time in `Asia/Kathmandu`: a diaspora event in Sydney is dated as Sydney does. The day is the one in Nepal, and the library (`nepali-date-converter` 3.4, MIT, the most used, recently released) is handed local midnight of it, because it reads dates with the machine's local getters, which would give a UTC server and a browser in Sydney different days near midnight; a test runs it on machines in four zones. Only its day arithmetic is used. Months are spelled as Hamro Patro and posters spell them (Asoj, Chaitra; असोज, चैत), not the library's Sanskrit (आश्विन, चैत्र), and the tests pin dates Nepal published: New Year 2082 and 2083, Dashain and Tihar 2082. Its table ends at BS 2090 (about 2033 AD), after which nothing is shown rather than a guess. Nepali throughout is too much for one slice (about 700 lines of text on buyer pages and 1,600 in the dashboard), so it follows as 9b and 9c, and `bikramSambatFor` already writes Nepali (१ बैशाख २०८३) for them

### 440. The storefront speaks Nepali under `/ne`, through next-intl; the buyer's language is kept on the checkout and the order; Nepali dates are written by us, not by the browser

**Instead of:** A language cookie or `Accept-Language` at the same addresses; a home-made dictionary; leaving dates to `Intl` **Why:** The language is in the address, because event pages are cached for everyone (decisions 118 and 280): one address is one page in one language. English keeps every address it had and Nepali is `/ne/...` (`localePrefix: 'as-needed'`, no detection, no cookie), with a switch in the header naming the other language in itself. The switch is a plain link that loads the page afresh, because another language is another document; moving within the app would rebuild the root layout in the browser, the theme's inline script with it, which React refuses to render there. next-intl 4.14 (the standard library for the App Router, with Next 16's root params) moves every storefront page under `app/[locale]`, gives `Link` and `useRouter` that keep the language, and types every message key against `messages/en.json`; `messages.spec.ts` holds `ne.json` to the same keys, values and tags. Its extractor, which pulls in @swc/core and @parcel/watcher, is not used, so neither builds. Translated now: the site's header, footer and errors, the home page, the event page (with `EventPage` and `EventTicketList` taking labels, English by default for the dashboard's preview), the ticket picker, all of checkout (validation messages too, which the shared schema writes in English, so the form maps each by field; and every problem a buyer can meet, by its code, keeping the API's own English on an English page because it is the more specific), the tickets page and finding tickets. Legal pages, organiser pages, my data and reporting a problem stay English for now. Noto Sans Devanagari sits behind both faces, subset to Devanagari so English pages never fetch it. Money stays as wallets and receipts write it, "Rs 1,575.00"; dates are Nepali, AD and BS, and the AD ones are written by `@mela/i18n` from numbers alone, because a browser may carry no Nepali data (the Claude app's own Chromium does not) and would then rewrite the server's Nepali in English as it hydrated; a test holds ours to Node's full ICU every week for two years. The checkout keeps the buyer's language (`checkout.language`, set when it is made and again when payment starts, as a buyer may switch), Khalti and eSewa send them back to that language's page, and the order copies it (`order.language`) for the emails that come next

### 441. A buyer's emails, calendar entries and ticket PDF are in the language they bought in; the emails translate through use-intl's core, and the PDF embeds Noto Sans Devanagari

**Instead of:** A copy of each template per language; a home-made string table; HTML to PDF for the tickets **Why:** The order keeps the buyer's language (440), so the confirmation, a named attendee's copy, the reminder, a refund or cancellation, a late payment's refund and a ticket holder's cancellation are written in it, and the Find my tickets code in the language of the page it was asked from (`language` on the request, English if left out, so a request queued before is English). `@mela/emails` holds the words in `src/messages/en.ts` and `ne.ts`, in the storefront's ICU format, through `use-intl/core`'s `createTranslator`: next-intl's own core at the same version, so one message format serves pages and emails. The English is `as const`, so every call is typed against it, and a spec holds Nepali to its keys, values and tags. A template reads the language from context, so the shared frame, its `lang`, its footer and every link (`/ne/...`) follow without a prop on each component; the API builds its links through `storefrontPath`. Numbers in Nepali come out in Nepali digits; amounts and codes stay as receipts write them. The refund and cancellation wording moved from the API into the package, which fixed a wallet's refund saying the money went back to a card, and the tickets page's refund policy is in the order's language too. The PDF's built-in fonts stop at Latin, so any Devanagari name printed as `?`: it now embeds Noto Sans Devanagari (OFL, through `@fontsource`; its WOFF files, as fontkit's subsetter fails on WOFF2's glyph transform), splits each line by script so pdfkit shapes the Devanagari, and sets every run on Helvetica's baseline, since pdfkit places a run by its own font's ascender and Noto's is far taller. English PDFs are unchanged. Organisers' and Mela's own emails stay English, and so do the ones about someone's own data and about a reported problem, whose pages are

### 442. The dashboard speaks the language its user chose, kept on their account; no language in its addresses; numbers in messages name their numbering system

**Instead of:** A `/ne` prefix as the storefront has; a cookie alone; leaving `#` to the locale **Why:** The storefront puts the language in the address because its pages are cached for everyone (440); the dashboard's are private and drawn per request, so an address prefix buys nothing and costs every link. The language is the person's: `user.language` (`en` or `ne`, a CHECK holds it), returned by `GET /v1/me`, which every page already asks, and changed by `PATCH /v1/me` from a switch beside the theme in the account menu, so it follows them to any device and can later decide their own emails. A cookie, `mela_language`, carries it to the pages before signing in. next-intl runs without its routing: `src/i18n/request.ts` takes the account's language, else the cookie, else English, and the root layout sets `<html lang>` and puts Noto Sans Devanagari behind Inter. Labels that were data, such as the sidebar's, became message keys, and `SidebarPicker` and `ThemeSegment` take their words. A browser with no Nepali data (the Claude app's own Chromium is one) writes a `ne` number in Latin digits where the server wrote Devanagari, so a page hydrated there disagreed with itself; every number in a message now goes through `{count, number, count}`, a format that names its numbering system (`messageFormats` in `@mela/i18n`), in the storefront too, where it had only shown as Latin digits. The platform console is Mela's own and stays English. Part 1 is the frame every page shares; each area's pages follow in later parts, so until then a Nepali dashboard is Nepali around English content

### 443. The dashboard says a schema's English in the account's language by looking it up; figures stay in Latin digits; Mela's console stays English; a translation is checked by parsing it

**Instead of:** A field-by-field map per form, as checkout has; Nepali digits for every figure; a pattern to find a message's values **Why:** The shared schemas write English, and a Zod message given in a schema beats any error map, so a page has to replace it. The storefront's checkout maps each field and issue code to a key, which does not scale to the dashboard's dozens of forms; instead `validation`'s English values are the schemas' own words, and `useResolver` looks each refusal's message up and says its key in the account's language, keeping the English when there is none yet. `use-resolver.spec.ts` parses every auth schema's refusals and fails on one not covered. The error rewriting moved to `@mela/ui` (`withFieldMessages`), which checkout now uses too. Better Auth's refusals come from `useAuthCalls()`, whose table is `auth.errors`; the English one `auth-client.ts` keeps reads the same file, and a component that compares an error, such as an expired link, compares with that table's words, so it holds in either language. Figures are data, so amounts, counts in tiles and tables and a chart's axis stay as receipts write them, in Latin digits; a number inside a Nepali sentence is Nepali (442); a date in Nepali is ours, as on the storefront, with `formatDayMonthIn` for a chart's days. The platform console is wrapped in an English provider with `lang="en-GB"`, so a Nepali-reading member of staff still sees it in English, the shared sidebar and charts included (its language switch then shows English). `translationProblems` reads both languages with the ICU parser next-intl uses, `@formatjs/icu-messageformat-parser` at its version, so a select's branches (`up {Up}`) are words, not values, and a message that does not parse fails too

### 444. Every email is in its reader's language: an organiser's and an account's in the one they chose in the dashboard, a buyer's in the page's; the dashboard's words are one file per area

**Instead of:** Organisers' emails in English only; the organisation's language for its whole team; one message file for the dashboard **Why:** Decision 441 put a buyer's emails in Nepali and left organisers' in English, which leaves a Nepali-reading organiser with an English inbox about their own events. Each email to a person who has an account now reads `user.language` (442) through `UserDirectory`, which returns it with every summary: the welcome, password and two-step notices, sign-in methods, team invitations, role changes and removals, a failed scheduled publish, refunds owed, payout changes, Mela staff's notices and an urgent report, each rendered for each recipient, so two members of one team can read the same notice in different languages. An invitation goes in the invitee's language if they already have an account, else the inviter's. A new account starts in the language its person chose on the sign-in page, read once from the `mela_language` cookie at sign-up (`sign-up-language.ts`), so their welcome is already in it. A buyer's report keeps the page's language on the issue (`issue.language`, CHECKed), so the organiser's replies weeks later still reach them in it, and a my-data code goes in the page's language like a Find-my-tickets code. Notices now carry names, not English: a failed publish lists checklist steps by name and an urgent report its kind, which each email words for its reader; a notice queued before this still carries its English, which goes through unchanged. The refund-by-hand notice goes to Mela's own support inbox and stays English. The dashboard's messages are one JSON file per area (`messages/{en,ne}/<area>.json`, merged by `src/i18n/messages.ts`): a namespace lives in exactly one file, which `messages.spec.ts` checks, so areas are translated apart and in parallel without editing the same file

### 445. Stripe is offered wherever its currency fits, keys or none; shared packages declare that importing them does nothing

**Instead of:** Stripe hidden without the server's keys, as the wallets are; budgets raised to the leaked weight **Why:** Decision 437 offered each provider only where this server had its keys, which is right for Khalti and eSewa, which Mela collects through with its own. For Stripe it stopped a server without keys, such as CI's, from publishing a paid event or opening a paid checkout, where before it reached the payment step and said nobody was charged; twelve browser tests failed on the first push to run them. A Stripe payment lands on the organiser's own account, so its `payee` decides, and `startPayment` still refuses before asking Stripe when there are no keys. Separately, `/terms` had grown to 318.4 KB of shared JavaScript: `@mela/ui`'s barrel pulled `@mela/i18n` whole into every storefront page. `"sideEffects"` in both packages' manifests (`*.css` kept for the theme) brought it to 250.3 KB, and doc 11's budgets are rebased on that

### 446. CI skips a push that changes only docs and Markdown, and pushes wait for a finished feature flow

**Instead of:** Paying for overage minutes; a self-hosted runner on the owner's Mac; merging the three browser shards into one job; making the repository public **Why:** The repository is private, so GitHub Free gives about 2,000 Actions minutes a month, and a green run spends about 55: 17 in the checks job, 24 across three browser shards, 8 on the performance budgets and the rest on the image, secrets and duplication jobs. From 8 to 12 November 2026, 71 runs started, 45 of them for docs-only pushes, and GitHub stopped starting jobs at all. `paths-ignore` skips a run only when every file in the push is prose, so a code change can never ride along unchecked, and the commit hook still formats the prose. Doc 10's rule to push a finished, owner-tested flow rather than each commit already existed and had lapsed; it is now also the budget. Overage is $0.006 a minute, about $0.35 a run, which the owner can't fund before there is revenue. A self-hosted runner is free but needs the Mac awake and online, and duplicates the local gate it would be running. Merging the shards would save about 8 minutes a run, but would put the whole suite's load on one 2-core runner, where the CI-only races of decisions 381 and 382 live. Going public makes every minute free and turns CodeQL on, and waits on the owner and the name (doc 16)

### 447. The organiser chooses how an event's tickets go: email, and a paid phone channel the buyer picks one of; each message is charged to the organiser, recorded per message, and deducted from rupee payouts; paid channels are on rupee events only, for now

***Superseded by 453**: the buyer pays, every event offers it.* **Instead of:** Mela paying for every SMS out of its fee; SMS on every rupee order whatever the organiser wants; every enabled channel sent to every buyer; charging Stripe events now through the application fee **Why:** Doc 01 costed one SMS into Nepal's 5% fee, but a free event earns no fee and a 5,000-RSVP one would cost Mela about NPR 5,000 to 7,500, and WhatsApp and Viber cost more again. So the owner chose to let the organiser decide and to charge for what they choose: `event.ticket_channels`, email on and paid channels off by default, so nobody is charged for something they didn't turn on. The buyer picks one paid channel, so no order pays twice for the same tickets. A charge is the gateway's accepted segments times a price per channel and currency from `@mela/pricing`, kept on the message's row. On rupee events Mela collects the money (436), so slice 10's payouts can deduct charges with no new money movement; a Stripe event pays the organiser directly, so its charges would need the application fee at payment, which can't cover a resend afterwards, or debits from connected accounts. Those events stay email-only until that is designed. An organiser with only free events has nothing to deduct from and is invoiced once invoices exist (slice 12). Doc 07, "Tickets by phone"

### 448. Tickets go by SMS through Sparrow SMS, to Nepali mobiles proved by a code before payment; email becomes optional once a number is proved; the SMS is in the buyer's language, within one SMS in English and two in Nepali, with a short signed link

*Accepted; **its Nepal-only numbers superseded by 454**.* **Instead of:** Aakash SMS; a global gateway such as Twilio; sending without proving the number; an English-only SMS; the order's full token in the SMS **Why:** Sparrow publishes its API (token, sender, number, text, a credits check, refusal codes), answers over HTTPS, and also offers WhatsApp, Viber and international SMS, which 8c may need. Aakash's API docs aren't public. A global gateway costs several times a Nepali one for Nepali numbers and still needs Nepal's sender registration. The number is proved because a mistyped one sends the tickets and the buyer's name to a stranger, and because it becomes the key to the buyer's orders in 8b; a code costs about NPR 1 to 1.5. Only Nepali mobiles can be texted, so nobody can make Mela pay for premium or foreign numbers, and a daily ceiling on codes caps what an attacker can spend. Nepali is the buyer's language (441), at about twice the cost, so two SMS is its ceiling and a test holds it. The order's full token is 43 characters; a 96-bit tag under its own HMAC purpose keeps the SMS within one segment and opens nothing else. A paid message is sent at most once: a duplicate costs the organiser, while a missing one can be resent. Locally the SMS goes to Mailpit, so it can be seen and tested like email

### 449. Slice 8 is three parts: 8a SMS with the organiser's channels, charges and share buttons; 8b finding tickets and my data by phone; 8c WhatsApp and Viber, once the accounts exist. 8a and 8b are pushed together

*Accepted, at the owner's choice.* **Instead of:** All of it now, against stand-ins; WhatsApp and Viber only as share links **Why:** Mela sending through WhatsApp and Viber needs a business account on each, which needs the Nepal company, and message templates Meta and Viber approve; Sparrow has no test mode for either. Built now, it would be built blind and reworked, as decision 438 found for ConnectIPS. Share buttons need no account and no money, so they come in 8a for every order. A buyer who gives only a number can't get back to their tickets until 8b, so the two are one flow and go out in one push (446)

### 450. A postcode is required only for a UK address; elsewhere it is optional. Built in slice 8a

*Accepted, at the owner's choice.* **Instead of:** Required everywhere, as now; dropping the address on rupee events **Why:** `checkoutDetailsSchema` required a postcode for every country and checked its format only for `GB`, so a Nepali buyer who doesn't know theirs, which is common, was stopped at the details step. The UK keeps its required, checked postcode. The rest of the address stays asked for everywhere, since nothing yet says what an organiser uses it for in Nepal; dropping it is a separate question. It goes with 8a because 8a reworks the same step

### 451. Slice 8a as built: paid messages are their own module; the SMS link carries a short order token in its fragment, which the order API accepts; a checkout keeps the event's channels; an order with no email gets no email at all

**Instead of:** A `/t/:code/:tag` route that swaps the tag for the full token (448's design); the message log inside `ticketing`; reading the event's channels live at payment **Why:** The design had the storefront ask the API to swap an SMS's tag for the order's token and redirect. A tag in a path is logged by every proxy on the way, which the email's link avoids by keeping its token in the fragment, so the SMS does the same: the order API takes either token, telling the 16-character one from the 43-character one by length, each under its own HMAC purpose, so one can't be made from the other (`order-token.spec.ts`). The `message` table and `PaidMessages` are a module of their own, `messaging`, because checkout sends codes and ticketing sends tickets and neither should own the other's charges; `SmsSender` sits in `core/sms` beside `EmailSender`, and goes to Mailpit with no token, so locally every SMS can be read and browser tests read codes as they read emails. A deployment with no token offers no SMS, as the wallets do (445). A checkout keeps the event's channels from when it started, so an organiser's change can't strand a buyer half way; the order copies a number's proof only for a channel that checkout was offered. A buyer who gave only a number gets no confirmation, reminder, refund or cancellation email, since there is no address; their tickets come by SMS, and the other notices are a known gap (doc 20). On a new rupee checkout the country starts as Nepal, so the UK's postcode rule doesn't meet a Nepali buyer first

### 452. What an event costs its organiser beyond Mela's fee is a Charges card of its own, a row per kind; phone-only buyers show their number in order lists and can be searched by it; a checkout's error sits above the button that caused it

*Accepted; **its Charges card superseded by 453**.* **Instead of:** The SMS charge as a clause in the revenue tile (8a's first cut); one total with no breakdown **Why:** The owner's review of 8a: a charge in the revenue tile mixes money out with money in, and each new paid service would add another clause to it. The card lists each kind (`charges` in the sales summary, an entry per channel from the `message` rows, each with sent, refused, units charged, today's price and the total), says the charges come off the payout, and links to where the channels are set; it sits above Event details, beside the tickets, and appears once the event can run up a charge, so its price shows before the first. In order lists and Audience a buyer with no email shows their number, and Audience groups such buyers by number rather than folding them into one blank row; order search reads the phone too, with a trigram index as the other searched fields have (`order_phone_idx`). On the storefront a refused save, a refused payment start and a wallet's refusal each show just above their button rather than at the top of a long form, where the buyer wasn't looking

### 453. The buyer pays for SMS, not the organiser: one fee per order, at home or abroad, added to the total and to Mela's fee; every event offers it; a free order is email only

*Accepted, at the owner's choice.* **Instead of:** Organisers charged per message (447), with a Charges card (452); a fee per text; Mela paying on free orders; organisers paying on free events; an organiser setting to turn SMS off **Why:** The owner reversed 447: a buyer who wants a text pays for it, and WhatsApp and Viber will work the same way. One fee per order is known before the buyer chooses, where a fee per text depends on how many codes they ask for. Folding it into `platform_fee_minor` makes every path that already handles Mela's fee right without a new case: Stripe's application fee, a rupee payout, the organiser's net, a refund with fees. It is kept apart in `message_fee_minor` only so a receipt can name it. A free order has no payment to add a fee to, and Stripe's and Khalti's minimums are far above one text, so it is email only, as the owner chose. With nothing charged to organisers, their channel setting and the Charges card go

### 454. SMS reaches mobiles in a list of countries, read with libphonenumber-js on the server: Nepal through Sparrow, the UK, Ireland, the US, Canada, Australia and New Zealand through Twilio

*Accepted, at the owner's choice of Twilio.* **Instead of:** Twilio for every number; AWS SMS; any valid number anywhere; validating in the browser **Why:** The owner asked for SMS for every buyer and event. Sparrow reaches only Nepal and is far cheaper there; Twilio reaches the rest with one API and has test credentials. A list rather than "anywhere" because an open list is how SMS pumping fraud spends a company's money, and each country on it is priced under the fee and needs no sender registration Mela lacks. The mobile metadata is 95 KB, beyond the storefront's budget (doc 11), so the browser sends the country and the number as typed and the API decides, with one error, `PHONE_NOT_TEXTABLE`

### 455. Find my tickets and My data take an email or a proved mobile; an SMS code is six digits; only a number proved at checkout finds, exports or erases anything; those texts are Mela's cost

**Instead of:** A number on any order, proved or not; one field read as either; letters in the SMS code too **Why:** A number typed at checkout without a code may be a stranger's, so it must not open the buyer's orders, nor erase them. Only a number with a proved order is texted, so the page can't be used to text strangers or to spend Mela's money. A switch between email and mobile, with the mobile's country beside it, removes the guessing a single field needs (is `07700900123` a UK number?) and lets the code field say which keypad it wants. Erasing by a proved number takes the email on those orders with it, because the same person typed both

### 456. Box office sales, paid in cash, to the organiser's own QR or on their own card terminal, are priced exactly as online: the ticket, Mela's fee under the event's fee mode, and SMS if chosen. Mela never holds the money, so its fee is recorded on the order as owed by the organiser and settled from payouts. They are orders of kind `BOX_OFFICE` on the same inventory and tickets, idempotent by a key the door app makes

*Accepted, at the owner's choice (first no fee, then the same fee).* **Instead of:** No fee at the door; a smaller flat fee; a separate ticket stock for the door **Why:** The owner chose the same fee: a sale is a sale wherever it happens, and a door that is free would pull sales away from the checkout that pays for Mela. One price everywhere keeps headline prices honest (doc 00, rule 7) and means the buyer at the gate pays what the page says. The fee can't be taken at the moment of sale, so the order records it and `fee_settled_at` stays empty until a payout (slice 10) or an invoice (slice 12) settles it. One order kind, written through the same code, means the door, reports and refunds read it with nothing new; a key per sale makes a retry on a gate's flaky connection safe

### 457. Outlets and agents are members with a Seller role, event-scoped like door staff; an allocation sets places aside from capacity in `inventory_pool.allocated`, under the pool's CHECK

*Accepted, at the owner's choice.* **Instead of:** Door staff only; an allocation as a limit on shared stock; a separate pool per outlet **Why:** A seller signs in to the same door app and can sell only its own allocation, so nobody hands a café the whole event. Setting places aside, rather than capping, means an outlet can always sell what it was promised; a column on the pool keeps the one conditional update and the one CHECK as the guard for every way a place is taken, where a pool per outlet would split the organiser's own capacity numbers

### 458. A box office buyer's ticket is shown on screen, printed (A4 or 80 mm receipt width), emailed or texted; nothing is printed before it is sold. A box office SMS adds the buyer's SMS fee, as online, and its number is not proved

*Accepted, at the owner's choice.* **Instead of:** Pre-printed stock for outlets, activated when sold; SMS free at the door **Why:** Paper that is not yet a ticket is a ticket somebody can steal; printing at the sale removes the case. A receipt-width PDF serves the thermal printers counters already have. The SMS fee follows decision 453 so a text costs the same wherever it is bought. A number typed by a seller wasn't proved by its owner, so it opens no orders (decision 455)

### 459. A manager sets aside several tickets for one seller in one save, which lands whole or not at all; a ticket set to none with nothing sold leaves the seller's list. A sale and a change both lock the seller's `allocation` rows, then pools, each in id order

*Accepted, at the owner's request.* **Instead of:** One ticket per save, as first built; a save per ticket from the browser **Why:** Outlets are given a mix (entry, front of stage, a table), and a save per ticket meant opening the drawer once for each. One transaction means a refusal on the third ticket leaves the first two as they were, rather than half a change. One lock order for every writer is what keeps a seller selling while a manager edits them from deadlocking, which the sale's first version did not have (doc 07, "Box office")

### 460. When the API stops, the live hub ends its streams and refuses new ones with 503 `LIVE_RESTARTING`; once the server has stopped listening, each connection is closed the moment it falls idle. Requests in flight still finish

**Instead of:** Nest's `forceCloseConnections`; ending every request with 503 while stopping, as Fastify's `return503OnClosing` does; answering with `Connection: close` only **Why:** The dev API hung mid-restart whenever a dashboard tab was open, and stayed down until someone killed the old process. Inspected live: the process had stopped listening and was serving a live stream that had opened **minutes after** SIGTERM, on the one connection the dashboard's Next proxy kept to it. Nest's last step is `server.close()`, which closes the connections idle at that moment and waits for the rest, and Node goes on answering new requests on those, saying `keep-alive`. The hub ended the open stream, but its connection was still busy as the server closed, so it survived, and the EventSource reconnected on it 3 seconds later, inside Node's 5-second keep-alive timeout. Nothing ends a stream opened after the hub has shut, so it ran for its full 5 minutes and the cycle repeated (a probe saw it end at 15:52:48 and come back at 15:52:51). Next's proxy is not at fault: it aborts upstream when the browser goes, and keeps its connections alive because Node's global agent does since Node 19. A 503 alone was not enough: in the reproduction, a stopping process that only refused answered each 5-second retry on the same connection and did not exit until the client stopped. Closing a connection as it falls idle is what Go's `Shutdown` does; it lets a sale or a checkout in flight finish, which `forceCloseConnections` would cut. With both, the old process exits about 0.1 s after its stream ends (`apps/api/test/shutdown.test.ts`). The refusal is a `DomainError`, so a reconnect that reaches a stopping process logs an error; with the process now gone within a second that is rare

### 461. The database and Redis close in `onApplicationShutdown`, last: after the HTTP server has closed, and after the worker's running jobs have finished. Each worker stops taking jobs as the process is told to stop and waits for its running ones before that

**Instead of:** Leaving them in `onModuleDestroy`; a pause before disconnecting; relying on `@nestjs/bullmq` closing its workers first **Why:** Nest calls every `onModuleDestroy` first, then `beforeApplicationShutdown`, then closes the server, then `onApplicationShutdown`. `PrismaService` and `RedisService` let go in `onModuleDestroy`, so a request still being answered when the API was told to stop, a checkout on a deploy for instance, finished without them: ioredis does not reconnect after `disconnect()`, and the rate limiter, Better Auth's limits and live signals use that client. The worker was worse: `@nestjs/bullmq` closes its workers in `onApplicationShutdown`, so they went on taking jobs with Prisma and Redis already gone, and the test run logged `Unable to start a transaction` from them. `apps/api/test/shutdown.test.ts` holds a request and a job in flight across a stop and found `Connection is closed` in both processes. Today `@nestjs/bullmq`'s module happens to close its workers before Prisma and Redis close, since all three are global and Nest orders them by when it found them; `ReportingWorkerHost` makes that the rule rather than an accident, and stops every worker taking jobs at once. `PlatformSystemService`'s queue connections move to the same phase for the console's requests. The live hub still ends its streams in `onModuleDestroy`, because decision 460 needs that before the server closes

### 462. Up to four sessions build at once, each in its own git worktree on a local branch that is never pushed, and a lead session rebases each finished slice onto `main` and fast-forwards it in. Each stream takes decision numbers from its own range: A (money) 462–489, B (platform controls) 490–519, C (discovery) 520–549, D (gaps and currencies) 550–579. `pnpm test:e2e` takes a lock shared by every worktree, and `pnpm worktree:setup` gives each worktree a database of its own

**Instead of:** One session at a time on `main` (the rule until now); feature branches merged with merge commits; pull requests; a port and database per worktree for the browser suite **Why:** The owner asked for the rest of Phase N, discovery, platform controls and doc 20's open items in parallel. Git lets only one worktree check `main` out, so parallel work needs branches; keeping them local, rebasing them and fast-forwarding keeps `main` the one line that is pushed and deployed, which is what decisions 001 and 446 protect. The browser suite was the one real collision: every worktree shares the `mela` Compose project, and two runs started together both passed the port check minutes before binding, after which the second one's `DROP DATABASE mela_e2e WITH (FORCE)` destroyed the first one's database. A port block and database per worktree would also need a pooler per database and Next builds per port; a queue costs only waiting. The lock is a `mkdir` in the shared git directory with the holder's pid, cleared when its holder has gone. `e2e.sh` also stops calling `services:up` when every service already runs, because Compose resolves the storage container's bind mount against the calling checkout and would recreate it under the owner's `pnpm dev`. Each worktree's `.env` points at `mela_wt_<worktree>`, so `prisma migrate dev` there never meets a migration it doesn't know in the owner's database and offers to reset it. Decision ranges stop two branches taking the same number. `CLAUDE.md`'s "Work only on main" needs the owner's edit, because Claude can't change that file

### 463. An append-only ledger per organisation and currency records what Mela owes each organiser and is owed by them, for money outside the organiser's own Stripe account: an order's proceeds where Mela collected (a provider named and no account of the organiser's), and Mela's fee on a box office sale as a debit, given back if the sale is cancelled. Rows are written in the transaction that pays or cancels the order, once each by a unique `source_key`; amounts are signed `BIGINT`; a balance is summed at read time, with proceeds held until a number of days after their event's last end (7 for every organiser until slice 10's policy)

**Instead of:** A `balance` column updated in place; writing rows from an outbox handler after the fact; a trigger on `order` writing them; a stored `available_at` per row; Stripe orders in the same ledger **Why:** Slice 10 needs one place that says what each organiser is owed before a payout can send it, and decision 456 left Mela's box office fee recorded with nothing to settle it against. An append-only table is what doc 06 asks of financial tables, and it makes a balance auditable: every figure is a sum of rows that each name their source. Writing in the order's own transaction means an order and its ledger row exist together or not at all, and the unique `source_key` makes a replay from the confirmation page, a webhook or reconciliation write nothing, which `ledger.test.ts` proves by confirming twice at once. An outbox handler would leave a window where an order existed with no row; a trigger would hide money logic in SQL. Availability is worked out when read, from each event's last `ends_at` and the hold policy, so a change of an organiser's trust level (slice 10's policy, A3) moves their held money at once rather than leaving stale dates on old rows. Stripe orders stay out because their money lands in the organiser's own account and Stripe pays them out. `BIGINT`, because Rs 2.15 crore is past an int's paisa. The ledger's figures reach contracts as numbers through a safe-integer check. Seeded rupee orders now name the wallet that took them, so Dhun Live's Payouts page has a balance

### 464. Before Mela pays an organiser rupees, its staff check who the organiser is and where the money goes: a check per organisation, filled in by the owner (person or company, legal name, a nine-digit PAN, a company's registration number, address, mobile, bank, branch, holder, account number) with documents uploaded straight to the private bucket, then sent; staff approve, ask for changes with a note, or refuse, and only an approved check can be paid. Any later change to an approved check sends it back to staff. The account number is sealed with AES-256-GCM under a key derived from the server's secret for this purpose alone, bound to the organisation; screens name it by its last four, and an admin opens it only on purpose, which the platform log records

**Instead of:** Storing the account number in plain text; a column-level `pgcrypto` key in the database; a separate `DATA_ENCRYPTION_KEY`; a third-party KYC service; letting a change to an approved check keep it approved until staff look **Why:** Decision 427 has Mela collecting rupees and paying organisers out, so Mela, not Stripe, must know who it is paying: doc 03 asks for identity checks with payouts held for new organisers, and Nepal's rules ask for a PAN. A bank account number is the one secret here worth stealing, so it never leaves the API in a reply, and a database dump or backup holds only sealed text. GCM authenticates as well as encrypts, and the organisation's id as associated data means a sealed number copied onto another organisation's row fails to open rather than paying the wrong person. HKDF gives this purpose its own key from `BETTER_AUTH_SECRET`, so no new secret has to be set before deploying, and a key for bank accounts can't open anything else the secret signs; the value names its version (`v1.`), so rotating to a dedicated key later can tell old rows from new. `pgcrypto` would put the key in every query that touches the column. Documents are uploaded by signed URL for their exact type and size, and confirmed only once storage holds a file of that size; staff read them through five-minute signed links that open inline. Changing anything on an approved check sends it back, because approving an account and then letting it be swapped is exactly the fraud a check exists to stop. A refused check is final for its owner: anything fixable is a request for changes instead. The platform log gets its own module (`PlatformLogModule`), so `payouts` can record staff actions without importing the whole console

### 465. Rupee orders can be refunded. A provider says which refunds its own call can send (`sendsRefund`): Stripe any; Khalti only the whole of a payment nothing has gone back from, asked of Khalti's lookup first so one that went before a crash isn't sent twice; eSewa none. Every other refund is made with `by_hand` set, never submitted, skipped by the sweeper, and waits in the console's Refunds to send, where an admin marks it sent with the wallet's reference or not sent with a reason, which hands it to the same settlement any provider's answer goes through. Settling a refund of an order Mela collected writes a `REFUND` ledger row, less the share of Mela's fee given back with it when fees are included, which Mela works out itself

**Instead of:** Partial Khalti refunds through its call; refusing rupee refunds until Khalti adds a key; a separate by-hand table; the organiser bearing Mela's fee on a refund **Why:** Decisions 436 and 437 left rupee orders unrefundable until slice 10, because what Mela keeps of a refunded rupee order is a payout question and Khalti's refund call can't be repeated safely. With the ledger (463) the payout question has an answer, and the safe part of Khalti's call is the whole of a payment: Khalti refunds a transaction once, and its lookup then says `Refunded`, so a retry after a crash asks first and does nothing. Khalti's docs show partial refunds with an `amount` whose unit they contradict, and a lookup that says only `Partially Refunded`, so a partial refund through it couldn't be confirmed or safely repeated: a person sends those, as every eSewa refund, which has no call at all. Marking a by-hand refund settles it through `RefundSettlement`, so its tickets, the order's status, the buyer's email and the ledger follow exactly as for a Stripe refund, and `refund_sent_by_hand_named` holds a reference to whoever gave it. Nepal's ICT standard gives seven days, which the queue counts from the request. With fees included, Mela gives back its fee's share of what has been refunded so far, as Stripe does with an application fee, so the organiser's ledger carries only their own part

### 466. Mela pays an organiser rupees to its bank only when the owner asks, and only from what is available: proceeds past their hold, less refunds and the door fees owed. The amount comes off the ledger (`PAYOUT`) in the transaction that asks, under an advisory lock on that organisation and currency, so two requests at once can't both spend it. A payout is `REQUESTED`, then `APPROVED` by an admin while the organiser's check is still approved, taking the account on that check; then `SENT` when staff make the bank's bulk transfer file, which alone opens full account numbers; then `PAID` with the bank's reference, which stamps `fee_settled_at` on the door fees it netted, or `FAILED`. A payout cancelled (by the owner before approval, by an admin before sending) or failed writes `PAYOUT_RETURNED`. Holds and advances come from a `PayoutPolicySource`, which gives every organiser a new organiser's policy until stream B's per-organisation policy binds it

**Instead of:** Taking the money off at approval or when paid; a balance row locked `FOR UPDATE`; sending the full account number to the console; paying the account copied when asked; scheduling weekly payouts now **Why:** Taking the money off when it is asked for, not when it is paid, means a balance can never be promised twice: the second request reads what the first left, because the lock makes it wait for the first to commit, which `rupee-payouts.test.ts` proves by racing two. An advisory lock keyed on organisation and currency serialises exactly the requests that compete, with no row to create first. Money back is a row of its own, so the ledger stays append-only and a statement shows the round trip. The account is taken from the check when an admin approves, not when the owner asks: a bank change sends the check back to staff (decision 464), approval is refused until they approve it, and then the payout goes where staff last checked; after approval nothing changes it. The bank file is the only place a whole account number leaves the API, made once (it moves the payouts to `SENT`, so a second file can't pay twice) and logged with the payouts it held. A paid payout settles the door fees through its request, because those fees were taken off the balance it paid from; what no payout nets is A5's invoice. Staff steps are in the platform log, the owner's in the organisation's audit log, and each step emails the owner and finance in their language. Holds by trust level and advances need B1's policy, so the seam is there and its one binding gives `NEW` organisers' 7 days after the event and no advance; weekly payouts wait for the same policy to say who wants them

### 467. An organisation's VAT settings follow its country, which is its currency until organisations have one: a pound organisation keeps a UK VAT number at 20%, 5% or 0%; a rupee organisation gives its nine-digit PAN, which is Nepal's VAT number too, at 13% once VAT-registered or 0% with a PAN alone. The same two columns hold either. The contract carries any number and any known rate, and `vatSettingsFor(currency)` holds a save to the organisation's own country, answering `VALIDATION_FAILED` with the field

**Instead of:** A separate `pan_number` column; reusing the identity check's PAN (464); one schema that tries both formats **Why:** In Nepal a business has a PAN whether or not it is VAT-registered, and once registered its PAN is its VAT number, so one number and a rate say everything Nepal and the UK need: no number, nothing on invoices; a number at 0%, invoices under a PAN alone; a number at 13%, tax invoices. The identity check's PAN is what Mela checked about who it pays, and an organisation may sell before that check is done, so invoicing waits on neither. A format tried against both countries would let `301234567` become `GB301234567`, which is what the UK normalising did, so the country decides first. The prices already include VAT and `calculatePrice` already works at any rate, so 13% needed no change to pricing

### 468. Every paid rupee order an organiser with a PAN sells, online or for cash at the door, gets an invoice in the organiser's name in the transaction that pays it: a tax invoice when it charges VAT, otherwise an invoice under its PAN. Numbers start at 1 in each of Nepal's fiscal years (1 Shrawan to the end of Asar, on Nepal's clock) for each organiser, taken from `invoice_sequence` by one `INSERT … ON CONFLICT DO UPDATE … RETURNING` as the last statement of the payment, so a payment that rolls back gives its number back and the numbers have no gaps. An invoice is append-only, keeps the seller's name and PAN and the buyer's name as they were, shows the tickets with any VAT inside them, and names Mela's booking and message fees apart, as Mela's and not the organiser's sale. Buyers download it by their order's signed link, organisers from the order, as a PDF in English or Nepali dated in Bikram Sambat with AD beside it

**Instead of:** A Postgres sequence; numbering when the PDF is first asked for; one sequence for all of Mela; one invoice covering Mela's fees as well **Why:** Nepal asks a seller to issue an invoice for every sale, cash included, numbered in order within the fiscal year, and a sequence object can skip numbers on a rollback, which is exactly what an invoice series must not do. A counter row updated in the payment's transaction holds its lock until the commit, so payments of one organiser queue only for that last moment, and six paid at once in `tax-invoices.test.ts` get 1 to 6. Numbering at payment rather than on first download means the series follows the order of sales, which is what a tax officer checks. The organiser is the seller of the ticket, so the invoice is theirs; Mela's fee is Mela's income and goes on Mela's own invoice once Mela has a Nepal PAN (doc 20), so this one says the fees were paid to Mela alongside. The order's lines are read from the order, whose snapshot fields never change, and everything that could (the buyer's name, the organiser's name or PAN) is copied onto the invoice

### 469. Entertainment tax is reported per event for any days the organiser picks: the admission tickets kept on paid orders (sold, less those given back), at their price after their share of the line's discount, without the VAT inside them or Mela's fees, taxed at a rate the organiser can change, 5% unless they do. Owners, admins and finance see it, with a CSV for an accountant. The starting rate comes from `EntertainmentTaxDefault`, bound to the contracts' default until stream B's `tax.entertainmentRateBp` setting replaces it at integration

**Instead of:** Taxing everything on the order; Mela filing it; a rate per municipality now; refunds by amount lowering the base **Why:** Nepal's entertainment tax is levied by municipalities on admissions, at rates nobody has confirmed for concerts (doc 16), so Mela reports the base it can stand behind and lets the organiser apply their municipality's rate: Kathmandu is reported at 5% for cinemas and 3% at some venues. Add-ons, parking and merchandise aren't admissions. VAT is the state's and Mela's fee is Mela's, so neither is part of what the show sold. A ticket given back by quantity leaves the base, a cancelled or wholly refunded order kept none, while a partial refund of an amount leaves the admission it was on, since it was still sold and used. Each event is taxed once, rounded half up to the paisa as prices are, because a municipality assesses a show, not an order

### 470. Mela's fee on a door sale is owed until it is settled, by a paid payout that netted it (466) or by the organiser paying Mela directly. The console's Door fees owed lists what each organisation owes per currency, oldest first; an admin records a payment with the bank's reference, which, under the payout lock for that organisation and currency, settles every door fee still owed there, keeps a `fee_payment` row, and credits the ledger with a `BOX_OFFICE_FEE_PAID` row of exactly what it settled. The Payouts page's fees owed is the door fees not yet settled, read from the orders, and the organiser can download every door fee with when it was settled. A payment is a statement of fees, not Mela's tax invoice, which waits on Mela's Nepal PAN

**Instead of:** An amount typed by staff; settling sale by sale; charging the organiser's card; a monthly invoice now **Why:** An organiser paid through Stripe never has money passing through Mela, so its door fees can only be paid to Mela directly, and a rupee organiser may owe more than its payouts net. The settled amount is what the `UPDATE … RETURNING` settled, never a figure from the screen, so a payout settling some of the same sales at the same moment can't have them counted twice, and the payout lock makes the two queue anyway. The ledger already took each fee off when the sale was made, so a direct payment adds back what it paid, and the balance comes back to what the organiser is owed. The fees owed figure comes from `fee_settled_at`, because netting by a payout writes no ledger row of its own and the ledger alone couldn't say what is left

### 490. Mela's settings live in `platform_setting` (key, JSONB value, who and when), each key typed by `PLATFORM_SETTINGS` in `packages/contracts`: a zod schema and a default. A key with no row has its default; every stored value is parsed through its schema on the way in (422 `VALIDATION_FAILED`, fields under `value.`) and on the way out, and one that no longer parses falls back to its default and is logged. `PlatformSettings` caches all of them for 30 seconds per process; `SettingsChanges` publishes on Redis channel `platform:settings-changed` after each change commits, and every API and worker process drops its copy at once (the process that made the change drops its own without waiting for Redis). A reconnect drops everything, because messages in between are lost. Every change is one transaction with a `PLATFORM_SETTING_CHANGED` platform log entry carrying its reason and `before → after`; a change that changes nothing logs nothing

**Instead of:** A table per setting; env vars; a feature-flag service such as Unleash **Why:** Settings are few, read on hot paths and changed rarely, so a typed registry and one cached read is the whole need. A table per setting makes each new one a migration; env vars need a deploy and leave no record of who changed what; a flag service is another system to run for eight keys. JSONB is allowed here (doc 06 keeps it for snapshots) because nothing queries inside a value: it is read whole, by key, and parsed. Fee and SMS settings hold only the currencies staff set, over the code's `FEE_SCHEDULES` and `MESSAGE_FEES`, so `packages/pricing` stays pure and a currency stream D adds is priced the moment it exists. The 30-second time to live bounds a lost message, and the integration test proves a second process hears the change

### 491. Each organisation's terms are an `organization_policy` row: `trust_level` (`NEW`, `STANDARD`, `TRUSTED`), limit and feature overrides (JSONB, parsed by `limitOverridesSchema` and `featureSwitchesSchema`), `payout_hold_days` and `advance_limits` per currency. No row reads as `NEW` with nothing overridden, so making an organisation writes nothing here and no other module changes; the migration made every existing organisation `STANDARD`, because each was already selling. `OrganizationPolicies` in the new `platform-settings` module is the read API other modules use: `policyFor`, `feeScheduleFor`, `chargeTermsFor`, `effectiveFees` and `payoutHoldDaysFor`, cached per organisation like the settings and dropped on the same channel. Staff change a policy through `PATCH /v1/platform/organizations/:id/policy` with a reason, logged as `ORGANIZATION_POLICY_CHANGED` with each changed field's before and after

**Instead of:** Columns on `organization`; a row made when the organisation is **Why:** `organization` is the organizations module's table and its state machine; a policy is Mela's view of a tenant, changed only by staff, so it lives with the console's other powers. A row made at sign-up would touch Better Auth's organisation hook in another module for no gain over reading a missing row as `NEW`. Overrides are JSONB because they are a handful of keys set by hand, never queried across organisations; the money in a policy that is queried, the fee, has typed columns (494)

### 492. The limits are declared in `ORGANIZATION_LIMITS` in `packages/contracts`, each with a hard ceiling and a default for `NEW` and for `STANDARD` (`TRUSTED` has the standard ones): live and total events, ticket types per event, team members, guest emails and SMS a day, images per event and box office sellers, plus organisations per account. A setting or an override is a number from 0 to the ceiling, so staff can lower a limit and never raise one past what the code allows. B2 enforces them

**Instead of:** Limits only in code; limits only in settings **Why:** Code alone can't be lowered for one abuser without a deploy; settings alone could be typed past what the system was built to carry. A ceiling in code and a lower number in data gives both

### 493. The switches are `FEATURES` in contracts: SMS, box office, Stripe, Khalti, eSewa, discovery listing, guest lists and attendee reports. A platform-wide value and a per-organisation override each; a switch nobody set is on. B3 enforces them

**Instead of:** Off by default **Why:** A feature that ships should reach everyone unless staff decide otherwise; off by default would hide every new switch until someone found the row

### 494. A negotiated fee is an `organization_fee_override` row with typed columns: `currency`, `percent_bp`, `fixed_minor`, `cap_minor`, a half-open window `[valid_from, valid_to)`, `reason` and who made it. CHECKs hold each range and a reason of at least ten characters, and an exclusion constraint (btree_gist on organisation, currency and `tstzrange`) stops two overlapping for one currency, so a race between two staff ends with one 204 and the rest 409 `FEE_OVERRIDE_OVERLAPS`. An override never starts in the past (422 `FEE_OVERRIDE_IN_PAST`, a minute's grace for clocks). One that has begun is ended, never edited or deleted; one scheduled ahead is withdrawn by deleting it, since nothing was charged on it. An organisation's fee in a currency resolves override in force, then the platform setting, then the code's default, and the console shows which

**Instead of:** A JSONB fee in the policy; editing an override in place; overlap checked only in code **Why:** A fee is money, so it gets the same treatment as a price: integer columns, checked by the database. An override edited in place would leave orders charged on its old terms unexplained. A check in code alone loses the race the integration test runs; the constraint can't

### 495. A checkout carries the terms it was opened on: `fee_percent_bp`, `fee_fixed_minor`, `fee_cap_minor`, and `sms_fee_home_minor` and `sms_fee_abroad_minor` (null where the currency has no SMS price, which means SMS isn't offered). `priceOf` prices from those columns, never from today's settings, and the order copies the schedule onto its own three columns, so every order says what it was charged on. `calculatePrice` now takes the SMS fee as part of the `message` it is given, resolved by the caller, so `packages/pricing` stays pure. A box office sale is priced and recorded on the organisation's terms at the moment of sale. Older orders keep null rather than a guess. The catalog's snapshot carries the organisation's fee per currency, cached, so the buyer's event page, the ticket board and the box office quote the fee checkout will charge without an extra statement on a warm path

**Instead of:** Re-reading the fee at payment; recording only an override's id **Why:** Staff changing a fee must never change the price a buyer is looking at: the integration test opens a checkout, adds an override, and pays the old price. Recording the numbers rather than a reference means an order explains itself even after the override is withdrawn, as doc 06 asks of every order

### 496. Limits refuse with 409 `LIMIT_REACHED`, `meta: { limit, used, max }`, and are checked inside the transaction that writes, after a transaction-scoped advisory lock (`pg_advisory_xact_lock`) on the organisation and the limit, so two creates racing at the last place run one after the other and the second sees the first. The module that owns the rows counts them (`assertRoom(transaction, { key, count })`), so no module reads another's table. Enforced: total events on create, live events (published and not over) on publish, scheduled publishes included; ticket types and images per event, scoped to the event; the team on invitation, an open invitation holding a place; box office sellers when someone first gets an allocation; organisations per account on creating one and on accepting an invitation. A limit is the override, else the trust level's default from settings, never above the ceiling in code. The image limit replaces `TOO_MANY_IMAGES`, whose ceiling it keeps. Modules that own a count register it, so `GET /organizations/:orgId/plan` and the console show what is used. Integration tests make each organisation `STANDARD` unless they ask for `NEW`, because most of them aren't about limits

**Instead of:** A counter column per limit; checking before the transaction; 403 or 429 **Why:** A counter must be kept in step with every create and delete, and drifts; a check outside the transaction loses the race the test runs three-wide. 403 says the person may not, which isn't true, and 429 says to slow down; 409 is a request that is fine but conflicts with the organisation's state. Transaction-scoped locks are the kind PgBouncer's transaction mode allows

### 497. Daily limits (guest emails, texts) are a ledger, `organization_daily_usage`, one row per organisation, limit and UTC day. Guest emails are taken from it in the guest's own transaction by one `INSERT … ON CONFLICT DO UPDATE … WHERE used + n <= limit RETURNING`, so concurrent sends can't pass it and an import takes all its emails or none. Texts are counted when sent (`recordDaily`) and never refused there, because the buyer has paid; once the day's count reaches the limit, `assertDailyRoom` stops new phone codes (checkout says SMS isn't available) and texted box office sales

**Instead of:** Counting `order` or `message` rows by day; refusing a paid text **Why:** Counting rows needs a range scan on another module's table and can't refuse atomically. Refusing a text a buyer has paid for would take their money for nothing; stopping the next code means no one pays for a text past the limit, at the cost of the few in flight. UTC is the one day every process agrees on; the Plan page says when it resets

### 498. Each feature in `FEATURES` is on for an organisation unless its own override or the platform's `features` setting says off (`FeatureGate`, read from the cached policy and settings). Where it is enforced: `@RequireFeature` on a route, which `PolicyGuard` checks after the member checks and refuses with 403 `FEATURE_OFF` (`meta.feature`) — guest lists and the whole box office; `PaymentProviders.offeredTo` and `choose`, which leave out a provider switched off, so checkout neither offers nor charges through it and `canCharge` (publishing, baskets) follows; checkout's SMS offer and phone codes, and the box office's texted sales and SMS countries; a buyer's attendee report; and staff approving an event for listing. `/v1/me` carries each membership's `features`, and the dashboard hides the Guests and Box office tabs and the door app the box office where they are off

**Instead of:** Checking in each service; a third-party flag service; hiding in the dashboard only **Why:** A decorator keeps the rule beside the route's other policy, read in one place, and a test can see it. The few that aren't one route (payments, SMS, reports, listing) check where the decision is made. Hiding without refusing would leave the API open to anyone who knows the address. An organiser keeps reading reports already made when reports are off, because they are theirs to answer

### 499. Mela staff (admins and support) can view an organisation's dashboard read only, for 30 minutes at a time, through a `platform_view_grant` they start from its console page with a reason. `PolicyGuard`, finding someone who isn't a member, asks for their open grant on that organisation; with one, and a platform role still held and 2FA as the console needs, they read as an admin, every other method is 403 `READ_ONLY_VIEW`, and the path of each read is added to the grant (distinct, at most 200). One open view per person (a partial unique index); starting another ends the last. `/v1/me` returns `viewing: { membership, expiresAt }`, which the dashboard makes the active organisation, with a banner and Exit throughout. Start and end are in the platform log, the end listing the pages opened; a view that ran out is closed and logged when its owner next starts or ends one

**Instead of:** Impersonating the organiser's account; read-only API keys; screenshots on request **Why:** Impersonation would act as a person who never agreed to it, and every write would be theirs in the audit log. A grant is staff acting as staff, visibly, for a short time, and the guard refuses writes in one place before any module runs, which the route walk proves. Logging each request would flood the log; the distinct pages, kept on the grant and logged once, say what was seen

### 500. The console has a Settings page, grouped as fees, SMS prices, limits, features, holds and tax, where each setting is edited through typed fields (`SETTING_FORMS`: percent and money parsed without floats, limits up to their ceilings, a switch per feature, a currency left empty keeping the code's default) and saved in two steps: the fields, then a review listing each changed field before and after, with the reason the platform log keeps. Notices to organisers are `platform_announcement` rows, written in English and Nepali, with a severity, an audience (everyone, one currency matched on the organisation's own, or chosen organisations, each held by a CHECK) and a window; ending one early moves its end to now, so none is deleted. `GET /organizations/:orgId/announcements` gives a member those showing that they haven't put away (`announcement_dismissal`, one row per person, so it stays away on every device), and the dashboard shows them as banners in the person's language

**Instead of:** A JSON editor for settings; notices by email; dismissal in the browser's storage **Why:** A JSON box would let staff type a shape the schema then refuses, and show no diff; typed fields can show exactly what changes. Email reaches the owner and not the team who work the dashboard. A dismissal kept in one browser comes back on the phone; a row follows the person

### 520. Cities, venues and artists are platform tables, shared by every organiser and owned by a new `discovery` module. Cities are reference data written by a migration, in English and Nepali (15 to start: the valley, Nepal's large towns, and diaspora cities); venues and artists have slugs, are created by organisers and merged by staff, and a merged one keeps its slug with `merged_into_id` so old links still land. Built in slice C1

**Instead of:** A city, venue and lineup per organisation; free text only **Why:** Two promoters booking one band at one hall have to point at one artist and one venue, or an artist page can't list "dates at home and abroad" (doc 12, Phase 7). Cities are curated because the listing is browsed by them and a typo would split one in two; they are in a migration, not the seed, because every deployment needs them and a backfill reads them. The `discovery` module depends on no business module but media, so the catalog and events can depend on it without a cycle

### 521. An event gains `city_id`, `venue_id` and a lineup (`event_artist`, in billing order, tenant-owned through `(event_id, organization_id)`). `event.city` stays as the address line's town. The migration placed existing events whose town matches a city's English name; anything else is listed, just not under a city, until its organiser picks one (slice C3)

**Instead of:** Replacing the free-text columns; matching fuzzily **Why:** The address and the listing are different questions: "Jhamsikhel Road, Lalitpur" is where to go, Lalitpur is where it's browsed. A fuzzy backfill would place events wrongly with nobody to notice; an exact one places Dhun Nights in Lalitpur and Dashain Sanjh in Sydney and leaves Bristol and Bath, which aren't cities yet, for staff

### 522. Search is Postgres (decision 017): a stored generated `search_vector` on `event` with the `simple` configuration (name, then summary, then venue and town), a GIN index, and `pg_trgm` word similarity on event, venue, artist and city names for typos, at a threshold of 0.5 set for the statement's own transaction. A buyer's words become a prefix `tsquery` of letters, marks and digits only, and the statement is a union of index lookups

**Instead of:** An English stemming configuration; `ILIKE '%…%'`; Typesense now **Why:** Nepali has no stemmer in Postgres and an English one stems half a mixed name; `simple` keeps Devanagari words whole (a vowel sign is a mark, so it isn't a word break). Generated by Postgres, no code path can forget to write it. pg_trgm's default 0.6 misses "kathmndu" (0.58); 0.5 still refuses unrelated words. The prefix form makes instant search find "Dhun Nights" from "dhun nig". Building the query from letters only means nothing typed is read as tsquery syntax. Prisma can't declare a generated column, so the schema carries the expression as its `dbgenerated` default exactly as Postgres prints it, which keeps `migrate diff` empty

### 523. A card's all-in "from" price is a projection: `event_listing.from_price_minor`, worked out every minute by the catalog's worker for listed events still to come whose price is over a minute old (200 a run, never-priced first), using the event page's own `availability` code. Discovery owns the table and the write; the catalog says what the price is

**Instead of:** Pricing every card on every request; recomputing on every catalog write **Why:** Doc 00 rules 2 and 7: the server works out the price, fees included. Pricing on request costs four statements a card and can't be filtered or sorted in SQL, which the price filter needs. Recomputing on writes would couple every ticket, option, fee and stock change to discovery and still miss a sale window opening or a ticket selling out. Reusing `availability` means a card can be a minute behind its page but never disagree about how a price is made. A minute matches the storefront's own cache (decision 118)

### 524. The listing reads each event's next date with `DISTINCT ON (event_id)` over occurrences still to end, served by the new `occurrence_ends_at_starts_at_idx`, and what may be listed through a partial `event_listed_idx` on `(city_id, event_type)` whose predicate is exactly the listed rule. Measured on 50,000 occurrences (12,500 events, three-quarters of the dates in the past, a fifth listed): first page 31 ms, a deep page 19 ms, a city 11 ms, a category in one week 25 ms, never a read of a past date; search 61-126 ms, its event arms through `event_name_idx`

**Instead of:** Ordering straight off the occurrences; a lateral subquery per event **Why:** Doc 20 asked for a measurement rather than a guess. The first statement, ordered by `starts_at` straight off `occurrence`, made the planner walk `occurrence_starts_at_idx` from the oldest date and discard 37,500 past ones (39 ms, growing with history for ever); a lateral per listed event cost 33 ms. With `DISTINCT ON` the order can't come from that index, so the planner reads only upcoming dates. At this size it rightly seq-scans `event` for a prefix word (13 ms against 28 ms through the GIN index); the venue and artist arms seq-scan too, which is the planner under-costing word similarity, and is in doc 20. The plans are in the stream's notes, `stream-c-c1-explain-plans.txt`, and the data that made them in `stream-c-c1-explain-fill.sql`

### 525. One public listing, `GET /v1/public/events`, with `q`, `city`, `artist`, `venue`, `organizer`, `category`, `from`/`to` (a window a date overlaps), `price=FREE`, `maxPrice` with `currency`, `abroad` and `featured`, all optional and combined with AND; keyset paged on the card's (start, id) with an opaque base64url cursor and one extra row instead of a count; one card per event at its next date. A card gains its category, place, organiser slug, all-in from price, end and `updatedAt`. Unknown parameters are refused (422), and so is a cursor that doesn't read back

**Instead of:** Offset pages; one card per date; separate endpoints per page **Why:** Buyer feeds keep cursors (decision 150): a deep page costs the same as the first and a new event can't put a card on two pages. One endpoint means the city, artist, venue and organiser pages are the same query with one filter, so `LISTED` is written once. `maxPrice` needs a currency because a number means nothing across rupees and pounds. `abroad` is a listed event in a known city outside Nepal, which is what "Nepali events abroad" means while the diaspora cities are curated (520)

### 526. Cities, artists, venues and organisers have public pages (`GET /v1/public/{cities,artists,venues,organizers}/:slug`, and the city list). A city always exists; an artist, venue or organiser only once something listed — past or future — points at it, and a suspended organiser never; otherwise 404, the same as no such slug. Each says how many listed events are still to come

**Instead of:** Pages for everything; pages only with upcoming events **Why:** A private event's lineup and venue must not be discoverable by guessing a slug. Past listed events count, so an artist page doesn't vanish between tours. Every list, search, count and page uses one `LISTED` fragment, and `discovery-visibility.test.ts` holds each to it

### 527. An organisation's public profile is `about` (2,000 characters) and up to five `profile_links`, held by CHECKs; its logo is the organisation's own `logo`, shown only when it is an `https` address. Edited in Settings in slice C3

**Instead of:** A profile table; a JSON column **Why:** Two columns on the organisation are the whole of it today. Links are a list of addresses and the storefront names them by their host

### 528. The home page's Featured shelf is `event_listing.featured_rank`, set by staff in the console (slice C3), lowest first, up to 12; while none is featured it falls back to the soonest listed events

**Instead of:** A flag on the event; sorting by sales **Why:** Staff choose what Mela leads with; an empty shelf would look broken, and the soonest events are the honest default

### 529. The storefront's filters live in the address as words (`/events?city=pokhara&category=gigs&when=weekend&price=under-2500-NPR`), and every filter is a link rendered on the server; search is a GET form that becomes instant search once its 2 KB client part loads, replacing the address after a 250 ms pause. Any change starts again at page one, and "More events" is a link carrying the cursor

**Instead of:** Controlled selects and client-side fetching; offset pages **Why:** Doc 11 asks for filters that render on the server and work without JavaScript, which links do by construction; a filtered list can be shared and the back button undoes a choice. Replacing the address rather than fetching in the browser keeps one code path for results, cached for a minute like every other read (decision 118). A price band carries its currency because a number alone means nothing across rupees and pounds, and the bands offered are those of the currencies on show, so no table maps a country to a currency

### 530. Structured data names each event by its most specific schema.org type (a gig or club night a MusicEvent, a festival a Festival, theatre a TheaterEvent, sport a SportsEvent, a conference a BusinessEvent, community a SocialEvent), with its lineup as performers (Person), its venue as a Place with its page, and its organiser as an Organization with theirs. Listings are an ItemList; artist, venue and organiser pages describe themselves. The sitemap lists both languages of every page with `alternates`, events with their `updatedAt`, and the city, artist, venue and organiser pages that have something on

**Instead of:** Event for everything; a sitemap per language **Why:** Search engines show more for a typed event. An artist is a Person because Mela doesn't know which are bands. One sitemap with alternates is how Google asks for a site in several languages

### 531. The home page is Featured (staff first, the soonest otherwise, less the poster's event), This week, Browse by city, Browse by category, Nepali events abroad and On sale now, each streamed on its own and left out when empty, except On sale now. A day starts at midnight in the chosen city's timezone, or else Nepal's on a Nepali page and the UK's on an English one. Shelves scroll sideways on a phone and are grids from `sm` up. The `/ne` home is its own canonical

**Instead of:** One long grid; the reader's own timezone **Why:** A day must be one day for the cache to answer it (decision 118), so it can't be the browser's; the language is the best signal of where a reader is. A phone shows a card and a bit, which reads as more to swipe. The `/ne` home said `/` was canonical, which told search engines to drop it

### 532. The event form places an event: a city from Mela's list, a venue picked from a search or typed (found or made in that city when the event is saved, by name, ignoring capitals), and a lineup of artists picked or typed (found or made by name) in billing order, up to 30. `cityId`, `venueId` and `lineup` are optional on the event's `POST` and `PATCH`, so an edit that leaves one out keeps it; a chosen venue brings its city; an unknown one is 422 `UNKNOWN_PLACE`. Venues and artists are resolved before the event's transaction on the platform client, and the lineup written inside it on the tenant client. Only the organiser's own `GET` and a save's answer carry the lineup

**Instead of:** A separate create step for venues and artists; carrying the lineup on every event read **Why:** One field that searches and creates is how organisers already think of "the venue": nobody should stop to register a hall. Venues and artists belong to no organisation, so the tenant client rightly refuses them; one made by a save that then fails is unused, and staff merge duplicates. The query budgets caught the lineup adding a round trip to checkout, the door and every list, which don't need it

### 533. The console's Discovery page: the featured shelf saved whole in order (up to 12, listed events still to come only), duplicate artists and venues merged into the one kept (lineup places and events move across, the duplicate forwards with `merged_into_id`, chains flattened to one step), and cities added or changed (the slug stays, because it is in every link). Support reads it, admins change it, and each change and its platform log entry (`DISCOVERY_FEATURED_CHANGED`, `ARTIST_MERGED`, `VENUE_MERGED`, `CITY_ADDED`, `CITY_CHANGED`, with targets `ARTIST`, `VENUE`, `CITY`) are one transaction, each module writing its own tables. English only, like the console

**Instead of:** Ranking one event at a time; deleting the duplicate **Why:** Saving the whole order means two staff can't each move half of it. Deleting a duplicate would break every link to it and every lineup that names it; forwarding keeps both working. A venue merge moves events, which are the events module's rows, so it is that module's write in the same transaction

### 534. The organiser's public profile is edited in Settings, on a Public profile tab, in English and Nepali: a few paragraphs about them and up to five https links. The event header's listing chip shows only for an event its organiser asked to list

**Instead of:** A separate profile page; showing "in review" for every published event **Why:** Settings is where an organiser already names and colours their organisation. The chip said "In review for listing" on private events nobody asked to list, which was wrong and alarming

### 550. One `emailInput` and one `singleLine` helper in `packages/contracts/src/text.ts` take every email, name, address line, organisation name, VAT number, phone, timezone and sign-in password. An email is trimmed, lower-cased and at most 254 characters; a single line is trimmed, bounded, and refuses control characters, line and paragraph separators and bidirectional controls, while keeping the zero-width joiners Nepali and emoji are written with

**Instead of:** A length cap alone; refusing every Unicode format character (`\p{Cf}`); stripping the characters silently instead of refusing **Why:** Names reach email subjects, PDFs, CSV cells and the audit log, where a line break splits a header or a cell. Stripping would save something the buyer didn't type, and `\p{Cf}` would break Devanagari conjuncts. One helper means a new input can't forget either rule

### 551. Every query schema is a `strictObject`, so a misspelt filter is a 400 `VALIDATION_FAILED`. The dashboard's `readListParams` drops an address parameter the schema doesn't know instead of failing the page

**Instead of:** Leaving queries loose and checking in each controller; one global `forbidNonWhitelisted` pipe **Why:** `…/orders/export?evnetId=` used to export every event's orders without a word. Write bodies were already strict. A list page's own address carries parameters no API call does (`?order=` on a link to an order), so refusing the API's unknowns must not refuse the page

### 552. A refund request's rules per `kind`, checked in one `superRefine` on the one object: `FULL` names no tickets, add-ons or amount; `ITEMS` names at least one ticket or add-on and no amount; `AMOUNT` has an amount and nothing else to choose

**Instead of:** A `discriminatedUnion` of three objects **Why:** The union was built and worked, but nestjs-zod's DTO classes extend the schema's type and cannot extend a union, and the generated client would have changed for every caller. The rules are the same and the OpenAPI shape and `RefundSelection` type are untouched, which keeps the refunds module (stream A's) as it was

### 553. An event's own minimum age is a floor for every ticket at checkout: the basket asks for the older of the event's age and its oldest ticket's

**Instead of:** Leaving the event's age as a label for the page only; asking only when a ticket names an age **Why:** The event page says "18+" for everyone in an order, and Moonlight Jazz Night, seeded 18+, checked out with no age box because the basket read ticket ages only. A ticket can still ask for more

### 554. Find my tickets and My data disable their fields and buttons until the form has hydrated, with one `fieldset disabled` (`FieldsetUntilHydrated` in `@mela/ui`)

**Instead of:** Uncontrolled fields; copying the typed value into the form's state on mount **Why:** HeroUI's `TextField` is controlled inside, so React Aria hands the input a `value` and an uncontrolled field is not on offer; reading the DOM on mount races the first re-render. Disabled fields cannot lose text, look disabled (HeroUI styles `:disabled`), and need no change in a field. The cost is a moment of waiting on a slow phone, instead of typing that vanishes

### 555. A calendar file folds each line at 75 octets, by code point so a character is never cut, and `DTSTAMP` is when the file was made (`toIcs(event, madeAt = new Date())`)

**Instead of:** Folding by UTF-16 unit with a lower limit; leaving `DTSTAMP` as the start **Why:** A UTF-16 cut split an emoji's surrogate pair, and `encodeURIComponent` of the file threw `URIError` on the storefront's order page. RFC 5545 counts octets, and `DTSTAMP` is the time of the object's creation

### 556. `suggestEmail` leaves alone a list of real providers (`gmx.com`, `mail.com`, `msn.com`, `mac.com` and about thirty more), as it does the common ones

**Instead of:** A lower typo distance; suggesting but asking first **Why:** `mac.com` is two edits from `me.com`, and a wrong "correction" sends tickets to a stranger. The list errs long, and a slip near a common provider is still corrected

### 557. `attempt()` returns `fields` (`meta.fields` of a `VALIDATION_FAILED`), and `applyFieldProblems` in `@mela/ui` sets each on its own field when the form holds it, worded by the dashboard's `useSayFieldProblem`. Only the order buyer form uses it so far

**Instead of:** Wiring every form at once; reading `meta.fields` inside each form **Why:** The helper is the shape every form will want, and one form proves it. Wiring 35 call sites in one slice would be a sweep nobody can review

### 558. Email text that is muted, danger or in the brand colour is re-tinted on the dark card, to at least 4.5:1: `readableOnDark` mixes the colour towards white until it passes, and each email writes its own brand colour into the style block

**Instead of:** A second hand-picked dark hex per brand colour; leaving dark mode alone **Why:** The brand colours were chosen as shapes (3:1) and the house red reads 2.4:1 as words on the dark card. Mixing keeps each hue, covers all ten brand colours and the danger red with one rule, and `dark-mode.spec.tsx` fails an email with coloured text that has no class to re-tint it

### 559. The two numbers an email states come from `packages/contracts/src/limits.ts`: `INVITATION_VALID_DAYS` (the API's expiry too) and `CHALLENGE_AGE`

**Instead of:** Leaving them in the message files **Why:** "This link works for 7 days" was true only while a constant in another package agreed, in two languages

### 560. `scripts/local-database.sh` reads the host from the URL's authority, and `pnpm check` runs the scripts' own `node:test` files (`pnpm test:scripts`)

**Instead of:** A stricter glob; a regular expression on the whole URL **Why:** A glob on `@localhost:` passed a remote address that contained it later, and the migration step after the drop would have run there. Authority parsing has one place to be wrong, and a test that lists the bad URLs

### 561. The order detail carries `nameFields` (the stored first and last name), and the drawer edits those

**Instead of:** Splitting `buyerName` on the first space, as before **Why:** "Mary Jane" + "Watson" re-saved as "Mary" + "Jane Watson" when only the phone changed

### 562. `e2e/slow-network.spec.ts` guards against a page reloading itself on a slow, loaded network, and logs the caller of any new document it loads; the cause of the reloads in doc 20 is not found and the row stays. The door app's e2e `buyTicket` confirms the event's age, and reads an order only once it answers 200

**Instead of:** Deleting the doc 20 row on the strength of a spec that passes; a speculative change to `LiveProvider` **Why:** Two production-build scenarios (a ticket board's arrow moves, a report drawer's notes and resolve) under random 0–2 s delays, 8x CPU throttle and a second writer never reloaded, so nothing a fix could change has been seen to change. The Navigation API's `navigate` event with `sameDocument: false` carries the stack of whatever asked, which is the evidence a fix needs. The door helper broke on decision 553 (Moonlight Jazz Night is 18+, so its tickets now ask) and on a strict parse of a not-yet-ready order under load

### 563. The outbox relay reads a batch with no row lock, queues it, then marks it published, in three separate statements: no Postgres transaction is open across the Redis call

**Instead of:** Keeping `FOR UPDATE SKIP LOCKED` in a transaction around `addBulk`; a `claimed_until` column **Why:** With PgBouncer in transaction mode a server connection was pinned for the whole Redis latency, the only network call inside a transaction in the API. A stop between steps leaves the rows unpublished and they go again, and the event id is the job id, so a second offer adds no second job; two relays reading the same rows is that case too. The old "published once" test now asserts one _queued job_, which is what matters

### 564. A checkout with no hold rows cannot convert into an order: `convert` throws `INSUFFICIENT_CAPACITY`

**Instead of:** A database constraint; creating checkout and hold in one transaction **Why:** A process that stops between creating a checkout and placing its hold leaves one with none, and converting it sold tickets that took no capacity. The completion path already treats this error as "paid but no place", which is right for it

### 565. Worked `webhook_event` rows (PROCESSED or IGNORED) are deleted 90 days after processing, by the daily retention job; a RECEIVED one never is

**Instead of:** Keeping them for good; deleting at 7 days with the outbox **Why:** The table was never emptied. Its only job after processing is to stop a replay doing the work again, and a provider replays within days, so a quarter is far past any redelivery. The method sits beside the outbox's retention, which the job already holds

### 566. The refunds-owed notice records that it was written on the event itself (`event.refunds_owed_notified_at`), and no longer by looking for an outbox row

**Instead of:** A longer outbox retention; an audit entry **Why:** The handler read the outbox as its record of having sent, and retention deletes published rows after 7 days, so a late redelivery of `event.cancelled` would have told the team twice. The event row is locked by the handler already and is never deleted. Migration `20261112224500_event_refunds_owed_notified`

### 567. A promo redemption's customer hash is an HMAC-SHA-256 of the lower-cased email keyed with `TICKET_SIGNING_SECRET`, not a plain SHA-256

**Instead of:** A salt per row; leaving it **Why:** A plain hash of an email is reversed by a list of addresses. Keyed, a leaked table is not. **Hashes already stored are the old kind**, so a buyer who used a per-customer-limited code before the deploy can use it once more; nothing else changes

### 568. The door manifest can be read in pages: `limit` (at most 5,000), `afterTicket` and `afterScan`; a `next` comes back while either list filled its page, and the door app follows it and applies one merged manifest only when every page has arrived. With no `limit` the answer is everything, as before

**Instead of:** A cursor on one combined list; paging the delta only; applying each page as it arrives **Why:** A 50,000-ticket festival's first sync materialised every row in the API and sent one JSON body to a phone. Tickets and admissions are two lists with their own ids, so each has its own cursor. Applying nothing until the last page keeps what the offline rules rely on: a phone that loses signal halfway keeps the manifest it had. Leaving `limit` optional keeps an older cached app working against the new API

### 569. Lists seek by cursor as well as by page number: `after` (the previous page's `nextCursor`) on orders, attendees, the audit log and the console's lists, on `(sort columns, id)`, with `total` counted only to 10,000 (`isTotalCapped`, shown "10,000+")

**Instead of:** Cursor-only paging, which breaks page links; the planner's row estimate for the total; a materialised count **Why:** Page 200 of 50,000 orders read and discarded 10,000 rows and counted them all, with the covering index sitting unused. Next now sends the cursor, which costs one page at any depth; a jump to a page by number has no cursor and still skips, so every link keeps working, and a cursor for a different sort or filter is ignored and falls back to skipping. A capped count stops reading at 10,001 rows, which is deterministic where an `EXPLAIN` estimate depends on statistics. The pager's last page is unknown past the cap, so Next stays while the server has a cursor

### 570. GitHub Actions are pinned to commit SHAs with the tag in a comment (`actions/checkout@3d3c42e… # v7`), and the two dependency-cruiser rules that matched a path now also match the package name, with `scripts/boundaries.test.mjs` planting each forbidden import and asserting the rule fires

**Instead of:** Tags; a rule that is only read **Why:** A tag can be moved to other code by whoever controls the action's repository, and a commit cannot. The storefront's "a buyer is never quoted here" and the door's "scan rules stay offline" rules matched `node_modules/@mela/pricing/` while a workspace import is reported as `@mela/pricing`: a planted import passed the old rule, so neither had ever fired. `pnpm check` runs the test

### 571. The API image's runtime stage copies only what runs (each package's manifest, `dist` and installed dependencies, plus the Prisma schema, migrations and config), not the pruned repository, and declares `HEALTHCHECK` on `/health/live`

**Instead of:** Deleting sources with `find` after copying; `/health/ready` as the check **Why:** Sources, specs, fixtures and build caches were in the image and read by nothing. An allowlist of copies can only miss something that fails loudly; deleting by pattern can remove something that fails at run time. `/health/live` says the process answers, which is a container's question; `/health/ready` reports dependencies, which is a deploy's. The worker has no HTTP port and turns the check off

### 572. Mela sells in USD, CAD, EUR and NZD as well as GBP, AUD and NPR: an organisation chooses one when it is made, and its events sell in it. Each has price limits like AUD's. SMS isn't offered in them until Twilio's prices for their countries are checked, and VAT isn't charged through Mela in them: they may record a tax number at 0%, and the VAT tab is the UK's and Nepal's alone. JPY waits, because it has no minor unit

**Instead of:** All five at once; the UK's VAT rules for every currency; SMS priced by guess **Why:** The diaspora Mela is for lives in the US, Canada, the euro area and New Zealand as well as Australia (doc 01). A two-decimal currency needs only its tables (limits, fee, Stripe region), which the compiler finds because each is a `Record` over `SUPPORTED_CURRENCIES`. Yen needs every place an amount is typed or written as a decimal (`parseAmount`, `formatAmount`, `minorToDecimal`, some 90 call sites) to learn each currency's digits first, so it is its own change (doc 20). A UK VAT number asked of a New York promoter would be wrong, and US sales tax, Canada's GST and the euro area's VAT each work differently, so Mela charges none in them until each is built. An SMS price is a promise about cost, so it waits for the gateway's

### 573. Each new currency's fee starts in AUD's shape, 1.5% plus a fixed part near what a card costs there, capped: USD 49¢ (cap $7), CAD 59¢ ($9), EUR 39¢ (€6), NZD 69¢ ($10). Staff set their own in the console's settings, which these only start

**Instead of:** GBP's fee converted at today's rate **Why:** A rate converted today would be an odd number tomorrow; a round local price reads as a price. The settings (decision 490) are where the business sets it, so the code's figure is only the default a fresh deployment starts from

### 574. A USD organisation opens its Stripe account in the US, CAD in Canada, NZD in New Zealand, and EUR in Ireland

**Instead of:** A euro account in each euro country **Why:** Decision 433 opens an account where it settles, so ticket money reaches the organiser's bank without a conversion they never chose. Stripe settles the euro from any euro country; Ireland is one, and an organiser elsewhere in the euro area can ask for its own country later. None of the four has been opened in test mode yet (doc 16)

### 501. Buyers complain to Mela from a public `/complaints` page in the storefront, in English and Nepali, optionally naming an order code, and get a reference (`CMP-` and six characters) and a date 15 days on, which a CHECK ties to when it came in. Complaints are their own module, not attendee reports: they go to Mela's staff, not the organiser, through a Complaints queue in the console (open, overdue, mine, resolved), where staff take one, reply by email in the language the buyer wrote in, and resolve it with a reason the platform log keeps. The submission is public and uses the issue reports' rate limit and a hidden honeypot field. The legal pages name a grievance officer from `LEGAL_GRIEVANCE_OFFICER_NAME` and `LEGAL_GRIEVANCE_OFFICER_EMAIL`

**Instead of:** Reuse attendee reports; a mailbox; a third-party help desk **Why:** Nepal's Consumer Protection and E-commerce rules expect a seller to take complaints and answer them in a set time, and the organiser is not always the one at fault: a double charge or a lost refund is Mela's to answer. A mailbox has no clock, no assignment and no log. A help desk would hold buyers' data outside Mela and cost per seat; this is a small table and a queue

### 580. The organiser pages are rebuilt for Nepal and Nepalis abroad first, with the UK alongside: `/organisers` is the overview, `/organisers/payments` and `/organisers/box-office` are new, `/organisers/check-in` and `/pricing` stay. Still in `apps/web` (decision 232), still built from the product's own parts (233), still with no testimonials or competitor names (234). Every claim is something built and tested; what isn't yet sits under On the way, marked Coming soon

**Instead of:** A separate marketing app or a CMS; a Nepal-only site on its own domain; keeping the UK copy and adding a Nepal page **Why:** The pages sold the product of a month earlier: pounds only, "connect Stripe", UK law. Khalti, eSewa, NPR, Nepali, Bikram Sambat dates, SMS tickets, the box office, rupee payouts, tax invoices, discovery and seven currencies were all built and none was on the site, while the first market is Nepal (426). Research for this slice (doc 02's sources plus the rivals' own pages, November 2026): K garira's organiser page is a sign-up form with a manual review, no public pricing and no payment methods, in English only; the wallets sell only to their own users; Ticket Tailor and Humanitix organise by features and by who it's for, with steps, proof and a closing call. So being open and self-serve is itself the pitch. One site in two languages beats two sites: the diaspora reads English, Nepal reads both, and every page already has a `/ne` twin. Payment plans moved from a headline section to On the way, because they are not built

### 581. The header's For organisers opens a disclosure of links, not an ARIA menu; below `md` the header is the logo, My tickets and a menu button opening a bottom sheet with every link, Sign in, Start selling, the language and the theme; Sign in and Start selling sit in the header from `lg` on the organiser pages only. The pages, the menus and the footer share one list, `ORGANISER_PAGES`, and the pages share their sections (`PageHero`, `StepList`, `DetailList`, `CardGrid`, `SplitSection`, `FactRow`)

**Instead of:** A mega-menu as `role=menu` with `href` items; the same header on every width with links hidden; a Start selling button on every page **Why:** WAI's site-navigation pattern is a disclosure: these are pages, and a screen reader should hear links, not commands. A 375 px phone had no route to the organiser pages, pricing or sign-in at all, and the social campaign will land on phones. A Sell button on an event page or at checkout is a way out of buying, so it shows only where the visitor is an organiser. The dashboard's address is read on the server and handed to the client parts, because `DASHBOARD_URL` is not in the browser's environment. Shared sections because the door, box office and overview pages each have steps and details, and copies drift (doc 11)

### 582. `/pricing` shows one market at a time in tabs, Nepal first: Nepal, UK, Australia, US, Canada, the euro area and New Zealand. It opens on the market a link names (`/pricing#gb`), else the one the browser's timezone points to, else Nepal; a choice is written into the address. Every fee and SMS price comes from the API as staff set them (decision 490), in every currency, with the code's schedules standing in when the API is away. Payment plans are offered as Coming soon only where Stripe is. `/organisers` and `/pricing` are `instant = false`

**Instead of:** An IP lookup; a currency select; one table of every currency; a `?market=` parameter **Why:** An IP lookup needs a header, which makes the page dynamic, and sends nothing a timezone doesn't already say; a timezone only chooses the opening tab, and the visitor can choose another. A hash keeps the page static and lets a social post aimed at the UK diaspora link straight to pounds. Tabs over a table because a row of seven fee schedules is unreadable on a phone, and each market needs its own notes (wallet processing inside the fee, Stripe's on top). Both pages await the cached fees and then the language, which Next 16.4's instant-navigation check reports as URL data outside a Suspense boundary in development; both reads are cached, so the pages are still built ahead and a boundary would only ever show its fallback in development. `/events` made the same choice

### 583. The Nepal figures show the seeded Dhun Nights: Kathmandu, with prices from `quoteTicket` on the rupee schedule and its date from `formatEventStart`, Bikram Sambat included. Wallets are named in text, not shown as logos. The printed-ticket figure carries a real QR code, drawn on the server by `qrcode`, pointing at the box office page

**Instead of:** Invented events with round prices; the wallets' logos; a decorative QR pattern **Why:** An organiser who signs up and opens the demo data sees the same event the page showed them. The wallets' logos are theirs to license, and there is no merchant agreement yet (doc 12's ground work). A fake QR pattern looks fake to anyone who has scanned one; a real one that opens our own page is harmless and honest

### 584. How to reach a person, and Mela's own social accounts, come from the environment and are shown only once set: `SALES_EMAIL` (else `LEGAL_CONTACT_EMAIL`), `SALES_WHATSAPP` as a `wa.me` link, and `SOCIAL_FACEBOOK`, `_INSTAGRAM`, `_TIKTOK`, `_YOUTUBE`, `_X` and `_LINKEDIN`, https only. They appear in the footer, under every organiser page's closing call, and as the site's `sameAs`

**Instead of:** Writing the accounts into the code; a contact form **Why:** The accounts are made in the next session, and a link to a page that doesn't exist is worse than no link; setting a variable on the host then adds them with no code change. An organiser in Nepal expects WhatsApp before email. A form needs an endpoint, spam protection and an inbox, for what a mailto and a chat link already do

### 585. Every marketing grid states its single column at the base width (`grid-cols-1`, which is `minmax(0, 1fr)`), and the phone test asserts the page is exactly 375 px wide

**Instead of:** Fixing the one figure that overflowed **Why:** A grid with no template sizes its implicit column to the widest child's minimum, so the payout statement's figure pushed the overview to 394 px on a phone and the page slid sideways. Stating the column lets a figure shrink and truncate, on every grid at once, and the assertion catches the next one

### 586. Both header menus are opened by the browser, through the Popover API: a plain button with `popovertarget`, a panel with `popover="auto"`, placed by CSS anchor positioning (under the header's right-hand side where a browser has none), styled with HeroUI's popover tokens in `globals.css`. A menu's links close their popover when followed. The parts that read the address (which link is current, and whether Sign in and Start selling show) sit behind their own Suspense boundary, as `LanguageSwitch` does

**Instead of:** HeroUI's Popover and Sheet; loading them on first use; a `<details>` disclosure **Why:** The header is on every page, and React Aria's overlays put the storefront's shared JavaScript at **294.7 KB** against CI's 260 KB budget (doc 11's baseline was 250.3 KB); with the Popover API it is **251.5 KB**. Loading the overlays on first use would make the first tap wait for a download, on exactly the slow mobile connections the phone menu is for. The browser already gives what the menus need, with nothing to download: opening, Escape, a tap outside, the top layer, the invoker's expanded state and focus order, as the FAQ's `<details>` already does for questions. `<details>` alone doesn't close on a tap outside. The address-reading parts need a boundary because `/issues/[reference]` and `/e/[slug]` are built ahead for any value, and the build fails when a hook reads an address the page doesn't have yet

### 587. Each organiser page has a share card of its own: an `opengraph-image` and a `twitter-image` in each of its five routes, drawn by `next/og` from the page's own messages (its eyebrow, its headline as large as three lines allow, the first sentence of its lead) on Stage's dark ground with the red glow and band and the wordmark. HarfBuzz (`harfbuzzjs`) shapes every word into an SVG outline in the pages' own fonts, Google Fonts' variable Archivo, Space Grotesk and Noto Sans Devanagari committed unmodified in `apps/web/src/app/fonts`, and Satori only paints them. Cards are built ahead in both languages, the route listing the languages itself, and their alt text is the English headline on both. The storefront's proxy leaves cards alone, so an English card's `/en/...` address answers in one request

**Instead of:** Satori's own text; fontkit, already installed through pdfkit; `generateImageMetadata`, for a Nepali alt; one route handler for every card, with each page's metadata pointing at it; PNGs drawn ahead by a browser and committed **Why:** Satori has no Indic shaping: it drew प्र as प्‌र, with the virama showing, and put ि after its consonant. fontkit shaped 27 of the cards' 32 Nepali runs as HarfBuzz did, but drew द्र as द with a loose rakar and क्त as a half क, and with Nepali's language tag it broke क्र outright. HarfBuzz is the shaper the browser itself uses, so with the same fonts, axes and language the card's Nepali is the page's, Nepali's own झ included. Setting the words ourselves also lets each character take the first face that has it, as the page's font fallback does, so Latin, spaces and commas are in Space Grotesk or Archivo and Devanagari in Noto. `generateImageMetadata` could have varied the alt by language, but a route handler doesn't inherit the layout's `generateStaticParams`, and Next needs every root parameter from the route's own before it will build it ahead; asked for the language there, next-intl reaches for `next/root-params`, which Next forbids. One route handler would have bought a Nepali alt for wiring every page's metadata by hand, and committed PNGs would drift from the messages. Two departures from the page are deliberate: Devanagari isn't letter-spaced, because spacing cuts its headline bar, and a Nepali headline is set at 1.2 rather than 0.95, because its marks need the room. The card's text fits by width and by the height the rest of the card leaves, and a headline that fits at no size fails the build rather than spilling off the card. harfbuzzjs is a `serverExternalPackages` entry, because bundling turns its WebAssembly's address into a `/_next/static` URL that Node can't read, and only the drawing imports it, lazily, so a page's own render never loads it. The PNG is drawn inside a `'use cache'` function with `cacheLife('max')`: Cache Components builds a route ahead only if it finishes without uncached work, and the first card each build worker drew waited on the fonts, HarfBuzz and `next/og`'s own lazy import, so three of the twenty were left to be drawn on request until it was cached. After 30 days a card is drawn again on a request, so `outputFileTracingIncludes` keeps the fonts in the server's files. **Using `next/og` at all costs every storefront page 0.4 KB gzip** (`/terms` 251.5 to 251.9 KB, the other 17 files byte for byte the same): Turbopack adds its async-module helper to the browser's runtime once `next/og` is in the build, though no card code reaches the browser, and an image route returning a plain `Response` leaves the runtime byte for byte the same. Drawing the SVG with resvg directly, without `next/og`, would remove it; the owner chose to keep `next/og` and pay it

### 588. A staff view of an organisation reads neither buyers' health answers nor any export. Decision 499 gave a view an admin's reads, which included `SensitiveAnswer` and every CSV; doc 09 keeps health answers to the organiser, and support never needs a whole export to help. `PolicyGuard` answers `STAFF_VIEW_RESTRICTED`. Rejected: a separate grant set for views, which is a second table of abilities to keep in step for two exceptions

### 589. A browser's API call is counted by the browser's address, proved by a secret the Next apps add. Since 388 every browser call goes through a Next app's `/v1` proxy, so with `TRUSTED_PROXIES=1` every buyer arrived from that host's few addresses and shared one allowance: the eleventh open checkout in an on-sale was refused. Each app's `proxy.ts` sets `x-mela-edge-secret` from `EDGE_PROXY_SECRET`; on a request that carries it the API believes one more forwarded hop, and strips the header. Rejected: `TRUSTED_PROXIES=2`, which lets anyone calling the API's host directly choose their own address

### 590. Anything that changes a checkout's price takes back a payment made for the old one. A promo code already did; the number tickets are texted to, the choice of SMS and proving the number did not, so a buyer could pay the old total and be refunded instead of ticketed. `repricedBy` decides it from `priceOf`, `PaymentWithdrawal` cancels the payment, and the write needs none attached and starts a new attempt. Where a wallet's link can't be cancelled the edit is refused with `PAYMENT_IN_PROGRESS`. An edit that changes no price leaves the payment alone

### 591. Reconciliation asks about each payment on its own, the longest-waiting first. One provider error used to end an organisation's whole run, every run, and 200 payments that never settle kept newer ones out of the batch. Each payment is now tried and logged alone, and `checkout.payment_checked_at` orders the batch

### 592. Erasure also takes the person out of complaints, and keeps tax invoices. A complaint keeps its record with the name, address and number gone and the text scrubbed, like a report. An invoice keeps the buyer's name because tax law requires the record, and the page says so. The guardrail test now reads every table from the schema, with a short list of tables kept and why

### 593. Starting or confirming a payment is limited to 20 a minute per checkout, because each call asks the provider and Mela has one Khalti and one eSewa key for everyone. Outbox jobs get ten attempts (about 43 minutes) where five gave a paid order's tickets 75 seconds. The database pool's size and its ten-second wait for a connection are set out, not left to `pg`'s defaults

### 594. The report form names the emergency number where the event is held, read from the event's time zone: 100 in Nepal, 999 in the UK, 000 in Australia, 111 in New Zealand, 911 in the US and Canada, 112 elsewhere in Europe, and no number where Mela can't be sure. It said 999 on every event. Rejected: the event's currency, which a diaspora event shares with another country

### 595. An organiser's Settings has no System tab. Database, Redis and worker health are Mela's to watch, at `/platform/system`, and mean nothing to an organiser. On the buyer's order page the tickets come before the actions, and on the event page the place, age limit and refund policy come before the ticket list

### 596. Two-step verification is asked for when money or the team changes, not at the door. An owner, admin or finance member with a password and no second step can read and build; `PolicyGuard` refuses only a refund, a write to `PayoutAccount` or a write to `Team`, by `actionNeedsTwoFactor`. Before, a new organiser's first screen after signing up was a refusal on `/security`. A banner says what waits for it. Rejected: asking for it before publishing a paid event, which can't sell without payouts and so is already covered. Supersedes the reach of 249 and 270, not their roles

### 597. An organisation's clock is where its currency is spent: `homeTimeZoneOf` gives Kathmandu for rupees, London for pounds, Sydney, Auckland, New York, Toronto and Paris for the rest. It sets the days of a sales trend across events and of the entertainment-tax report in the API, and through next-intl's request `timeZone` the times in the dashboard that belong to no one event: an order paid, a ledger entry, an invitation. A Kathmandu organiser was shown London time. An event's own times stay in the event's zone. Rejected for now: a zone the organisation chooses, which one country with one zone doesn't need

### 598. A new organisation's home is a Get started list, and a person has an account page. Until a first order, the home page shows the steps to one (first event, payouts, two-step verification, and optionally a profile and a team), each read from what is already true, in place of charts with nothing to draw. `/account` holds the person's name, language, theme and organisations; `PATCH /v1/me` takes a name under the rule sign-up holds it to, and Better Auth's own `update-user` is closed so there is one way to change it. Not built: changing an email address, which needs verification that doesn't exist yet, and a list of signed-in devices

### 599. Checkout asks for a name and an email, and nothing else unless the buyer wants it. A mobile number is optional beside an email, and a billing address is behind "Add a billing address", for a buyer who wants one on their invoice; given, it has to be a whole one. Supersedes 161, which asked every buyer for both: the address was only ever stored, and four fields nobody needs sit on the step where buyers give up. A buyer with no email still proves a number to get tickets by SMS (453)

### 600. A new migration that drops, renames, retypes or tightens a column fails `pnpm check:migrations` unless it carries `-- safe to deploy: <why>`. A deployment runs the migration while the old release still serves, and a rollback is the old code on the new schema, so expand and contract was a convention nothing held anyone to. A text check, like the PostgreSQL 17 one beside it: it makes the author say why, and cannot know whether they are right

### 601. New order references start `ML-`. They were `ME-`, and `TP-` before the rename. An order keeps the code it was issued with: lookups are by the whole code, and the two forms that check a code's shape, a complaint and a report, take `ML-` or `ME-`

### 602. A ticket's sale dates, release and visibility are folded behind a line that says what they amount to, as its order limits and entry times already were, so a new ticket is a name, a price and a quantity. The section opens by itself on a ticket that has dates and when one of its fields is refused. The event form's town follows the listing city until the organiser types their own, and the organiser check reads as two groups: who is paid, and where

### 603. A screen shows one date, and Nepal's date beside it only where the date is the point. Decision 439 wrote both calendars on one line everywhere, which is forty characters before the venue and wrapped every row and card it was in. `eventDay`, `eventStart` and `eventWhen` now return the line and Nepal's date apart, and `EventDateText` shows the line with Nepal's date on hover and to a screen reader, or stacked on a quieter line on the event page, a buyer's tickets and the checkout summary. A time that belongs to no event, such as when an order was paid, carries no second calendar at all. Emails, PDFs and SMS have no hover and still write both

### 604. A table's phone card is a title on its own line, then quieter lines, and a cell of two lines says so with `cell-stack`. The tables added since decision 394 stacked a second line inside cells, which on a card made a tall, ragged block that pushed the amount off the title's line. `cell-stack` is two lines in a table and one on a card; a title's second line takes the line below it, and an amount's is left off. A table set in a panel is as tall as its rows, and only a list page's table keeps a floor. Two downloads on one page are one labelled menu, a download standing alone in a page header says its word, and a figure in a KPI cell is sized by the cell

### 605. The ticket form is three tabs: Ticket, Details, Sales rules. A new ticket needs a name, a price and a quantity, and they are the first tab; how it reads on the event page and when and how it sells are the other two. A refused field opens its tab. Supersedes the disclosure of 602 for the sale dates, which a tab now does; the order limits stay folded inside Sales rules

### 606. The listing's filters are one row of pills, each opening its choices, with the chosen value on the pill and a way to clear them all. They were four labelled rows of chips, each scrolling sideways. Each pill is a `<details>` holding links, so it still opens and filters with no script (decision 529), and `name` opens one at a time; a script closes it on a choice, a press outside and Escape Each is the app's own secondary button, not a rounded pill: no other control in the product is rounded, so the row would have been the one place that was.

### 607. A row in the console's panels is a name with its detail under it, a value, and one control, at any width. The organisation page's limits were four columns in a row, which on a phone left the name a few characters wide and printed the value over it; its features, team and events rows wrapped the same way. The detail (whose limit it is, whether two-step is off, the listing state) now sits under or beside the name. The payout hold and advance limit are the same row, their buttons at the right in line with the limits'. A `Panel` is `min-w-0`, because as a grid item a truncated line inside held it at that line's full width and the console's Discovery page scrolled sideways. The platform's Settings showed a setting's values run together on one line, eight limits as a sentence; they are a list of name and value, two columns from a tablet up. A staff role's closed select shows the role's name alone, with what it may do in the open list.

*The audit script finds overflow, and these rows did not overflow: they were measured by eye at 375px, page by page.*

### 608. Several actions in one place take one of three shapes, by what they are. (1) Actions of the same weight on the same thing are HeroUI's `ButtonGroup`, one joined control: a check's "Ask for changes" and "Refuse" beside a separate primary "Approve", a complaint's "Take it" and "Resolve", a person's sign-out, two-step reset and enable, the up, down and remove of the featured shelf, an event's lineup and an option's choices, the guest list's upload and add, the promo codes' generate and add, a scheduled publish's change and cancel, the backup codes' copy and download, the box office's two print sizes, and a buyer's ticket PDF and invoice. (2) A table row with more than one action has a "⋯" `RowMenu`, as the events and orders tables already did: the console's payouts and refunds to send had two labelled buttons in each row, which crowded the amount and changed the column's width by status, and an event's gates and team and the Team page's pending invitations had two buttons or icons a row. (3) A page header's actions sit at the right of the title from `sm`, and the description wraps to make room; they used to drop under a long description. Not grouped: a form's Cancel and Save, a destructive action beside safe ones (Suspend, Disable account stay apart and red), and a reorder control, which stays a group because moving a row through a menu takes three presses a step. The buyer's order actions went from six buttons to four controls: the two calendars are one "Add to calendar" menu, and the PDF and invoice are one group.

*A group cannot wrap, and it gives every segment one variant, so it is wrong for actions of different weight. `ButtonGroup` marks only direct `Button` children, so a wrapped or link-styled child does not join.*

### 609. The console's long pages are tabs, as an event's and the organiser's Settings are. An organisation is Terms, Events, Team, Notes and History under its figures; System is Health, Queues and Failures under its four counts; the platform's Settings is a tab a group (Fees, SMS prices, Limits, Features, Holds and advances, Tax). Each was panels stacked down one page, a dozen screens on a phone with the history or the tax rate under everything. The open tab is in the address (`?tab=`), so a link can open one and a reload stays on it. A person, a check and a complaint stay one page: each fits two screens.

*Only the open tab's content is in the page, so a browser test opens the tab before it looks for what is on it.*

### 610. The listing's search and filters are one row where they fit, and on a phone the filters are one sheet. From a tablet up the four filter buttons sit beside the search, and drop to their own line only when the row is too narrow for both. Under that width there is one button beside the search, with a count of the filters in force, which opens a sheet from the bottom of the screen: each filter a heading over its choices, then "Clear filters" and "Show events". Four buttons wrapped to two lines on a phone, and each opened a panel as wide as the screen anyway. The sheet is a `<details>` like the buttons (decision 606), so it opens and filters before any script has loaded; without one, "Show events" is a link to the page as it is, which is what shuts it.

*Both sets of links are in the page, one hidden by width, so a filter is rendered twice.*

### 611. Vercel's ignore step is `npx turbo-ignore` with no fallback, so a build it cannot rule out goes ahead. With `--fallback=HEAD^1`, a push of 68 commits whose last one changed only docs cancelled all three frontends' builds on 13 November 2026: the last deployed commit was outside Vercel's shallow clone, so the comparison fell back to the final commit alone. Creating a deployment by hand ran the same step and was cancelled too. Without a fallback, an unknown previous deployment means build.

*A docs-only push after a long gap now builds the three apps once more than it needs to, which costs minutes on Vercel, not correctness.*

### 612. Until launch, the deployed database holds the seed as demo data, put there by a runbook rather than by `pnpm db:seed`. On 13 November 2026 the owner had the deployed database emptied and seeded for demos and QA. `runbooks/deployed-demo-data.md` backs up to a Neon branch, empties every table but the migration history in one transaction, calls the repository's own `seed()` from `apps/api/dist`, then gives every password account a long passphrase kept in `.env.deploy` as `DEMO_PASSWORD` and moves `@mela.com` to `@melatickets.com`. `assertLocalDevelopment` is left exactly as strict: loosening the command would make a mistyped `DATABASE_URL` enough to wipe production. The seed's own `Admin@123` is published in this repository and its admin is a platform admin, and someone else owns `mela.com`, which is for sale, so whoever bought it could reset those accounts by email.

*The deployed staff addresses differ from a laptop's, so doc 19's sign-in lines need translating on the live site. The runbook is closed for good once anyone real has bought a ticket.*

### 613. The deployment is run from a terminal through each vendor's own CLI, behind `pnpm ops`, which hands each one only its own keys from `.env.deploy`. `railway`, `vercel`, `wrangler`, `neonctl`, `resend` and `sentry` are installed per machine with npm, and Stripe's runs in the Docker image `pnpm stripe:listen` already uses. `scripts/ops.sh` reads the file rather than sourcing it, passes a CLI its keys and no other CLI's, and strips `DATABASE_URL`, `DIRECT_DATABASE_URL` and `NODE_ENV` from what it inherits, because the same file holds the production database and `NODE_ENV=production`. Railway's two token kinds now have the CLI's names: `RAILWAY_TOKEN` is a project token, `RAILWAY_API_TOKEN` the workspace token. `neonctl link` is always run with `--no-checks`, since without it it writes the connection string into an env file. Rejected: sourcing `.env.deploy` before each command, which hands every CLI every secret and the production database URL; adding the CLIs as repository dependencies, which would put a host's release cadence and its dependency tree into every install for tools only one machine runs; Homebrew, which refused macOS 27 on 13 November 2026

*The CLIs' versions are whatever npm had that day, recorded in doc 10, not pinned in the catalog. Each machine links Vercel and Neon once (`.vercel/` and `.neon` are gitignored).*

### 614. Until Mela earns money and has real customers, a push to `main` runs no CI and deploys nothing; `pnpm release` deploys the pushed commit by hand. The owner decided it on 13 November 2026: the private repository's 2,000 Actions minutes ran out on 12 November, overage is not affordable, and pushing should stay free. `ci.yml` runs only from `workflow_dispatch`; each `vercel.json` sets `git.deploymentEnabled: false` and drops `turbo-ignore`, which only judged automatic builds; Railway's two deployment triggers were deleted, the GitHub connection kept. `scripts/release.mjs` deploys the commit on GitHub, never local files, refusing a dirty tree or an unpushed HEAD: Railway's `serviceInstanceDeployV2` with that SHA for `api` (whose pre-deploy step migrates), and only once it succeeds, `worker` beside Vercel's `/v13/deployments` with a `gitSource` for the three apps, since none of those needs another. Its tokens come from `ops.sh`. Rejected: `railway up` and `vercel deploy`, which upload the working directory and so could ship uncommitted work or `.env.deploy`; `vercel api`, whose query strings returned 404 where the same request with `fetch` worked; keeping Vercel's push deploys, which would let the frontends run ahead of the API again (doc 20, 12 November). Supersedes 446's batching of pushes and 611's ignore step while it stands

*The local gate is the only gate, so it must be run on the commit being released. Reversing it is three steps, in `runbooks/release.md`.*

### 615. One browser can be signed in to up to 8 accounts at once, and the dashboard's account menu switches between them. The owner asked for it to test each role without signing out. It is Better Auth's `multiSession` plugin, set up in `identity/infrastructure/multi-session.ts`: every sign-in keeps its own session, the browser holds a signed `_multi-` copy of each, `/multi-session/set-active` swaps the active one, `/revoke` signs one out, and `/sign-out` ends them all. A small hook of ours on `/get-session` adds the copy for a session made before the plugin, which would otherwise vanish from the switcher the moment a second account signed in. The dashboard adds another account at `/add-account`, a route group whose layout needs someone signed in, so `(auth)`'s rule that sign-in is only for the signed-out stays in one place; a switch is a full load of the home page, because the page, its organisation and every cached answer were the other account's. The list sits under the menu's top card, which opens and scrolls, rather than as a section of the menu: the owner's call, since it can hold eight. Rows are keyed by email, so no session token reaches the markup. Rejected: a QA-only "sign in as" for staff, which would be impersonation on a live site; keeping the redirect in `(auth)` and passing `?add=account` through four pages, since a layout cannot read search parameters and the rule would spread

*A ninth account signs in but is not listed. The door app keeps one account. `apps/api/test/multi-session.test.ts` and `e2e/switch-account.spec.ts` prove it.*

### 616. An event's header (artwork, name, chips, date and venue, and its actions) is on its Overview only; every other event page opens on its own title. The owner asked for the space back: on Orders or Attendees the header pushed the list half a screen down to repeat what the sidebar and breadcrumb already say. Each sub-page now has a `PageHeader` h1 at the normal size from its existing title string ("Orders", "Shared capacity" promoted from its own h2, "Event settings"); Preview's is an h2, since the storefront page inside it carries the h1. No back link: the owner ruled one out, since the tabs (below `lg`) and the sidebar (above it) already lead to the Overview. The takedown alert stays in the layout, on every event page. The header lives in `components/events/event-overview-header.tsx`, and the layout no longer reads readiness, labels or the locale

*Publish, schedule, duplicate, move back to draft, archive and cancel are on the Overview only, one tap away from any event page; Settings and Tickets stay in the tabs and sidebar.*

### 617. On a page in Nepali, the storefront sets its display headings at 1.2 and spaces no letters, as the share cards already did (587). Two rules in `apps/web/src/app/globals.css`, keyed on `[data-theme='stage'] :lang(ne)`: `h1` and `h2` (not `plain-heading`) take `line-height: 1.2`, and every element outside the mono face takes `letter-spacing: normal`. They sit in Tailwind's `utilities` layer and are more specific than one class, so they beat the `leading-*` and `tracking-*` written for English beside them, and HeroUI's own `tracking-tight` on headings. The one solid line that isn't a heading, the door figure's green screen, takes `[&:lang(ne)]:leading-[1.2]`. `nepali-type.spec.tsx` computes both in a real browser, in each language, and fails if the rules lose the cascade

**Instead of:** An `ne:` variant beside every heading's leading and every label's tracking; a floor (the larger of 1.2 and a heading's own leading) rather than one value; keeping Latin words in a Nepali label tracked, as the cards do run by run **Why:** Stage's type is drawn for Latin capitals: headings set solid at 0.95 to 1.05, eyebrows spaced 0.14em. Devanagari has no capitals, hangs vowel signs above its headline bar and below its baseline, and joins a word's letters along that bar, so on `/ne/organisers` the marks of one line touched the next and every eyebrow's bar was cut between letters. The script belongs to the page, not to a component, so the rule is keyed on the language: a heading or label added later is right in Nepali without knowing it, where a variant on each would be forgotten by the next one, and HeroUI's heading tracking has no call site to put one on. CSS can't take the larger of two line heights without reading Tailwind's internal `--tw-leading`, and 1.2 is what the cards set. Nor can it space letters by script inside one element, so a Latin word in a Nepali label loses its tracking. Codes in the mono face, such as a ticket's `ML-8KQ2MD`, are never Nepali and are spaced to be read a character at a time, so they keep it. English pages are unchanged; a Latin heading on a Nepali page, such as an English event name, is set at 1.2 too

### 618. Every storefront page shares a picture: its own card where it has one, and otherwise the home page's, which metadata names by hand. The home page's card is drawn like 587's from its hero (headline and lead, no eyebrow) at `app/[locale]/opengraph-image.ts`. Next adds a card file's image only to its own segment's metadata, and a segment that sets `openGraph` replaces it whole, so the layout, `pageAddresses` and an event with no cover each name it through `siteShareImage` (`lib/share-image.ts`), with a Nepali alt on the Nepali page; `twitter:image` follows by Next's own fill. `PAGES_WITH_OWN_CARD` lists the five pages whose own file must win, because a page naming `images` makes Next skip its file, and a test holds that list to the card files on disk. Every share also names `og:site_name`, `og:locale` and `og:type` through `siteOpenGraph`, spread into each page's `openGraph` for the same reason. The old `app/opengraph-image.png` and `twitter-image.png`, which still said TicketPulse, are gone: no page had ever shown them. Rejected: moving those files under `[locale]`, which reaches only pages that set no `openGraph`; dropping `og:url` so pages inherit the layout's, which loses the canonical address shares are counted under; and a flag on each card page's `pageAddresses` call, which a new card page could forget with no test to say so

### 619. The lockup's proportions live once, as `LOCKUP` in `@mela/ui`, measured from Space Grotesk's cap height; `CanopyMark` is `size` pixels square unless a class says otherwise. The owner saw the share card's logo misaligned on WhatsApp: its mark was drawn at 64 px in a 47 px box, because `CanopyMark`'s SVG had no width or height and Satori, which reads no classes, falls back to the viewBox, so the mark overran the gap and its poles hung 17 px below the word. The mark now carries `width` and `height` of its `size`; on a page `Logo`'s classes still win, since CSS beats an SVG's own attributes. Measuring the fixed card then showed the ridge 2 px under the M: `Logo` and doc 04 sized the mark for Archivo's 0.687em cap height, but the wordmark has been set in Space Grotesk (0.700em), the body face, for a long time. `LOCKUP` derives the mark (1.042em) and its drop (0.081em) from that, `Logo`'s Tailwind classes spell them (a test holds the two together), and the card draws with them, lifting the word by its frame's overshoot below the baseline so the M and the mark share both lines to the pixel in all twelve cards. Rejected: an inline style in `Logo` from `LOCKUP`, which would be the one inline style among the shared components; and leaving the site's mark at 1.022em, a difference under half a pixel at 20 px that would make the card and the header two shapes

*`logo.spec.tsx`.*

### 620. A promo code's use is kept while a payment that could finish the order is open. The hardening pass of 14 November 2026 found a single-use code could be spent without limit: a buyer applied it, started a payment, then cancelled the checkout (or let its hold lapse), which gave the use back, while the payment stayed payable; `finish` accepts a cancelled or expired checkout and `confirm` writes the order even when the code is full. Repeated on many checkouts, every order got the discount. Now cancelling a checkout takes its open payment back first and is refused with `PAYMENT_IN_PROGRESS` once money is moving, and the repository cancels only a checkout with no payment on it. A lapsed checkout with a payment open keeps its use (`ExpiredCheckoutsHandler`, which replaces promotions' own `hold.expired` handler because only checkout knows about the payment); reconciliation gives it back when it cancels the abandoned payment, and a late payment that can't become an order gives it back in the transaction that marks it refunded. Rejected: refusing `confirm` on a full code, which would refund buyers who paid in good faith; and a foreign key from the redemption to the checkout, which the schema keeps out on purpose because a confirmed use outlives its checkout's 30 days

*`checkout-promo.test.ts` ("with a payment left open"), `reconciliation.test.ts`.*

### 621. Only an amount can be refunded before an order's tickets exist, and tickets are issued under the order's lock. A full refund on an order the worker hadn't reached yet sent the money back at Stripe and then failed to settle (`returnSold` refuses an empty list), so the refund stayed pending for the sweeper to retry for ever, the order stayed `PAID`, and the worker then issued valid tickets: the buyer kept the money and got in. `quoteRefund` now refuses any refund but an amount while fewer tickets exist than places were paid for (`TICKETS_NOT_ISSUED`, 409, normally a matter of seconds); settling skips the give-back when nothing is returned; and `TicketIssuer` re-reads the order's status under `OrdersRepository.lock`, the lock refunds, cancelling and revoking a guest take, issuing only to `PAID` or `PARTIALLY_REFUNDED`. Refund everyone also leaves guest orders out, which it counted as free sales and could never cancel, so a run on an event with guests never finished. Rejected: issuing tickets inside the payment's own transaction, which doc 07 keeps out so a slow PDF can't hold a checkout's locks

*`refunds.test.ts`, `refund-quote.spec.ts`.*

### 622. A payout never spends buyers' money that is owed back: refunds not yet sent are held, and so is a cancelled event's money until its buyers are refunded. The money audit of 14 November 2026 found two ways a rupee payout could pay the organiser twice. An eSewa refund (or any by-hand one) stays `PENDING` until staff send it, and the ledger's `REFUND` row is written only then, so "everything available" included it. And a cancelled event's proceeds were released a week after its planned end like any other, though decision 427's reason for Mela collecting is to guarantee those refunds. `balanceRows` now adds `REFUND_PENDING` rows (refunds pending on orders Mela collected, at the buyer's full amount, which over-holds Mela's fee share for the few days it waits) and sends a cancelled event's proceeds and settled refunds by event, so `summarise` holds their net until it reaches nothing, without taking settled refunds off other events twice. A cancelled event can't be archived while an order on it still holds a buyer's money, by card or cash, because archiving would end both the hold and Refund everyone. Rejected: an `event.cancelled_at` column, which would let an archived event keep its hold but still strand Refund everyone; and checking only at approval, which lets an owner see a balance they can't have

*`ledger-balance.spec.ts`, `rupee-payouts.test.ts`, `event-lifecycle.spec.ts`.*

### 623. Error reports carry nothing about a person: every process passes `errorReportDataCollection()` to Sentry, typed as `Required<…>`. The jobs audit of 14 November 2026 found the API's comment ("Sentry 11 sends none unless asked") the opposite of the installed SDK: `@sentry/core` 11.10's `resolveDataCollectionOptions` turns on user info, cookies, request and response headers and bodies, query strings, database query data and stack-frame variables, as Sentry's v11 migration guide confirms. The moment `SENTRY_DSN` was set, a checkout's 500 would have sent a buyer's name, email and phone, and a failed sign-in its password. One function in `@mela/contracts`, the package all four apps share, turns every category off; each `Sentry.init` assigns it to `Required<DataCollection>`, so a category a later Sentry adds fails the build until someone decides it (the first such check found `frameContextLines`, which is Mela's own source and stays at 5); and a spec holds the rest off. Rejected: a `beforeSend` scrubber alone, which has to know every place Sentry might put a value

*`error-reporting.spec.ts`, the four apps' `tsc`.*

### 624. A failure someone must hear about reaches them, once, and one channel's failure doesn't hold up another's. From the jobs audit of 14 November 2026. (1) `ReportingWorkerHost` judged a job's last failure by its attempt count, so one BullMQ gives up on before then (an `UnrecoverableError`, which is how BullMQ 6.5 fails a job that stalled past its limit, as a worker crashing twice mid-job leaves one) was never reported; it now asks the job's `finishedOn`, set only when it goes to the failed set for good, and logs every stall. (2) Failures code catches and moves past, such as reconciliation finding a paid checkout the webhook missed, a refund sweep or bulk refund that fails, or a reminder, were logged and never reached Sentry, though doc 10 alerts on the first and one comment said a log would; `reportProblem` logs and sends to Sentry with only plain values as tags. Sentry's pino integration was rejected because it would report the 5xx and job failures already sent, without their tags. (3) A late eSewa payment from a buyer who gave only a number was never sent back: the handler returned at the missing email before asking support. (4) `EmailSender` takes an `idempotencyKey` (Resend's `Idempotency-Key`, 24 hours; a 409 means already sent), and the two late-payment emails use one, so a retry can't ask staff to send the same money twice. (5) An order's email, attendee emails and SMS are each tried before the job fails, so an address Resend refuses no longer stops the SMS the buyer paid for. (6) A live channel whose subscribe failed while Redis was away is asked for again when it returns

*`queue.test.ts`, `report-problem.spec.ts`, `esewa.test.ts`, `ticket-texts.test.ts`.*

### 625. A file of the organiser's is kept from Mela staff by a mark on its route, `@KeptFromStaff()`, never by its address; and resending an invitation is held to the rules for sending one. The auth audit of 14 November 2026 found decision 588's export block was `path.endsWith('/export')`, while Express 5 matches a route whatever its case and with a trailing slash, so support viewing an organisation could take `…/attendees/EXPORT`; the refund report, ticket PDFs (working QR codes, and a timeline write) and invoices weren't exports by name at all. Every organisation route that answers with a file now carries the mark, the guard reads it from route metadata, and `view-as-organiser.test.ts` reads every such route from the API's own OpenAPI document and calls each in three spellings, so a new file route without the mark fails. The same audit found an admin could resend an owner's admin invitation, which they could not have sent, and renew a lapsed one past the team limit; resend now checks `canGrantRole` and, for a lapsed invitation, `assertRoom`. Rejected: limiting the staff view to `read` policies, which would also hide the team list and refund-run status that support needs, both read through write-guarded GETs

*`view-as-organiser.test.ts`, `invitations.test.ts`.*

### 626. The door app never lets anyone back in on a sign-out the server didn't hear, keeps whose data it holds apart from the session, and never makes a scan wait on a sync. From the frontend and door audits of 14 November 2026. (1) Signing out with no signal wiped the phone but left the `HttpOnly` session cookie, and the next launch with signal found a server session and no saved one, and let that person straight back in, with every event and the box office. A sign-out the server didn't confirm now leaves a flag in `localStorage`, which the vault's wipe doesn't reach, and the next launch ends the session before anyone carries on (`resume` in `device-owner.ts`). (2) An ended session forgot only itself, so the next person to sign in inherited the last one's events, manifests, saved place and unsent scans. The owner's id is sealed under its own name, which `expire` doesn't forget, and a different person signing in clears the phone and the app's remembered choices. Their unsent scans go with it, as before; doc 20 holds that as a gap. (3) A sync held the queue scans go through for its whole network round trip, up to 20 seconds, and a timer queued another every 15, so on a slow signal the backlog grew and a scan waited minutes before even trying offline. Syncs now run one at a time, ask the network outside the queue and fold only the answers in, applied by scan id and ticket id to the state as it is by then

*`device-owner.spec.ts`, `apps/door/e2e/door.spec.ts`.*

### 627. The live-events limit fails a scheduled publish rather than leaving it due; a copy counts toward the event limit; and the door and box office lists skip ended events in the query. From the inventory audit of 14 November 2026. A scheduled publish refused by `eventsLive` (decision 496) was logged and left due, so it was tried every minute until its event ended, and fifty of them would fill `listDuePublishes`' batch and stop every other organiser's on-sale; it now fails as an unready one does, with the "didn't go on sale" notice. `EventsRepository.copy` skipped the `eventsTotal` check `create` makes. And the door's and box office's event lists took the newest 100 (or 50) published events by id and only then dropped ended ones, so a venue with a season of weekly gigs, or old events never archived, could find tonight's missing; `listPublished` now filters to events with a night still to finish

*`organization-limits.test.ts`.*

### 628. Which pools a ticket draws on is fixed once a place is counted against it; the refund button waits for a current quote; and switching language keeps the address's query and fragment. From the inventory and frontend audits of 14 November 2026. (1) Giving a sold ticket a limit of its own made a pool with nothing sold, so "VIP, 200" after 150 sales could sell 200 more, and readiness, which reads the tightest pool, could offer Unpublish on an event with paid orders; moving a ticket to other pools also stranded its box office allocations on the old ones, where no sale could reach them. `drawsOnOtherPools` (catalog/domain) now refuses gaining or losing an own limit, or a different set of shared pools, once the ticket has an order or an allocation (`TICKET_POOLS_LOCKED`); its capacity can still change. A basket's holds are left out: they lapse in minutes, and a sale records the pools it was held on. (2) The refund form's confirm sheet showed the last settled quote while `refund()` sent the current selection, so switching the booking fee off and confirming quickly refunded a different amount from the one confirmed; the button now waits until the quote is for what the form says. (3) The storefront's language link dropped the query and fragment, so a ticket link's `#token` and a 3-D Secure return didn't survive "नेपाली"; the link completes its address as it is followed. Rejected for (1): starting the new pool's `sold` at the ticket's sales, which would need the ticket's returns, holds and allocations reconstructed, and would still strand allocations

*`ticket-pools.spec.ts`, `ticket-board.test.ts`.*

### 650. Mela's own social accounts are named in every email's footer, as one line of words ("Find Mela on Facebook \

*Instagram"), from the API's own `SOCIAL_*` variables, the names the storefront already reads (decision 584). The networks and the https-only rule live once, in `@mela/contracts` (`socialLinksFrom`). Nothing shows until a variable is set**.* **Instead of:** Accepted **Why:** Icons; buyer emails only; one setting in the platform console|Words, because a picture is blocked until the reader allows it and needs its own dark-mode care, and a row of logos is the look of a newsletter: promotional content in a service email can make it direct marketing, and the footer says it carries none. Every email, because the line also lets a buyer check that Mela is real, and Mela's pages are where an outage or a platform block would be announced (doc 16). The API reads its own copies because the API and worker send the emails, not the storefront; a console setting would save setting them twice, but needs a table, an endpoint and a cache for values that change once. An organiser's own links in a buyer's email are the larger win, and doc 21 lists them as a growth slice. Numbered from 650 so the hardening pass running from 620 can't collide

### 651. Growth costs nothing until Mela earns money: organisers won one at a time by the founder first, product features that make every sale advertise Mela second, social media third. No paid ads until there is revenue (doc 21)

**Instead of:** Ads from launch; an agency; paying creators **Why:** There is no budget, and in a market of organisers who know each other a conversation and a door that moves beat an advert. Ads amplify what already works, so they wait for doc 21's phase G3, as automatic deploys wait for revenue (decision 614). An organiser boosting their own event is their spend

### 652. Mela's posts go through Buffer's free plan, with Claude drafting through Buffer's own MCP server (`https://mcp.buffer.com/mcp`, OAuth) and always as a draft (`saveToDraft`), so the owner approves each one. Meta Business Suite is the inbox

**Instead of:** Postiz, self-hosted with its MCP server; Metricool or Hootsuite; posting by hand on each network **Why:** Buffer's server is first party, signs in without a copied key, costs nothing, and its three free channels cover Facebook, Instagram and TikTok. A draft keeps a person between an agent and the public. Postiz self-hosted needs Mela's own developer app on every network, Meta's app review and TikTok's audit, before which its TikTok posts are private. The paid tools cost what Mela doesn't need yet

### 653. One handle everywhere, `@melatickets`, with one fallback order. Facebook, Instagram, TikTok and WhatsApp first; a Viber community, YouTube and LinkedIn second; X and Threads held only. The profile pictures and covers are `docs/marketing/images/`

**Instead of:** A handle per network; `@mela`, which is long gone; X as a main channel **Why:** The handle matches the domain, so a buyer can guess it. The order follows Nepal's audiences (doc 21) and its 2025 block, which TikTok and Viber survived because they were registered. X is small in Nepal. The pictures reuse the logo's paths and the site's fonts, so they can't drift from the brand

### 660. Mela adds party palaces and banquet halls as a second product line on the same platform, and they come first: Phase P goes before D4's last currencies and Phase 5 (doc 22). Ticketing keeps its fixes, and the organisers the owner pitches in person

*Accepted (the owner, 17 November 2026).* **Instead of:** Ticketing alone; a separate palace product **Why:** Ticketing in Nepal is crowded at 5% all-in and earns about NPR 35 a ticket (doc 02, doc 16). Party palaces sell dated capacity with advances and receipts, mostly on notebooks, and no Nepal-built product for them publishes a price (`reports/Untapped software businesses in Nepal.md`, `reports/Party palace platform for Nepal.md`). A flat monthly fee has no per-ticket fee for a rival to cut

### 661. One platform, one brand, two doors: "Mela for venues" beside "Mela for organisers". A palace's organisation can also sell tickets and an organiser's can book halls; there is no separate product, app or sign-in

**Instead of:** A separate brand and app for palaces **Why:** Sharing one engine (tenancy, money rules, the door, Nepali) is what makes building it alone possible. Products that join venue hire and ticketing are rare, and the ones that work started from venue software and added ticketing on top (Tripleseat Tickets, 2024). "Mela for venues" is a working name the owner may change

### 662. Palaces are new modules (`venues` and `bookings`, later `hosts` and `gifts`), with six seams generalised in place (doc 22). Ticketing's checkout, holds, pools, pricing, refunds, ledger and payouts stay as they are. The database refuses a double booking with an exclusion constraint on each physical hall part's time range

**Instead of:** A booking as an event with a pool of one; a forked repository or a new app **Why:** A booking is one resource for a time range, negotiated, paid in parts and changed after it is agreed. A 15-minute checkout hold and per-ticket fees fit none of that, and every later palace feature would fight the fit. The exclusion constraint keeps rule 3 (the database is the final guard), as `OrganizationFeeOverride`'s gist constraint does; a combined hall writes a row for each part, so one constraint covers both

### 663. The venue is the merchant. A family's money goes to the venue's own QR, wallet or bank account; Mela records it, gives a receipt and, from P4, makes payment links into the venue's own merchant account. Mela never holds or splits a palace's money, and a booking payment is never a `LedgerEntry`

**Instead of:** Mela collects and pays out, as for tickets (decision 427) **Why:** A payment service provider's licence covers mediating payments between payer and payee, foreign ownership of one is capped at 15%, and Khalti's merchant terms forbid splitting sales. Recording keeps Mela out of all three, and palaces already show their own Fonepay QR. Wallet caps (Rs 2 lakh a payment, Rs 10 lakh a month) mean large bookings are paid in parts and partly in cash anyway

### 664. For bookings Mela gives receipts, not VAT bills: one for every amount received, numbered in its own series per venue and Nepali fiscal year, voided with a reason and never deleted, with BS and AD dates and a field for the venue's own bill number. A quote shows one all-in price with VAT inside

**Instead of:** Mela's own IRD-approved billing **Why:** IRD's approval of billing software reportedly needs the source code and a server in Nepal, and Mela runs abroad. Most palaces are under the CBMS and e-billing turnover lines and keep bill books. The Consumer Protection Act wants a receipt for every amount received, which this meets. Courts have ruled that hotels and restaurants can't add VAT or a service charge on top, and the E-commerce Act wants prices with tax in. Revisit when paying venues ask (P4)

### 665. Saait dates are platform reference data per BS year (marriage, bratabandha, pasni), entered by staff from the published patro and marked on every venue calendar. A taken slot on a saait date keeps a waitlist, which hears when it frees

**Instead of:** Each venue marks its own; scraping a patro app **Why:** BS 2083 has 41 marriage dates and they sell first, so they are the centre of the product. One list a year, entered once, is cheap. Scraping an app's data is neither licensed nor reliable

### 666. The family pack (the family's page, guests and RSVPs, household passes, the sagun ledger and the page from abroad) is free to families, included in every venue's plan, and names Mela. The sagun ledger records gifts and never collects them, and it belongs to the family, out of the venue's reach

**Instead of:** Selling the pack to families, at about Rs 1,500 a function **Why:** Free invitation tools already exist (Bihekocard), so a paid pack would struggle, while a free one shows Mela to hundreds of guests at every function, as free invitations grew Partiful and Evite. Collecting gifts would be money transfer, and from abroad remittance. Gift amounts are among a family's most private numbers, so venue staff see headcounts and never gifts

### 667. Ticketing joins palaces through the hall calendar: a slot holds a booking or a ticketed event. A palace's own public nights and Teej groups use ticketing as it is, at ticketing's fee. There is no venue marketplace taking a commission

**Instead of:** A "find a venue" marketplace taking 10-20% **Why:** Palaces trade 100-150 days a year, and hotels already sell ticketed festival nights, so a quiet date sold as a public night is new money for the palace and new events for Mela. Venue marketplaces have closed or retreated (Splacer in 2025, Peerspace's Chapter 11 in 2026), and Nepal's directories are free

### 668. A flat monthly fee per venue with unlimited staff, and never a percentage of the money a palace records or books. The first plan to test: Rs 3,500 a month for up to two halls, Rs 1,000 for each hall more, and Rs 30,000 a year paid up front for the first 20 venues

*Proposed (the owner sets it after the December visits).* **Instead of:** A fee per booking; a free plan paid for by payment fees **Why:** The venue's own merchant takes the money and a QR payment fee can't be passed to the payer, so there is no payment fee to pay for a free plan, as Perfect Venue's does. The local anchors are low: Webbook's POS at Rs 1,000-2,000 a month and Banqetly at about Rs 1,900 a hall. A fee on recorded rupees would give an owner wary of VAT a second reason to under-record cash, when recording everything is what the product sells

### 669. P1, the booking book, is built to demo standard first and shown at every December visit. P2 onwards is designed in detail only after the visits answer doc 22's questions

**Instead of:** Building every phase first; building nothing until the visits **Why:** Code is cheap here, and a calendar working on the owner's phone sells better than a slide. But a palace's back office (deposits, the sagun book, how plates are counted) is written down nowhere, so building P2 now would be building guesses. The earlier report's drop rules still hold: fewer than three of 30 palaces paying means stop

### 670. An organisation says what it offers: tickets, a venue or both, as one `organization_offers` enum that defaults to tickets. The dashboard's menus, home, setup, Settings and command palette follow it; ticketing's routes don't, so a ticket page reached by its address still works. Tickets can't be switched off while a published event is still to come

*Accepted (P1a, 17 November 2026).* **Instead of:** A flag for each line (`sells_tickets`, `runs_venue`) with a CHECK; a separate kind of organisation for venues; refusing ticketing's routes to a venue **Why:** Three values make "offers nothing" impossible to store without a CHECK, and the default means every organisation that existed keeps tickets with no backfill (doc 22's first seam). Ticketing behaves as it did: hiding a menu can't strand an order, because nothing behind it moved. Dropping tickets while an event is still to come would hide its orders, door and refunds while buyers can still buy, so it is refused with `TICKETS_STILL_SELLING`, checked under the organisation's row lock so an event can't be published in between. `organizations` reads `event` for that one check, declared in `module-tables.spec.ts`, because `events` sits above it. The change is audited as `ORGANIZATION_OFFERS_CHANGED`

### 671. A venue's work is three new subjects in `GRANTS` on the same six roles. `Hall` (halls, shifts, the price card and booking terms) is written by owners and admins and read by event managers and finance. `Booking` is written by event managers too. `Receipt` is written by finance, owners and admins, and read by event managers. Door staff and sellers get none yet. Role names stay; the team dialogs' hints say what each role does at a venue

*Accepted (P1a).* **Instead of:** New venue roles (manager, cashier, kitchen); event managers taking money; venue-only role names **Why:** Doc 22 keeps the six roles. A receipt names the cashier who saw the money arrive, so taking it is finance's, as refunds are; a palace whose manager also takes cash makes them an admin. Prices are the business's, like VAT and fees, so only owners and admins set the price card. The gate at a function will be the door app's `Checkin` on the function's private event (P2), so door staff need no venue subject now. A kitchen role waits until a venue asks. Whether palaces want "Booking manager" or "Cashier" as names is for the December visits; the hints read for a venue (`venueRoleHints`, `bothRoleHints`) without forking the roles

### 672. A venue's halls are single halls or combined halls that stand on two or more single halls of the same venue (`hall_part`), never on another combined hall. Shifts are local times as minutes after midnight, and an end at or before the start runs into the next day, stored a day on. Halls, shifts, packages and add-ons are archived, never deleted. Every link between venue tables carries `organization_id` in a composite foreign key, and hall changes take a per-venue advisory lock

*Accepted (P1b, 17 November 2026).* **Instead of:** Nested combinations; a hall's parts as an array column; shift times as `time` columns; capacity summed from parts **Why:** One level of combination is what palaces have (a partition opened between two halls), and it is what lets P1d's `HallBlock` write one row per physical room so the exclusion constraint covers a combined booking too (decision 662). The rules are a pure function (`hall-combination.ts`) checked under the lock, so two people combining and archiving at once can't break them, and the composite keys mean the database refuses a part or rent that reaches into another venue whatever the code does. Minutes keep a night shift ("6 pm to 1 am") one row with no date arithmetic. A combined hall's capacity is asked for, because an opened partition seats differently from its parts. Archiving keeps what P1d's bookings will name

### 673. The price card is per-plate packages with their menus (one dish or course a line) and whether the hall is included; a rent per hall and shift for a hall let without food, where no row means it isn't; add-ons priced once a booking or for every plate; and peak prices that raise plates and rent by a percentage on saait dates or across whole Bikram Sambat months, with an optional higher minimum. Amounts are minor units in the organisation's currency

*Accepted (P1b).* **Instead of:** Peak prices by AD date ranges; a menu as structured courses; one rent a hall **Why:** Doc 22's research: Valley palaces sell per plate over a 250-300 guarantee with the hall included, and peak dates cost 20-40% more. Palaces speak of seasons in BS months ("Mangsir and Magh") and of saait dates, so a rule by month holds every year without being retyped and needs no date picker on a phone; a festival's single dates (Dashain, New Year's Eve) are left for when a palace asks (doc 20). A menu card is lines, and a quote will copy it whole. A morning and an evening rent differently, so rent is per shift. The venue is the merchant (663), so its own currency, not Mela's fees, prices everything; the pure pricing function is P1e's

### 674. A venue's setup is one module, `venues`, under `/v1/organizations/:orgId/venue`: one read of everything (`GET`) and a write per item, each in one transaction with one `PRICE_CARD_CHANGED` audit entry naming the part and the change, in a new `VENUE` audit category. Its routes carry `@RequireLine('venue')`, which refuses an organisation that offers no venue with 403 `LINE_NOT_OFFERED` after the membership check. Booking terms are one row a venue, with cancellation rules as a JSON list read and written through the shared schema, which also holds that a later cancellation never keeps less. The last save wins

*Accepted (P1b).* **Instead of:** A whole price card saved in one `PUT`; versions and `If-Match` on every item; cancellation rules as their own table **Why:** One read is what the phone page needs, and a write per item keeps each change small and audited by who made it, which a palace's cashier accountability depends on. Replacing the whole card at once would rewrite ids that P1d's bookings will name. Only owners and admins write here (671), and a quote copies what it used (P1e), so a lost update costs a retype, not money; versions can come when a palace has two people editing prices. A list of three or four rules always read and written whole, and copied into every booking, is a value rather than rows. The page is three tabs, halls and shifts, the price card and the terms, each a stack of short lists with their own add, change and remove, in Nepali first

### 675. Anything a server component renders that a client component puts inside a React Aria collection item sits in its own `Suspense` boundary. `TabList` in `apps/dashboard/src/shared/url-tabs.tsx` wraps each tab's icon in one, which ends the console organisation page's intermittent "This page didn't load" (React error #185)

*Accepted (17 November 2026).* **Instead of:** Retrying the console tests; `UrlTabs` taking icon names and keeping a client-side map of icons; one boundary around the whole tab list; a fallback reserving the icon's 16px **Why:** **It was the tabs, not the panels or the dialogs suspected.** React Aria builds tabs as a collection in a hidden document whose items don't render their children; at commit each item's ref writes its props into the collection and `useSyncExternalStore` re-renders the tab list urgently, which is the first time a tab's icon renders at all. React's server renderer splits a large row, so on the organisation page the first tab's icon came inline and the other four as rows of their own (`"icon":"$L5a"`) behind the content. A row still in flight suspends that urgent render, and React's docs are plain that it "will not delay a render if it's the result of an urgent update": it shows the nearest fallback over visible content, here the route's `loading.tsx`. Hiding the page detached React Aria's refs and revealing it re-attached them, and each re-attachment sets state synchronously (`setProps`, `useSlot`), so the tab list rendered urgently again and suspended again. A React DevTools commit hook logged the `LoadingBoundary` flipping every 5 ms, and a patched `throwException` named the suspending fiber as a tab list item on one Flight chunk pending throughout; after 50 nested updates React threw #185 and Next showed its error page. **Only a production build under load shows it**: seven `next dev` rounds at 20x CPU never looped, and cold visits to a production build looped about one in four. Under the suite's three workers the stream is slower, which is why one console test a run failed, a different one each time: the ones that refresh the page after a staff action, which re-sends the tabs. The same `UrlTabs` carries server icons on the dashboard's Settings and Venue and the console's System and Settings, so the fix is in the shared `TabList`, and doc 11 now has the rule. Icon names would keep Flight out of the tabs but make every caller register its icons, and leave the trap for the next server node in a collection item. One boundary around the list would hide the tabs themselves, whose refs set state, and could loop the same way. A reserved fallback ties a shared component to its callers' icon size, for a gap that lasts as long as one row. `e2e/streaming-tabs.spec.ts` holds the icon rows of the page's response open in a real production build and keeps the stream alive, so the case is built rather than timed: red 3 of 3 before (the error page, #185), green after; the cold repro went from 2 loops in 8 to none in 28

### 676. Saait dates are one table in `platform-settings`, `saait_date`, one row a day and kind (marriage, bratabandha, pasni) with the AD calendar day it falls on and the BS day staff typed. Staff enter a month's days at once in the console's Saait dates page, as a patro prints them; the server finds each day's AD date with `adDayOf` and refuses a day the month doesn't have, and a day already listed for its kind is left alone. Taking one off asks why. Both are in the platform log. BS 2083's 41 marriage dates ship in the migration, from Hamro Patro and Merokalam, which agree

*Accepted (P1c, 17 November 2026).* **Instead of:** One row a day with an array of kinds; dates typed as AD; the year's list as a JSON value in `platform_setting`; loading 2083 from the seed **Why:** A row a day and kind makes adding and removing one kind a plain insert and delete, and `UNIQUE(kind, date)` makes adding the same day twice harmless. Patros print BS days by month, so that is what staff type, and the AD day is computed rather than retyped, by the same converter the rest of Mela uses, checked by reading the day back because the library rolls a 30th into the next month. Bookings will match on the AD `date`, which is a plain `DATE`, no time or zone, as a function's day is. The seed only reaches local and the deployed demo database, while every environment, the integration and browser tests included, needs the year that is on sale now, so 2083 rides in the migration. Bratabandha and pasni dates weren't published where the marriage list was and wait for staff (doc 20). Edits are a remove and an add, because a corrected day is a different day

### 677. A quote is priced by one pure function, `priceQuote` in `venues/domain/quote-pricing.ts`, exported through `venues/index.ts` for P1e. The caller finds everything that needs a lookup (the hall's rent for the shift, the package, the add-ons, the card's peak prices, the day's BS month and whether it is a saait day, and the organisation's VAT rate) and the function reads no clock or database. Every price on a venue's card has its VAT inside, so the total is the all-in price, and the VAT inside it is found once, on the total, as `round(total × rate ÷ (10,000 + rate))`, half up to a whole paisa, never added up line by line. Of the peak rules that match a day, the one dearest applies, wholly, with its own minimum; rules never add up. A raised price's extra is rounded half up to a whole rupee, so a quote reads Rs 2,438, and never falls below the card's price. Plates charged are those asked for or the minimum, whichever is more; a per-plate add-on counts the plates charged; add-ons are never raised. A combined hall is charged its own rent. A discount is one line, and can't be more than the quote

*Accepted (17 November 2026, built beside P1e).* **Instead of:** A shared package; VAT added on top; VAT rounded per line; stacking peak rules; raising add-ons; rounding to the paisa **Why:** Only the API prices (rule 2) and the price card is `venues`' own data, so a package would add a build and a catalog entry for no second user. Decision 664 and the courts' rulings want one price with VAT inside, which is also how the card is typed. VAT found once on the total can't drift from it by a paisa a line, which per-line rounding does: two Rs 3 lines would carry 70 paisa of VAT where Rs 6 carries 69. Palaces quote one peak price for a date, and adding a saait rule to a season's would make a Mangsir saait day 40% dearer when neither rule says so; the dearer rule's minimum goes with it, so the family sees one reason for the price. A palace writes whole rupees, and rounding only the extra keeps the price at least the card's. Add-ons are things (a stage, drinks), not the date's scarcity. A combined hall's rent is the venue's own figure because an opened partition isn't priced as two rooms (decision 672). Negative plates or a negative discount are refused with a `RangeError`, because the contracts' schemas stop them at the edge and reaching the function with one is a bug

### 678. A venue can't change what a standing booking's hall blocks were written from. While a booking stands from today on (held, confirmed or completed), its shift's times, its combined hall's parts, and the hall or shift itself (archiving) are refused with 409 `BOOKINGS_STAND_ON_IT`, which says how many bookings stand on it (`meta.count`). A name, a capacity or a rent always changes, and the same parts in another order are no change. `venues` asks through a port, `StandingBookings`, which `bookings` implements in `bookings/infrastructure/standing-bookings.ts` and hands over through a small global module, because `bookings` stands above `venues` and venues can't import it. Without `bookings` loaded, nothing stands on anything. The check runs in the edit's own transaction after it locks the hall or shift row `FOR UPDATE`

*Accepted (17 November 2026).* **Instead of:** Moving the blocks with the edit; refusing every edit of a hall or shift with bookings; counting from the blocks rather than the bookings; `venues` reading the `booking` table; `ModuleRef` with `strict: false` **Why:** Moving a confirmed family's hall or times behind their back is the business's call to make with them, not a side effect of tidying the price card, so the edit is refused and the manager moves or cancels the booking first (P1g's date moves). Renaming "Evening" or raising a rent moves no block, so it stays allowed, and a combined hall's parts are a set. A booking from today on is what the calendar draws and the database guards; a past one's blocks are history. Counting bookings by their own `hall_id` and `shift_id` is what a combined hall needs, since its blocks name its parts. `module-tables.spec.ts` keeps `booking` to `bookings`, so the count lives there behind a port, as P1d's `SaaitCalendar` reads `platform-settings`. A global module is plain dependency injection where `ModuleRef.get` would be a service locator. **The row lock catches a hold whose booking or blocks newly reference the row**: PostgreSQL's foreign-key check takes `FOR KEY SHARE` on the hall or shift, which `FOR UPDATE` waits for. A hold that read the halls and shifts just before the edit, or re-holds a slot whose shift its booking already named, takes no such lock, which doc 20 records for the bookings side

### 679. A venue's home is the forward book, one read at `GET /venue/forward-book` for a phone: the week's held and confirmed functions (today and six days on, by day, then shift, then hall), holds lapsing within 48 hours, enquiries holding nothing, families waiting from today on (five of each, with a count), and this BS month's and the next's saait slots, each hall and shift on each saait day counted once as sold (confirmed or completed), held (its own hold), taken (blocked by a hall it shares), free, or passed (free on a day gone). The money is two figures from P1f's reads, `BookingMoneyReads.heldAdvances` and `dueBetween`: money a cashier has seen on held and confirmed bookings from today on, and the unpaid part of instalments falling due from today to the week's end. Read by owner, admin, event manager and finance, who all read money too; not door staff

*Accepted (P1h, 18 November 2026).* **Instead of:** Counting saait days rather than slots; a lapsing window of 24 hours; a money port with a null default until P1f; overdue money in "due this week"; the forward book as its own module **Why:** Slots, because a palace sells a hall and a shift, and a combined hall's booking takes its parts: counting days would call a day with one evening sold "sold". 48 hours is two days to ring a family before a hold lapses, which the home exists to prompt. The port let the build session build beside P1f; once both were on `main` it was an indirection with one implementation, so the service reads `BookingMoneyReads` directly, and the bookings module holds the forward book's controller, service and repository. Overdue money is the money-due page's (decision 726); this figure is what the coming week should bring in, which is what an owner with a bank loan plans around. Money recorded but not seen isn't held (decision 725)

### 680. A function sheet is what the kitchen, the decorators and the floor work from: one booking's at `GET /venue/bookings/:id/function-sheet`, a day's at `GET /venue/function-sheets?date`, and the kitchen's printed copy as an A4 PDF. It holds the hall, the shift and its times, the day in BS and AD, the family and the occasion, the plates guaranteed (the agreed quote's, else the guests expected), the agreed package with the menu the card has for it now, the agreed add-ons with their quantities, and the notes. A held booking whose hold stands, a confirmed one and a completed one have a sheet; an enquiry, a lapsed hold and a cancellation answer 409 `NO_FUNCTION_SHEET`. A new subject, `FunctionSheet`, is read by owner, admin, event manager, finance and door staff. The family's number shows only to a reader with `read Booking`, and what the family still owes on its schedule only to one with `read Receipt`, through P1f's `BookingMoneyReads`. The kitchen's copy is built without a money field, so the PDF can't print one, and like every file it is kept from platform staff viewing as the venue. `door@` joins Utsav as door staff in the seed

*Accepted (P1h, 18 November 2026).* **Instead of:** Door staff reading `Booking`; a separate sheet per role; the menu copied onto the quote; the PDF carrying the balance for a manager **Why:** Door staff work the floor and need the function, but doc 03 keeps money and the family's details from them, and `Booking` would give them every enquiry and quote. A subject of its own grants exactly the sheet, and the two fields follow the subjects that already guard them, so one read model serves every role. The menu is the card's, because the kitchen cooks what the card says today; a package archived since shows its name with no menu (doc 20). A printed sheet is pinned up where anyone can read it, so it never carries money, whoever prints it, and leaving the field off the PDF's type makes that a compile error rather than a rule to remember

### 690. A venue's bookings are a module of their own, `bookings`, beside `venues`: it owns `booking`, `hall_block`, `waitlist_entry` and `booking_appointment`, serves `/v1/organizations/:orgId/venue/bookings` and `/venue/calendar` under `@RequireLine('venue')` and the `Booking` subject (decision 671), and reads a venue's halls, shifts and terms only through `VenueReads`, exported by `venues` in a `VenueReadsModule` with no routes so the worker can import it too

*Accepted (P1d, 17 November 2026).* **Instead of:** Bookings inside `venues`; `bookings` reading `hall` and `shift` itself; exporting `venues`' repositories **Why:** Doc 22 plans `bookings` as its own module, and its state machine, holds and money (P1f) are a different life from a price card that changes once a season. A repository exported across a boundary hands out its writes too; a read facade hands out only what a calendar needs, and `module-tables.spec.ts` stays clean with no foreign reads

### 691. The database refuses a double booking. A booking that stands in its hall writes one `hall_block` a physical hall (a combined hall one for each part it stands on), with its time as a `tstzrange`, and `hall_block_no_overlap` is `EXCLUDE USING gist (hall_id WITH =, during WITH &&) WHERE (released_at IS NULL)`. Nothing checks first: the insert is the check, and its refusal becomes 409 `SLOT_TAKEN`. Releasing sets `released_at`, which keeps the history. Parts are written in id order

*Accepted (P1d).* **Instead of:** A check-then-insert under an advisory lock; a unique index on hall, date and shift; deleting released blocks **Why:** Doc 22's exit test is "no test can make a double booking", and only a constraint can promise that against code nobody has written yet, P3's ticketed nights included. A unique index on (hall, date, shift) misses overlapping shifts (Whole day against Evening), a shift past midnight, and a combined hall against its part, all of which the ranges catch. **Written test first**: `apps/api/test/bookings.test.ts` failed 5 of 17 against the tables without the constraint (two holds at once both 200, six enquiries all held, an overlapping shift held, raw overlapping inserts accepted) and passes with it. Ids in order keep two combined halls sharing a part from deadlocking. Prisma can't model a range, so the column is `Unsupported("tstzrange")` and its SQL lives in `HallBlocksRepository`; `btree_gist` was already installed for fee overrides (decision 494)

### 692. A booking is ENQUIRY → HELD → CONFIRMED → COMPLETED, or CANCELLED. A hold that lapses or is released goes back to ENQUIRY, keeping its slot as history and setting `lapsed_at` on a lapse, so the family stays in the book. Holding again while HELD moves the hold. In P1d only an enquiry or a hold can be cancelled; a confirmed booking cancels by its terms in P1g. CHECKs hold the shape: a slot is whole or absent, required once held, `held_until` is set exactly while HELD, and `cancelled_at` exactly while CANCELLED

*Accepted (P1d).* **Instead of:** A LAPSED state; cancelling on a lapse; letting P1d cancel confirmed bookings with no money rules **Why:** Doc 22's worry is a family's interest going cold after "book now, confirm later". A lapse that cancelled would lose the lead; one that left the slot blank would lose what they wanted. The steps are one table in `domain/booking-status.ts`, which P1e and P1f extend

### 693. A venue's clock is Asia/Kathmandu. A booking's date is a calendar day (`date`), a shift is minutes in that clock, and a block's range is the day plus the shift's minutes `AT TIME ZONE 'Asia/Kathmandu'`. The calendar compares slots in local minutes, which is exact because Nepal keeps no daylight saving. BS months come from `bikramSambatMonthDays` in `packages/i18n`, measured to the next month's first day

*Accepted (P1d).* **Instead of:** A time zone column on the organisation now; computing ranges in JavaScript **Why:** Every palace in P1 is in Nepal. A column is a migration and a form for a case nobody has; when a venue abroad asks, the constant becomes a column and the SQL already takes it as a parameter. A BS month has 29 to 32 days and changes year to year, so it is measured, not looked up

### 694. Holds lapse by a worker job, `lapse-booking-holds`, every minute, each lapse in that venue's own context and transaction under the booking's lock; it also completes confirmed bookings a day after their date. Reads treat a hold past `held_until` as free at once, and a new hold releases any lapsed hold it collides with before it blocks, locking it `SKIP LOCKED` so two steps lapsing each other's holds can't deadlock, and telling the waitlist only after its own block is written

*Accepted (P1d).* **Instead of:** Lazy expiry alone; a job alone **Why:** Lazy expiry can't tell the waitlist: a family waiting on a saait evening hears only if something runs when the hold lapses, whoever is looking. A job alone would refuse a family a free hall while the sweeper is behind or down. Both together make the job's lag invisible and its outage harmless. A minute is plenty for holds that last days

### 695. The waitlist is entries on an open booking (an enquiry, or a hold on a second choice): a family waits on a hall, shift and day that someone else has (`SLOT_IS_FREE` otherwise), and joining again after a slot freed waits afresh; holding the slot ends the wait. When a step frees a slot, in the same transaction, every unfreed entry on that day or the days beside it whose own slot is now wholly free gets `freed_at` (a combined hall only when every part is), and the `WaitlistNotices` port is called with them. Until palace-money's message seam lands it only logs; the calendar and the booking say "free now: call them"

*Accepted (P1d).* **Instead of:** A separate waitlist with its own family details; telling every entry on the day; sending SMS now **Why:** An enquiry already holds the family; a second record would drift from it. Telling only those whose slot is truly free keeps a part's waitlist quiet while the combined hall above it is still booked. The message belongs to a booking, which is P1f's seam (doc 22), so it is behind a port the lead wires once that is on `main`

### 696. Every booking step is one transaction with one `BOOKING_CHANGED` audit entry naming the step (logged, held, moved, released, lapsed, waitlisted, cancelled, completed, changed), in the `VENUE` category. Logging an enquiry with "hold" or "waitlist" is one request, so a refused hold leaves no enquiry behind. A lapse or completion is recorded as Mela

*Accepted (P1d).* **Instead of:** Two requests from the dashboard; no audit for bookings **Why:** Who held a saait date, and who let it go, is what an owner asks when two families say they were promised it. One request makes the calendar's sheet honest: either the family is held or nothing changed and it says why

### 697. The calendar marks saait days from `SaaitDates` in `platform-settings` (decision 676), read once for the month. A BS year nobody has entered is "not known", and the calendar says "Saait dates for 2084 aren't entered yet" rather than showing a month with none

*Accepted (P1d).* **Instead of:** A list in `bookings`; a port that waited for P1c **Why:** Built behind a port while P1c was in progress (decision 462), then wired to its read on rebase. A blank month would read as "no saait days", which is the one wrong answer a palace would act on

### 698. The calendar is a list of day cards, phone first: the BS day large, the AD day beside it, saait kinds as chips, and under each a hall × shift grid whose cells say Free, Held, Booked, Done or Taken in words as well as colour, with the family's name and how many wait. Saait days only is a switch. It opens on today's month and day; the month arrows are links, so they work before the page hydrates. A free cell's sheet logs the family and holds it in one form; a taken cell's shows whose it is, a way to the booking, and the same form for the waitlist

*Accepted (P1d).* **Instead of:** A month grid of seven columns; colour alone; one sheet per action **Why:** A seven-column grid leaves a phone 50 pixels a day, too few for three halls by three shifts. "Is this saait date free?" is then: the month, the day, one glance, under ten seconds on a phone (doc 12's demo standard). Words beside colour serve a colour-blind manager and a screen reader alike

### 699. A quote is a `booking_quote` row, made only for a HELD booking, priced by `priceQuote` (decision 677) for the booking's own hall, shift and day: `bookings` gathers the card through `VenueReads`, the day's saait flag through `SaaitDates`, the VAT rate from the organisation, and keeps what the manager asked for (package, plates, add-ons, discount) so the next quote starts there. One quote is current per booking, held by a partial unique index; a new one replaces the open one, and one the family accepted stands (409 `QUOTE_ALREADY_ACCEPTED`). A quote is for its slot: holding the booking elsewhere replaces the open one, and once one is accepted the hold can't move (P1g's, with a new quote). A card with a saait price refuses a day in a BS year with no saait list (422 `SAAIT_DATES_UNKNOWN`) rather than guess

*Accepted (P1e, 17 November 2026).* **Instead of:** Pricing in `bookings`; quoting an enquiry with no hall; editing a quote in place **Why:** Rule 2: only the server prices, and decision 677 put the rules in one pure function, so `bookings` only finds the inputs. A quote is for a date a palace has set aside, so it needs the hold. Replacing rather than editing keeps every link the family was sent pointing at what it said, with "a newer quote replaced this" on the old one

### 700. The advance is the terms' share of the all-in total, rounded up to the paisa. On acceptance the booking keeps a copy of the accepted quote and of the terms as JSON, with `total_minor`, `advance_minor`, `quote_accepted_at` and `phone_verified_at`; a CHECK keeps the copy whole or absent. Nothing later on the card or the terms changes what a family agreed to

*Accepted (P1e).* **Instead of:** Pointing at the quote row only; recomputing from the card **Why:** Doc 22 asks for snapshots on the booking. A palace changes its terms between seasons, and a family that accepted 30% must not find 40% asked. Rounding up means a paisa short never confirms

### 701. The family opens a quote at the storefront's `/ne/q/<id>#<token>`, in Nepali, with no account. The token is an HMAC of the quote's id under its own purpose, 12 bytes like an order's SMS link, signed rather than stored so the manager can share the same link again, and carried in the fragment and an `x-quote-token` header so no server logs it. `/v1/booking-quotes/:id` reads, asks for a code and accepts; a wrong token and a missing quote are one 404. The dashboard texts the link (Mela's SMS, synchronously, until the booking message seam) or shares it from the manager's own phone into WhatsApp or Viber, which costs nothing (doc 22, rule 6)

*Accepted (P1e).* **Instead of:** A random stored token; the token in the path; email **Why:** It is the order link's design (decision 448), which already passed its review, and a palace's family reads it in Viber, not an inbox

### 702. HELD → CONFIRMED is `BookingConfirmations.confirmIfAdvanceCovered(transaction, bookingId, paidMinor)`, exported from `bookings` for P1f to call inside the payment's own transaction with everything received so far. It locks the booking, needs an accepted quote, and confirms only when what is paid covers `advance_minor`, reading `PaidSoFar` again under the lock so two payments arriving together, each counting without the other, still confirm it; repeating it changes nothing. Acceptance calls it too, so an advance paid first confirms at once. P1f provides `PaidSoFar`; `NothingPaidYet` until then. A hold whose advance never comes still lapses by its terms

*Accepted (P1e).* **Instead of:** Confirming on acceptance; P1f writing the status itself **Why:** A booking's state is this module's (decision 690), and the payment that earns a confirmation must not commit without it, nor it without the payment. Families do pay before accepting, by QR at the meeting

### 703. The family accepts with a code texted to the number on the booking, by the phone proof's rules (decisions 447 to 455): six digits, ten minutes, five tries spent before the comparison in a transaction of their own, three codes a quote a minute apart, checked before `CodeAllowance`'s hourly and daily limits are spent, the venue's SMS switch and daily limit (decisions 497 and 498), and `PHONE_CODE_LIMIT`'s throttle. A second accept answers with the accepted quote, and a hold past its time can't be accepted. The code is hashed bound to the quote and the number. The audit log records the family as the actor

*Accepted (P1e).* **Instead of:** A code to any number the family types; accepting by the link alone **Why:** Doc 22 makes acceptance by SMS code the proof that the family, not whoever holds a forwarded link, agreed. The number is the one the venue took down, so a forwarded link reaches nothing. Doc 16's question on whether an SMS code binds is still the lawyer's

### 704. A hold locks its hall, the halls that hall stands on and its shift `FOR KEY SHARE`, in id order, before it reads their times and parts, and writes its blocks from what it read under that lock. A venue edit to a shift's times, a combined hall's parts or archiving locks the row `FOR UPDATE` (decision 678), so whichever goes first, the other waits: the edit is refused because a booking now stands on it, or the hold reads the edit's times

*Accepted (P1e, 17 November 2026).* **Instead of:** Relying on the booking's foreign keys; reading the venue inside an advisory lock **Why:** A foreign key only takes its key-share lock when the reference is written, so a re-hold of a slot whose shift the booking already named took none, and a hold that read the venue just before an edit committed wrote the old times. `test/bookings.test.ts` races an edit and a hold five times: red without the lock (blocks at 11:00 on a shift moved to 14:00), green with it

### 705. A cancellation keeps the share of the total its terms' tiers give: of the tiers the cancellation is at or beyond, the furthest one's; closer in than every tier, and on the day, the nearest tier's; no tiers, nothing. The share is rounded up to the paisa. The venue keeps that share of what was paid and refunds the rest; a share beyond what was paid is recorded as unpaid, never collected by Mela. `cancellationSettlement` in `bookings/domain/booking-changes.ts`, pure, over the terms snapshot the booking was accepted on

*Accepted (P1g's rules, written ahead of its step, 17 November 2026).* **Instead of:** Keeping everything inside the nearest tier; the current terms rather than the snapshot **Why:** The terms form says "cancelled this many days before, or more" and keeps more closer in, but says nothing inside the nearest tier; its share is the most the venue wrote down, and keeping all would be Mela's word, not the venue's. Doc 16 asks the visits what palaces do. The snapshot because a family agreed to those terms (decision 700)

### 706. The plates may change until the terms' final count is due, `guarantee_days` before the function, that day included; after it the guarantee stands. `mayChangeGuarantee`, pure, beside the cancellation rule

*Accepted (P1g's rules).* **Instead of:** Allowing changes up to the day **Why:** It is what the venue's own terms field says ("final plates due, days before"): the kitchen buys to that number

### 707. Cancelling a booking the family agreed settles by the terms they agreed on (decision 705's rule, over the booking's terms snapshot, its agreed total and the money seen through `PaidSoFar`), under the booking's lock taken before anything of the money's. The booking records the share kept, what is kept of the money seen, the refund and the share never paid (`cancel_*`, whole or absent, only on a cancelled booking); the open quote is closed and the hall freed in the same transaction. A record only: the venue pays any refund itself, and Mela moves no money (decision 663). A cancellation waits while a payment is recorded but not yet seen (409 `PAYMENTS_WAITING`), so no money the cashier holds is missing from the refund. A hold that lapsed after the family agreed still settles, since money may have been paid. An enquiry or an unagreed hold cancels as before, with nothing to settle

*Accepted (P1g, 17 November 2026).* **Instead of:** A refund row per payment; settling by the venue's current terms; refusing to cancel a confirmed booking **Why:** Doc 22 asks for cancellations "by the booking's terms, with what is refunded or kept recorded". A refund is money leaving the venue's account by its own hand, so Mela records the figure, not a transaction. The snapshot because that is what the family accepted (decision 700)

### 708. A booking can now hold two quotes at once: the one the family agreed, and an open one for a change to it. `booking_quote_one_current_idx` becomes `booking_quote_one_open_idx` and `booking_quote_one_agreed_idx`, and an agreed quote can be replaced, by the change's quote once the family accepts it by code. A confirmed booking takes such an acceptance; its total and advance become the new quote's, and it stays confirmed. The booking shows the open quote first. The venue's own "New quote" is for a held booking not yet agreed; after agreement, quotes come only from a change

*Accepted (P1g).* **Instead of:** Changing the agreed snapshot in place on the venue's word; a third table for changes **Why:** A new price is a new agreement, and doc 22's acceptance is the family's code (decision 703). Keeping the agreed quote standing until then means the money, the advance and the confirmation never read a total nobody agreed

### 709. Moving a booking the family agreed is one step (`change`, from HELD or CONFIRMED): its blocks are released and written for the new slot in one transaction, under the hall and shift locks of decision 704 and refused by `hall_block_no_overlap`, keeping the booking's state; the agreed choices are then priced for the new slot on the agreed terms, and only a different quote (other lines, total, VAT or plate count) becomes a quote for the family; any open quote from an earlier change is closed either way, so a stale one can't be accepted. Changing the plate count re-prices the same way, until the agreed terms' final count is due (decision 706). A hold past its time is refused a change (409 `HOLD_LAPSED`) until held again. A booking with no agreed quote moves its hold as before

*Accepted (P1g).* **Instead of:** Refusing moves once confirmed; a move that re-quotes even at the same price **Why:** Floods, unrest and a family's plans move functions (doc 22), and a move that waits for a code could lose the new date to another family. The hall is the scarce thing, so it moves at once; the money waits for the family's word only when it changes

### 710. A voided payment never unconfirms a booking. A confirmed booking whose seen payments fall below its advance stays CONFIRMED, and P1f's money view says the advance is no longer covered (`advanceCovered: false`), which the booking's money panel and the forward book show

*Accepted (P1g).* **Instead of:** Dropping back to HELD **Why:** HELD starts a lapse clock and could free a confirmed wedding's hall over a cashier's correction. A void is usually a mistake put right (a payment entered twice), and the family's agreement stands; what changed is the money, which is where it is shown

### 720. Every document an organisation numbers is on a series of its own, in the one `invoice_sequence` table: `series` (`document_series`: `INVOICE`, `RECEIPT`) joins its key, so a venue's receipts count from 1 in each Nepali fiscal year beside its invoices without moving them. The invoices module's `DocumentNumbers.next(transaction, { organizationId, series, fiscalYear })` is the one way to take a number, with decision 468's single statement; the existing rows became the `INVOICE` series with their last numbers, and the column has no default, so every caller names its series

*Accepted (P1f's seam, 17 November 2026).* **Instead of:** A second table for receipts; a Postgres sequence per series; receipts numbered by the `bookings` module itself **Why:** Decision 468's counter row is already the gap-free mechanism Nepal wants, proved by its concurrency tests, and a receipt series needs exactly that again: numbers without gaps, given back on a rollback, per organisation and fiscal year. A second table would copy the SQL and the lesson; a series column is the generalisation doc 22 asks for. The table keeps its name, since renaming it would break the release still running for no gain. The one cost is the key change: the old release's `ON CONFLICT (organization_id, fiscal_year)` fails for the minute between migrating and its replacement, rolling back any rupee payment in that minute, acceptable with no paying organisers (614). `document-numbers.test.ts` proves receipts gap-free when taken at once and on a rollback, and kept to their organisation; `tax-invoices.test.ts` that invoices number as before with receipts taken between them

### 721. A message belongs to an event or to a booking. `message.event_id` may be null, `booking_id` is new, and `message_one_subject` holds exactly one; a booking's purposes are `RECEIPT` and `REMINDER`, with no order or checkout and a `send_key` the caller names it by, such as `receipt:<id>`, unique per booking (`message_belongs`, `message_booking_once`), so a retried job sends it once. `booking_id` gets its foreign key to `booking` in P1f's migration, when the bookings stream's table is on `main`. Sending is one `RecordedSms` (row first, at most once, as decision 448), used by `PaidMessages` for an event's buyer-paid texts, unchanged, and by `BookingMessages` for a venue's. A venue's text is on its plan: a new one takes one of the organisation's `smsPerDay` with `consumeDaily`'s single statement in the transaction that writes its row, before the gateway is asked, so texts sent at once can't pass the limit; it is refused with `LIMIT_REACHED`, row and all, once they are used up; a key already sent takes nothing; and texts are counted for the plan by `sentSince` (texts and segments since a date). A text the gateway refuses keeps the one it took. P1 bills nothing

*Accepted (P1f's seam, 17 November 2026).* **Instead of:** A second table for venue messages; a monthly SMS allowance on the plan now; charging the family; recording the text or the number **Why:** One table keeps one answer to "what did Mela spend on texts?", and the at-most-once logic stays in one place. Unlike a buyer's text (497), nobody has paid for a reminder, so the daily ceiling refuses it rather than only counting it, atomically, since a reminder sweep sends many at once; the job skips and tries the next day. Only an order's first tickets had a key that made a retry safe; a booking's every text needs one, because a reminder is exactly what a job retries, and taking the day's text only for a new row means a job that scans what is due again and again never uses up the venue's texts on ones already sent. A plan's allowance and what happens past it wait for the price decision (668) after the visits, so P1 only counts. Doc 22's rule 6 keeps SMS to codes and reminders, with share links free. `booking-messages.test.ts` proves the recording, the key, the count per organisation, the refusal with six sent at once and two left, a key asked for again at the limit taking nothing, and the constraints; `ticket-texts.test.ts` and `phone-checkout.test.ts` that an event's texts behave as before

### 722. A booking's payment schedule is one pure function, `instalmentSchedule` in `bookings/domain`: from the all-in total and the terms, the advance on the day it is booked, any instalments the family agrees in between (each a share of the total, on a day between the two), and the balance the terms' days before the function, or on the day it is booked when that is nearer. Each is shared between the family's payers by basis points. The advance and the instalments between are whole rupees, rounded to the nearest; the balance is what is left, so the schedule adds up to the total to the paisa. A payer's part is shared by the largest remainder in whole rupees, odd paisa on the first payer; nothing of Rs 0 is listed

*Accepted (P1f, 17 November 2026).* **Instead of:** Instalments typed by hand; amounts to the paisa; each payer a booking of their own **Why:** Families pay round figures and several relatives pay their part, so the schedule speaks in whole rupees per payer, and the venue still sees one booking. Whatever rounding takes from the advance the balance gives back, so nothing is ever owed that the quote didn't say. A due day in between must fall before the balance, or the balance would be asked first. Property tests prove the sum, order and positivity for any total, terms and payers

### 723. A receipt is a pure document, `receiptDocument`, in Nepali or English: its number in the venue's receipt series as `2083/84-0007` (in Devanagari digits in Nepali), the day it was issued in BS with AD and the time beside it, the amount in figures and in words counted in lakh and crore, who paid, how, the reference, the venue's own bill number, the cashier, the booking and the function, paid so far and still to pay, and that it is a receipt, not a VAT bill. A voided one says so across the top, with the reason. The family's link and the PDF both lay out this one document

*Accepted (P1f, 17 November 2026).* **Instead of:** Words left to the PDF; English only; the amount without words **Why:** Nepal's receipts and cheques give the amount in words, which is what stops a figure being changed, and a family reads Nepali first (doc 22's rule 5). One document for the link and the PDF keeps them from disagreeing. Nepali has its own word for each number below a hundred, so they are a list, not rules; a Nepali speaker should read them once (doc 20)

### 724. A booking payment is `RECORDED` when the cashier writes it down, `CONFIRMED` only when they have seen the money arrive (the receipt is issued then), or `VOIDED` with a reason, never deleted. Methods are cash, QR, bank, cheque and wallet. Only confirmed money counts: `instalmentDues` puts each payment against its own payer's instalments first, in schedule order, then the family's others, and says what is owed, overdue, paid over, next due and whether the advance is covered, which is reached on the total paid, whoever paid. `takingsByCashier` adds up each cashier's confirmed money by method, with what is still waiting and what was voided apart

*Accepted (P1f, 17 November 2026).* **Instead of:** A receipt on recording; deleting a mistaken payment; the advance covered only by each payer's own part **Why:** Wallet scams use fake screenshots (doc 22), so a payment shown on a phone is only recorded until the money is seen in the till or the venue's account. A venue checks the till against who took what, so takings are by cashier, and money waiting or voided is shown, not hidden. Putting a payment against its payer's own instalments first shows the venue which relative still owes; covering the advance on the total keeps a booking from waiting on who handed over the cash

### 725. A booking's money is three tables in `bookings` (`booking_instalment`, `booking_payment`, `receipt`), each tied to its booking by `(booking_id, organization_id)`, and `message.booking_id` gets the same key. A payment is recorded with the dashboard's key (unique per booking, so a retried tap records one) by the cashier who took it; "money seen", in the same request or later, confirms it and issues its receipt in one transaction that locks the booking row first, as P1d's steps do, then the payment, and takes the receipt's number on the `RECEIPT` series last. A receipt copies everything it says into `facts`, so it reads as issued whatever changes later; triggers refuse deleting a payment and anything but voiding a receipt once. After the commit the family is texted the receipt's link through `BookingMessages`, keyed `receipt:<id>`; a link is the receipt's id and a 12-byte HMAC after the `#`, opened on the storefront's `/receipts/:id` in Nepali by default. Finance, owners and admins take money and void (`write Receipt`); event managers read it and agree the schedule (`write Booking`). The HELD → CONFIRMED step runs in the payment's transaction when the schedule's advance is covered, until P1e's `advanceCovered` on the accepted quote replaces that rule

*Accepted (P1f, 17 November 2026).* **Instead of:** A receipt issued on recording; a PDF receipt first; one table for payments and receipts; the receipt read live from the booking; an emailed receipt **Why:** A receipt is what a family keeps against the venue, so it must say what it said the day it was issued, and only once the money is real (doc 22's rule 2). Locking the booking first serialises two cashiers on one booking without deadlock, and puts the advance check and the confirmation under the same lock. A link answers "send the family a receipt during the meeting" on any phone, in Nepali, with no app; a PDF can follow when a palace asks. The receipt's key in the fragment keeps it out of every server's logs, as an order's texted link does (448). `booking-payments.test.ts` proves the record, the key, five receipts seen at once numbered without gaps, the confirmation, the void, the roles, the tenancy and that no ledger entry is written

### 726. A venue reads its money three ways: a booking's page (schedule with what each instalment still owes, payments with their receipts, what is waiting to be seen), takings by cashier over Nepal days (`GET venue/takings?from&to`, by who took the money, confirmed by method, waiting and voided apart), and money due by a day across its bookings (`GET venue/money-due?by`). A worker job texts reminders hourly: three days before an instalment's day and the day after it if still owed, one text a booking and day, keyed `reminder:<day>:<kind>`, only for a booking still HELD or CONFIRMED with a number. The dashboard's Money page shows today's takings and the week's money due

*Accepted (P1f, 17 November 2026).* **Instead of:** Reminders on the day itself; a reminder per payer; takings by who confirmed rather than who took the money; a monthly report first **Why:** A palace counts its till by who took the money, so takings are by cashier; the forward book (P1h) builds on money due. Reminding three days ahead gives a family time to gather cash; the day after catches a lapse without nagging, and on the day the family is usually at the venue anyway. Payers share one phone on a booking today, so one text a day says the whole amount. Keys make the hourly sweep safe to rerun (721). `booking-money-reports.test.ts` proves takings, money due, the receipt link and its void, and that a reminder goes once and not once paid

### 727. P1f meets P1e at its two hooks and carries every venue text. A payment's money seen calls palace-bookings' `BookingConfirmations.confirmIfAdvanceCovered(transaction, bookingId, paidMinor)` in its own transaction, and so does a changed schedule; `SeenPaymentsPaidSoFar` is the `PaidSoFar` P1e asks at acceptance, the sum of confirmed payments. Once a quote is accepted, the schedule takes its total and its advance (`advanceDue`, rounded up), so paying the schedule's advance confirms the booking; a changed schedule keeps the day its advance was first asked. Every venue text goes through `BookingMessages`: receipts, reminders, the waitlist's slot freed (an outbox event written in the freeing transaction through `writeOutboxEventIn`, sent by the worker after the commit, keyed `waitlist:<entry>:<day>`) and P1e's quote link and code (purposes `QUOTE`, `QUOTE_CODE`, a key per press), behind `VenueTexts`' SMS switch. Triggers hold a payment's money fixed and its status forward only, and a receipt to its confirmed payment's booking and amount. The forward book's money is `heldAdvances` and `dueBetween`, for P1h's port

*Accepted (P1f, 17 November 2026).* **Instead of:** The payments code writing the booking's status itself; the schedule's own rounded advance after a quote; SMS sent inside the freeing transaction; quote texts straight to `SmsSender` **Why:** The booking's state machine is palace-bookings', so P1f calls its step, and both sides agree on one number, the money seen. A schedule rounding its advance down from the quote's rounded-up one would leave a family who paid it exactly unconfirmed. A text sent inside a transaction can go for a step that then rolls back; the outbox sends it after the commit, at least once, and the key makes that once. One table of texts answers what a venue spent. `booking-payments.test.ts` proves confirmation by the quote's advance and at acceptance, and the triggers; `booking-money-reports.test.ts` the waitlist text and the forward book's figures; P1e's quote tests pass through the seam

### 728. A booking's payment schedule follows what is agreed. When a change is agreed, a new total accepted by the family's code or a new function day, `ScheduleFollowsAgreement.redrawIn(transaction, bookingId)` draws the instalments again in that step's own transaction, under the booking lock it already holds: the booking's current total and advance, the agreed terms' balance days, the same payers in the shares they had, the advance still due the day it was first asked (or the function day, if the function moved before it), an instalment in between kept on its day while it still falls before the new balance date and folded into the balance otherwise. Payments are untouched; what was paid beyond a lowered total reads as paid over (`overpaidMinor`, shown on the payments panel), for the venue to refund or keep against the next change. A booking with no schedule stays without one

*Accepted (P1g with P1f, 17 November 2026).* **Instead of:** Leaving the schedule to be saved again by hand; scaling every instalment by the new total; refusing a change that leaves the family overpaid **Why:** The money panel, receipts and reminders read the schedule, so one left on the old total or day tells the family the wrong amount and date. Keeping the advance's day keeps what was already asked and paid where it was. A family who paid in full and then cut the guarantee has paid more than they owe; refusing the change would stop a real reduction, and only the venue can decide whether to refund or keep the difference, so Mela shows it rather than deciding. `instalment-redraw.spec.ts` proves the drawing; `booking-schedule-changes.test.ts` a higher total, a moved day, paid over and no schedule

### 729. A cancelled booking's payments can't be voided: `void` answers 409 `PAYMENT_AFTER_CANCELLATION`. A cancellation by the terms recorded what was kept, refunded and left unpaid of the money seen (decision 707), so a void after it would change what was paid without changing that record. Recording or seeing a payment was already refused on a cancelled booking

*Accepted (P1g with P1f, 17 November 2026).* **Instead of:** Re-settling the cancellation on a void; allowing it with a warning **Why:** The settlement is what the venue and the family were told; changing the money under it would leave the two disagreeing with nobody seeing why. A payment that was a mistake is voided before the booking is cancelled, which P1g already requires of a payment not yet seen. `booking-schedule-changes.test.ts` proves the refusal and that the payment stays as it was

### 730. P1's demo rests on a seeded palace in every state and a test of the pitch. Utsav Party Palace adds, once, on top of P1d to P1h's book (`palace-book-states.ts`, run after the forward book's seed and reusing its hold lapsing tomorrow): an accepted quote waiting for its advance on a saait evening with a family waiting on that slot, a saait wedding in the Grand Hall paid in full by two relatives and a cheque, a completed function paid in full, and a cancellation settled by the agreed terms; its saait days are this year's own, found when the seed runs, and never a day a booking already stands on, so no two seeded bookings meet in a hall, and quotes on them carry the saait price. Utsav is VAT-registered, so a quote shows the VAT inside. `e2e/palace-demo.spec.ts` walks the pitch at 375 px: a free saait slot found on the calendar (looking ahead month by month), held, quoted, accepted by the family's SMS code, the advance recorded and seen by the cashier, the Nepali receipt opened, the booking confirmed. The dashboard writes money as "Rs 1,25,000.00" in both languages, as the price card does; the family's own pages write it in Nepali digits. An AD day beside a BS one is in the account's language

*Accepted (P1i, 18 November 2026).* **Instead of:** Fixed dates for the demo bookings; one role doing the whole demo test; Devanagari money in the dashboard's Nepali **Why:** A book written on fixed days would drift off saait dates and into the past; one found from the year's saait list stays a saait book. The demo test follows the roles a palace has: a manager books and quotes, the cashier takes money (671); the doc 19 script uses `admin@`, who does both on one phone. One way of writing money across the dashboard reads as one product; a family's receipt and quote are theirs, in Nepali. The walk at 375 px in both languages also found a Nepali message with `#`, which Node and Chrome write differently (442), now `{count, number, count}`

### 731. Rupees are written whole: Rs 1,20,000, with paisa only when there are some

**Instead of:** Always two decimals (decision 432) **Why:** Nepal writes prices in whole rupees, and Rs 1,260.00 reads as foreign. `formatMoney` sets `trailingZeroDisplay: stripIfInteger` for NPR only, so every surface (storefront, dashboard, emails, receipts) follows; other currencies keep their decimals

### 732. A paid checkout that can't become an order is claimed (`REFUNDING`) before its money goes back, and only a claimed checkout is marked `REFUNDED`

**Instead of:** Refund, then mark whatever the status (the old way); or hold a row lock across the provider's refund call **Why:** One call failing for capacity could refund a payment a parallel call had just turned into an order, and `markRefunded` then turned `COMPLETED` into `REFUNDED`: valid tickets with the money back. The claim and `finish` both move only an unfinished checkout, so exactly one wins. A lock across a network call would stall the on-sale rush; a crash after the claim is a `REFUNDING` row reconciliation already looks for

### 733. A call from the storefront is always signed out: its Better Auth cookies are dropped before anything reads them, CORS gives it no credentials, and Better Auth no longer trusts its origin

**Instead of:** Refuse a session from the storefront's origin (breaks local checkout, where every app is `localhost` and cookies ignore the port); or leave it, since no XSS is known **Why:** `melatickets.com` and `app.melatickets.com` are one site, so a script on the storefront calling the dashboard's `/v1` would carry the organiser's `SameSite=Lax` cookie, and the API trusted the storefront's origin for credentials. The storefront has no sign-in, so dropping the cookie costs it nothing and closes the hole for reads and writes alike

### 734. A team link (`/switch`) switches on a GET only when the browser says no other site sent it (`Sec-Fetch-Site` of `same-origin` or `none`); from anywhere else it asks on `/switch/confirm`, whose button posts the switch

**Instead of:** Always ask (an extra click on every email link opened from a mail app); or always switch (a link on another site could flip a multi-team user's active organisation, so their next action in another tab lands in the wrong one) **Why:** Mail apps and bookmarks open with `none`, so most team emails still land in one step; webmail and other sites get one clear button. The POST checks `Origin` itself, since a route handler has no CSRF check of its own

### 735. A signed-in route's rate limit counts by person, not by session: the verified session token is read back to its user, remembered in memory per token

**Instead of:** Count by session (a sign-in is free, so ten a minute brought ten fresh allowances for guest imports, invitations and order emails); or put Better Auth's sessions in Redis **Why:** One indexed read per session, not per request, since a token never changes hands; a signed token with no session left counts by address. Redis session storage would change how every sign-in works for one limiter's sake

### 736. Venue staff may record that a family accepted a quote in person (`accept-in-person`), with the same writes as the family's code except that no number is proved; the quote says so and the audit log names who recorded it

**Instead of:** The family's SMS code as the only way to agree (no booking could be confirmed while SMS is off in production, nor for a family with no textable mobile) **Why:** Nepali palaces agree on paper or by word today. The code stays the stronger proof and the default where SMS works; staff recording it is no weaker than staff recording a cash payment, which they already do

### 737. The owner's private material (business research, plans, audit notes) lives in a git-ignored `private/` folder, and the repository stays private

**Instead of:** Keep it in the repository; or a second private repository **Why:** Personal plans and income figures don't belong in a repository that may be shown to reviewers. A folder on the owner's Mac is reversible and publishes nothing; a second repository can come later

### 738. SMS for an organisation waits for staff approval: a `NEW` organisation's texts a day are 0 until staff raise its trust level. A venue may text one number at most ten times a day, a quote's link at most once in ten minutes, and payment reminders only between 09:00 and 20:00 Nepal time

**Instead of:** Name filters on organisations; or SMS for everyone from sign-up, with only the daily limit **Why:** Any free account could make itself a venue and text any number under Mela's sender at Mela's cost, starting each text with a name it chose. Every SMS path already checks the daily limit, so a 0 for `NEW` gates them all with no new path, and the console's trust level is the approval. Reminders went at about midnight, because each is sent on the first sweep after Nepal's date changes

### 739. Palace hardening: a record with no code of its own is read out by `readableCode`, the random last eight characters of its UUIDv7; a quote totals at most Rs 2 crore; reads inside a transaction run one after another; the cross-venue sweeps have indexes they can lead with; a cancelled booking's money panel asks for nothing

**Instead of:** A code column per table, backfilled (more schema for a display value); BigInt money columns for venues **Why:** The first eight characters are a timestamp, so ten of the seventeen seeded bookings shared one code and two payouts in a minute shared a bank reference. Money columns are 32-bit, so a bigger quote failed as it was saved. A transaction is one connection, so `Promise.all` on it only queued, and pg 9 refuses it

### 740. One status vocabulary: `STATUS_TONES` + `StatusChip` in packages/ui, four tones (live/attention/problem/neutral = success/warning/danger/default), never the accent; `onMedia` solid pill with a tone dot over imagery

**Instead of:** 18 per-domain colour maps; accent as a status colour; translucent chips over covers **Why:** Accent is the organiser's brand and means "press this": Confirmed rendered red or orange beside amber Held. One registry is measured once for contrast (status.spec.ts)

### 741. The Nepali type guard lives in packages/ui/theme.css for every app: no letter-spacing under :lang(ne) except mono, 1.25 line on h1-h3

**Instead of:** Keeping it in apps/web globals.css; per-component guards **Why:** The dashboard tracked Nepali titles and KPIs with tracking-tight, breaking the headline bar

### 742. Workspace-only sidebar with a footer user block; an event's pages are six grouped link tabs in its header (Overview, Tickets, Orders, People, Event day, Settings); Finance tabs over existing routes; every route kept

**Instead of:** Sidebar event picker with 13 links (and its cookie); HeroUI Tabs for page navigation **Why:** 25+ links, Orders and Issues twice (UX-8); sub-navigation belongs to the object (Linear, Stripe). Links with aria-current because each tab is a page

### 743. Phones get a bottom bar of four places per organisation kind plus More (the full nav as a bottom sheet), hidden while typing and on full-height pages

**Instead of:** Hamburger sheet only **Why:** Thumb reach for the four most used places

### 744. Breadcrumbs for /venue/* and Finance tabs via @crumbs; the current crumb is not underlined

**Instead of:** Hand-rolled back links; a BackLink component **Why:** Breadcrumbs carry the way back on every route

### 745. Page templates in apps/dashboard/src/shared/templates (ListTemplate, DetailTemplate with a 320px rail from 840px of page, OverviewTemplate), measured on @container/page; one ShellError for in-shell failures with the digest as a reference; the shell renders with a retrying banner when the current user can't be read, and the API client retries idempotent GETs once on network error, 502 or 503 after 300ms

**Instead of:** Per-page divs and widths; throwing to app/error.tsx; retrying writes or API-answered errors **Why:** Each page picked its own width and skeleton; one cold-API blip took the whole shell down (UX-13)

### 746. An event overview shows its state: a draft is its schedule notice, setup checklist and tickets by category, with no figures; a live event is figures, attention, sales beside coming up, capacity beside top five sellers. Ticket line-up, the repeated ticket table and the details panel leave the overview. The ticket board is one grouped list below 600px of board with worded Add ticket; state counts are filter toggles

**Instead of:** Zero KPIs on drafts; a horizontal one-column-at-a-time board on phones; Disclosure-collapsed groups (kept always open for simplicity) **Why:** A draft showed four zeros; the phone overview was 4,800px; UX-19

### 747. List and detail pages adopt the templates: Orders shows Event at every table width; door app links are header buttons on Door and Box office; console complaint and check pages are detail pages with a rail; PageHeader takes a status beside the title; page leads that restate the title are deleted and hints cut to 8 words or fewer

**Instead of:** Event column only from 1200px; raw URL as a lead; status chip at the far right **Why:** Information parity with the phone card; short copy per the owner

### 763. Organisation setup asks the name, what you run (three cards) and the country; the country sets currency and home zone, stored as `organization.country` and `organization.time_zone`

*Name first with the page address as an inline line (Change reveals the field; a taken address reopens it with the reason); country preselected from the browser's zone, Nepal fallback; existing rows backfilled from their currency (EUR as France); API still accepts a currency alone.* **Instead of:** A currency dropdown (UX-18); deriving the zone from the currency forever; storing no country **Why:** One choice a person understands sets two technical ones; the zone becomes editable in Settings and the dashboard clock reads it

### 764. The create page has its own three-step wizard; the full event form stays for Settings

*Basics (name, optional kind chips), When and where (dates with the end following the start, one venue field; a known venue fills address, city and zone, a new one asks address and one city; zone behind Change), Selling (all defaulted: newest event's refund policy, all ages, listed when discovery is on, fee under Advanced). Draft opens with a first-ticket sheet; publish asks first and ends on a share sheet (link, WhatsApp, Viber, QR, invite door staff).* **Instead of:** Reusing the Settings tabs as steps; a four-field single screen; a cover image in the wizard (images upload to an event that doesn't exist yet) **Why:** UX-17: 16 controls with traps became 7 visible, 4 required. Description stays a publish requirement, asked on the checklist

### 765. One readiness source: `GET /v1/organizations/:orgId/readiness`, a read model in organizations, read by the home card and the event checklist

*Steps account, organisation, event, ticket, publish, payments (+ identity for NPR) or halls, prices, terms; profile, team, two-step optional; role-filtered; rupee payments `comingSoon` while the khalti/esewa switches are off (`sellsOnlineIn`); hidden once required steps are done, after the first order or booking, or when the member hides it (`member.get_started_hidden_at`, `PUT .../readiness/visibility`, Undo toast, Show again in Settings › General).* **Instead of:** Each page computing its own checks (UX-4); a per-user preference table for one flag **Why:** Two places can't disagree about payouts again, and an established palace no longer opens on a checklist

### 766. Settings › General is one form with one contextual save bar; country, home zone and a support email and phone are settings

*`SaveBar` appears only when dirty (Discard/Save, problem in the bar, beforeunload guard); only changed fields are PATCHed; new audit actions ORGANIZATION_COUNTRY_CHANGED, ORGANIZATION_TIME_ZONE_CHANGED, ORGANIZATION_CONTACT_CHANGED; columns `support_email`, `support_phone`.* **Instead of:** A Save button per field; autosave for text fields **Why:** Shopify/Linear pattern; each change still lands in the activity log on its own

### 767. Self-service account deletion: `DELETE /v1/me` with the address typed back

*Refused (409 ACCOUNT_DELETION_BLOCKED, organisations in meta) while the person is the only owner of an organisation with a published event still to come, a held/confirmed booking ahead, or a payout requested/approved/sent; otherwise ACCOUNT_DELETED is logged per team, memberships and event assignments go, and identity erases the user in the same transaction (name 'Deleted account', `deleted-<id>@deleted.invalid`, no accounts/sessions/two-step, disabled).* **Instead of:** Hard-deleting the user row (orders, receipts and the log point at it); refusing whenever the person owns anything **Why:** Owner's approved rule; keeps records intact while nothing personal remains

### 780. One capability source gates every claim: `GET /v1/public/capabilities`, worked out from the providers and SMS gateways checkout uses, read by the storefront through `getClaims()`; falls back to cards only. Buyers never see Coming soon; organisers see it only in On the way or on a card

*Hard-coded claims in messages and figures.* **Instead of:** A page can only under-claim, and can't drift from what production charges or sends

### 781. `DEMO_MODE=on` hides a demo deployment: robots disallow all, empty sitemap, `noindex` on every page, a slim 'Demo — tickets aren't real' line

*Password-protecting the site; leaving it indexable.* **Instead of:** The seeded demo stays public for the 4 Dec visits without search engines or buyers taking it for real

### 782. Three page shells by route group: (site), (marketing), (focus). Checkout, quotes and receipts carry FocusHeader/FocusFooter with no site navigation

*One layout for every route.* **Instead of:** Every exit on the money path lowers completion (Baymard); URLs don't change

### 783. /organisers is eight sections, every claim live, its hero a card checkout for the Sydney show; what isn't live sits in On the way

*Leading with Khalti/eSewa.* **Instead of:** Decision 580: claim only what production does

### 784. `SALES_WHATSAPP` pins a WhatsApp chat to organiser pages, `SALES_PHONE` adds Call us

*Email only.* **Instead of:** Organisers and palace owners in Nepal do business on WhatsApp first

### 785. /ne/palaces is the outreach address, written in Nepali first; claims only P1, the family pack marked Coming soon, no price ('Founding plan for the first 20 venues — ask us')

*Pointing palaces at /venues or /organisers.* **Instead of:** /venues is for ticketing venues; the visits need a page that speaks to a palace owner

### 786. A typographic poster is the fallback art (`PosterFallback` in packages/ui): the event's name in Archivo over its gradient, sized to the poster's own width

*Gradient plus circle.* **Instead of:** Type as the poster reads as a line-up, not stock illustration

### 787. The home page is one feed with no repeats: four listings read once, each event shown in the first place it fits, a shelf under three cards dropped; the poster says Featured only when `card.featured` (staff's pick)

*Independent shelves that each skip a few.* **Instead of:** Asha Gurung Live appeared four times; the API's featured fallback is merely soon, so it can't be called Featured

### 788. A card carries `fromPaidPrice` beside a free `fromPrice` (new nullable `event_listing.from_paid_price_minor`, filled by the pricing job), and reads 'Free · from Rs 1,575'. `hasFree` is not a field: it is `fromPrice.amountMinor === 0`

*Spec's separate `hasFree` boolean; showing 'Free entry'.* **Instead of:** A mixed event said Free entry while General entry was Rs 1,575; a derived flag can't disagree with the price

### 789. The storefront footer is two columns on a phone, without the 'Your account' column or the sellers sentence

*Five stacked columns.* **Instead of:** Sign in and Start selling are in the header menu; who sells a ticket is in the ticket terms' first section and on every order

### 790. City, organiser and artist pages lead with a glow in their own colour, never a count; organisers get their logo (HeroUI Avatar), artists a dated tour list with the event's name, an empty city points to others in the country

*A hard gradient band with the count as lead.* **Instead of:** 'Nothing coming up' was said twice; a tour list is how buyers read an artist

### 791. The event page is two columns from the container's expanded width: details left, a sticky ticket panel right whose footer is the basket; one column with StickyActionBar below. DOM order is hero, tickets, details. Only one basket is rendered once `matchMedia('(min-width: 840px)')` is known (CSS picks before hydration)

*One column with a mobile-first bar at every width; rendering both baskets hidden by CSS.* **Instead of:** A buyer reading the lineup had no price or button in view; two baskets in the DOM made every text lookup ambiguous

### 792. Share uses the phone's share sheet, else a native-popover menu (Copy link, WhatsApp, Viber on coarse pointers, Facebook) with `?ref=share`

*HeroUI Dropdown/Popover.* **Instead of:** No overlay library on the storefront (decision 586); WhatsApp and Viber are how events spread in Nepal

### 793. The door app doesn't reveal that an account has no password: a wrong password adds 'Use Google for Mela? Set a password in the dashboard first' linking to `/security`; Forgot password opens the dashboard. `NEXT_PUBLIC_DASHBOARD_URL` is baked from `DASHBOARD_URL`

*An API that says 'this account signs in with Google' (spec 6.1).* **Instead of:** Saying which emails have Google accounts is account enumeration; the hint helps the same people without it

### 794. The door sign-in reconnects: retries at 1, 2, 4, 8s then every 15s, and at once on `online` or the app coming to the front; the banner is neutral ('Connecting… You can still sign in.') and clears on the first answer; only a failed submit is red

*A sticky danger banner after one slow answer.* **Instead of:** UX-20: the form worked while the banner said the server was down

### 795. The door app draws Nepali in Noto Sans Devanagari behind Inter, `preload: false`, and its scanner header is one 56px line with a live dot instead of an always-on Online row

*System Devanagari; a full-width status row.* **Instead of:** Every phone's own Devanagari differs; the row cost 40px of every scan screen

### 796. Door search groups results by order, one Let in per ticket (secondary) and one primary 'Let in all N' for a group still outside

*One red primary per ticket.* **Instead of:** Four identical red buttons for one order (door-search-results.png)

### 797. The box office's action is a sticky bottom bar: 'Choose tickets' disabled while nothing is chosen, 'Take Rs 1,575 cash' for cash, 'Complete sale · …' otherwise

*'Complete sale · Rs 0' mid-screen.* **Instead of:** The seller reads the amount to collect off the button, under the thumb

### 800. `pnpm gate` runs check, coverage, build and the browser suite in one command and stamps the commit; `pnpm release` refuses an unstamped commit (unless `--skip-gate`) and asks each released site for a page afterwards. The Vercel apps declare Node 24

**Instead of:** The four commands by convention (nothing proved they ran, with CI off); a CI job (decision 614 keeps CI off until revenue) **Why:** With CI off, the gate's friction was the reason it would be skipped, and a deploy that boots but serves errors was found by users. The stamp sits in the shared git directory, so a gate run in a worktree counts. Vercel was building on Node 26 while everything tested ran on 24

## Notes on the ORM decision

Decision 004's trade-offs are managed deliberately:

- Pin Prisma 7.10.x, because npm's `latest` tag is an 8.0 release candidate. Revisit v8 once it is stable.
- Use raw conditional SQL for inventory and seats, rather than read-then-update through the ORM.
- Hand-edit migrations for constraints Prisma cannot express.
- Keep Prisma inside `infrastructure/`, so domain code is not coupled to it.

### 801. A palace family's bookings are in their data export and their erasure, by a number they proved; the venue is the controller and Mela its processor

**Instead of:** Leaving families out of the privacy tools (they had no right of access or erasure at all); or rewriting payments and receipts on erasure **Why:** The owner chose processor (18 November). A number the family proved accepting a quote is a key as one proved at checkout is (decision 455); one staff typed is not. Payments and receipts are the venue's money and tax record, which the law has it keep and the database refuses to rewrite, so erasure leaves them and takes the family off the booking and its schedule

### 802. A ticket whose every link a copy drops goes over as a draft

**Instead of:** Copying it with its status and no links (an add-on whose parents were all archived then sold with any entry ticket, and a release whose earlier ticket was archived went on sale at once) **Why:** A copy must never sell more widely than its original; the organiser chooses again, as copied promo codes already make them

### 803. Find my tickets and My data email one address at most five codes an hour and twenty a day, whatever asks

**Instead of:** No limit beyond one a minute, for an address (a checkout started with someone else's address made it known, and a loop of requests could then email them every minute); or refusing to count abandoned checkouts as known (which would leave their typed data out of erasure) **Why:** A number already had hourly and daily limits because each SMS is Mela's cost; an address now has its own, counted in Redis by a keyed hash, so a legitimate buyer never meets it and a stranger's inbox can't be filled

### 804. A lookup code whose text timed out is kept, so the job retrying it texts nothing new within the minute

**Instead of:** Deleting the code on any failure (each retry texted a fresh code, using the number's allowance and leaving the one that arrived, if it did, not working) **Why:** A timeout may have reached the phone; only `SmsNotSentError` says nothing went. An email's failure still frees its retry, since nothing went

### 805. A complaint to Mela is in its maker's data export, by address; a complaint's phone is no key to anyone's data

**Instead of:** Erasing by phone every complaint that named the number (it reached complaints other people filed), and leaving complaints out of the download **Why:** The form's phone is typed, never proved, so it follows decision 455's rule for reports. The address is the one Mela's replies went to, so the person behind it gets the complaint and the replies in their copy

### 806. A buyer's privacy rights follow the address an order was placed with (`given_email`), which staff edits never change

**Instead of:** The order's current `email`, which anyone with write on orders can change (they could set it to their own, download the buyer's health answers that finance is otherwise refused, or erase the buyer); or refusing erasure for any edited order **Why:** A trigger fills `given_email` from `email` on every insert, so no path can leave it out, and Find my tickets keeps the current address, which is where tickets go. The cost is a staff-corrected typo, which support answers by hand

### 807. A page read under a staff view is noted only once it has answered

**Instead of:** Noting it in `PolicyGuard`, before the handler (an address with a made-up id passed the guard, 404ed and was noted, so the record could be filled with junk) **Why:** The guard now only marks the request, and an interceptor notes the page when the handler succeeds; a refused or missing page never reaches the platform log

### 808. A list page's table is as tall as its rows, up to the height left, where it scrolls inside itself

**Instead of:** Always filling the page (four team members sat over a grey block with the pager at the foot of the screen) **Why:** `flex: 0 1 auto` gives both: a short table hugs its rows and a long one shrinks to the space and scrolls, keeping its 24rem floor only once it has more rows than fit under it. An empty list still fills the page, so its message sits in the middle

### 809. Bank account numbers are sealed under a key ring of their own, `PAYOUT_SEAL_KEYS`, newest first

**Instead of:** Keeping the key derived from `BETTER_AUTH_SECRET` (rotating that secret after a leak, as the runbook says to, would have left every sealed number unreadable); or one `PAYOUT_SEAL_KEY` (rotating it would have the same gap) **Why:** Each value names its key (`v2.<id>.…`), so putting a new key first rotates with no gap, and `pnpm payouts:reseal` moves old values onto it, after which the old key or the server secret can go. `v1.` values still open under the derived key, so turning the ring on loses nothing. A malformed ring stops the boot

### 810. Every email an outbox job sends carries an idempotency key made from the job and which email it is

**Instead of:** Passing the outbox event id to each handler and keying each send by hand (some sixty handlers, and any forgotten one still repeats); or recording each send in a table before it goes **Why:** A job retried after a later send failed sent the earlier ones again, so a team notice reached its first recipients twice. The processor now runs each handler in an async-local send scope named by the outbox row and the handler's place, and `EmailSender` keys an unnamed email by that scope, its kind, its recipient and how many of those came before it, which a retry repeats exactly. Resend keeps a key 24 hours and answers 409 for one it has seen, which counts as sent. A caller's own key still wins

### 811. Emails link no web font; the storefront's faces are named first for a reader who has them

**Instead of:** Keeping the Google Fonts stylesheet and naming Google in `/privacy`; self-hosting the fonts on Mela's domain **Why:** Every client that fetched the stylesheet told Google the reader's IP address when they opened a ticket email, which the privacy notice didn't say. Gmail and Outlook draw the fallback stack anyway, so the link bought the display face only in Apple Mail and a few others. Self-hosting would still need the R2 custom domain and a cache rule, for headings few readers see

### 812. An order's resent text is named by the outbox job that sends it, so a retry texts nothing

**Instead of:** Leaving resends unkeyed (a job retried after its text went texted again and used another of the order's three resends, so one click could use all three); a key from the click itself (the outbox payload carries only the order) **Why:** The send scope of decision 810 already names the job the same way on every attempt, so the resend's row takes `send_key = resend:<job>`, and `message_order_once`, a partial unique index on the order and the key, turns the retry's row into "already sent" as `message_booking_once` does for bookings. The email the same handler sends is covered by 810

### 813. Copy length is checked by a script: hints 8 words, descriptions 12, any message 120 characters

**Instead of:** Leaving doc 04's rules to review (a hint of thirty words passed every review that let it through, and 150 messages had grown past the limits); an ESLint rule over JSX strings (the copy is in the message files, not the components) **Why:** `scripts/copy-lint.mjs` reads every app's English messages, which the parity test keeps the Nepali in step with, and names each one over its limit. Plural and select messages hold several sentences on purpose, and the storefront's legal and marketing pages are prose people read on purpose, so those are left out. It joins `pnpm check` once the copy pass brings the count to zero

### 814. A lookup code's email is keyed by its code, and a job's retries count once against the code caps

**Instead of:** The job's key from decision 810 (a retry makes a new code, so Resend would drop its email as already sent while the buyer held a code the retry had replaced); counting each attempt (six failed sends to one address used up its hour, and the seventh, which worked, was refused) **Why:** `lookup-code/<code hash>` names the email by what it carries, so a retry's new code always goes and a repeated send of the same code doesn't. `CodeAllowance` keeps a job's first answer for an hour under its send scope, so the address's or number's caps count the request, not the tries. A complaint now makes its maker known to My data, since decision 805 put it in their export

### 815. The ticket board's drag overlay is drawn in a portal on the body

**Instead of:** Leaving it inside the board, where decision 745's `@container/page` column is an ancestor (a size container has layout containment, so it becomes the containing block of the overlay's `position: fixed`, and a dragged card is drawn and measured away from the pointer, as commit 677d9a1b found for the board's own container); or dropping the page's container queries **Why:** dnd-kit's overlay is meant to escape its ancestors, React keeps the board's drag context across a portal, and the page keeps its container queries. It is drawn only once the page has hydrated, since the server has no body to portal into

### 816. `pnpm check` runs `pnpm audit`, and every advisory it skips is named in `auditConfig` with a removal trigger

**Instead of:** Auditing by hand now and then (16 advisories had built up, nine of them high, and Next.js 16.4.5's security release showed as a dev badge on every page for days); auditing production dependencies only (most of the 16 were in tools, but a tool runs on the owner's machine) **Why:** An advisory now fails the same check every commit runs, so it is fixed when it appears. Next 16.4.6, `@nestjs/swagger` 11.4.8 and `@lhci/cli` 0.16.1 cleared ten; the six with no fixed version upstream are listed in `auditConfig` and doc 16 with what removes each. Next's own release feed, which `pnpm audit` doesn't read, is in doc 11's traps

### 820. The venue calendar is a month grid, a halls timeline and a phone's week strip, and a day opens its Day sheet

**Instead of:** P1d's one card a day stacked down the page (7,000 px for a month, with nine cells a day of which nine in ten said "Free" in green); a calendar library (HeroUI's `Calendar` and React Aria are Gregorian, and none draws Bikram Sambat); one shape chosen in JavaScript by the window (`useIsCompactWindow`), which paints the month on a phone before it swaps; holding a slot from a 10 px cell **Why:** A palace asks two questions of its calendar, "is this date free?" and "which saait dates are open in this hall?", and Tripleseat (Week/Day/Room), Planning Pod (calendar or timeline, by event or room) and Cloudbeds (a grid with a details panel) answer them with a month grid beside a resource timeline. So from 600 px of column it is seven columns from Sunday, Nepal's week, a cell a BS day with a row a hall and a mark a shift, and from 840 a **Halls** view of every hall and shift against every day, scrolling sideways inside its panel. Below 600 a month of nine-slot cells cannot be read, so a phone gets a week strip (a dot where a family has a hall, a bar for how full the day is, swiped a week at a time) over the chosen day's halls in words, which is doc 22's fifth rule. Both shapes are in the page and the column's container query shows one, because doc 04 decides shape in CSS so the first frame is right; they hold different things (a month, a day), so nothing is read twice. A day, from a cell or the timeline, opens a **Day sheet** listing every hall and shift with its one action (Hold, or Waitlist on a taken slot, or the family's booking), and the hold itself is the slot's existing sheet stacked over it. The hall, the view, saait days only and the day live in the address (`?hall=&view=halls&saait=1&day=2026-12-03`), written with `history.replaceState` so changing them costs no request; a day alone names its month, and a link with a day opens its sheet. The grid has one tab stop and arrow keys (`useRovingGrid`), and a cell's name says what the drawing shows ("17 Mangsir 2083 · Thu 3 Dec, saait day, Mangal Hall Morning held, …, 6 free"). A narrow cell (a 1024 laptop with the sidebar open) names each hall by its distinct word and the AD day by its number. The crumb ends on the month, "Calendar › Mangsir 2083". The month is still one server read

### 821. A slot's state is a shape as well as a colour: an outline, a hatch, a solid and a dot screen

**Instead of:** The status tones' soft fills alone (amber and grey, which read alike in greyscale and to someone colour-blind); a coloured cell with the word inside it, which no longer fits a month cell **Why:** Doc 04 says a calendar state has a word or a pattern. Free is an empty outline, held a warning hatch, booked a solid in the foreground colour, and taken by a hall it shares a grey dot screen, so the four tell apart at 10 px in either theme; the Day sheet and the phone's day list say each in words with `StatusChip`'s tones. A saait day carries a "Saait" tag in the warning tone beside its number, and the legend, from 600 px where the marks are drawn, also says which square is which shift

### 822. The bookings list is searched and paged on the server, a tab a state with its count, and each row says what is due

**Instead of:** P1d's six reads of the newest 200, one a tab, in a card list with no search (a real palace has hundreds of bookings a season, and a manager on a call has a name or a number, not a date); searching in the page (it would need every booking sent); the spec's status `Select` on a phone (the toolbar sends its filters to a sheet there, which would hide the one thing that says what the list is showing) **Why:** `GET …/venue/bookings` takes `q`, `status`, `hallId`, `sort`, `page` and `pageSize` and answers a page with every state's count under the same search and hall, so the tabs read "Held 6" and a search that finds nothing in one state shows where it is. Every word of the search must match the name or, from three digits, a run of the number's digits, so "984 100 0001" off a missed call finds the family whatever the spacing; two digits stay a name. Held and confirmed bookings are worked through by their day, so that is their order unless "Newest first" is chosen, and the order select's "nothing chosen" says the tab's own. Each row carries the agreed total and what is still due of it, the money a cashier has seen taken off (decision 724), and the venue's currency comes with the page. The list is the dashboard's `ListTemplate` over a `DataGrid`, with the state tabs as links at every width (they scroll on a phone), and a phone's row is a ledger line: the family and its state, the function under it, what is due beside it. The read is its own repository, through the tenant's client, and the tests prove a rival venue's search and hall filter find none of ours

### 823. A booking's page leads with its one step and its money: a sticky money rail beside the rest, first on a phone, and a settlement once cancelled

**Instead of:** P1d's one 48rem column with every step inside its panel, which left 40% of a laptop empty and showed a cancelled booking "Record a payment", "Change schedule" and "Still due" (UX-6, the screen of the 4 December demo); a header `⋯` menu of every step (it would lift six panels' sheets into the header for actions a manager reaches once a booking); a new `BOOKING_CANCELLED` code (the API already answers 409 `BOOKING_STATUS_CONFLICT` to money taken or a schedule set on a cancelled booking, and `booking-schedule-changes.test.ts` now proves both) **Why:** The header carries the booking's name with its state beside it, the function's facts as one line ("Pasni · 120 guests · Mangal Hall · Morning · 19 Poush 2083 (Sun 3 Jan)") and one step: an enquiry's **Hold a date**, and **Record a payment** once the family has agreed, for whoever takes money; a held booking not yet agreed has its step in the quote panel (**Make a quote**), so the page never has two primaries, and the function sheet is the secondary. From 840 px the money is a 22.5rem column that stays in view, because the money is what a cashier and an owner check while the rest scrolls; on a phone it comes straight under the header. The money panel leads with the total, what is paid and due, and a bar of how much is paid; each instalment says its own amount and "Paid", "Rs 40,000 paid", "Not yet paid" or "Overdue", not "Rs 0". A receipt's Copy link, WhatsApp and Viber are one **Share receipt** menu, and Void sits in the payment's `⋯`. A cancelled booking opens on a danger `Alert` with the day and the reason, and its rail is the **Settlement**, written as a sum (paid, less what the terms keep, the refund owed, which the venue pays itself); what was still owed is struck through and marked cancelled, and nothing more can be taken or rescheduled

### 824. A venue's home is the week in a sentence, one list of who needs a call, and saait months that never leave an empty card

**Instead of:** P1h's "Welcome, Platform" with a lead saying what the page is, the setup card leading every visit, three lists in which one family could appear twice (Lama in this week and in holds lapsing, Pandey and Thapa in enquiries and in families waiting), and an empty "Saait in Poush 2083" card taking half a row; no primary action **Why:** An owner opens the home to know the week and who to ring. The title is a sentence of facts, "2 functions this week · Rs 16,35,000 due", the way the ticket home leads with sales, with **Log enquiry** as the primary and **Hold a date** (the calendar) beside it. **Needs you** merges holds ending, slots come free, enquiries with no hold and families waiting into one list, a family once by its most urgent reason (`lib/needs-you.ts`, in that order), each row with its one verb: Extend, Offer, Hold, Follow up. It sits beside this week's functions, and on a phone it comes before the figures, because it is what the manager acts on. A month with no saait days is a muted line inside the month that has some. The figures' labels are cut so none wraps ("Saait sold, Mangsir", "Holds ending soon"). A venue with no halls is still welcomed, with setting up first; once it has halls the setup card waits at the foot until it is done. The lists' "See all" links pointed at the old `?tab=` and now go to the bookings list

### 825. Takings are counted over a day, a week or a BS month, in a table a column a way of paying, and money due can be chased on WhatsApp

**Instead of:** Today only, with "Everyone" listed as if it were a cashier; a date-range picker (in AD, for a palace whose books run by BS month, it needs its own BS range picker, which is not built) **Why:** A cashier counts the till daily, an owner the week and the month. **Today**, **This week** (from its Sunday, Nepal's week) and **This month** (from the first of the BS month) are links in the address (`?range=week`), so a link opens the same view and the server reads only that range. The table has a column for cash and for each other way that was used, the total and what is still waiting to be seen, and the last row is **All cashiers**, set apart; on a phone a row is a ledger line with the ways under the name. Money due lists overdue first, then by the day it falls due, and each family has **Remind**, a WhatsApp message written for the manager's phone (doc 22's sixth rule), in the dashboard's language. The page is **Takings** (संकलन), as the sidebar already named it

### 826. Functions are listed a week or a BS month at a time, a heading a day, and a function's sheet leads with the family, the plates and Print

**Instead of:** P1h's one day at a time, which opened on an empty today ("No functions on 2 Mangsir") and put every sheet in full on the page; asking the API one day at a time for a week (seven requests, each reading the money of every booking); a print stylesheet for `window.print()` over the dashboard's shell **Why:** The kitchen and the floor plan the week. `GET …/function-sheets` takes `to` beside `date`, up to 32 days (a BS month), and answers the run by day and then the floor's order; a run reads no money, because a list has no use for it and it would be a read a booking, so `balanceDue` is null there and only one function's sheet carries it. The list is **This week**, **Next week** (both from Sunday) or **This month** (the BS month) in the address, a heading a day, each function a line with its time, family, hall, shift and occasion, and its plates on the right. A sheet's title is "KC family · Wedding" with the hall, shift, day and times under it; **Print** opens the A4 kitchen copy, which already has no money on it, and **Share** writes the sheet for the kitchen on WhatsApp. The plates guaranteed lead, large, beside the menu and the add-ons from 840 px, and above them on a phone

### 827. Halls and prices: a row opens its form, a menu holds Delete, the usual shifts come in one press, and a first package starts as Standard over 250

**Instead of:** A pencil and a bin on every row (ten rows, twenty icons, and a bin a thumb can reach by mistake); presets inside the hall sheet, as spec 2.7 drew them (shifts belong to the venue, not to a hall, so a hall's form is the wrong place to make them); a Duplicate action (nothing in the API copies an item, and a copy is the same form filled in) **Why:** The whole row is the edit, as a list row is everywhere else in the dashboard, and its `RowMenu` holds Change and Remove, so removing is a deliberate second step. A venue with no shifts is offered **Add Morning, Whole day and Evening** in the shifts panel's empty state: 10:00–15:00, 10:00–22:00 and 17:00–22:00, named in the account's language (बिहान, दिनभरि, साँझ), made one after another so a refusal stops where it failed, and each changeable after. A first package starts named "Standard" over 250 plates with the hall included, a Valley palace's usual card; the terms already started at a 30% advance and the balance a week before. The page's lead is "Every quote is priced from here.", and every hint and description on it is inside doc 04's limits

### 840. A form with unsaved changes asks before a link leaves it, through a leave guard that `AppLink` and the breadcrumbs consult

**Instead of:** The browser's `beforeunload` alone (decision 766's save bar: a sidebar link threw the changes away without a word); a React context provider in the shell (every page would need it above it, and a form outside the shell none); `window.confirm`, as Next's own example does (it can't be translated or styled, and blocks the tab) **Why:** `shared/forms/leave-guard.ts` is a small store: a `SaveBar` holds the page while its form is dirty, `AppLink`'s `onNavigate` and the breadcrumbs' router ask it, and the newest holder answers with a `ConfirmSheet`, "Leave without saving?", Stay or Leave. Any form that renders a `SaveBar` is guarded with nothing set up above it, which is what lets the venue pages use it. The browser's back button is not caught: Next gives no way to stop a history pop

### 841. Organisation settings are pages under one layout, with Team and Activity among them; the sidebar keeps Settings alone

**Instead of:** One `/settings` page of `?tab=` panels (every load read the VAT, payouts, profile, plan and readiness data whichever tab was open, and a tab couldn't have its own loading state or crumb); HeroUI `Tabs orientation="vertical"` for the sub-navigation (a tab role promises panels on the page, and each of these is a page, the reason decision 743 gives for the event tabs); keeping Team and Audit log in the sidebar **Why:** `SettingsLayout` in `shared/settings/` draws the area's title, a 200px list of its pages once its container has 840px, and `NavTabs` below that, so `/settings/branding`, `/settings/profile`, `/settings/payments`, `/settings/tax`, `/settings/plan`, `/settings/team` and `/settings/activity` each read only what they show. `settingsPagesFor` shows a page only to someone who can use it: a form to those who can save it, General to everyone, read-only. Old addresses keep working: `?tab=` and Stripe's `?stripe=` redirect from the General page, and `/team` and `/audit-log` from `next.config.ts`, which passes the query on. The account area uses the same layout

### 842. The brand colour is saved with the Branding page's save bar, and only the preview repaints before it is saved

**Instead of:** Saving on every click, so the whole dashboard repainted at once (six tries wrote six audit entries, the limit doc 20 recorded, and a click was a commitment the page never asked for) **Why:** One commitment per form, as every other settings page now has: the preview under the swatches follows the choice straight away, which is the feedback the click-to-save design gave, and Save repaints the dashboard and writes one entry

### 843. Signed-in devices are read by the API and sent to the page as ids; ending one goes through Better Auth's own `revokeSession`

**Instead of:** Better Auth's `listSessions` from the browser (it returns every session's token to the page's JavaScript, where a script injected by a bug could lift keys that outlive revoking this session; and it answers 403 `SESSION_NOT_FRESH` to anyone signed in more than a day ago, which is most people opening Security); a user-agent parsing library (a dependency for "Chrome on macOS") **Why:** `GET /v1/me/sessions` reads the caller's own sessions by user id and names each device from a short table of user-agent tokens, leaving out what it can't tell. `DELETE /v1/me/sessions/:id` finds the session by id and caller, then hands its token to `revokeSession`, so Better Auth's own check runs too; another person's id answers 404 as a missing one does, and the current session is 409, since Sign out ends it. "Sign out everywhere else" is Better Auth's `revoke-other-sessions` as it stands. "Active" is said by the day: Better Auth renews a session at most daily, so a minute would claim what isn't stored

### 844. Account settings are pages under the settings layout: Profile at `/account`, Security at `/account/security`

**Instead of:** One `/account` page with a "Sign-in and security" card pointing at a separate `/security` (two places to look for one person's settings, and a card that only restated the next page) **Why:** The same `SettingsLayout` as organisation settings, titled "Account settings", so the two areas read alike and the person's own settings are never mixed with the organisation's. `/security` redirects with its query, so a provider's `?error=` still shows; every account page opens for someone with no organisation yet. The name is saved with a save bar, as every form is

### 845. A person's own choices are one `user_preference` row, saved one at a time; the start page is where a sign-in with nothing asked for lands

**Instead of:** Columns on `user` (Better Auth reads and writes that table, and its shape is the plugin's); a row per membership (one start page and one set of emails per person is what someone means by "my settings", and a second organisation would ask them again); a save bar on a page of switches and one choice **Why:** `user_preference` belongs to identity, is read and changed only through `/v1/me/preferences`, and holds nothing until a person chooses. Each control saves as it changes, with a "Saved" toast and the control put back if it fails; the row is locked while a change is worked out, so two switches pressed together both land. Signing in with no page asked for goes to `/start`, which opens the chosen page where the active organisation has it and Home otherwise; the sidebar's Home is always Home. The AD or BS date choice is left out until the date helpers read it: every date on every page goes through them, venue pages included, and a setting that changed nothing would be worse than none

### 846. Each person switches off team emails for themselves, from a short list; money they must act on and their own access are always sent

**Instead of:** A switch for every email (a failed payout or a removed role switched off is a problem found too late); a switch per organisation (decision 845); inventing "New order" and "Daily summary" emails to have more switches **Why:** The switchable kinds are the team notices that are news: an urgent report, a scheduled publish that failed, refunds owed after a cancellation, a payout on its way or paid. `emails_off` keeps only what is off, `switchFor` maps a notice to its switch, and `TeamNoticesHandler` leaves out whoever switched it off. A payout that failed or was cancelled, a change to how payouts are paid, the identity check's answer, a change to someone's own role and every sign-in alert are listed on the page as "Always sent". Who is sent each kind is one table in `packages/contracts`, so the page shows only the rows someone's roles receive

### 847. A page's save bar is drawn at the foot of its column, after everything on the page, through a slot

**Instead of:** The bar at the end of its `<Form>` (on General it sat between the support fields and the read-only rows under them, a box stuck partway down a card); wrapping a whole page in its form (read-only rows and other cards inside a form they aren't part of) **Why:** `SettingsLayout` ends its column with `SaveBarSlot`, and a `SaveBar` there portals into it: after the last card, and sticking to the window's foot only while the page runs past it. Its Save asks the form it came from to submit (`requestSubmit`), and an unseen submit button stays in the form so Enter in a field still saves. A page with no slot keeps the bar at the foot of its form, so stream V's forms work either way

### 848. A person leaves an organisation from Account › Organisations; its only owner can't, and the page says so rather than offering it

**Instead of:** Leaving from the organisation's own Team page (where the person's own row has no menu, and an organisation they can no longer open is no place to undo it from); offering Leave to the only owner and letting the API refuse **Why:** `DELETE /v1/me/organizations/:id` takes the session's own membership and nothing else, so nobody can take someone else off a team through it; a team they aren't on is 404 as for any outsider. The organisation's row is locked while owners are counted, so two owners leaving at once leave one behind. Leaving removes their event assignments too and is recorded in that organisation's Activity as `MEMBER_LEFT`. `GET /v1/me/organizations` says `isOnlyOwner`, so the row reads "Owner · Only owner" with no Leave; the role moved here from Settings › General, since it is the person's, not the organisation's. Transferring ownership, the way out, is not built yet

### 860. Checkout's phone field carries its country as its first part, drawn by the browser's own select, whether or not SMS is offered

**Instead of:** HeroUI's `Select` beside the field (a list box and a popover on a page with a 25 KB budget, and a second control on its own row); showing the country only when SMS is live (a number typed the way people write it at home was then kept without its country) **Why:** An invisible native `<select>` lies over the dial code it shows, so a phone opens its own picker and the page ships no list box; its name is "Country code", and the API already stores a textable number in E.164 when it has the country (`contactOf`), so organisers read every number the same way. The field is labelled "Phone (optional)" with "Only if plans change." as its hint (spec 4.1)

### 861. Naming someone else on a ticket and a billing address wait behind one More options disclosure, closed at every basket size

**Instead of:** Two indented ghost buttons under the form (spec 4.1); opening the attendee fields for any basket of two or more, as before (most buyers never name anyone, and a long form is where they give up) **Why:** One `Disclosure` row aligned to the form's edge holds two boxes, each opening its own fields, and taking one back out empties them, so nothing half-typed is sent from a section the buyer closed. It opens by itself for a buyer who saved either before, and a refused submit with a problem inside it opens it and focuses the first field in trouble, since a field closed away can't take focus

### 862. A payment that couldn't start says so beside the button, with Try again only where pressing again can work, and the held-until time after a second failure in a row

**Instead of:** The API's "You haven't been charged. Try again shortly." in a plain problem box with no way to retry but the form's own submit (spec 4.1); a Try again on every refusal (pressing again on sold-out tickets only repeats the refusal) **Why:** No reply, a 5xx and `PAYMENTS_UNAVAILABLE`, which is what the API answers when the provider refuses to open a payment, each say nothing about the checkout itself, so they read "We couldn't start the payment. You haven't been charged." with a Try again that starts the payment again from the saved details; any other refusal keeps its own words and no button. The failures are counted, and the second in a row adds "Your tickets are held until 19:42." on the buyer's own clock, because that is when they begin to wonder

### 863. Express Checkout stays above the Payment Element, and "or pay by card" appears only once Stripe draws a wallet button

**Instead of:** A separator always (it would sit over nothing on a device with no Apple Pay or Google Pay, which is most desktops) **Why:** `onAvailablePaymentMethodsChange` reports `undefined` when Stripe will draw no button, so the separator waits for it; the methods stay Apple Pay and Google Pay only (`EXPRESS_METHODS`)

### 864. Nepal's wallets are radio cards with one Pay button that names the wallet chosen

**Instead of:** A full-width primary button for the first wallet and a secondary for the second (two actions where there is one, and the second looked lesser rather than different) **Why:** The door app's radio cards (decision 459), names only (decision 583), the first preselected, and one `PayButton` reading "Pay Rs 1,575 with Khalti"; one wallet alone shows no choice at all. Nothing is asked of a wallet until Pay is pressed, as decision 437 requires. Under launch scope no wallet is live, so no paid rupee ticket reaches checkout and buyers never see this or a "Coming soon" (decision 427)

### 865. A hold that ends is asked over the page it ended on, and "Hold them again" sends the same basket again from the tab

**Instead of:** A full page saying the tickets were released and sending the buyer back to choose (spec 4.1); a new `POST /checkouts/:id/renewal` that copies an expired checkout server-side (a new route on the inventory path for what the existing create already does) **Why:** The picker keeps the lines it sent beside the checkout's token in `sessionStorage`, so the sheet, "Your hold ended" / "They may still be available.", sends them to `POST /checkouts` again under a fresh client key kept across retries, exactly as the picker does, and the API prices and holds them afresh or refuses them as any basket. The details the buyer saved come along by a `PATCH` to the new checkout, except a proved number (a code proves it for one checkout) and names for others (the lines are new); if the new checkout refuses them, the form starts empty and the tickets are held anyway. A tab that kept no basket gets the old page. Dismissing the sheet is Back to event

### 866. A buyer's order read says who sold it and how it was paid, as `organiserName` and `paidWith`

**Instead of:** Leaving the ticket page to say "Sold by" from the event page's cache (a second read on the one page a buyer opens at a gate on one bar of signal); the provider's own name (a buyer paid with a card, not with "Stripe", and Apple Pay is a card there) **Why:** `paidWithOf` in `packages/contracts` reads the order's two columns once: a box office sale's `door_payment` (cash, QR or card) or the online provider (card, Khalti or eSewa), and null for a free order or a guest's. The seller comes from `EventsService.organiser`, read beside the tickets rather than after them, so the page waits on the slowest read, not the sum

### 867. The order page is the tickets, four actions, the order as a receipt, then help

**Instead of:** Six controls and a footer of links (download, invoice, calendar, directions, print, WhatsApp, Viber, then "About this event" and "Lost something, or a problem? Report it" in a grey footer) **Why:** Spec 4.2's order: the tickets with "Turn your brightness up at the door." above them, side by side a swipe apart on a phone when there are several; one row of Add to calendar, Directions, Share and Download PDF, two by two on a phone so no button wraps alone, with the line saying the link lets anyone in kept under it; "Your order" as a receipt (the code with a copy button, what was bought, the total or Free, how it was paid, a refund or cancellation when there is one, and who sold it, with the invoice where there is one, since it belongs to the order); then "Need help?" with the refund policy, the age limit and Report a problem, linked to the order by its token. Share opens the phone's own sheet where there is one, and otherwise the browser-popover menu the event page uses (decision 792). Print goes: the PDF prints, and the page still prints its stubs

### 868. A code is six slots that send it the moment the last one fills, with another code after thirty seconds

**Instead of:** One text field and a Show my tickets button that had to be pressed (spec 4.3); a resend at any moment (a buyer who pressed at once spent one of the five codes an hour an address gets, decision 803, before the first had arrived) **Why:** `CodeEntry` is HeroUI's `InputOTP` with `autoComplete="one-time-code"`, digits only for a texted code and letters and digits, in capitals, for an email's, and it takes a paste or the phone's suggestion whole; filling it sends the code once, guarded so a paste and an Enter can't send it twice, and the button stays for a code typed again after a refusal. A refusal empties the slots, because input-otp keeps its selection on the last slot and a corrected code pasted over a full one would only replace that slot; completion is judged on each change for the same reason, since input-otp's own `onComplete` fires only as the value grows to full. `ResendCode` counts thirty seconds on the client before it asks again; the API's caps still decide. Find my tickets and My data share both. The Email or Mobile switch is `Segmented`, shown only where Mela can text (decision 780), and the orders found are rows of one list, each with a chevron

### 869. Your data proves the contact once, then offers a copy and deletion, and deletion asks for a second code as it opens

**Instead of:** Choosing Get a copy or Delete it before anything else, then the contact, then a code for that half (spec 4.4: two stacked choices and a 33-word lead before the first field); one code for both halves (decision 319 keeps the code asked for a copy from erasing anything, and that is what makes erasure safe to self-serve) **Why:** The first code is asked for `access` and spent on the export the moment it is filled, so the page holds the copy in memory and Download saves it without a second request. The two halves are cards side by side from 600px. Delete my data opens a `ConfirmSheet` that asks for an `erasure` code as it opens and keeps its button off until that code is typed: proving the inbox a second time is the confirmation, in place of the old "I understand" box. Both codes come through `CodeEntry` and `ResendCode` (decision 868)

### 870. The problem report asks five things: what it's about as cards, what happened in one text, then name, email and phone

**Instead of:** Seven fields and a select (kind, a summary, the item, where, when, more details, and the contact); spec 4.5's four kinds, Lost property, Found something, Problem at the event and Something else (folding Safety into a general problem would lose the one kind that makes a report urgent, decision 268, and the team's list filters by the rest) **Why:** All seven kinds as radio cards two to a row, the last taking its row; "What happened?" is one required text with "Where and when helps." as its placeholder, and `splitReport` in `packages/contracts` sends its first line as the summary (cut at a word past 120 characters) and the whole text as the details, so the team's list and drawer read as before and the API's schema is unchanged. The emergency line stays first and turns into an alert for Safety; the consent paragraph is one line, "{organiser}'s team reads this, to deal with your report.", which stays true where Mela's support can also open a report

### 880. The event page's hero runs across the whole page, and the details and the sticky ticket panel share the two columns under it

**Instead of:** Two columns from the top, with the cover, date, title and links on the left and the ticket panel beside them (decision 791), which left the details starting below the fold under an empty stretch beside the panel; the artwork beside the title (what doc 04 said, and what no built version did); the cover at 16:9 across the page, which is 612px tall at 1088px and pushes the tickets off a laptop's screen **Why:** The owner's call on 19 November: what the event is reads first and whole, then what to read beside what to buy. From the container's expanded width the hero spans both columns and the panel is placed in the second row, so it sticks within that row while the details scroll, and its top edge lines up with the facts' rule. The cover becomes a banner: 16:9 edge to edge on a phone, 2:1 from medium, 5:2 from expanded, capped at `min(24rem, 45svh)` so at 1440 × 900 the panel's heading and first ticket are above the fold and a 720px-tall laptop still sees the panel start (the basket's Continue comes into view once the page scrolls and the panel sticks, the cost of putting the hero first, and what `event-page.spec.ts` now checks from the organiser card); artwork is already cropped to 3:2, 2:1 and 4:5 on cards, so a centred crop is no new loss. An event with no artwork gets a 4:1 band, and the poster no longer prints the name, since the heading under it says it at every width now. The title steps up to `6xl` there and balances its lines. On a phone nothing moves: hero, tickets, then the details, because a buyer who came to buy needs the price and the button before the long read. The cover's `sizes` follows the new width (1088px), so a laptop fetches a larger image than the 680px it did; the loading skeleton has the same shape. The panel's basket footer sits on the panel's edge (`-bottom-5`), because a sticky child stops short of its scroll area by that area's padding and left 36px under the button against 16px over it. The Bikram Sambat date after the AD one keeps its space before the dot, which a flex item had been dropping

### 881. Checkout's column has one left edge, and a quiet storefront button is `tertiary` with its box on that edge

**Instead of:** Change tickets as a `tertiary` button pulled 12px left (`-ml-3`), the margin a `ghost` button uses to line its words up with the text, so its grey box started left of the fields while its words and the steps below sat on the edge; a text link with no box (doc 04 keeps text links for sentences and rows, and this one cancels the hold before it leaves, so it is a button); `ghost` for Add a promo code, the recap's Change, the filter sheet's Clear all and the quote's Send again, whose padding set their words 12px in from everything around them with no shape to say why **Why:** The owner's phone review on 19 November. HeroUI's own reading is that `tertiary` is the low-emphasis action and `ghost` the unbordered one, and the storefront already used `tertiary` for every other way back (Find my tickets, Your data) and for its quiet actions, so a box that keeps its shape and starts on the edge is the default here; `ghost` stays for an icon inside a row or a field and for the email suggestion in its hint. The way back, the steps and the heading are one group 16px apart, and the summary bar, that group and the form are 24px apart on a phone (the bar had 32px of nothing under it), 32px beside the summary from `lg`. The checkout skeleton follows the same shape, with the summary's bar first on a phone. HeroUI Pro has no checkout block in v3 to follow

### 882. The storefront sweep: every element starts on the column's edge, a side column only with something in it, and one inset for cards in one set

**Instead of:** Leaving what the owner's two screenshots didn't show; fixing each page its own way **Why:** A pass over every storefront page at 375 and 1440 px in both themes after decisions 880 and 881, as a designer would review it, found the same faults elsewhere. The home page's chip rows (the hero's quick filters, cities and kinds) snapped their first chip to the screen's edge, 16px left of everything else, because the row scrolls with `snap-start` items and no `scroll-padding`; the shelf already had `scroll-px-4`, and the rows now do too. An organiser page drew its 18rem side column whether or not the organiser had an about or links, so with neither (every seeded organiser) four 172px cards sat in the left two-thirds and cut the venue's name; the column now comes only with content, and a grid beside it takes a column fewer (`beside`: two, then three from `xl`). The order page's receipt and help panels were inset 16px under stubs inset 20, so their words started 4px apart; they take the stubs' 1.25rem. The order code's copy button ended its row on its box, 8 to 12px short of the figures under it; its glyph now ends on their edge (`-me-3`, `-me-2` from `md`, a button's padding at each size). Report a problem's seven kinds were two to a row on a phone, where "Found something" and "Toilets, water or facilities" wrapped; they are one to a row there and two from `sm`. Its "How we reach you" was a legend drawn into the fieldset's top border, so the rule started beside the words at their foot; it is a group heading as checkout's are, with the space above it. Left as they are, in doc 20: the city chips the hero and the browse rows both show, /events' search placeholder cut short on a phone (spec 2.3's "Search" waits there already), and a free order's confirmation totalling "£0.00" where the order page says "Free"

### 883. In the storefront a heading or line with an action beside it is one wrapping row; it stacks only when the two don't fit

**Instead of:** `flex-col … sm:flex-row`, which put the home page's "Putting on an event?" and "Run a party palace or hall?" over their links, and /organisers' palace band over its link, at every width under 640px, though at 480 both halves fit on one line with room to spare **Why:** The owner's question on 19 November, "Why button wrapped even if there is room in the right side?", seen in the dashboard and fixed there by its own streams. The rule is the content's, not the window's: the words take `grow basis-48 min-w-0`, so they give way down to 12rem before the action moves, the action is `shrink-0`, and the row is `flex-wrap` with `justify-between` and a small vertical gap, so the link drops under the words only when they genuinely don't fit (still the case at 375 for both home rows and the band). Decided to stack, each for a reason of its own: the find-tickets and your-data country and number fields (a form is one column on a phone, doc 04's layout table), the pay-with and sell-in strips on /organisers (a label over the chips it names, which beside it would squeeze the chips into a narrow column), the event page's AD and Bikram Sambat dates (each stays whole, and a wrapped line would start with the dot), and the order page's stubs (a swipe row on a phone, not a stack)

### 884. The home hero's quick links are when and price; the cities are the browse rows' alone

**Instead of:** The four busiest cities among the hero's chips as well (the page named Bhaktapur, Chitwan and the rest twice, one row above the other); dropping the browse rows' cities instead (they list every city with something on, not four) **Why:** The owner's choice. The hero answers when and how much, Today, This weekend and Free, under the search; where is the browse rows' job, so each city is named once

### 900. Stacked tabs everywhere: the title, one strip of HeroUI's secondary tabs, then the page, at every width

**Instead of:** Three looks for one idea (Settings and Account as a side column of links with a grey pill on a wide screen and red-underlined tabs on a phone, so the same pages looked like two products; an event's second row and event Settings' tabs as HeroUI's primary pill track; the event header's own underline, inset 12px); keeping the side column on a wide screen with the same red line on its leading edge (built first, and turned down by the owner: a two-column layout is still a second shape for the same thing); HeroUI `Tabs` for the settings pages (decision 841: each is a page, so a tab role would promise panels); a segmented look for an event's sub-pages **Why:** The owner wants every tab strip stacked and identical, the same on a wide screen as on a phone. `shared/tab-look.ts` holds HeroUI's secondary classes from `tabsVariants` for `NavTabs`' links, and `PageTabs` sets `variant="secondary"` on HeroUI's own, so a strip of pages can't drift from a form's panels: the accent's 2px line on a hairline, no grey pill. Ours on top: no side padding on a tab and a 24px gap instead, so the first tab's words start on the column's edge, under the title and over the cards (HeroUI's 16px padding set the strip in from both); 40px tabs, a phone's button height; the current tab scrolled to the middle of a strip wider than the screen, and HeroUI's scroll arrows hidden, as `NavTabs` has none. `SettingsLayout` loses its 840px switch, and a settings form keeps its `max-w-3xl` under the strip. A choice over one list's content, such as Takings' and Functions' ranges, is a segmented control instead, `LinkSegmented` when it lives in the address, from the same classes as `Segmented`: tabs move between sections, a segmented control changes what one shows. `NavTabs`' `track` variant now draws the same tabs and is deprecated until the event header stops passing it

### 901. A title with tabs under it sits 8px over them, and the tabs' hairline 24px over the page

**Instead of:** 24px between Settings' title and its tabs (with the 40px tab's own 10px over its words, the title floated 34px above them on a phone, further than the tabs were from the page they open); 16px, as Finance had **Why:** The title and its tabs name one place, so they belong closer to each other than to what the tabs show. 8px plus the tab's own 10px puts the words 18px under the title; 24px from the hairline to the content is the gap between a page's sections everywhere else. Settings, Account, Finance, Bookings and event Settings take it

### 902. Every field is label, control, then description or error, 4px apart; a refused save says "Couldn't save. Check the fields marked in red." and goes to the first

**Instead of:** Settings › General's "What you run" cards with their description jammed against them and the error indented 4px and repeated word for word in the save bar ("An event is still to come, so tickets can't be switched off yet" under the cards and beside Save); the API's own sentence in the bar whatever the refusal; leaving focus on Save **Why:** A text field is label, 4px, control, 4px, description, with the error in the description's place, so the radio-card group is spaced the same, its description under the cards, and `theme.css` takes HeroUI's 4px padding off every field error so it starts on the label's edge. A refusal is said once, where it is: `SaveBar` takes the form's `formState`, and once a save is tried and a field is marked in red, by the form's own check or the API's, it reads spec 3.1's sentence and focuses the first marked field in reading order (the chosen card, inside a group); a problem with the save as a whole still reads in the bar. On a phone, the bottom bar hid itself for any focused `input`, radios included, which moved the sticky save bar 56px between a press on Save and its release, so the press missed; a radio or tick box raises no keyboard and no longer hides it

### 903. A choice that can't be saved yet is disabled with why on it, so "A venue" says "Once your last event ends" while one is to come

**Instead of:** Letting an organiser with events to come pick "A venue", press Save and be refused (decision 670's check, met only after choosing); hiding the card (they would not know a venue-only account exists, or why it went); a note under the group (it would sit away from the card it explains) **Why:** The reason belongs on the option before anyone picks it. General reads the event directory the sidebar already fetched and, when a published event hasn't ended and the organisation sells tickets, disables the card with "Once your last event ends" in place of "Take hall bookings", at full strength so it can be read. The API still decides under its row lock, so an event published in another tab meanwhile is refused as before, under the cards

### 904. A button has a shape wherever it stands on its own: `tertiary` for a toolbar, Cancel, Back and an icon beside fields; `ghost` only inside a shape

**Instead of:** Ghost wherever a button was meant to be quiet (the Orders download had no shape until hovered, so beside "Any time" it looked out of line and not pressable; Cancel was ghost in Security and tertiary in the drawers; Back ghost in a refund and tertiary in an attendee's change); `outline` (a border on the Netflix preset's borderless fields reads as a different kind of control); making every icon button `secondary` (its accent text would read as the page's action) **Why:** HeroUI's `tertiary` is the preset's neutral surface, the same fill as the selects and the date range beside it, which already imitated it by hand (`secondary` with its text forced to the foreground). So a toolbar's controls, Cancel and Back, and an icon beside fields or other buttons take `tertiary`; the quote's Copy joins WhatsApp and Viber as `secondary`. Ghost stays where its frame gives it a place: a row's or card's `⋯`, an icon in a table row or a chip, a board column's header, a popover's options, an inline "i", and words that read as a link. The ticket board's state filters take a surface too, so the first starts on the board's edge. A sortable column's chevron sat a row's width from its heading when the column was wide, where it read as a menu for the table, so it sits beside the heading

### 905. Any heading with actions is one wrapping row: the title keeps its width, the actions never shrink and move down only when they don't fit

**Instead of:** A column switched on below `sm`, which put a short title's button on the line under it on every phone however much room was left (two-factor's code and key, the saait months; `PageHeader` is the shell's, fixed in its own stream); a fixed 10rem basis for the title (tried first: a short title such as a booking's "Schedule" then claimed 10rem and pushed its button down, the very thing being fixed); an action that could shrink (its words wrapped inside the button) **Why:** Whether the two fit is a question about their widths, not the window's, and flex-wrap answers it exactly. `SectionHeader`, and the small headers in a ticket's, an order's and a booking's drawers, let the title keep its own width and `grow`, and give the actions `shrink-0` with `max-w-full`, so several controls still wrap among themselves; a title longer than the row wraps its words. A run of text beside a button, such as the saait counts, takes a 10rem basis instead, so the button stays beside it. `Fact`'s `beside` drops its `sm:` switch the same way: a 12rem label, and the value under it only when the value's 12rem doesn't fit beside it
