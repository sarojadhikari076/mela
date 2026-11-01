# 14. Decision Log

This is the decision record for people and AI. Check it before reopening a decision. A major decision can have its own file in `docs/adr/`, with context, options and consequences.

| # | Decision | Status | Main alternative | Why |
|---|---|---|---|---|
| 001 | Modular monolith | Accepted | Microservices | One developer, and core flows need one transaction. Module boundaries keep extraction possible |
| 002 | pnpm + Turborepo monorepo | Accepted | Separate repos | Shared contracts, atomic changes, one CI |
| 003 | Two Next.js apps | Accepted | One app with route groups | Isolates storefront speed and failures from dashboard weight |
| 004 | Prisma 7 | Accepted | Drizzle, TypeORM | Owner's choice: excellent tooling and migrations, plus existing experience. Critical capacity logic uses raw SQL |
| 005 | REST + OpenAPI | Accepted | tRPC, oRPC, GraphQL | Serves web, mobile and a future public API with one contract |
| 006 | Zod shared schemas | Accepted | class-validator | One validation language across client, server and docs |
| 007 | Better Auth | Accepted | Clerk, Auth.js | Self-hosted, no per-user cost, built-in organisations, passkeys and 2FA. Data stays in our database |
| 008 | Stripe Connect direct charges, Accounts v2 | Accepted | Destination charges | Organiser is the seller, carries refund and dispute impact, and it matches Stripe's SaaS guidance |
| 009 | Capacity counters in PostgreSQL | Accepted | Redis counters | Single source of truth with transactional guarantees. Move hot reads to Redis only if tests prove the need |
| 010 | Transactional outbox | Accepted | Publish after commit | Prevents lost side effects after a crash |
| 011 | Integer minor units for money | Accepted | Decimals | Exact and simple. Rounding stays explicit |
| 012 | Shared schema multi-tenancy | Accepted | One schema per tenant | Simple operations. Defence in depth through scoping and tests. RLS to be evaluated later |
| 013 | BullMQ | Accepted | pg-boss | Mature delayed jobs and Nest integration, with Redis needed anyway |
| 014 | Web scanner first, native later | Accepted | Native at launch | Ships a complete product sooner. Offline work carries over |
| 015 | Signed QR credentials | Accepted | Random lookup codes | Offline verification |
| 016 | HeroUI + TanStack Table | Accepted | shadcn/ui | Owner's preference. Free core is enough, with custom data grids on TanStack |
| 017 | PostgreSQL search at launch | Accepted | Typesense, Algolia | One less service until scale demands one |
| 018 | Managed containers + Vercel | Accepted | AWS with Terraform, single VPS | Lowest operational load for one person at this budget, and containers stay portable |
| 019 | Stripe-only at launch | Accepted | Several payment providers | Covers cards, wallets and pay by bank. Keep a small provider interface for future additions |
| 020 | Public repository | Accepted | Private | Recruiters can inspect the code |
| 021 | Licence | **Proposed** | AGPL-3.0 vs source-available vs all rights reserved | Decide in Phase 0. See below |
| 022 | TypeScript 6 | Accepted | TypeScript 7 | `@thallesp/nestjs-better-auth` supports up to 6. Tested with a clean install and strict compile |
| 023 | NestJS 11 | Accepted | NestJS 12 | `nestjs-zod` supports up to 11, so 12 can't install cleanly. Tested with a clean install and strict compile |
| 024 | Compatible versions over latest | Accepted | Always use the newest | Newest stable versions that fit together, with no overrides, forced installs or pre-release versions. See doc 05 |
| 025 | One `main` branch, no PRs | Accepted | Feature branches and PRs | AI builds and the owner verifies. Each slice is committed locally, and pushed when the full feature flow is complete and tested |
| 026 | `docs/` in the repository is the single source of truth | Accepted | Notion | Versioned with the code, free, and readable by AI with no connector. One place for people and AI to check before any work |
| 027 | Phases and exit tests, no dates | Accepted | Calendar timeline | AI build speed makes human-style estimates meaningless. Progress is measured by verified exit tests |
| 028 | `CLAUDE.md`, `docs/STATUS.md` and a Stop hook carry context between sessions | Accepted | Briefing each session by hand, or machine-local memory | Context loads automatically, travels with the repo, and the hook catches missed updates |
| 029 | Exact versions in one pnpm catalog, with strict peer dependencies | Accepted | Version ranges per package | Makes the version policy a tool failure instead of a habit. The whole set moves together, from one file |
| 030 | ESM everywhere, with shared packages compiled to `dist/` | Accepted | Packages consumed as TypeScript source | NestJS can't import TypeScript at runtime. One compiled form works for both the API and Next.js |
| 031 | Build the API with `tsc`, without `@nestjs/cli` | Accepted | Nest CLI | The CLI pins a webpack version its own dependencies have outgrown, so it fails a strict install. It adds nothing we use |
| 032 | `@prisma/adapter-pg` for Neon, with PgBouncer in the local stack | Accepted | `@prisma/adapter-neon` | Our containers are long-running, so plain TCP fits. The same driver talks to Neon's pooled endpoint and local PgBouncer, so local behaviour matches production |
| 033 | `@hey-api/openapi-ts` for the API client | Accepted | `openapi-typescript` + `openapi-fetch` | `openapi-typescript` only accepts TypeScript 5. Doc 05 asks for a generated client, not a specific tool |
| 034 | Hold ESLint at 9 | Accepted | ESLint 10 | Compatible wins: `eslint-config-next`'s plugins don't accept 10. A cost, because npm marks 9 as unsupported. See doc 16 |
| 035 | One `.env` at the repository root for local development | Accepted | One file per app | One place to look, and one command creates it. Hosts set real environment variables |
| 036 | One API image for HTTP, worker and migrations | Accepted | A separate migration image | Build once and promote the same image. The Prisma CLI becomes a production dependency |
| 037 | Stay local until the MVP is built end to end | Accepted | Deploy from Phase 0 | Owner's choice: get the product right before running infrastructure. No hosting cost or pipeline upkeep yet. The cost is no off-machine copy and late proof of CI and Neon. See doc 16 |
| 038 | Stay close to HeroUI's default look | Accepted | A heavily themed custom design system | Owner's choice: the defaults already look good. Direction comes from a few tokens and event imagery, which keeps upgrades cheap |
| 039 | Stage: a dark public site modelled on Shotgun, as a named theme on HeroUI's dark theme | Accepted | Clean and light (Luma), photo-led (Humanitix) | Owner's choice. It suits festivals and music, and it stays a handful of tokens. The dashboard keeps default HeroUI |
| 040 | Follow the system theme on the dashboard with a small inline script | Accepted | `next-themes`, as HeroUI's docs suggest | No user toggle is needed yet, so this avoids a dependency and a client wrapper around every page. Swap it if a toggle is added |
| 041 | Use HeroUI components wherever one exists, with plain HTML only for layout | Accepted | Mixing HeroUI with hand-styled elements | Owner's choice: one look and accessible behaviour for free, and it follows decision 038 |
| 042 | Build the backend and dashboard first, then the storefront, as end-to-end slices of API, backend and UI | Accepted | Following doc 12's Phase 1 list top to bottom | Owner's choice. Phase 1's buyer items wait until the organiser side is complete |
| 043 | Argon2id at OWASP's minimum cost, through `@node-rs/argon2` | Accepted | Better Auth's default scrypt, or 64 MiB as in its docs | Doc 09 requires Argon2id. 19 MiB suits small containers and limits sign-in as a way to exhaust memory. Each hash records its cost, so it can rise later |
| 044 | Rate limit auth through a custom Redis store | Accepted | Better Auth's `secondaryStorage` | `secondaryStorage` would also move sessions out of Postgres. The custom store only holds counters, atomically |
| 045 | The dashboard checks the session with `GET /v1/me` on the server | Accepted | A Next.js proxy that only looks for the cookie | Revoked sessions stop working straight away, and an outage shows an error rather than a false sign-out. It costs one API call per page |
| 046 | Two-column auth pages, with an Unsplash concert photo and a provisional logo | Accepted | A centred card, or a generated image | Owner's choice. The photo is `apps/dashboard/src/app/(auth)/stage.jpg`, by [Teagan Methorst](https://unsplash.com/photos/people-standing-on-stage-with-lights-1444c7XkWCQ), under the Unsplash License, which needs no attribution. Its crowd is in silhouette. Swap it, and `packages/ui/src/logo.tsx`, when brand assets exist |
| 047 | Build the command palette from HeroUI parts and React Aria's `Autocomplete` | Accepted | `cmdk`, as doc 04 first suggested | Decision 041: HeroUI first. No new library, and the keyboard behaviour comes from React Aria |
| 048 | Add Playwright now, ahead of Phase 3 | Accepted | Manual browser checks | Owner's choice. It found a 404 in its first run that a manual pass could have missed |
| 049 | The organizations module owns organizations and members, and Better Auth's organization routes are closed except `set-active` | Accepted | Calling Better Auth's organization API from the dashboard | Those routes would be a second way in that skips our schemas, roles and tenant guard. Better Auth still keeps the active organization on the session |
| 050 | Someone outside an organization gets 404, and the wrong role gets 403 | Accepted | 403 for both | Doc 06: a wrong tenant behaves like a missing record, so nobody can probe which organizations exist |
| 051 | The active organization is a session preference, and API routes always take `:orgId` | Accepted | Reading the tenant from the session | Authorization never depends on session state, and a stale or missing choice falls back to the first membership |
| 052 | Build the Prisma tenant extension with events | Done | Building it with organizations | It needed a tenant-owned table to scope. It's now `TenantPrismaService` |
| 053 | Event routes sit under `/v1/organizations/:orgId/events` | Accepted | `/v1/events/:id`, as doc 08 first listed | The tenant is checked before any event is looked up, and the route-driven authorization tests cover them automatically |
| 054 | Event web addresses come from the name and don't change on rename | Accepted | Asking the organiser, or following the name | Shared links keep working, and the form stays short. A clash adds a short suffix |
| 055 | Finance and door staff can read events, and only owners, admins and event managers can change them | Accepted | Hiding events from them | Door staff need event details. Limiting event managers to assigned events comes with team invites in Phase 2 |
| 056 | Fees are passed on to the buyer by default, stored per event | Accepted | Absorbed by default | The organiser setting is a Phase 2 item, and something had to be the default. Passing on means organisers receive the price they set, and buyers still see one all-in price. Change it in `Event.feeMode` |
| 057 | An absorbed fee stops at the ticket price, and paid tickets start at 50p | Accepted | Letting the fee exceed the price | Stripe refuses an application fee above the charge. Below 50p a ticket would be mostly fees |
| 058 | Pools and ticket types are separate things to set up | Accepted | Hiding pools behind a capacity box on each ticket | Shared capacity is a launch feature, and a ticket can draw from two pools. If first-time testers struggle, add a shortcut that creates a pool with the ticket |
| 059 | One seeded local account, shared by the owner and AI sessions | Accepted | Throwaway accounts per session | Owner's choice: both see the same data. Its password is below the sign-up minimum, so the seed writes it directly and refuses anything but a local development database. Never reuse it anywhere real |
| 060 | Holds are a service for checkout to call, with no public route of their own | Accepted | A holds endpoint | Doc 08 has none: buyers reach holds through `POST /v1/checkouts`. The tenant and buyer limits belong there |
| 061 | Hold transactions wait up to 30 seconds for a connection | Accepted | Prisma's default of 2 seconds | Queueing is normal in an on-sale rush, and failing fast would turn a busy moment into errors. Review with the k6 results |
| 062 | The outbox and `Clock` live in `core` | Accepted | An outbox module | Every module needs them, and `core` can't depend on modules |
| 063 | Categories are required, and are the columns of the ticket board | Accepted | Optional grouping, or columns by status | Organisers think in "VIP, Camping, Parking". Status is derived, so a card couldn't be dragged into one anyway. An event starts with no categories and picks a starter set |
| 064 | What an item is lives on the item, not its category | Accepted | Add-on categories, as pretix does | Dragging a card between columns must never change what was sold. Categories only group |
| 065 | Store the organiser's intent as `status`, and derive `salesState` | Accepted | One stored status, updated by jobs | Scheduled, sold out and ended change with the clock and every sale. A stored flag would drift, and doc 04 says urgency cues are only ever true |
| 066 | A ticket's own limit is a dedicated inventory pool | Accepted | A separate stock column | Holds and the oversell constraint already work on pools, so one mechanism guards everything. An early bird can have its own limit and still count towards site capacity. Dedicated pools stay out of the shared list. Replaces the first half of decision 058's trade-off |
| 067 | A move says where a card lands, and the server renumbers under a row lock | Accepted | Clients send positions, or fractional ranks | A slightly stale board still does what the organiser meant. Categories hold few cards, so renumbering is cheap. Moves don't change `version`, so dragging can't conflict with an open editor |
| 068 | `@dnd-kit/core` and `sortable` for the board | Accepted | React Aria's drag and drop, `@dnd-kit/react` | React Aria can't nest a sortable list of cards inside sortable columns cleanly, so this is the exception to decision 047. `@dnd-kit/react` is still 0.x |
| 069 | Keyboard users move items with arrow keys on the handle, directly | Accepted | dnd-kit's `KeyboardSensor` | The sensor scrolled the board instead of moving the item near an edge. Direct moves are predictable, announce themselves and keep focus. A "Move to" menu covers touch |
| 070 | HeroUI Pro's public docs are the UI reference, and we build our own version on free HeroUI | Accepted | Buying Pro, or designing each screen from scratch | Owner's choice. Pro's patterns are studied, and none of its code or assets are copied |
| 071 | Breadcrumbs and the nested event menu are parallel routes, with named routes in each slot | Accepted | A client effect that fills them in, or one catch-all in the slot | Both render on the server, so the event name is there on first paint. A catch-all at a slot's root claims every URL, including sign-in, and turns them into 404s. A slot with no match keeps its old content, so `@eventnav` has empty pages for the other sections |
| 072 | The bell lists live conditions from `GET /organizations/:orgId/attention` | Accepted | An inbox with read state | An alert clears itself once it's dealt with, so there's nothing to store or dismiss. An inbox can come with real events to report |
| 073 | The ticket manager is a full-height page outside the event header | Accepted | Keeping the board under the header and tabs | The board needs the height. Only columns scroll, so a title and "Add ticket" are always in reach. The event header, overview and capacity live in the `(detail)` route group |
| 074 | HeroUI's Netflix preset is the theme for every app, with its values unchanged | Accepted | Default HeroUI on the dashboard with Stage's white buttons on the storefront, as decision 039 had it | Owner's choice. One accent everywhere, and swapping theme stays a paste from HeroUI's builder. Replaces 039's colours and the "default HeroUI" part of 038. Stage keeps the storefront's type and layout |
| 075 | Add `next-themes` for the dashboard's System, Light and Dark control | Accepted | Extending the inline script from decision 040 | Decision 040 said to swap once a toggle existed. It handles storage, tabs and system changes without a flash, and replaces that script |
| 076 | Every drawer opens from the right through `SideDrawer`, including phone navigation | Accepted | Sizing each drawer where it's used, and keeping navigation on the left | Owner's choice. A width on HeroUI's `DrawerContent` silently moves the drawer left, so one component keeps it off that element |
| 077 | One concept, the option group, covers variants, modifiers and custom questions | Accepted | Separate variants, modifiers and doc 08's `/questions` | They differ only in type, price and stock. Organisers learn one thing, and checkout handles one thing |
| 078 | A required option needs a choice with no extra cost | Accepted | Adding the cheapest choice to the headline price | Otherwise buyers would meet a mandatory cost after the headline, which rule 7 and the DMCC Act forbid |
| 079 | Only per-ticket options can have a price or stock | Accepted | Letting per-order options charge | An order has no item to attach a price to, and fees are charged per ticket. A paid extra on an order is an add-on |
| 080 | A choice's stock is a dedicated inventory pool | Accepted | A stock column on the choice | Decision 066's reasoning: holds and `pool_not_oversold` already work on pools, so one mechanism guards everything |
| 081 | A ticket counts as sold out when a required option has run out | Accepted | Leaving it on sale and failing at checkout | Doc 04 says availability cues are only ever true. It's derived, and only counts when every choice in the group has stock |
| 082 | Sensitive answers go to owners, admins and event managers, and are deleted 30 days after the event | Provisional | Keeping them with the order | Data minimisation. Organisers need them to run the event and rarely after. The period needs the solicitor's view (doc 16) before answers exist |
| 083 | Presets fill the editor, and there's no preset route | Accepted | A route like the category starters | Options need adjusting, such as adding stock, so an organiser should see one before it's saved. Unlike categories, an unchanged preset is rarely what they want |
| 084 | Two buckets: private uploads and public images | Accepted | One public bucket | A raw photo would be readable, with its location data, until it was processed, and for good if never completed |
| 085 | Sign the length into the upload address | Accepted | Presigned POST with a size policy | A presigned PUT doesn't limit size by default, and this keeps one simple request. The API checks the size again before reading. R2 must be proved at the release gate |
| 086 | `media` sits below `events` and `catalog`, and has no routes | Accepted | A media controller | It would need `events` to check the event, while `events` needs `media` for addresses, which is a cycle |
| 087 | Image addresses come from ids, and files never change | Accepted | Storing a URL, or joining `media` | Lists stay one query, files can be cached forever, and a new host only changes one setting |
| 088 | Artwork saves straight away and doesn't change `version` | Accepted | Putting it in the event form | Decision 067's reasoning: it can't conflict with an open editor. An upload needs an event, so it can't be part of creating one. A ticket's image does save with the ticket, because a new ticket can use the event it's in |
| 089 | Use SeaweedFS locally | Accepted | MinIO | The MinIO images are gone from Docker Hub and quay.io. It's local only, and R2 stays the deployed choice |
| 090 | The event overview shows no revenue or sales-over-time chart until orders exist | Accepted | Multiplying sold by price, seeded history, or an empty chart | `stock.sold` belongs to a pool, not a ticket, so any such figure would be false. Real charts from pools, sales states and sales windows fill the space instead |
| 091 | Event lifecycle rules live in `catalog`'s `EventLifecycleService`, on top of a state machine in `events` | Accepted | All of it in `events` | `events` can't see tickets, and readiness and "has sales" need them. `events` still owns the transitions |
| 092 | An event goes back to draft only while nothing is sold or held, and cancelled and archived are final | Accepted | Free movement between states | Going back is for mistakes. After a sale, only cancelling can stop sales, because buyers are owed something. Unpublish wasn't in the original brief, but with no undo a mistaken publish could only be cancelled |
| 093 | Publishing requires a description, a ticket someone can buy, a refund policy and an event that hasn't ended. A summary and cover are recommended | Accepted | Requiring images | A free community event shouldn't need artwork. Doc 09 requires buyers to see the refund policy before purchase. Connected payouts joined the required list with decision 123 |

## Notes on the ORM decision

Prisma's trade-offs should be managed deliberately:

- Pin 7.10.x, because npm's `latest` tag is currently an 8.0 release candidate. Revisit v8 once it is stable.
- Use raw conditional SQL for inventory and seats, instead of read-then-update through the ORM.
- Hand-edit migrations for constraints Prisma can't express.
- Keep Prisma inside `infrastructure/`, so domain code is not coupled to it.
| 094 | Build team invites before duplicate event, promo codes or the storefront | Accepted | Those three | Decision 042 keeps the organiser side first. Only owners could exist through the product, promo codes can't be redeemed until checkout, and this brings email, which forgotten password and verification wait on |
| 095 | Invitation links are an HMAC of the id and a stored nonce, in the URL's fragment | Accepted | A random token stored hashed, in the path | Nothing in the database, Redis or the outbox can rebuild a link, the worker needs only an id, and a fragment never reaches a server log |
| 096 | Local email uses Mailpit's HTTP send API through `EmailSender` | Accepted | Adding nodemailer, or Resend now | No new dependency. Resend replaces it at the release gate, behind the same class |
| 097 | Owners can't be changed or removed yet | Accepted | A last-owner check | With no route that touches an owner, an organisation can't lose its last one, even in a race. Transferring ownership comes later as its own flow |
| 098 | Duplicating an event lives in `catalog`, copies everything live in one transaction, and copies image files | Accepted | Sharing image rows, or copying tickets only | `catalog` already sits above `events`, `inventory` and `media`. An image belongs to one event and its address comes from its id, so sharing would need a schema change. Files are copied first so nothing can point at a missing one |
| 099 | Any status can be duplicated, and a copy asks only for a name and a start | Accepted | Only published events, or asking for every date | Last year's archived event is the usual starting point. Moving every date by one gap keeps early-bird windows in step with the event |
| 100 | The audit log is written in the action's own transaction, not through the outbox | Accepted | An outbox consumer | An action can't succeed unrecorded, and the log can't claim something that was rolled back. A log that could miss entries isn't evidence |
| 101 | Triggers enforce append-only | Accepted | Only revoking grants, as doc 06 first said | Grants need a separate runtime role, which doesn't exist locally. A trigger holds for every role today, and both can apply after the release gate |
| 102 | Entries copy the actor's name and email, and have no foreign keys | Accepted | Joining to the user | History must stay true after someone is renamed or leaves. It does mean personal data stays in the log, so doc 16 asks how long to keep it |
| 103 | Discounts apply per ticket, and a fixed amount comes off each ticket | Accepted | A fixed amount off the order, spread across lines | Fees are per ticket, so each ticket stays a whole amount, with no shares of pennies to allocate or refund |
| 104 | One use is one order, and uses are reserved like holds | Accepted | Counting tickets, or counting only at payment | Counting at payment would let a limit of one be promised to many buyers at once |
| 105 | A used code's name and discount are locked, and it can only be paused | Accepted | Free editing | Reports must be able to say what a code gave away |
| 106 | Door staff can't read promo codes | Accepted | Decision 055's read access for all members | A code is worth money, and the door has no use for one |
| 107 | Fee mode can change at any time on an editable event, and only affects future sales | Accepted | Locking it after the first sale | It's the same kind of change as editing a price. Orders keep what they were charged, and the change is audited |
| 108 | VAT is one organisation-level number and rate, with no number meaning not registered | Accepted | A rate per event or per ticket | Doc 03 asks for one setting per organisation. A database check stops a rate existing without a number. Per-ticket rates can follow if the accountant says mixed rates are needed |
| 109 | VAT rates are a fixed list of 20%, 5% and 0%, and VAT numbers are checked for format only | Accepted | A typed rate, or asking HMRC | A typo in a typed rate would misreport tax. HMRC's checker is an outside service, so it waits until this is reviewed by an accountant |
| 110 | Owners and admins change VAT, finance can only read it, and other roles can't see it | Accepted | Letting finance change it | Doc 03 gives finance orders, refunds and reports. A wrong rate changes what's reported as owed, so it stays with the people who run the organisation |
| 111 | A scheduled event stays a draft with `publish_at` set, and "Scheduled" is derived | Accepted | A new `SCHEDULED` status | Same reasoning as decision 065. Nothing else about a draft changes, so the state machine doesn't grow |
| 112 | Scheduling must pass the same checks as publishing now, and they're checked again at the time | Accepted | Checking only at the time | An organiser finds out straight away. The second check stops an event going live after something has come undone |
| 113 | A scheduled publish that isn't ready stays a draft, drops its time and alerts the organiser | Accepted | Retrying every minute until ready | An on-sale at a surprising moment is worse than a late one. The organiser picks the new time |
| 114 | Scheduled work is audited as a system actor, `TicketPulse` with `Automatic` in place of an email | Accepted | Crediting whoever scheduled it | They didn't do it at that moment, and they may have left. Their scheduling has its own entry |
| 115 | Preview lives in the dashboard behind sign-in, with no shareable link | Accepted | A signed public preview link | Nothing needs one yet, and a public link to an unpublished event is a new thing to secure. It can follow if organisers ask |
| 116 | The buyer's page is `EventPage` in `packages/ui`, fed text that's already worked out | Accepted | Building it twice | The storefront will render the same component, so a preview can't drift from the real page |
| 117 | Public event routes live in `catalog`, and run as the tenant the slug belongs to | Accepted | Starting the `discovery` module now | They need tickets, options and prices, which `catalog` owns. `discovery` arrives with listing and search |
| 118 | Event details are cached for a minute, with no revalidation endpoint yet | Accepted | Doc 05's internal revalidation call on every edit | That needs a shared secret and an event for every edit. Live availability is never cached, so sales state is always current. Add it if a minute proves too slow |
| 119 | Buyers see an all-in price that includes the cheapest required option still in stock | Accepted | The ticket's own price | Settles the risk in doc 16: a headline must be a price someone can really pay |
| 120 | Public responses never say how many tickets are left | Accepted | Showing stock, or "only 5 left" | Organisers' sales figures aren't public. Any scarcity message should be the organiser's choice |
| 121 | Cancelled events keep their public page, and drafts and archived events answer as missing | Accepted | Removing cancelled pages | Ticket holders follow the link to find out what happened |
| 122 | Only an owner can connect Stripe, while admins and finance can read the status | Accepted | Letting admins connect | Doc 03 keeps payouts with the owner, and Stripe collects the legal identity of whoever completes it |
| 123 | Publishing needs active payouts only if a non-archived ticket can take money. Both card payments and payouts must be active | Accepted | Requiring Stripe for every event | A free community event has nothing to pay out. A paused paid ticket counts, because resuming it has no second check |
| 124 | `payments` owns a `payment_account` table of Stripe's last reported state, and publishing reads that, not Stripe | Accepted | Columns on `organization`. Calling Stripe at publish time | Keeps payments data in its module, and a Stripe outage can't stop an organiser publishing |
| 125 | Webhooks are stored with an outbox entry in one transaction, and the worker fetches the account each time | Accepted | A direct BullMQ job. Trusting the event | A Redis failure after storing would otherwise lose the event, because the retry looks like a replay. Thin events carry no state anyway |
| 126 | Returning from Stripe asks the API to refresh, as well as webhooks | Accepted | Webhooks alone | The return can beat the webhook, and local work runs without `stripe listen` |
| 127 | A secret key must be a test key outside production, and missing keys leave the app running | Accepted | Requiring keys at boot | Staging can't charge real cards by mistake, and everyone can run the app without a Stripe account |

## Notes on licensing

Choose this before the repository goes public, because changing it later is awkward.

| Option | Effect |
|---|---|
| AGPL-3.0 | Open source. Competitors who host it must publish changes |
| Source-available | Visible for review, and commercial reuse restricted. Not open source |
| All rights reserved | Visible, but nobody may reuse it |

**Also:** do not copy code from Hi.Events or pretix. Both are AGPL with additional terms. Study their behaviour, and write your own implementation.
