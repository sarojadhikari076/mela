# 20. Known Problems and Open Requests

Everything known to be broken, unfinished or deliberately left out, and what has to happen outside
the code, one line an item. Doc 14 has the why, by the decision number cited.

`docs/STATUS.md` holds only what blocks the work in hand; this file is the whole register, and no
session loads it automatically. A fixed item leaves this file, and a rule it taught goes in the doc
that owns it: traps for tests and local work are in doc 11's "Traps".

## Before the first real sale

What the 18 November audit asks of the owner. None of these is code; each is a setting or an account.

- **Move the API, worker and Redis next to the database.** Railway runs them in `iad` (Virginia) while Neon is in London, and a cold dashboard sign-in measured 2.56 s; Amsterdam for Railway and `lhr1` for the Vercel functions puts it all within about 10 ms, or Singapore for all three as the Nepal-first choice, after a latency test from Kathmandu.
- **External uptime checks** on the storefront, the dashboard's sign-in and `/health/ready`, with a keyword check on the worker, paging the owner. Nothing alerts anyone today when the worker dies, which freezes held capacity and ticket email.
- **A custom domain for the R2 public bucket** (`cdn.melatickets.com`, with long cache rules) in place of the rate-limited `r2.dev` URL, then `STORAGE_PUBLIC_URL` on the API, worker and storefront.
- **Vercel Pro and a paid Railway plan.** The Vercel team is on Hobby, which Vercel doesn't allow for commercial use, and Railway's workspace is on the entry tier, not the one doc 10 budgets; an API stopped for an unpaid allowance looks like an outage. Keep `DEMO_MODE=on` on the storefront until the demo data goes (decision 781).
- **Sentry source maps** (`SENTRY_AUTH_TOKEN` at build). The API's build is CI's now (decision 1145), so its token would be a CI secret that a fork's pull request builds without.
- **Delete the fixed `RELEASE` variable from `api` and `worker` on Railway** once the first release that deploys CI's image is out. It is a stale `4129fa51` that hides the commit the image now carries (decision 1145), so `/health/ready` and Sentry name the wrong version; deleting it starts a deployment of the same image, and `/health/ready` then names the real commit.
- **One Neon restore drill**, timed, written into `runbooks/database-restore.md`.
- **`EDGE_PROXY_SECRET` on the API and all three Vercel projects** (decision 589), or every buyer shares one rate limit; then prove it (see Unproven).

- **Production's database has been down since 25 Nov, 09:11 UTC: Neon's free plan ran out of compute.** The project (`Mela`, free plan) was active 397 hours in the period that began 8 Nov, about 110 compute-hours, past the free allowance, so Neon stopped the compute and archived the `production` branch; `/health/ready` reports the database down, and the 30 Nov release failed at its migration (`P1001`). The allowance resets on 1 Dec, 00:00 UTC. The API and worker keep the database awake around the clock, so on the free plan it runs out about two-thirds of the way through every month: a paid Neon plan (or a compute that can sleep) is needed before any customer depends on it.
- **Railway's trial ends around 9 Dec** (its dashboard on 30 Nov: "9 days or $3.80"). The API, worker and Redis stop with it unless the workspace moves to a paid plan.

## From the 23 November platform audit

Sixteen area reviews, held in full in `private/docs/audit-2026-11-23/` on the owner's Mac (its
`00-summary.md` is the ranked plan). None was critical and none found a cross-tenant read. The
high ones still open, by the report's ID; decisions 1055 on fixed what it marks fixed.

- **Auth and privacy.** Order tokens have no version, so a link handed out can't be cut off
  (left by decision 1059).
- **Database.** `order_item`'s and `function_event`'s ticket-type keys are `NOT VALID` until the
  4 Dec wipe, then a migration validates them; tickets' and answers' keys to their item, and
  `checkout_item`'s to its ticket type, are still single-column (decision 1061).
- **Ticket keys.** Retiring a ticket key needs its live tickets reissued under another, and there
  is no bulk reissue command (decision 1060, `runbooks/leaked-secret.md`).
- **Money.** A late wallet payment that can't become an order leaves no lasting owed-back record
  (MONEY-01, before eSewa goes live). A refund's key still returns the first refund on the
  server whatever a new selection says, and a guest import's key is per file, not per choice of
  ticket (decision 1057 fixed payments, sales and payouts).
- **Left by the apps' pass (decision 1063).** Mela Business chooses no add-ons when it refunds,
  though the rule it now shares with the dashboard takes them; its booking cancel shows no figures
  before it's done, where the dashboard's now does; 10 of its sheets have no top-level waiting
  guard to put `SheetWaiting` in; uploads still have no timeout (PKG-05); the refund API answers a
  known key with the first refund whatever the selection (decision 1057).
- **Consistency.** Mela Business was ported from the dashboard by copying (913 strings, form rules
  and copy that already diverge: PKG-01/02, DA-01/02); 62 of 89 dashboard pages still bypass the
  templates (DF-01), though every title is now `PageTitle` or `ScreenTitle` (decision 1064); the
  Expo apps and `packages/native` have no coverage floors and no screen-state specs (X-02; the
  offline door's and the buyer's rules do, decision 1068).
- **The audit's architecture items still open** (F3, after decision 1071). Venue money has no
  currency column of its own: a venue's currency can't change while a booking stands (decision
  1066), and a booking keeps its own (decision 1079), but the price card's amounts carry none, so a venue that changes currency must re-price its card by hand (CORE-04's rest; a paid order has one writer, decision 1077); quotes and family pages prove a phone two ways, and each one-time code has its own store
  (PAL-04, CAT-14; the compares are one, decision 1067); the catalog's repositories still open their own transactions (CAT-15; venues' did, decision 1071);
  `bookings` is four modules in one (PAL-06); money due reads only what still owes (decision 1078); old phone builds break on a new enum
  value in a response (PKG-07; problem codes are one registry, decision 1067).
- **The audit's flows still open** (F4, after decision 1070). The heavy dashboard pages don't
  stream their parts (DF-07); every editor on both apps now asks before changes are lost
  (decisions 1069, 1070).
- **Left by the design-system pass (decision 1064).** The audit's web parts not yet built:
  `SectionTitle` for the storefront, `Figure`, `KpiGroup` (a phone's two columns), `BulkBar` for
  Orders, Audience and Issues, `SettingRow`, one `CheckoutState`, and one `SheetPanel` on HeroUI's
  `Drawer`; a lint for off-scale web spacing. On the phones: the spacing ban (`2.5`, `[Npx]`
  margins) and a test that `type.css` matches doc 04. A storefront 404 still logs React's
  development note about the site's JSON-LD `script` tag, which is data and never meant to run.
  Mela's `+not-found` is reached only from inside the app: its `+native-intent` sends any link
  it can't read to Discover.

## Open problems

### Payments and money

- **No paid checkout in development or on the demo gets past "Your details".** The seed connects Riverside Events to `acct_seeded_riverside` (`apps/api/src/seed/shared.ts`), which isn't a Stripe account, so the buyer gets 409 `PAYMENTS_UNAVAILABLE` and nothing after it (the Pay button in place, Stripe Elements, wallets, the confirming screen, the confirmation burst) has been seen until the owner's test-mode Connect account replaces it (Outside the code); `pnpm prove:payment-plan <acct_id>` already takes a real id.
- **The seeded stand-in account logs a warning every hour** once a Stripe key is set, because the payout refresh can't find it. It changes nothing.
- **eSewa's "not found" is read as "can never be paid".** A signed form that a second tab replaced before eSewa registered it is forgotten, so if the buyer then pays it nothing ever looks (no order, refund or alert); keep every reference handed out per checkout, and treat `NOT_FOUND` as final only after eSewa's session lifetime.
- **A refund still waiting to be sent is held at the buyer's whole amount** (decision 622), over-holding Mela's fee share for the days it waits.
- **Door fees paid to Mela directly are credited as every unsettled fee**, including ones a payout already netted; the ledger nets out, but staff can't enter what was actually received.
- **A promo change that loses to a payment in another tab gives back only the new code's use** (decision 419), so the old code's count can pass `max_uses` by one. Rare, and the order is right.
- **Promo redemptions made before the keyed hash aren't recognised** (decision 567), so such a buyer can use a per-customer code once more.

### Storefront, dashboard and door

- **Two dashboard browser tests passed only on their retry** in the gate for `ec9f1de1` (25 Nov, the Mac also running `pnpm dev`): `options.spec.ts:94` (the option editor's rules, before saving) and `tickets.spec.ts:222` (cards moving with the arrow keys). Neither touches functions; both took about 17 seconds on the failed try. If they fail again, read their traces for a slow first render.
- **Integration tests' phone numbers could meet across files** (fixed 25 Nov): each file drew its numbers from one of 900 ranges, so two of the dozen files sharing a run's database met about one run in ten, and `lookups-by-phone.test.ts` found another file's orders in the one-connection gate. Now one of 100,000 ranges; if a phone test finds orders it didn't make, suspect this first.
- **The palace's calendar offers Hold on today's shifts that have already begun** in Nepal; the API refuses them with "That date has already passed". The palace demo's browser test now moves on to the next slot (it timed out when run in the Nepal afternoon, 25 Nov); the screen should stop offering them.
- **A function's details, ceremonies, vendors and people change on the storefront only** (decisions 1107, 1108, 1114, 1115, 1117): `/functions` starts, lists, changes and cancels a family's function with its ceremonies; Mela starts one, lists them, keeps its plan (adding, changing, removing and ticking tasks) and shows its ceremonies and money, but its page says the rest is the website's until K1.7's hub. Mela starts a function with the first number on the phone as its host; a phone with several numbers can't choose another yet. Mela's tab is called समारोह in Nepali where doc 24 and the storefront say कार्यक्रम; the owner should choose one. The storefront has no page that tells families about functions yet, only the footer's "Plan a function". The family pack's move onto functions (K1.3), passes at home (K1.4), the plan's daily reminder push (with K1.7), the claim text to a hand-added vendor (with K2) and the hub (K1.7) are still to come; until K1.3 a palace booking's family page and a function are separate things. A bratabandha or pasni shows no saait days until staff enter those lists in the console.
- **A palace booking's function is a mirror, one way** (decision 1112): it shows in the family's `/functions` with the venue's day while the booking is the family's (1118), and the family page asks its members who a number is (1118), but its people are the family page's delegates and change only there (decision 1113), its guests, gifts and page from abroad are the function's rows (decisions 1119 and 1120) and its passes are the venue's, as a home function's are Mela's functions organisation's (1121), the family page's routes are the family page's until K1.7's hub, and its day and place are the venue's. K1.7 settles which side owns what.
- **A co-host is told nothing by Mela** (decision 1109): the host sends the link themselves; a co-host added by mistake to a stranger's number sees nothing until that stranger proves it, and the host can remove them.
- **Nepal's places are a public list's, checked against MoFAGA's counts, not its names** (decision 1107): six districts, two local levels and the provinces were corrected by hand; other spellings are the list's own, in both languages. The owner should read the Valley's 18 local levels at least before the marketplace opens there.
- **The vendor waitlist (decision 1104) is web only and silent.** Mela Business's console has no list yet (the dashboard's `/platform/vendors` has it); nothing is sent to a vendor who joins, nor to staff when one does, so staff check the list; a vendor changes or leaves it only by sending the form again or through My data; how long rows are kept waits on the solicitor (doc 09).
- **`pnpm dev`'s storefront kept serving its old messages after a new namespace was added** to `messages/*.json` (24 Nov, for `/vendors`): the page answered 500 with `MISSING_MESSAGE` until checked on a fresh build. Restart the storefront after adding a namespace, and check a new page on `pnpm test:e2e`'s build if the shared dev server can't be restarted.
- **A shared search field focused before its panel settles opens no suggestions** until it is typed in again or opened with the arrow key: React Aria never heard of the focus, as when an event Settings tab renders again under the field (the venue and artist fields, `search-or-create.tsx`). `discovery-dashboard.spec.ts` types again; a person pausing on the tab never meets it.
- **Some refusals on the Nepali storefront are in English.** The ticket picker, the My data steps and an order's actions show the API's own words instead of `useProblemText`, and `basket.ts` builds "Choose {option} for {ticket}." in English.
- **The storefront's headings load Archivo's width axis** (decision 423), so the preloaded file is 90 KB; its effect on the event page's LCP is unmeasured (`pnpm lighthouse` or the deployed page will say).
- **The dashboard's event ticket table on a phone is unchecked by eye.** It uses the card layout (`data-cards`, `apps/dashboard/src/components/events/event-tickets-table.tsx`), where its category rows, one cell across the row, have no slot and land as a plain muted line; nothing automated looks at it.
- **On `next dev` the live indicator can sit on "Connecting"** after a full page load, though the stream opens and answers. Not seen on a production build.
- **A different person signing in on a door phone loses the last person's unsent scans** (decision 626), so those tickets could be used again at another gate; warn before the wipe, or send them first under the first person's session.
- **A first door sync that fails halfway starts again from page one** (decision 568). The phone keeps the manifest it had; resuming would need the pages kept between syncs.
- **The storefront's account icon can be a page behind** (decision 1046): it reads the sign-in hint on each page, so a session revoked elsewhere, such as from Security on the dashboard, still shows Your account until the account page finds it signed out and sends the buyer to sign in. The hint opens nothing.
- **The storefront's `next dev` sometimes stops picking up edited files** while new routes still compile, so a changed message or component goes on being served old. Touching `apps/web/next.config.ts` restarts that one server without stopping `pnpm dev`. Seen on 23 Nov with Metro and two sessions' watchers running; not seen on a build.
- **Adding an email to an account says the code is "6-digit"**, as signing in does, though Find my tickets' emailed code has letters too (decision 1033 reuses it). The slots take letters; only the sentence is off.

### Messaging

- **A draft event can email its guests.** Adding guests, uploads and `guestEmailsPerDay` are limited, but nothing decides whether an event nobody can buy from should send tickets at all.

### Auth, privacy and security

- **Cloudflare Turnstile is built and switched off** (decision 331, proven only with Cloudflare's always-passes test key). Until `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set, nothing proves a buyer is a person beyond three open checkouts per device, ten per address (decision 308) and 20 requests a minute, so a script with rotating addresses can still hoard capacity.
- **OAuth tokens written before decision 418 are stored in the clear** in laptops' databases (the deployed one has none since decision 612); nulling `access_token`, `refresh_token` and `id_token` once is safe. No suite completes a real Google callback, so sign in with Google once on the deployment.
- **A buyer whose address staff corrected reaches that order by the old one**, because privacy rights follow `order.given_email` (decision 806); support answers such a request by hand.
- **The staff view's record of pages read stops at 200 paths**, and the platform log keeps its first 2,000 characters (about 25 paths); a row per page would lift it (decision 807).
- **A checkout started with someone else's address makes it known** to Find my tickets and My data until the checkout is cleared after 30 days; with five codes an hour and twenty a day per address (decision 803), it is a nuisance, not a flood.
- **People named as attendees can't download or erase their data**: attendee emails and names on issued tickets and order items are no privacy key.
- **Google and Apple sign in only on the dashboard** (decision 1123, ADR 0015). The storefront's `/sign-in`, Mela, Mela Business and the door sign in by a code by email or text. Better Auth's callback is the API's one origin, the dashboard's (decision 389), so Google on the storefront would set the dashboard's cookie rather than the storefront's `mela-shop` one and needs a callback per origin; the apps' native Google and Apple sheets need their modules and keys (M0, doc 23), and Apple has never run anywhere (below).
- **The sagun book, the gift table and the host's page from abroad are still the storefront's family pages** (A6): `/me`'s Booking tab links to them, and they still ask for the family's code, though the storefront's session now reaches the family's routes (ADR 0015), so A6 can drop it.
- **A contact's history has no sagun yet** (decision 1126): gifts are written by name at the gift table and sealed, linked to no household, so what a household gave and was given joins its contact's page with A6's sagun book. Contacts come in from a phone's address book in Mela only (a browser has no address book), and two can't be merged yet.
- **`/me`'s functions list filters by state and name only** (decision 1125): no kind or date filter yet; a family has a handful.
- **The API still takes a family proof** (decisions 1124, 1127): Mela no longer sends one, but builds already on phones (the owner's iPhone and Redmi builds of 24 Nov) do, so `x-family-token` and `/v1/account/family-sessions` stay until K1.8 raises Mela's minimum version; the storefront's sagun book, gift table and page from abroad still use them until A6.
- **Mela opens no function without an account** (decision 1127): a family with no account signs in by a code to its mobile first, where an older build took the family code alone. A gift written on an older build under a number, and not yet sent, now counts as another writer's: the table offers only to delete it from the phone.
- **Starting a function in Mela with no mobile on the account was not walked on the simulator** (decision 1127): it sends the account's own contact code to prove one, as `/me`'s start does, and goes on to the form.
- **An account made by a texted code has no address**: it holds a stand-in, `<digits>@phone.invalid`, which no mail reaches, so it signs in by a code to its mobile and its invitations reach it in the app, never by email. Adding a real address, or Google or Apple, to such an account is not built yet; Security says so rather than offering them (decision 1123).
- **Production's demo staff now sign in by a code to their `@melatickets.com` addresses** (ADR 0015): the migration deleted every password, `DEMO_PASSWORD` included, so those inboxes must receive mail (or the staff be given real addresses) before the next release, or nobody can sign in to the demo.
- **Invitations are texted only on a palace's plan** (ADR 0015, decision 738): a household with only a mobile and no Mela account, at a function no palace booked, is sent nothing and counts as unreachable; the family shares its link from the phone. Mela's own functions organisation has no SMS plan until the owner pays for one.
- **Send invitations trusts a palace's texts and an old proof** (decision 1133): at a palace's function any mobile counts as reachable without checking the venue's SMS switch or its limits, so a household the worker then can't text stays unsent; and an account that proved a mobile or address over a year ago is pushed the invitation (and the household marked sent by app) though its Invitations, which keep decision 1059's one-year window, don't list it. Pressing Send again for a household queued but left unsent re-queues nothing within the outbox's retention, yet reports it as queued.
- **A function's public invitation can't be turned off** (decision 1132): its code is made once and opens the function's name, kind, day and place until the function is done or cancelled; a new code for a link shared too widely is not built.
- **`/me` is filled in the browser** (ADR 0015): each page shows a skeleton until the storefront's session is read, so its pages are `instant = false`, and a signed-out visit goes to `/sign-in` and back.
- **The door app's origin may make signed-in calls to every API route**, not only check-in and the box office. That only widens what an XSS there would reach, and none is known; decision 733 closed the storefront's half.

### Code structure

- **`catalog` opens transactions in repositories** (17 sites, with `events`, `media`, `checkout` and `privacy`), and two of its repositories inject another module's service. Doc 11 says a use case owns the transaction, as in `orders`, `refunds` and `promotions`; it is why a ticket price change can't be audited in its own transaction.
- **Prisma sends a transaction's queries at once, which `pg` 9 will refuse.** `pg` 8.23 warns from inside Prisma 7.10's interpreter during a transaction (our own reads run one after another since decision 739); check Prisma's support before upgrading `pg` past 8.
- **Written out more than once:** an event's when and where for an email (three places), and nine scheduler processors of one shape.
- **Size warnings left:** the seed's `seedCatalog`, `seedOptions`, `seedGuests`, `seedIssues` and `seedOrders`, `parseCsv`, and one long `describe` in `basket.spec.ts`; and fifteen files over 300 lines counted raw (fourteen API services and repositories and `apps/door/src/lib/use-door-event.ts`), which pass `max-lines` but want splitting along their seams (decision 422).

### Performance

- **The event page's LCP misses doc 11's 2.0 s budget**: 3.87 s in the stored trace and 4.72 s over three runs (6 November, Lighthouse mobile). The cause is request contention around a 5.2 KB cover image (40 requests, 637 KB, 112 KB of woff2), not script weight; doc 11 has the trace, and the levers are request count, font bytes and when the image is discovered. Since decision 880 the cover is a banner up to 1088px wide, so a laptop fetches a larger file than the 680px one measured; Lighthouse hasn't been run on it since.
- **The storefront's shared JavaScript is 293.2 KB gzip, and no page can change it** (React DOM, Next's App Router runtime, React Aria and `Intl` formatting); the event page's own share is 18.1 KB. Getting under it means changing decision 003 (the App Router) or 041 (React Aria); doc 11 holds the budgets (decision 338).
- **`/find-tickets` ships Zod's whole runtime** (35.7 KB gzip) to check one email and one code. `zod/mini` keeps doc 00's rule 8 for far fewer bytes, but changes how every schema in `packages/contracts` is written, so it needs a decision.
- **three.js is 129.8 KB gzip, in a chunk of its own**, in no initial payload, but the storefront home page downloads it because the hero field is on screen at load. A hand-written WebGL2 path would remove it, at the cost of a renderer to maintain (decisions 316 and 318).
- **Each dashboard render costs a few API calls** (decision 286 took one journey from 106 to 58): readiness reloads every ticket's stock on each event page, and the overview and ticket board ask for categories, tickets and pools separately.
- **The hot paths still have room** (decision 420; `query-budgets.test.ts` holds them): a public page reads the event twice, Prisma loads each `include` as its own statement, each offline admission is its own transaction by design, and the guest import takes stock a row at a time.
- **Some lists still skip by page number**: promo codes, guests, issues, events, team members and the audience read and discard every row before the page (orders, attendees, the audit log and the console's lists seek by cursor, decision 569). Past 10,000 matches their total reads "10,000+".
- **Search's venue and artist arms seq-scan their tables** (decision 524): 61 to 126 ms a search at 2,000 venues and 5,000 artists, harmless at today's tens of rows. Raise the operator function's cost (check it on Neon), or add an exact-word arm on a `tsvector` of names.
- **The card price job prices 200 events a minute** (decision 523), so past about 200 listed events a price can lag a few minutes; raise `PRICING_BATCH` or price on catalog changes too.
- **Twelve tables carry a lone `@@index([organizationId])`** the planner is unlikely to use; settle it with `pg_stat_user_indexes` on a database that has seen real traffic.
- **Holds and checkout completion allow a 30-second transaction against a pool of 20**, which turns overload into half-minute waits rather than fast refusals. Measure under k6 on the host first, and collapse `HoldsService.place` to one statement at the same time.

### Tests and tooling

- **Two tests failed once on CI's runner** (30 Nov, `76a6bcbb`, a commit that changed neither; both passed on `12f80833` before it and `c62b712a` after). `apps/web`'s `account-data.spec.tsx`, "sends the code as the question opens, and deletes once it is typed", timed out clicking *Delete my account*, which stays disabled until the slots hold a valid code, so the typed code likely never landed. `apps/api`'s `function-follows-booking.test.ts`, "gives no pass to a household that said none are coming", got 422 from `/v1/family/sessions` in `family-desk.ts`'s `prove`: the code it read from the fake SMS was refused, as if a second code for the same number had replaced it. Both need reproducing under load before a fix; a retry would only hide them. The storefront's half has more evidence: the same day `pnpm check` on the Mac failed nine of its component tests across seven files the same way (the 15 s test timeout spent waiting for a click or a fill, files taking 23 to 77 s), then one at Turbo concurrency 4, and `@mela/web`'s suite passed alone both times. So its Chromium tests run out of time when several files' tabs share a busy machine, and the fix belongs in `apps/web/vitest.config.ts` (fewer files at once, or a budget fitted to the machine), not in each spec.
- **`switch-account.spec.ts`'s "signing out of one account keeps the other" races** (17 November: twice under load, once alone against `pnpm dev`): the menu opens while sign-out's switch is still refreshing the page. Waiting for that refresh before `expectSignedInAs` should end it; not changed yet.
- **Door specs fail now and then under load, and two failures are unread:** "with no signal it checks tickets itself" and "signing out with unsent scans" (waiting on its offline list, decision 678's gate) each failed once, and "a scan lets someone in once" with an offline scan failed in one of five runs on stream A's branch.
- **Organisation Settings rendered Error 500 twice under the full suite** (`shell.spec.ts`, slice 9b), with every API call a 200 and the server logging `undefined`; probably decision 675's loop. If it fails again, open its trace in `test-results/` before rerunning.
- **`platform-policy.spec.ts` once failed both tests on Error 500** (13 November), likely a live refresh mid-test; if it comes back, read the trace's last `_rsc` response for the digest.
- **Seen once, passing since:** `options.spec.ts`'s "the editor explains the rules before anything is saved" and `lookups-by-phone.test.ts`'s "keeps no code it could not text" (both 13 November). Load, until one fails twice.
- **`buyer-accessibility.spec.ts`'s dark "Find My Tickets and a missing page" failed once under the full suite** (21 November, the gate for 994-1002) on React's error #419 in the browser, and passed alone and 24 times repeated. Likely cause, unproven: the event page has `loading.tsx`, so a missing event's `notFound()` runs inside a streamed Suspense boundary, and when the API answers slowly under load React finishes that boundary in the browser and logs #419. If it comes back, read the trace's response status for `/e/nothing-here-at-all` (a 200 there would also tell search engines the page exists). It came back once on 25 November, in the gate for `c512b021`, and passed on its retry.
- **The Lighthouse budget for the event page's LCP is a warning only**, so it can't fail however far it slips.
- **If CI comes back:** upload `scripts/e2e.sh`'s log folder with a failed shard's traces, since a 500 in a browser job is otherwise a guess; and bump the SHA-pinned Actions by hand, since nothing proposes updates (decision 570).

### Dependencies

- **`effect` 3.20.0 has a high-severity ReDoS advisory** (GHSA-7589-6fvf-x4pw), pinned by `@prisma/config` 7.10.1, Prisma 7's newest; only the Prisma CLI loads it, to read our own `prisma.config.ts`. The exception is in `pnpm-workspace.yaml` (decision 913); remove it when a stable Prisma ships `effect` 3.22.1 or later.
- **Six advisories stay in `pnpm-workspace.yaml`'s `auditConfig`, and open on GitHub as Dependabot alerts** (decision 1146): three high `js-yaml` ones through `@hey-api/openapi-ts`, a build-time tool whose newest release still pins 4.2.0; `effect`, above; and moderate `glob` and `minimatch` ones in build and test tools: `glob` 10 (testcontainers' archiver, Jest's coverage plugin) and `minimatch` 10 have no fixed release in their majors, while Jest's `glob` 13 is on the fixed 13.0.7. None reaches the API image. Check again when those parents release, and dismiss the GitHub alerts with that reason or leave them open as the reminder.
- **ESLint is held at 9** (decision 034, doc 16), and **`@lhci/cli` at 0.15.1**, because 0.16.0's `proxy-agent` fails `strictPeerDependencies` (decision 326).
- **The API image is about 1 GB, about 300 MB of it Next.js**, which the API never loads: `better-auth` and `@sentry/nextjs` declare `next` as an optional peer and `autoInstallPeers` installs it, and the levers are what doc 00's rule 9 forbids. The Prisma CLI, Studio and `pglite` (~140 MB) are deliberate, for `prisma migrate deploy`; revisit with a migrations image if deploys get slow.

### Deployment

- **`api.melatickets.com` serves the API since 24 Nov (decision 1076)**, with its own certificate: Railway had been waiting on a `TXT` ownership record (`_railway-verify.api`) that only its API's domain `status` named; once it was in Cloudflare, `customDomainIssueCertificate` issued the certificate in seconds. The three web apps proxy `/v1` to it too since the same day (`API_URL` on each Vercel project, the owner's go-ahead); Sign in with Apple and the wallet buttons on it are still to do.
- **The iOS projects on the Mac are the personal-team ones** (decision 1074), rebuilt for the owner's iPhone (24 Nov): `.personal` bundle ids, no push or Apple Pay entitlements; Mela Business's is now a Debug development build for the phone (decision 1082), Mela's the Release build from the UI pass at `d23a7cb7` against `https://api.melatickets.com`. Before the next simulator build, run `npx expo prebuild -p ios` without `APPLE_PERSONAL_TEAM` and `pod install` (with `LANG=en_US.UTF-8`, or CocoaPods fails on encoding) in each app, and expect the Release-flavour markers' fix above if the Debug build won't link. The iPhone's installs stop opening seven days after they were built, on 1 December; reinstall with the same steps (doc 23).
- **The phone builds of 24 Nov's morning share links to this Mac** (decision 1084): the iPhone's Release build of Mela (until 1 Dec) and the APKs in `private/builds/2026-11-24/` set only the API's address, so an event's shared link, its page and an invitation's account page point at `localhost`. Those two APKs also close at launch (decision 1085). The Android APKs in `private/builds/2026-11-24-android-1083/` replace them, and the iPhone's Release builds of the evening (`74bba353`) replaced Mela there.
- **Mela's Android release build needs one hand step** (decisions 1076, 1085): `-x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease` on `assembleRelease`, as Stripe's `lintVital` asks for a private Google artifact. R8's settings and rules now come from `expo-build-properties` in the shared config, so a prebuild keeps them. Before the first store build, move the lint skip into the build too, so EAS builds it. Release APKs are signed with the debug key (decision 1074), so Play will need an upload key then as well. **Open a release APK after building it:** both apps' first ones closed at launch and nobody saw.
- **A frontend that needs a new API field still breaks if released on its own.** `pnpm release` puts the API first (decision 614, after the 12 November outage), but `pnpm release web` alone can still do it, so a field a frontend adds stays optional until the API that sends it is live.
- **The storefront's build check catches an absent URL, not a stale one** (decision 389), and doesn't look at the optional `LEGAL_*` values (decision 390); the rendered page is the proof after a release.
- **Railway variable traps:** a name pasted with a leading space reads as absent and looks identical in the list; a Stripe signing secret is shown only when its endpoint is created; and `railway variable delete` has no `--skip-deploys`, so it redeploys that service.

- **The event page ships 60.8 KB of its own JavaScript against a 25 KB budget** (measured 29 Nov, decision 1141). 31.4 KB is Zod, which the page loads on the client; the rest is the share row, the organiser's avatar and the API client, added while CI and its budgets were off (13 to 29 Nov). CI's gate holds it at 62 KB so it can't grow further; taking Zod off the page's client code is the fix.

- **A hall-hold race once ended with its loser refused some other way** (CI, 29 Nov, `bookings.test.ts`, "two people holding one hall and shift at the same moment"): exactly one hold won and one block was written, so the guarantee held, but the loser's answer was neither `SLOT_TAKEN` nor `DATABASE_BUSY`. It passed on the runs either side and in the local gate. `raceOutcome` now writes any such answer to the run's log; the next one says what it was, and a deadlock between the two holds is the first suspect.

- **A confirmation opened in the seconds after publishing can close by itself** (seen on CI, 29 Nov, `event-lifecycle.spec.ts`): "Move back to draft?" opened and came to rest, then vanished before its button was pressed, which fits the refresh that publishing starts landing and remounting the event's menu. The spec now reloads after publishing; whether an organiser can meet it by hand is not yet checked.

## Unproven

- **Payments beyond a plain card on real Stripe**: 3-D Secure, declined cards and the wallet buttons, which need HTTPS and a device with a wallet. The declined 3-D Secure return (decision 371) can only be tried by appending `?redirect_status=failed` by hand, and the payment step's heading focus has never run in a browser test.
- **Email clients other than Gmail.** Mail from `tickets@mail.melatickets.com` reached a Gmail inbox and rendered, and the owner read the old frame's ticket email in Gmail on an iPhone. The open frame (decision 1086) was checked by the owner in Gmail on an iPhone once released (24 Nov), and in Chromium light, dark and inverted; not yet in Apple Mail, Outlook's apps or classic Outlook, which draws its corners square and may add space around headings.
- **The platform's notices to organisers** on suspending an organisation, taking an event down, disabling an account and resetting 2FA (decision 330) have never been seen arriving; suspend something in the console and read the mail.
- **Apple sign-in has never run.** It needs HTTPS on a registered domain and the Apple Developer Program, and its client secret, made at boot, lasts 180 days, so the API must restart within that (doc 16).
- **A release that deploys CI's image has not run yet** (decision 1145). A throwaway Railway service, switched from the repository to `76a6bcbb`'s image exactly as `release.mjs` does it, pulled it by digest without credentials, built nothing, ran its own start command and reported `RELEASE=76a6bcbb…`; the first real one is the release after Neon's reset, which also runs the API's pre-deploy migrations from the image. Railway refuses a start command it can't split into arguments (a backtick did it) before pulling anything, with the reason only in the deployment's `meta.failedReason`.
- **Vercel's Node version.** The apps pin `engines.node >=24 <25` (decision 800); check on the next release that Vercel builds on Node 24, not 26.
- **The browser's address behind the `/v1` proxy** (decision 589) is proved only in `edge-address.test.ts`, with the header set by hand. With `EDGE_PROXY_SECRET` set, compare `checkout.client_address` from two networks.
- **Neon under load.** Transactions, parallel queries and advisory locks pass behind local PgBouncer in transaction mode, Neon's pooled mode; the deployment has carried demo traffic only.
- **The migration check still holds SQL to PostgreSQL 17** (`scripts/check-migrations.sh`, a vocabulary check), while the suites and Neon run 18.6; raise the floor there, with a line in doc 16.
- **The load target.** k6 proves 100 buyers for 1 ticket gives 1 sale, and a host script ran 1,000 buyers at about 195 holds a second, on a dev build on a laptop, against doc 03's 200 holds a second and 300 ms p95. A proper run is k6 on the host against a production build.
- **A paid order whose ticket job failed ten times** becomes, after about 43 minutes, a failed job the console can retry for 7 days; nothing sweeps for paid orders with no tickets, or alerts.
- **The console's two-step page** (decision 907) is proven by hand with `TWO_FACTOR_REQUIRED=on` locally and by a unit test of the rule; the browser suite runs with it off, so no spec covers it.
- **Sentry has never reported.** With `SENTRY_DSN` set, the API's two processes and the three apps report server-side only (no browser SDK, decision 301), and nothing alerts anyone until an alert rule exists.
- **R2's rules**: whether a signed `Content-Length` is enforced as SeaweedFS enforces it, and the bucket rules, including the uploads bucket's one-day expiry (doc 10).
- **The API image's `HEALTHCHECK`** against `/health/live` has never answered in a container. Railway uses its own (`/health/ready`), and the worker runs the same image with no HTTP port, so start it with the check off anywhere a host reads it.
- **Erasure's speed against a remote database** (decision 419): `erasure.test.ts` runs locally, where a write per row also fits in five seconds.
- **The door app on a real phone and camera.** Browser tests feed real QR frames through a simulated camera and use Chrome's offline switch; a phone needs HTTPS, and doc 16 has the outdoor test and the iOS question. Its service worker runs only in a production build, so reloading with no signal needs `pnpm build` and `next start`, not `pnpm dev`.
- **The door's "Not for today" screen** has no browser test; entry windows are proved by unit and integration tests (decision 320), and a seeded windowed ticket would be a time bomb or odd demo data.
- **Animation.** Nothing automated proves the hero field or the confirmation burst draws, or that the loop stops; the browser suite runs with reduced motion, so no test sees anything move; and the OS's reduced-motion setting has never been turned on against a running app (the owner's test guide has it). Scroll-driven reveals fall back inside `@supports`, and nobody has looked at that page rhythm.
- **The sign-in page on a phone**: the page colour under a long sign-up form may not reach its foot.
- **Most of the UI pass has no browser test.** Only the brand picker does (`apps/dashboard/e2e/organizations.spec.ts`); the empty states, skeletons, the sticky bar and Finance's paging don't.
- **No screen reader pass on checkout.** axe and a keyboard-only test pass; doc 04's VoiceOver pass is in the owner's test guide and Phase 8's audit.
- **Server-side field errors reach their field on one form only** (decision 557), the order drawer's buyer form. The storefront's checkout is next, and needs Nepali wording per field, since its `errorKeyFor` is keyed by Zod issue type.
- **On a slow or loaded connection the dashboard can reload itself and lose a save in flight, cause not found.** Next's router is ruled out and `e2e/slow-network.spec.ts` logs the caller of any new document without reproducing it (decision 562); still to try are `next start`'s 5-second keep-alive racing a reused connection, and three workers' real writes.

## Left by the pre-launch redesign

What the 18 and 19 November redesign (decisions 740-870) built only in part, or left out, by
area. A spec section such as §4.1 is in the owner's design audit, `private/audits-2026-11-18/`.

### Storefront

- **Event page leftovers (spec 3.4, 3.6):** the time still shows its UTC offset ('18:00 GMT+5:45') because `eventWhen` in packages/i18n is shared with emails and tickets; the `LocalTime` island ('· 11:15 pm your time') is not built. 'Tickets aren't on sale yet' has no on-sale time or add-to-calendar, and a sold-out event has no 'Sold out' line in the panel footer (rows show chips).
- **The organiser card has no Contact button**: Settings stores a support email (decision 766), but the public organiser doesn't carry it.
- **No 'Kathmandu Valley' region** (spec 2.4): `Place` has no `region`, so Lalitpur's events don't count for Kathmandu and there is no /events?where=valley.
- **/events (spec 2.3) is unchanged in this stream**: filter triggers, one SearchField, the 'Search' placeholder and the 1-up grid on a phone were not done. 404 and bad-request (2.5) don't have search or Find my tickets yet.
- **With reduced motion on, the home page's document is 1265–1583 px wide in a 375 px window** (`documentElement.scrollWidth`), probably the hero field's static frame; the page doesn't scroll sideways, but look before relying on a 'no horizontal scroll' check with reduced motion.
- **`fromPaidPrice` is empty on a release until the pricing job runs**, about a minute after the migration, so a mixed event's card reads 'Free' alone until then.
- **`apps/web/src/lib/markets.ts` keeps its own zone-to-market map**, which `packages/contracts/src/org-countries.ts` now duplicates; move the storefront onto the shared one.
- **The paid Stripe step has never been seen in a browser.** The seed's `acct_seeded_riverside` isn't a Stripe account, so a paid checkout stops at "We couldn't start the payment" (which is how decision 862's alert and Try again are tested end to end); Express Checkout's "or pay by card" (863) and the Payment Element under it are proved by types and Stripe's documented events only, until a Connect test account is attached (doc 17).
- **Khalti isn't configured locally or in the browser suite**, so the wallet radio cards (864) are seen with eSewa alone, which shows no choice; two cards are proved in `wallet-choice.spec.tsx`.
- **"Hold them again" carries only what the buyer saved** (865): details typed but not yet sent when the hold ended are lost, a proved number has to be proved again, and names for other people start empty. A tab that kept no basket (storage blocked, or a checkout from before this change) gets the old "Your hold has ended" page. The sheet has no browser test: a hold runs fifteen real minutes, so it is proved in `hold-ended.spec.tsx`.
- **Spec 4.1's compact arrangement isn't built:** the summary still opens over the form rather than as a bottom sheet, the submit isn't in a `StickyActionBar`, and the hold timer is wave 1's pill, not a `Chip`.
- **The order page keeps "You're going!" on the confirmation only** (spec 4.2 puts it above the tickets): a page buyers come back to at the gate opens on the tickets. Its swipe row on a phone has no dots, since each stub says "Ticket 1 of 3"; nothing automated checks that it scrolls rather than widening the page.
- **"Paid with" says Card for anything Stripe took** (decision 866): the order keeps the provider, not whether a card came through Apple Pay or Google Pay.
- **Find my tickets' rows give no ticket count** (spec 4.3 asks for one): the lookup's answer carries the order, not its tickets, so a row shows the event, its date and place, and the order code.
- **The resend countdown is the page's own** (decision 868): a reload starts the page over, and the API's caps per address and number (decision 803) are what actually limit codes.
- **Deleting your data costs two codes** (decision 869): one opens the page, and the sheet asks for an erasure code of its own, which counts against the same five an hour (decision 803); a buyer who opened the page, downloaded and deleted twice in an hour can be refused until it passes.
- **A free order's confirmation totals "£0.00"** where the order page and the event's card say "Free" (decision 882); `CheckoutConfirmed` reuses the summary's lines as they are.
- **/events' search placeholder is cut short on a phone** ("Search events, artists, ve") beside its two buttons; spec 2.3's shorter "Search" is the fix, waiting with the item above.
- **A report from the public no longer fills `item`, `location` or `when`** (decision 870): they arrive inside the details, so a lost item and its found match (decision 264) are linked by reading the summary and details of new reports; staff logging a report themselves still fill them.

### Door app

- **Door app leftovers (spec 6.2–6.5):** not built are gate codes (and the dashboard's Gate codes sheet), skipping the list when there is one event and one gate, Screen Wake Lock, the torch toggle and 'Type a code' in the scanner, the Stats tab's display number and progress bar, the box office's takings chip opening a sheet, and a danger bar for 'too long offline'.

### Dashboard

- **An archived event's pages show "Choose an event" in the sidebar's select** (decision 890): the event list the sidebar reads leaves archived events out, so the select has nothing to show while the event's sections still do; adding the page's own event to the list when it is missing would fix it.
- **A phone's top bar gives the event's name about 100 px** (decisions 892 and 895), beside the live dot, search, bell and avatar, so a long name shows its first words; the sheet it opens has all of it. Settings' own pages and tabs, the ticket board's toolbar and the panels were left to the other stream of this pass, and the storefront to its own.
- **The sidebar's event menu needs the event loaded** (decision 891): on Orders or Finance the remembered event's sections show but its `⋯` doesn't, and on the 56px rail the `⋯` sits under the event's thumbnail.
- **The dashboard's event preview shows 'incl. fees' under every price** while the storefront says it once over the list; passing `ticketsNote` in place of `feesNote` in `event-preview-workspace.tsx` makes them match.
- **The ticket board misses parts of spec 4.4**: drag stays on below 600 px, the groups are always open rather than `Disclosure`s, there is no toolbar "Add ticket" (each category group has its own) or Tickets › Table view, and at 375 px the search shares its row with the status select.
- **Not built from the dashboard spec (02-dashboard 4.x):** the Events state switch (Upcoming · Drafts · Past · All, which needs an API time filter), Issues' To do · Waiting · All, Attendees' Checked in column (the attendee API has no check-in time), Box office's Copy link, Payouts' Ask for a payout (rupee payouts read Coming soon), the platform overview's day by currency and NPT times, the organisation detail's KPIs by product line and two-column Terms edit, and event Settings' save bar.
- **Consolidation left:** 10 direct `ConfirmSheet` uses stay (most carry fields or money), `PanelsSkeleton` still serves venue, settings, account and some console pages, `EventCardsSkeleton` and `FormPageSkeleton` are kept, raw `TextField`s are untouched, and DataGrid rows keep HeroUI's height rather than the spec's 52 px.
- **The seed's admin is still named "Admin"** (the spec asks "Asha Admin"), so a new organisation's greeting reads "Welcome, Admin".
- **EmptyState's new frame (a surface card, no dashed edge, no disc behind the icon) is shared by all three apps**, and nobody has looked at the storefront's empty states on the dark ground.
- **The page address can't be changed after setup.** Editing the slug needs old slugs kept as redirects on the storefront (stream C's app); Settings shows it read-only.
- **Rupee 'coming soon' follows the khalti/esewa platform switches.** Locally they are on, so readiness shows rupee payments as done; production must keep both switched off until the merchant agreements exist (launch scope).
- **First-ticket sheet:** a paid rupee ticket while wallets are off saves as STAFF_ONLY (sold by door staff and sellers); there is no explicit "door only" flag. "More options" goes to the ticket board, not a pre-filled drawer.
- **Publish confirm has no "Schedule instead" button** (ConfirmSheet's cancel button can only close); scheduling stays in the ⋯ menu.
- **The timezone field draws a placeholder shape until hydrated** (React Aria builds its list only in the browser, which caused React #418 on Settings); a brief swap is visible on a full page load.
- **Records that belong to no one event ignore the organisation's chosen zone** (decision 763): the sales trend and entertainment tax take it from the currency, and the cross-event Orders list's day filter and its export read London days (`DEFAULT_TIMEZONE` in `orders.service.ts`), which differs only once someone changes the home zone in Settings.

- **The event header still passes `variant="track"` to `NavTabs`** (`components/events/event-tabs.tsx`), which now draws the same tabs as every strip (decision 900); drop the prop once the event's pages move into the sidebar, and the variant with it.
- **Plain radio lists keep HeroUI's own spacing** (label, description, then each option 16px down): only radio-card groups (What you run, brand colour) are spaced as fields (decision 902). `FormRadioGroup` in `shared/forms/` has no caller.
- **Tabs are 40px tall** (decision 900), under doc 04's 44px for a control, as the header buttons are; growing them would push every page's content down 4px more under its title.
- **The top bar's icons and the sidebar's toggle stay ghost** (decision 904 leaves the shell to its own stream); they sit in a bar that is itself a shape.
- **Guest list's toolbar takes two rows on a phone**: the search, Filters, Download and the two add buttons don't fit one, against doc 04's one-row rule.

### Account and Settings

- **Account has no email change or profile photo** (spec 3.2): an email change needs the new address proved, which means reopening the email-code change routes decision 761 closed and telling the old address, test first.
- **Deleting the last member of an organisation leaves it with no members** when it had nothing to come (no events, bookings or payouts in flight). Nothing reaches it, but the row stays.
- **Account deletion's money check counts payouts in flight only**, not an unpaid ledger balance with no payout requested yet.
- **The save bar's leave question doesn't catch the browser's Back button** (decision 840): Next gives no way to stop a history pop, so only links inside the dashboard and the breadcrumbs ask; closing or reloading the tab gets the browser's own question.
- **Settings › Branding has no logo field** (spec 3.3): nothing uploads `organization.logo` yet, so the page holds the brand colour alone.
- **Settings › Payments is the two cards it was** (Stripe's and the rupee identity check), not spec 3.3's one row per way of getting paid with a status chip each; Khalti and eSewa's "Coming soon", the payout bank account and the box office rows aren't on it.
- **Signed-in devices say no place and no time of day** (decision 843): the API keeps no city for an address, and "Active" is by the day because Better Auth renews a session at most daily. The door app's sessions are listed with the dashboard's, by browser.
- **Preferences has no AD or BS date choice, no rupee digit grouping and no default organisation** (spec 3.2, decision 845): dates follow the language, as before. The choice needs `packages/i18n`'s date helpers to read it from the request, which touches every page with a date, the venue pages among them.
- **Notifications are one set per person, not per organisation** (decision 846), and there is no "New order", "Daily sales summary" or bookings email to switch, because none exists yet; the four switches are the team notices that do.
- **Nobody can hand an organisation over** (spec 3.3's Danger zone, decision 848): there is no transfer of ownership and no closing an organisation, so its only owner can't leave it, and Account › Organisations says "Only owner" with no Leave. A role can't be changed to owner from Team either.
- **Leaving an organisation tells nobody by email** (decision 848): Activity records it as "left the team", and there is no "Someone joins or leaves" notice to send.
- **Team keeps the page it had**: no "You" chip, "Last active" column, roles popover or Resend for an expired invitation (spec 3.3), and the audit log's table is still named "Audit log" under its new title, Activity.

### Venue

- **The venue setup path is a strip of three links** with no `StepIndicator` and no "Your venue is ready" toast into the calendar (spec 2.7); the usual shifts and a first package's defaults came with decision 827.
- **The calendar's Halls view is from 840 px of column only** (decision 820), and its cells' tooltips want a pointer; a phone has the week strip, and a narrower column the month.
- **A free slot offers Hold, not the spec's "Book" as well**: only the advance confirms a booking (decision 690's rule), so there is nothing to book in one step.
- **The week strip opens on the chosen week through `scroll-initial-target`** (Chrome 133 and later); Safari and Firefox jump to it once after the page loads.
- **A month cell with more than four halls counts free halls a shift** ("3 of 5 free"), which no seeded venue reaches, so nobody has seen it with real names.
- **The bookings search is a plain `ILIKE` on the family's name and a digits match on the number** (decision 822), with no index; fine for a venue's few hundred bookings a season, not for a chain's thousands.
- **The command palette doesn't search bookings yet** (spec 1.8's "Bookings" group); the list's search is the way in.
- **A settlement's refund can't be marked as paid** (spec 4.19's "Record refund"): the cancellation stores what is owed, not when the venue paid it, so that needs a field and a step of its own, test first.
- **A booking's page has no Activity history** (logged, quoted, paid) and no header `⋯` menu (decision 823); moving, the plates, releasing and cancelling stay in the hall-and-date panel, and sending the quote link in the quote panel.
- **Needs you shows the first five of each list it merges** (decision 824), the forward book's own cut, with a count of the rest linking to the bookings list rather than to each list.
- **A package's menu isn't folded to "6 dishes" on a phone** (spec 4.22), and Halls and prices rows have no Duplicate (decision 827).
- **The functions list has no Print all** (decision 826): each function prints its own A4 kitchen copy, and an empty week doesn't name the next function to come.
- **A Remind on WhatsApp opens the contact picker** (decision 825): money due carries no phone numbers, so the manager chooses the family. The message is in Nepali, as the texted reminders are (decision 912).

## Accepted limits

What the product doesn't do, with what to know before changing it.

### Interface and branding

- **A storefront popover keeps the house red**: HeroUI portals popovers, drawers and toasts to `document.body`, outside the page's `data-brand`. Point React Aria's `UNSAFE_PortalProvider` inside the branded subtree, or resolve the brand in the storefront's proxy.
- **The brand colour reaches neither the Stripe Payment Element nor the PDF ticket**, which use hard-coded hex; the palette carries a hex per colour, so each is a small change (doc 16).
- **The favicons and share image use the provisional mark.**
- **A long email can wrap over two lines between 600 and about 800 px of table width**, at its joints, through `Breakable` in `@mela/ui` (decisions 393 and 394). A new table showing an address or identifier uses `Breakable`, never `break-all`.
- **Some touch targets are below doc 04's 44 px** (the dashboard's header buttons at 32 to 36, a table's row action at 36, the storefront's theme control at 28 a segment), all above WCAG 2.5.8's 24 px. They sit 8 px apart, so an invisible hit area would overlap its neighbour (decisions 360 and 392).
- **A landscape phone gets a side panel, not a bottom sheet**, because the sheet decides on width (past 600 px). That's the rule working.
- **A sheet taller than its window wouldn't scroll its body.** Not reachable, since `theme.css` pins `.sheet__dialog` to `max-h-full`, and the failure would be silent.
- **HeroUI presets are corrected in `packages/ui/theme.css`** (decision 391: `.typography--align-start` inherits, `.chip` is `nowrap`), so look there when a HeroUI component behaves unlike its docs.
- **Nothing automated checks a layout width or which edge a sheet is on.** Only two 375 px viewports exist, neither looking at layout, and `[data-placement]` on `[data-slot="sheet-content"]` has been checked by hand only (decision 410).
- **A rolling figure briefly shows an intermediate price** (`AnimatedNumber`); it isn't announced, but anything reading the page's text can catch it mid-roll.
- **The event crumb's card is a tooltip** (decision 892): its Open overview link is for a pointer (Tab moves past the card, and the crumb itself is the keyboard's link), and a screen reader hears the card as the crumb's description. Only touch, by `pointerType`, opens the sheet, so a stylus or a mouse on a tablet gets the card.
- **Icon-only buttons on touch screens show no tooltip** (React Aria opens one on hover and focus); their names are still read out.
- **History is left in comments on purpose** (decision 425) in the migration SQL, whose checksums an edit would change, and in `ticket-fall-scene.ts`'s shader string. A few comments still say "we" or "our".

### Page rail and live updates

- **The page rail doesn't report a `router.refresh()` after a save** (decision 411); `useProgressRouter` is there for a call site that should.
- **The storefront's Change tickets button shows nothing while it cancels the hold and navigates.** Give it the button rail (`work-rail` with `swap-slot`) as Continue has (decision 341).
- **Some links don't report to the rail**: the notifications menu, the sidebar brand, ticket details and several platform and venue tables import `next/link` directly; swapping to `AppLink` is all each needs. The door app has no rail, by the owner's scoping.
- **Nothing automated proves a fast navigation shows no rail, or the rail's sweep**: the delay is asserted on a fake clock in `packages/ui/src/pending-work.spec.ts`, and the suite runs with reduced motion.
- **A live beat can land between a click and the counter hearing about it**, about a frame, costing that navigation one round trip (decision 412).
- **Live updates reach only the dashboard**; the storefront and door app read on load or poll, so buyers see a sell-out on their next reload.
- **A live signal is lost while Redis or the API restarts**, until the screen reconnects and reads again (decision 227).
- **Forms, settings and the ticket board don't update live** (decision 230); reopen them to see someone else's change.
- **Only the event's Orders list reads from the query cache** (decision 339); every other table is a server component a live signal refreshes (decision 296). The public invitation page still reads with an effect, outside the query provider.

### Discovery

- **A card's from price can be a minute behind its page** (decision 523); checkout prices on the server either way.
- **Bristol, Bath and Leeds aren't cities**, so Riverside's events are under no city and not in "abroad", which means a known city outside Nepal, not "for Nepalis". Staff add cities in the console.
- **Organisation logos can't be uploaded** (doc 03): nothing sets `organization.logo`, so organiser pages show the initial and the event page the event's own logo.
- **Following an artist, venue or organiser, and alerts**, aren't built (doc 12).
- **A merge can't be undone from the console, and a city can't be deleted** (decision 533). A venue or artist made by a save that then failed stays, unused, until staff merge it.
- **Venue and artist search match a name containing the words**, not a typo.
- **City, artist, venue and organiser pages show their first 48 dates**, unpaged, and **`/events` can't be filtered by artist, venue or organiser from its chips**; their pages are the way in (the API takes all three, decision 525).
- **"This weekend" is Saturday and Sunday** everywhere, though Nepal's weekend is Saturday.
- **The sitemap stops at 4,800 events and has no `lastModified`**, which needs `updatedAt` on `publicEventCardSchema` in `packages/contracts/src/event.ts`, the API's list query and `pnpm openapi`.
- **The header's links show only from `md` up**; at 375 px the menu has them (decision 581).
- **`/events`, `/organisers` and `/pricing` block rather than stream** (`instant = false`; decision 582 for the last two), so their content is in the HTML; `/events` shows no skeleton while a search loads.
- **Instant search replaces the address on each pause in typing**, so Back goes to the page before the search, on purpose.

### Events, tickets and capacity

- **Events can't be deleted, and each has one occurrence**; there is no multi-day scheduling.
- **Ticket types, pools and organisations can't be deleted**; ticket types and pools need rules for what has sold.
- **Tickets, options and pools stay editable on a cancelled or archived event**, harmlessly, since nothing sells.
- **Archiving and cancelling can't be undone**; each asks first, and cancelling needs the event's name (decision 092).
- **Options are asked oldest first and can't be reordered**, and attaching one to many tickets means editing each ticket.
- **With several shared pools, the overview's Sold shows the largest only**, and Coming up leaves out releases, which have no date.
- **Unlisted tickets have no link**; a code can be limited to one, but nothing reveals it to a buyer.
- **Copying an event copies prices as they are and moves dates by an exact gap**, so a date across a clock change lands an hour out (doc 16); a failed database step after files were copied leaves unused images.
- **Scheduled publishes can be a minute late and run only while a worker is up**; there is no dead-letter alert (doc 07), and no warning of a scheduled time on the checklist or ticket pages.
- **Publishing can race a ticket change**: pausing the last ticket at that moment could publish with nothing on sale, which the overview shows.
- **The preview uses the dashboard's type, not the storefront's** (decision 115): no required options in its prices, no options, add-ons or checkout, no phone frame and no link to share. Its prices come from `packages/pricing` in the browser, since the fee choice may not be saved.
- **Unused images stay for 30 days** (decision 283), so a replaced cover stays in sent emails for a month and counts towards the event's 200.
- **An event is listed publicly only once its organiser asks and staff approve** (decision 307), and nothing tells an organiser who left it off.
- **Event edits take up to a minute to reach the public page** (decision 118), and a suspended organiser's or taken-down event's page can take a minute to go, though the API refuses a checkout at once. Prices and ticket states are always live.
- **The event page has no location map, FAQs or event theming.**
- **An event's first visit renders on request**, with nothing prerendered per event, and isn't load tested.
- **Public event reads have no rate limit, and `/public/events` sends no `Cache-Control`, on purpose**: the storefront caches them with `'use cache'`, an API cache on `:slug` would stretch decision 118's take-down minute (only `:slug/availability` carries `max-age=3`), and limits belong at a CDN once that window is decided.
- **The event switcher, event filters and Finance's names read the newest 100 events** by start date; an event past that works by its address, and an organiser near that many needs server search.
- **A restricted account's events stay listed.** Checkout refuses anything with a price, free tickets still go through, and the event page doesn't yet say paid tickets are unavailable.

### Checkout, orders and refunds

- **Going back from checkout leaves the earlier hold in place** for its 15 minutes, so a buyer who goes back on the last ticket can be told it's gone.
- **Webhooks reach a laptop only while `pnpm stripe:listen` runs**; without it, a buyer who closes the tab gets their order from reconciliation 5 to 15 minutes later.
- **A payout status can be an hour old with no webhook**, until the hourly refresh or an owner opens Settings; Settings has no link to the Stripe Dashboard, and only an owner can connect (decision 122).
- **A Stripe account stays in the country it opened in**, so an organisation that changes currency keeps it and Stripe converts; an Australian account from the UK platform is proven only against a stand-in (doc 16).
- **There is no nightly reconciliation** with Stripe's balance transactions until Phase 4's reports (doc 07); refunds settle through their own sweep each minute.
- **Cancelling an order keeps the money and takes it out of every total**, so Revenue can read less than Stripe; a cancelled event's orders count in Revenue until refunded.
- **A cancelled event's refunds wait for Refund everyone** (decision 203): owners, admins and finance are emailed once and the bell shows what is owed (decision 281), with no reminder after.
- **Bulk refunds have no pause and start whatever the Stripe balance**, one at a time; emails and tickets can't be held back, and nothing has run above a handful of orders.
- **Partly refunded orders can't be cancelled** (doc 06); refund the rest instead. Seeded orders can't be refunded, having no provider payment, but can be cancelled.
- **A refund Stripe fails after succeeding leaves its tickets void** while the order reads Paid or Partly refunded; only the audit log and the drawer show it, and the buyer isn't told.
- **Revenue by ticket ignores refunds by amount**, which touch no single line; order and event totals include them.
- **Donation tickets charge their minimum**; buyers can't give more.
- **VAT is one rate per organisation, with format-checked numbers and hard-coded rates**, so a ticket and an add-on can't differ and a change in the law needs a release; the VAT on a booking fee is open (doc 16). A captured rate never changes (`checkout-payment.test.ts`).
- **New events always start by passing the fee on**; there is no organisation-wide default.
- **Finance's "By event" table is paged in the page**, because the endpoint returns every event; give it a page and an `eventIds` filter when an organiser has enough events.
- **Exports download in the request**, not by the expiring signed link doc 09 asks for, until Phase 4's reporting module (decision 263).
- **Bulk promo codes can't be deleted together**; pause a batch, or delete unused codes one at a time. Per-customer limits count email addresses, and editing a buyer's email doesn't update the hash behind one.
- **Sorting the audience by spending uses the organisation's main currency** (decision 431), since two currencies can't be compared.
- **The seeded Sydney organiser, Saptarangi, has orders but no catalogue** (`apps/api/src/seed/diaspora.ts`, decision 431), like the organisers in `platform.ts`: it is there to give the console a second currency, and none of its orders issued a ticket to scan.
- **An event's currency is its organisation's when it is made** (decision 433), so a touring promoter selling in two currencies needs two organisations or a change between events; a draft with nothing priced may switch (decision 430), but nothing on screen offers it.
- **No zero-decimal currency such as JPY**: `parseAmount`, `formatAmount`, `minorToDecimal`, the spreadsheet helpers and the storefront's structured data (about 90 call sites) assume two decimals (decision 572).
- **USD, CAD, EUR and NZD have no SMS and no VAT** (decision 572): tickets go by email until Twilio's prices are checked and `MESSAGE_FEES` gains them (with the US and Canada told apart by more than +1), and US sales tax, Canada's GST and euro VAT each need their own rules.

### Rupees, Nepal and tax

- **Khalti is its sandbox only, and eSewa its test server only.** Live needs each one's merchant agreement (eSewa's own product code and key) and the Nepali lawyer's view on Mela collecting (decision 427), and for eSewa the live URLs and `SUPPORT_EMAIL` in the deployment's secrets (doc 17).
- **A paid NPR event sells only where Khalti or eSewa is set up** (decisions 436 and 437); QR and ConnectIPS are Phase N's next slice. The seeded Kathmandu event is on sale and Continue refuses without a rupee wallet (decision 435); eSewa's public test merchant is enough (doc 17).
- **An eSewa page left open blocks paying that checkout another way** while eSewa holds it `PENDING` (at least 19 minutes on its test server), and a promo change waits (decision 437). How long live keeps it, and whether Cancel payment ends it at once, is open (doc 16).
- **A Khalti payment left open blocks a promo change** (`PAYMENT_IN_PROGRESS`) until the buyer cancels on Khalti's page or the link expires after 60 minutes.
- **Rupee refunds are sent by hand, except a whole Khalti payment** (decision 465): the rest wait in the console's Refunds to send for Nepal's seven days, with only the queue's badge as a reminder.
- **A late payment owed back through eSewa is still asked for by email** to `SUPPORT_EMAIL`, with no order or refund row and nothing recording that it was sent (decision 437). A refund run on a cancelled rupee event reads as running until staff have sent every by-hand refund.
- **Door fees owed are chased by hand** (decision 470): staff email the total from the console, and Mela has no account details to give until its companies exist (doc 16).
- **Identity documents are kept for good**, replaced ones too; the retention rule (Nepal asks five years) and whether a refused check's documents go are the lawyer's question (decision 427, doc 16).
- **Payouts happen only when the owner asks** (decisions 466 and 491); a weekly payout isn't built, and nothing but the console's Payouts list says one is waiting (add it to the platform overview's attention list).
- **The bank file is a plain CSV** (decision 466), not a Nepali bank's bulk transfer layout or connectIPS's batch format; ask Mela's bank for its template.
- **A refund doesn't issue a credit note** against an invoiced order (decision 468), so an accountant matches the invoice and the refund.
- **Mela's own fee has no invoice**, nor the monthly fee invoice to organisers, until its Nepal company's PAN (doc 16).
- **Invoices aren't reported to IRD's CBMS**, which needs credentials per organiser; doc 16 asks the accountant whether Mela or each organiser must.
- **The entertainment-tax rate is the organiser's guess**, starting from the platform's `tax.entertainmentRateBp` (5%, decision 469); an organiser's own rate lives only in the address until a rate per municipality replaces it.
- **One organiser's payments queue on its invoice counter** (decision 468), a statement long each; measure under `pnpm load:oversell` with a PAN set before a big Nepali on-sale.
- **Bikram Sambat shows only for events in `Asia/Kathmandu`, and only to BS 2090** (about 2033 AD; decision 439); the months' spelling wants the owner's eye.

### Language

- **A few words a reader meets are still English** (decisions 440 to 444): Stripe's card form; each app's `global-error.tsx`; free text the API writes (issue system lines, guest import problems, a refund's failure reason, an upload's refusal); refusals the dashboard or door app doesn't know; option presets' choice names; date pickers, kept under `en-GB`; the door app's install name; and, by design, the refund-by-hand notice to Mela's own inbox. A named attendee's email is in the buyer's language.
- **No Nepali speaker has read the Nepali** in `apps/web/messages/ne.json`, `apps/dashboard/messages/ne/*.json`, `apps/door/messages/ne.json` and `packages/emails/src/messages/{ne,team-ne}.ts`. The ticket terms note keeps the English 14-day sentence (UK law) until the lawyer's view (decision 427), and a report's English receipt gives only 999 where the Nepali adds Nepal's police, 100.
- **A browser without Nepali data names countries in English** (a Chromium built without it, such as the Claude app's); Chrome, Safari and Firefox carry Nepali.

### SMS and email

- **SMS goes to Mailpit until Sparrow and Twilio are set up**, so a deployment offers SMS to no country (doc 17); Twilio's US and Canadian senders need carrier registration first.
- **The buyer's SMS fees are stand-ins** (`MESSAGE_FEES` in `packages/pricing/src/messages.ts`, decision 453) until Sparrow and Twilio quote in writing (doc 16), and each must stay above what an order's texts cost Mela.
- **SMS reaches seven countries** (decision 454): Nepal, the UK, Ireland, the US, Canada, Australia and New Zealand. India needs DLT registration first.
- **Free orders can't have their tickets texted** (decision 453), and **a phone-only buyer hears of nothing but their tickets** (decision 451): reminders, refund and cancellation notices go by email.
- **An English ticket SMS cuts an event name past about 30 characters** (decision 448), sooner locally, where the link starts `http://localhost:3000`.
- **Buyer emails reply to Mela's `EMAIL_REPLY_TO`, not the organiser, and the footer has no company details** (doc 16).
- **Named holders get no reminder, only the buyer**, and reminders skip guests added without email.
- **Delivery failures retry 5 times over about 2 minutes, then stop**; the organiser isn't told, and the failure reaches Sentry.

### Box office

- **A box office order can be cancelled, not refunded**: its cash goes back by hand, and Refund stays hidden.
- **No promo codes, options or add-ons at the box office** (doc 07, "Box office").
- **A box office sale needs a connection**; scanning works offline, but an offline sales queue would risk overselling.
- **Allocations go to people, not places**: an outlet is a member with the Seller role.

### Tickets, attendees and the door

- **Anyone with an order's link can see its tickets, and a stolen link can't be revoked** (decision 211). Find My Tickets uses the same tokens, misses orders under an address an organiser has since changed, and isn't for attendees; editing a buyer's email doesn't withdraw links already sent.
- **Lookup requests put the address in the outbox as plain text** for the handler to email; the row is deleted 7 days after publishing (decision 300).
- **`TICKET_SIGNING_SECRET` must never change**: losing it voids every ticket, so back it up carefully at the release gate.
- **The QR code is plain** (no rotating anti-screenshot option, no wallet pass), and **a scanned ticket's PDF and QR still look usable**, since a ticket page doesn't read scans.
- **PDF tickets print Latin and Devanagari only** (decision 441), so names in other scripts print as question marks; the cover is fetched each render and left out after 3 seconds.
- **Buyers can't change attendees after paying**; organisers can from the drawer, and every copy keeps working until the first scan (decision 209).
- **Resend email goes to the buyer only**; each ticket has its own send in the drawer. The attendee form has no email typo check (`suggestEmail` covers the buyer's own).
- **Two attendees on one line share its answers**, so sizes for different people need two lines.
- **Order timelines stop at the newest 200 entries.**
- **Offline scanning lets a used or refunded ticket in at that door**; sync flags it, and offline checking stops after 12 hours without signal.
- **Undo needs signal, and a name changed in the dashboard reaches phones only on a full manifest fetch** (after signing in again, or 12 hours offline).
- **The door app's encryption guards copied files, not an unlocked phone.**
- **Door staff see no health-related answers**, so nothing tells them someone needs a wheelchair space (doc 16).
- **Door staff are assigned per event, with no invite flow for it**: invite them in Team, then add them on the event's Door page; a pending invitation can't be assigned.
- **An owner made to set up 2FA sees no events in the door app** until they do it in the dashboard.
- **No attendance reports, gates beyond the scanner's count, or report of conflicts across devices** until Phase 4.

### Guests and issues

- **Guests change the Sold figure** with nothing splitting them out; the guest list shows its own "places given".
- **Guests aren't asked a ticket's options, and an option's own stock isn't taken** (decision 243); they can't be moved to another ticket or quantity (take them off and add them again), and revoking one never emails them.
- **A large guest upload hasn't been timed**: one transaction of up to 2,000 guests, then tickets issued in the request (doc 16).
- **Guest list changes arrive live only through the `orders` and `checkin` topics**, so another organiser's note edit shows on refresh.
- **Attendee reports have no photos**, which need their own abuse and storage rules, and **nothing deletes them**, though they can hold health or safety information; retention is the solicitor's question (doc 16).
- **Only safety reports email the team** (decision 268); the rest wait in Issues and the bell, with no per-person unread state, and the door app doesn't show reports.
- **Issue references aren't in ⌘K search**, and **a leaked report link is replaced by raising `link_version` by hand**.

### Auth, team and audit

- **Switching accounts (decision 615) lands on the home page**, with at most 8 accounts a browser; the door app has no switcher, and signing out from the menu with several accounts ends them all.
- **Auth still lacks passkeys** (doc 03, M1).
- **Two-step isn't asked of a Google or Apple session** (decision 249, ADR 0015): the provider's own check stands for it, so a privileged account that signs in with Google never meets the authenticator app.
- **2FA and connected accounts aren't in the audit log**, which is per organisation; the person is emailed instead.
- **Sign-in codes are limited per address and per mobile** (three a minute; five an hour and twenty a day where rate limits are on), so many addresses could still send many to one inbox; invitations are 20 a minute per person, with nothing longer-term.
- **Owners can't be changed, removed or transferred, and nobody can leave an organisation** (decision 097; stream B above).
- **Accepted and expired invitations stay in the table** (only pending ones are listed), and the invite page doesn't fill in the email on sign-up, so a different address reaches the "signed in as" message.
- **Better Auth's organisation routes stay closed apart from `set-active`**; invitations use its table shape and none of its code.
- **The audit log covers team changes, event lifecycle and scheduling, promo codes, fee mode, VAT, order actions and exports only**, not ticket price changes or other event edits; each new action calls `AuditLog.record` in its own transaction. It keeps personal data with no retention rule (doc 16).
- **IP addresses depend on `TRUSTED_PROXIES`.** Unset behind a host's proxy, every audit entry and limit uses the proxy's address, so the tenth open checkout anywhere would refuse everyone (doc 10).
- **Not wired up, on purpose:** the parent-domain session cookie (`crossSubDomainCookies`; decision 388 keeps the `/v1` proxy), and HSTS on the Next apps, which comes from the host.
- **The storefront and door app allow inline scripts**, since their cached pages can't carry a nonce (decision 280).

### Platform console and controls

- **Urgent attendee reports on the overview link to Organisations**, as there's no cross-organisation issues page; the review queue includes suspended organisations' events, so staff can decide before reinstating.
- **Only team emails switch organisation**, through `/switch` (decision 284); account emails link straight in.
- **A switched-off feature is hidden in the dashboard and door app, not yet in the storefront**: the report form still shows with attendee reports off, and a listed event stays listed when discovery is switched off.
- **A staff view that runs out is logged when its owner next starts or ends one**; the grant's `expires_at` is when it stopped.
- **While viewing, the dashboard still shows buttons that change things**, drawn from the admin role the view reads as; pressing one is refused. A view hides the staff member's own organisations while it lasts.
- **Two staff adding overlapping fee overrides at once**: one wins and the other gets 409, or 500 under heavy load if its wait outlasts Prisma's 5-second timeout; nothing is written either way.
- **A notice to chosen organisations picks from the first 100 by name**, and shows to every role in them, door staff and sellers included.
- **The SMS limit can be passed by texts already in flight** (decision 497): a paid text is never refused, so what stops is the next phone code and texted box office sale.
- **Lowering a limit below what is used refuses only what comes next**; nothing is unpublished or removed.
- **A daily limit resets at midnight UTC** (5:45 in Nepal); the Plan page says so.
- **The organiser terms and the home page's product pictures still quote the code's GBP fee**; `/pricing` and `/organisers` read `GET /v1/public/fees`. Moving the legal terms onto a setting is the owner's question (doc 16).
- **Orders placed before decision 495 have no recorded fee schedule**; their three columns are null rather than a guess.
- **Cached settings can be 30 seconds behind** if a Redis message is lost without a reconnect.
- **Nothing deletes complaints** until their retention is decided (doc 16), and **a complaint's order code isn't proved**: staff check the email against the order before acting, and an unknown code is kept as written.
- **The console's overview has no count of overdue complaints** (the queue's Overdue filter finds them), and nothing emails staff when one arrives or goes overdue.
- **A buyer can't reply on the complaint page**: replies reach `EMAIL_REPLY_TO` (or `EMAIL_FROM`), and staff carry anything new across by hand.
- **The grievance officer is named nowhere until `LEGAL_GRIEVANCE_OFFICER_NAME`** (and its email) is set on the storefront.

### Erasure

Erasure is self-service on `/my-data` (decision 319), and `apps/api/test/erasure.test.ts` reads every row a buyer's words reach after erasing one. It deliberately leaves these, each an open question in doc 16:

- **An organiser's or platform admin's own sign-in account** stays unless they delete it (decision 767), which is refused while they alone answer for an organisation with live business; nobody can leave an organisation either (decision 097).
- **A staff note on somebody else's report can name an erased buyer**, since erasure reads only the reports that address raised.
- **Nothing is emailed to confirm an erasure**, since the address is gone; the page is the confirmation.
- **The audit log is untouched**: a buyer can appear in its `target_label`, it is append-only by trigger, and its retention is with the solicitor.

### Legal and marketing

- **The legal pages are unreviewed drafts.** `/terms`, `/organiser-terms`, `/privacy`, `/cookies` and the Nepal terms draft are accepted at the point of commitment (decision 303) and describe what the code does, but no solicitor has read them (doc 16).
- **The Nepali legal pages are an unchecked translation** (`apps/web/src/components/legal/*-ne.tsx`), each saying the English applies; a Nepali lawyer reads them with decision 427's view.
- **The legal pages name no company until `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS` are set**; the trading entity is undecided (doc 16).
- **Two promises in the ticket terms follow code defaults**: a cancelled event's bulk refund uses `includeFees: true`, and the refund form keeps Mela's fee by default. Change the terms with either.
- **The marketing claims are unreviewed** (doc 01's fee hypotheses, doc 16): `GET /v1/public/capabilities` keeps them to what production does (decision 780), but the rupee payouts, tax invoices and box office haven't run on a real event.
- **The marketing figures are invented**: Dhun Nights, its buyers, the payout statement, the PAN numbers and the tour dates say nothing about real sales.
- **A Nepali share card's alt text is English** (decision 587); a route handler of our own, with each page's metadata pointing at it, would fix it.
- **The share cards cost every storefront page 0.4 KB of JavaScript** (`next/og`, decision 587), kept by the owner's choice on 13 November.
- **Facebook keeps a card's picture by its address**, which changes only with the card's route file, so a changed headline or drawing leaves the old picture; after a change, Scrape Again in the Sharing Debugger. The fix, parked by the owner, is a drawing version in every card's address in `pageAddresses` (with a Nepali alt), dropping the five `twitter-image.ts` files, and updating `page-alternates.spec.ts`, `share-image.spec.ts` and the e2e share-card test.
- **Messenger previews a Mela link as the bare address**, though WhatsApp and the Sharing Debugger show the cards; Messenger may hold dead records from the domain's earlier owners, so check it there again before blaming the site.
- **An event with no cover shares the home page's card** (decision 618), naming neither the event nor its date; a card drawn from its name, date and place would sell it better.
- **No analytics**; a cookieless counter, under doc 09's consent rules, is the place to start.
- **WhatsApp and phone contact wait on a WhatsApp Business number** for `SALES_WHATSAPP` and `SALES_PHONE` (decision 784); TikTok and X accounts don't exist.
- **No help docs and no case studies.**

### Party palaces

- **My data's erasure doesn't name bookings in what it says went**, though it counts them (decision 801), and `/privacy` names the venue as a family's controller but tells only ticket buyers whom to ask.
- **A waitlist text can go at night**: it goes when a hold lapses, and only reminders keep to 09:00 to 20:00 (decision 738).
- **What an organisation offers changes its menus, not its routes** (decision 670): a venue-only organisation can still open `/events` or `/orders`, on purpose.
- **The platform console shows neither what an organisation offers nor a venue's setup**; add them when staff need to tell palaces from organisers.
- **Role names don't change at a venue, only their hints** (decision 671); whether palaces want "Booking manager" and "Cashier" is for the December visits, and means a venue variant of the `roles` messages at about fifteen call sites.
- **Door staff can't open a function's household passes at a venue-only organisation**: they see only events they're assigned to, and a venue has no event pages to assign them on, so an owner or admin scans (doc 16 asks the visits). Sellers have nothing to do there until P3's public nights.

#### The price card (P1b, decisions 672 to 674; P1c, 676)

- **Peak prices are by saait dates or whole BS months only**, one rule a day, the dearest (decision 673); a festival's single dates, Saturdays and weekdays wait for a palace that asks.
- **The last save wins** when two admins change one package at once, and the audit log names the package, not the old and new price.
- **Halls, packages and add-ons can't be put in an order of your own**: halls and add-ons list as added, packages by price, shifts by start, so Whole day can sit between Morning and Evening.
- **A combined hall's capacity is typed, not summed** (decision 672), and a removed shift's rents are kept, unread.
- **Only BS 2083's 41 marriage dates are loaded**; staff add bratabandha and pasni dates, and BS 2084's list before its Baisakh, in the console. A day can't be edited, only taken off and added again, and Mela keeps one list where patros disagree by a day.

#### The quote (P1e, decisions 677 and 699 to 703)

- **Raised prices round to a whole rupee** (the extra, half up), so 25% on Rs 1,950 reads Rs 2,438.
- **A per-plate add-on counts the plates charged**, the guarantee included; the dashboard prices an add-on once or per plate, never several (the API takes a quantity), and a discount is one amount with no reason of its own.
- **An accepted quote doesn't stop the hold lapsing** (decision 702): the manager renews it until the advance comes, and once accepted a hold moves only by Move the date (P1g). The family can't change their number on the quote page; the venue changes it on the booking.
- **The family's page writes money in Latin digits** ("Rs 6,00,000"), dates and counts in Devanagari, and doesn't spell out the terms' cancellation rules, only the advance, the balance days and the venue's notes.
- **The currency's description in Settings mentions Stripe** for a venue that will never use it.

#### The calendar and bookings (P1d, decisions 690 to 698)

- **Only the advance confirms a booking**; the seed's confirmed bookings were written directly.
- **The dashboard's cancel asks no reason**, though the API stores one, and a hold's length can't be set by hand: holding the slot again renews it for the full hold days, with no cap.
- **Every venue's clock is `Asia/Kathmandu`** (decision 693), and released holds are kept as released blocks forever.

#### Money in (P1f, decisions 720 to 726)

- **Before a quote is accepted, a schedule's total is typed**, its advance the terms' share in whole rupees; once accepted it keeps the quote's.
- **The dashboard sets the payers, not instalments between** (the API takes `between`), and a payment can't be edited, only voided and recorded again.
- **The receipt is a link page, with no PDF**, opening in Nepali (`?language=en` gives English); its Nepali, the dashboard's `money.json` and the number words in `receipt-amount-words.ts` want a Nepali speaker's read.
- **Takings run over today, this week or this BS month only** (decision 825), with no range of your own: a BS date-range picker isn't built, and money due looks a week ahead.
- **Reminders and the waitlist text are in Nepali only.** A reminder goes once in the three days before an instalment and once after its day if still owed (up to 30 days on), one text a booking a day, with no setting per venue; the waitlist text goes only to an enquiry still waiting.
- **A venue's texts are counted, not billed or capped by the month** (`BookingMessages.sentSince`; the plan's allowance waits on decision 668). The caps are the organisation's `smsPerDay`, shared with its buyers' phone codes, and ten a number a day (decision 738); a refused text still uses one of the day's.
- **A venue's money sums are `Int`**, so `heldAdvances` needs a `bigint` sum past about Rs 2 crore held at once; and the table `invoice_sequence` numbers receipts too, despite its name.
- **A payment goes to its own payer's instalments first**, so one payer's balance can be paid before another's advance shows as paid.

#### Changes after agreement (P1g, decisions 705 to 710)

- **A cancellation's settlement isn't previewed** before it is confirmed, and inside the nearest cancellation rule Mela keeps that rule's share (decision 705); doc 16 asks the visits what palaces do.
- **A change re-quotes the agreed choices**, so a family changing package as well as date gets a new quote for the date first.
- **A confirmed booking whose advance falls short after a void stays confirmed** (decision 710); only the money panel says so.

#### The forward book and function sheet (P1h, decisions 679 and 680)

- **An organisation that sells tickets and runs a venue gets the ticket home**; decide with the visits whether it shows both.
- **"Due this week" leaves out money already overdue**, which Money due lists, and rows' AD dates stay in Latin digits in Nepali, beside the BS date in Nepali digits.
- **The function sheet's menu is the card's as it is now**, not as agreed (a package archived since shows no menu), and door staff read sheets in the dashboard, not the door app.
- **The printed sheet is one A4 page a function**, with no day's bundle; a name typed in Latin prints in Latin on the Nepali sheet, and plates fall back to the guests expected before a quote is agreed, and for a hall let alone.

#### The demo palace (P1i, decision 730)

- **The demo test books as `manager@` and takes the advance as `finance@`**; the owner's test guide uses `admin@` for both.
- **Utsav's VAT registration and the new states reach an older database only after `pnpm db:reset`**, since the seed never changes a palace already there.

#### The family's page (P2a, decisions 922 to 925)

- **The family's page can't be opened on live until Sparrow is set up**: it opens only with a texted code, and a deployment with no SMS gateway texts nobody, so the page says to ask the venue for receipts. Locally the code goes to Mailpit.
- **A mistyped number on a booking gives its holder the page** (decision 922) until the venue corrects it, which shuts them out at once; delegates a wrong holder added stay on the booking for the real host to remove.
- **My data's export and erasure don't reach delegate rows yet**: a delegate's name and number stay when they erase by that number, and a host's erasure leaves the delegates they added. The number opens nothing once erased, since its member rows go (decisions 1113 and 1118), but the host's list still names it until K1.8 drops `booking_delegate`.
- **A proof can't be withdrawn early** except by Sign out on that phone; the sagun ledger asks for one from the last day (decision 955).
- **Delegates are added with a Nepali mobile only** on the page (the API takes any country Mela texts); P2e's page from abroad needs no number at all, so a relative abroad is a delegate only by a Nepali mobile.
- **The family's page shows the receipts, not the quote's lines or the terms' cancellation rules**; the quote link still has them.

#### The family's guests (P2b, decisions 926 to 929)

- **Households are added one at a time**: the pasted list doc 22's design mentions isn't built.
- **Households are texted in Nepal only** from the page (the API takes any country Mela texts); one abroad is sent its link by WhatsApp or Viber.
- **Nobody is reminded to answer**: no text or page nudges a household yet to answer before the deadline.
- **A function at home's households are never texted** (decision 1121): Mela texts only on a venue's SMS plan, so the family sends each link from their phone. Whether Mela texts for home functions, and who pays, is the owner's call once SMS goes live (doc 16).
- **A home function's passes have no door yet**: they're issued in Mela's functions organisation and scan as passes, but no co-host can open a scanner on it until K1.4's door (`FunctionDoor`).
- **The functions organisation is a real organisation row** (decision 1121): the console's lists and any per-organisation report must leave `FUNCTIONS_ORGANIZATION_ID` out; nothing lists it today because nobody is its member and its events are unlisted.
- **My data's export and erasure don't reach households**, as they don't reach delegates. A host's erasure deletes their function, so its households are left with no function: the family's page and the venue's headcount stop counting them (decision 1120), though the rows stay until households are erased with it.
- **The function sheet doesn't show the expected headcount**; the booking page's Guests panel does.
- **After the deadline a household can't answer at all**, even to say fewer are coming; the page tells them to tell the family.

#### Household passes (P2c, decisions 930 to 933)

- **A household that changes its answer to none keeps its pass**; only removing the household revokes it, and a pass already used stays, as a guest's does.
- **"How many?" is asked only for a pass the phone already holds**: one issued since its last refresh (every 15 seconds) is let in as one, and the door then offers "Let more in".
- **Late arrivals need signal**: offline, a pass already in is "Already used", the same words as a ticket's, with "3 of 5 in" beneath.
- **The stepper's buttons are named in English for a screen reader** on a Nepali page: React Aria has no Nepali strings.
- **The venue's booking page reads arrivals every twenty seconds**, not from the live stream; the function's event's own Door page is live.
- **The seed's passes come from the worker**: the seed records each confirmation's `booking.changed`, so the Shrestha, Karki and Bhattarai households' passes appear only once the worker runs (`pnpm dev` starts it).
- **A function follows its booking within the outbox's few seconds**: between a cancellation and the worker's turn, a phone with no signal can still let a pass in, which the sync then records as any offline scan.
- **A phone holding a list from before this release** counts each ticket as one until its next full refresh, which is right for every ticket made before passes.

#### The sagun ledger (P2d, decisions 950 to 957)

- **Households match across functions by the name as written** (decision 956): "Karki family, Baneshwor" and "Karki family" are two households, and the gift table doesn't suggest names from P2b's guest list yet, which lands on its own branch.
- **The family's book follows the host's number**: a function booked under another family member's number starts a book of its own, and books can't be merged.
- **A delegate with `GIFTS` reads this function's ledger only**, never the family's other functions or what it gave, which are the host's (decision 951).
- **The gift table writes rupees** and its amounts show as NPR whatever the venue's currency, since a writer without `MONEY` isn't told it; every palace so far is in Nepal.
- **A writer the host shuts out mid-function keeps their unsent gifts listed on their phone** until they sign out, with nowhere to send them; the family reads them off that phone or writes them again.
- **The gift table works offline only after it has been opened once with signal** on that phone, and only in a production build (the service worker isn't registered by `next dev`).
- **The given gift's day is picked as an AD date**, shown in BS beside it; there is no BS date picker yet.
- **The seeded ledger is dated on the Shresthas' function day**, ten days after seeding, so the demo reads as the night itself.
- **Mela's role for the ledger is unconfirmed** (decision 957): the venue isn't its controller, and the lawyer answers doc 22's question 4 before a real family keeps one.

#### The page from abroad (P2e, decisions 958 to 965)

- **The page from abroad reads its data in the browser**, so a link shared into WhatsApp shows the site's own preview card, not the family's name, and the page shows a placeholder until the API answers.
- **A guest can't take back their own blessing**: they gave no number or email to prove it by, so the host hides it on request; My data's download doesn't list a page's blessings.
- **The page's link can't be changed**: a host who wants a new link closes the page; a "new link" button would be a small change to `AbroadRepository.save`.
- **The stream link opens YouTube or Facebook in a new tab**, never on the page; a stream the family makes private shows nothing to relatives, which the page doesn't know.
- **The hall's screen asks every 30 seconds** and shows up to the newest 100 blessings; it names no one beyond what the host let through, and has no QR code of the page for guests in the hall to scan.
- **The host's settings show the page's link only while the page is open**, and a QR image needs the page saved once.
- **A delegate can't help with the page**, even with every permission: it is the host's alone (decision 958).

## Outside the code

What nobody can do from the repository, and when it is needed. The settings in "Before the first real sale" come first.

- **A Stripe test-mode Connect account on the seeded organisation** (doc 17), so a paid checkout can be seen at all. Now.
- **Google OAuth client id and secret in `.env`** (doc 17). For Google sign-in, now.
- **Stripe's refund and disconnect events**: the deployment is in test mode; configure `refund.*` and `account.application.deauthorized` on the Connect endpoint and `v2.core.account.closed` on the accounts destination. At the release gate.
- **Choose which of Pay by Bank, Klarna, Revolut Pay and Amazon Pay buyers may use**, which Stripe's form offers by following the organiser's account (`automatic_payment_methods`); doc 03 plans cards and wallets only. Before release.
- **Check Vercel's image optimisation allowance, or choose a Cloudflare image loader** (doc 16). At the release gate.
- **Empty the demo data from the deployed database** (`runbooks/deployed-demo-data.md` steps 1 and 2, no seed), sign up as yourself and grant your account its platform role, and delete the five staff forwarding rules in Cloudflare Email Routing (decision 612). Before launch.
- **Buy `melatickets.co.uk`** and do step 7 of `runbooks/domain-setup.md` (decision 388). At launch, the owner's call.
- **Note when the Cloudflare DNS token lapses**, if it was made with an expiry; nothing warns, and the symptom is "Invalid API Token" everywhere, as for an under-scoped token. Whenever DNS next changes.
- **Trademark clearance for "Mela"** in classes 35, 41 and 42 (doc 16). Before the name is used publicly.
- **Join the Apple Developer Program** and make the Services ID and key (doc 17). For Apple sign-in, at staging.
- **Say whether Riverside's mixed-up board was your own test**: Weekend Parking is under Camping, and Sunday Day Pass under Parking. Next time you test.
- **See a UK accountant** about the UK company's tax residency and VAT once you live in Nepal, and confirm Stripe accepts a representative who lives abroad (doc 16). Before you move to Nepal.
- **A Nepali lawyer's written view** on collecting buyers' money (decision 427) and on hosting data in Nepal (doc 16). Before Phase N takes real money.
- **Phase N's ground work** (doc 12): the Nepal company, PAN, VAT and e-commerce registration; merchant agreements and written fee quotes from Khalti, eSewa, a Fonepay or NepalPay bank and ConnectIPS; interviews with 30 organisers in Nepal, 10 abroad and 5 venues; a trademark search in Nepal. Phase N.
- **Phase N's slice 7** (decision 438): ask connectIPS for a test merchant (merchant id, app id, password and the test PFX certificate) and for NepalPay QR test access, and ask a bank whether to take QR payments through Fonepay or NepalPay QR. Before slice 7.
- **Phase N's slice 8** (decisions 448, 453 and 454): a Sparrow SMS account with `SPARROW_SMS_TOKEN` and `SPARROW_SMS_FROM` in `.env`, asking Sparrow about test credits, whether the token works without a list of IP addresses (Railway's outbound address isn't fixed) and a written price per SMS (a `MELA` sender ID needs the Nepal company's papers); a Twilio account with a Messaging Service and geo permissions for the six countries (doc 17); then confirm `MESSAGE_FEES`, and set the deployed console's `limits.new` to 0, since a value saved before decision 738 still gives a new organisation 100 texts a day. Before SMS is offered live.
- **Phase N's slice 8c**: WhatsApp Business and Viber Business accounts through Sparrow, with a ticket template and a code template approved on each. When the Nepal company exists.
- **Phase P0's ground work** (doc 12, doc 22): visit 30 or more Valley palaces with P1 on a phone and ask for a prepaid founding plan; count the Valley's palaces; a chartered accountant on VAT for advances, service charge and IRD's software approval, including whether Mela's own ticket tax invoices (decision 468) need it; a lawyer on payment requests into venues' own merchant accounts, acceptance by SMS code and guest data; ask Fonepay, Khalti and eSewa the same; meet the party palace federation and EVAN. From 4 December 2026, once P1 can be shown.
- **Phase K0's ground work** (doc 12, doc 24): beside the palace visits, about 20 vendors across the four groups and 10 families who hosted a function in the last year, with doc 24's questions; the Pro price chosen from their answers; the lawyer's seven questions, the PAN and E-commerce ones before K2 lists anyone; `mela.com.np` once the Nepal company exists (decision 1097). In December.
- **Mela Business has run on the Android emulator and the iOS simulator, not yet on a phone** (decisions 989-994): signing in, switching organisation, a switch with no connection, signing out, the keyboard, the sign-in screen in Nepali, settings (the language switching live and saved to the account, the theme, and the app lock with Face ID on iOS and a PIN on Android, as the app opens and from Settings), several accounts (adding one with the two-step code, going back at the code, switching, signing out of one and of all). Since ADR 0015 it signs in by a code only, walked on the simulator; nothing of a password is left to walk. Locking after five minutes in the background, a fingerprint on Android and eight accounts on one phone have only been proved in Jest.
- **Both apps have run on the Android emulator, not on an Android phone** (decision 1053, 23 Nov, `Mela_Pixel`, Android 16).
  - **Mela:** Discover, Search with results, an event, the picker, checkout up to Pay, sign-in by code as the seeded buyer, Tickets, an order's QR codes, Functions and Account, and the notification prompt (answered Don't allow). The tab bar, Search's head, checkout's keyboard, leaving a checkout and the wallet line were fixed on the way. Not yet seen on Android: Stripe's sheet and Google Pay (the seed's stand-in account), a push arriving, the family pack (B5), help and rights (B6), links opening from the browser (M0's fingerprints), offline.
  - **Mela Business:** rebuilt and signed in as `manager@mela.com` to Home; `@mela/i18n`'s golden file equal on Hermes, all 325 cases. Its other tabs, the door's camera, printing and the app lock weren't walked on Android this time.
  - **Checkout under a docked keyboard is unproven.** The emulator's keyboard floats while the Mac's keyboard counts as a physical one, so the fields' padding was seen working on Mela Business's sign-in, not on checkout.
  - **The emulator has a screen lock, PIN 1234** (set for the app lock's test, owner guide). After a cold boot the owner unlocks it; an agent doesn't type device passcodes. Its screen goes dark quickly and its window then looks blank: `adb shell input keyevent KEYCODE_POWER` wakes it.
  - **Metro left running by another session can serve a build that draws nothing.** Mela Business stayed blank on an old Metro until its Metro was restarted.
- **Decision 994 has run on the iPhone simulator only**: the encrypted databases, the offline notice (shown by setting TanStack Query's online state by hand: a simulator can't lose its connection, so opening offline from the kept answers is unproven), Inter, `@mela/i18n`'s golden file on Hermes, invitations, deleting the account, sessions the API ends and a reinstall. Android needs a new development build (SQLCipher and the fonts are native), and runs when the owner asks. Nepali uses the phone's own Devanagari font; doc 23's Noto Sans Devanagari isn't embedded yet.
- **Native Google and Apple sign-in are unproven** (decision 985): the API accepts tokens issued to the apps, but no app has signed in with either. They need M0's client ids, `GOOGLE_NATIVE_CLIENT_IDS` and the Apple values, and a phone. In M1's sign-in slice.
- **A reinstall leaves Mela Business's old database keys in the Keychain** (decision 994): the first launch after an install signs the last install's session out, forgets its theme and lock, and deletes any database file, but iOS's secure store can't list what it holds, so each account's key stays behind, unused, 64 characters apiece. The same account signing in again reuses its key. Clearing them needs a list of the accounts kept somewhere outside the Keychain.
- **The dashboard's links don't open Mela Business yet** (decisions 992, 994 and 1002): the dashboard serves `apple-app-site-association` and `assetlinks.json` and the app claims `app.melatickets.com`'s venue pages and invitation links, but the files are Not found until `APPLE_TEAM_ID` and `ANDROID_CERT_FINGERPRINTS` are set on the dashboard's Vercel project (M0), and a link is verified only for a build signed by that team, which claims the domain only when `APPLE_TEAM_ID` is set for the build (a development build without a team can't carry the entitlement). Until then the dashboard's pages work in the phone's browser, and the app's screens open through its own scheme (`melabusiness://venue/bookings/:id`), which is how the simulator proved the mapping. A link that starts the app from closed is unproven: a development build's launcher takes it, so it waits on a release build. A link opened while signed out lands on sign-in and isn't opened after it. Android doesn't claim `/switch`, as its filters can't match the query. An invitee with no account makes one on the dashboard's page, as the app has no sign-up.
- **Mela Business closed while adding an account with two-step keeps the first account's copy** (decision 991): two-step puts the account in use aside until the code is in, so a phone that quits there opens signed out. The first account is still signed in on the API and kept on the phone, and comes back to the account sheet with the next sign-in rather than at once. Going back with Cancel restores it.
- **Android after the UI pass (decision 1081).** Both apps walked on the Android emulator (`Mela_Pixel`, Android 16) in light and dark: Mela Business's tabs, the ticket form, the calendar sheet and the ink time dialog, the long picker with search, a ticket's eleven-action menu, dragging a ticket and back, the palace's sheets; Mela's Discover, event, ticket picker, organiser, Tickets, Account and its menu, sign-in, complaints and Find my tickets. Not walked on Android: the door's camera, checkout's Stripe sheet, the family pages. **If every screen comes up blank on Android** with `FE_OVERFLOW` in logcat, Metro's cache is serving a stylesheet Uniwind can't apply there: restart that app's Metro with `--clear`. Gradle needs `JAVA_HOME` at a JDK 17 (`/opt/homebrew/Cellar/openjdk@17/…`), and a freshly booted emulator resolves no app until its screen is unlocked once.
- **The phones' second pass (decision 1082) ran on the iOS simulator** (iPhone 18 Pro, light), after the owner's review on a real iPhone, **then on the Android emulator** (decision 1083). Walked: the larger type, the 42-point segments, Bookings' count, pill counts, a swipe to Call and the context menu on a family, the organisation sheet over the blurred page, the booking's paired buttons, Mela's centred empty Tickets tab. On Android (`Mela_Pixel`, Android 16, light and dark, English and Nepali, both apps against `pnpm dev`): the type, segments, counts, swipes on Orders, Events and Bookings, long-press sheets on orders, families and tickets, the picker and form sheets, labels that focus, the edge swipe back, the centred empty list, the category "+" and Mela's tabs and family sheet. Fixed there (1083): the blurred backdrop (solid grey where a phone can't blur), Android's menu sheet without icons, a swipe action's colour showing through a fading row, Orders' and Events' "No X yet" under a search, and Security's cut heading. **On a real Android phone:** both apps' release builds (`74bba353`) installed and worked on the owner's Redmi Note 11 Pro 5G (HyperOS 1.0) on 24 Nov's evening, though not walked step by step there. HyperOS refuses `adb install` even with Install via USB on; an APK pushed to `/sdcard/Download/` installs from its file manager. **Not yet seen:** Mela's signed-out Tickets tab on Android (the emulator's Mela was signed in). **Seen once, not again:** after switching the emulator's window blurs off and on, the organisation sheet opened empty (a strip at the foot); four tries from a fresh start, after a swipe and after a long press didn't repeat it. **Left as Android draws them:** confirmations (Discard your changes?, Cancel by the terms) are AppCompat's alert, square with capitals, not Material 3's dialog, as the app's theme is `Theme.AppCompat.DayNight`; Mela's family forms are still boxed fields, not grouped rows. **Left as they are:** Mela's own lists (Tickets, Discover, a family's guests) have no long-press menus or swipes yet; the Events tab's menu has no cancel or duplicate (cancel needs the event's readiness and a typed confirmation, and the app has no duplicate), an issue's menu no assign (it needs the assignees), and pools no menu (their only action is the row's own); the door's guest search's Let in has no test of its own; money due offers a reminder and a payment but no call, as `MoneyDue` carries no phone; the takings by cashier and most of the console's lists have no menus, as they have nothing beyond the row's own tap; the money lists (takings, money due, functions) are day groups rather than a paged list, so they have no count line. A swipe also fired the row's own press at first (Gesture Handler doesn't cancel React Native's press under a swipeable), opening what it revealed actions for; the row now holds its press back at the end of a drag and on a tap that closes it, checked on the simulator but not yet by hand on a phone. The API with a booking's `currency` (1079) and the lists' `counts` (1082) is live at `82ea3403`, so phone builds from this pass read the live API. **The owner's iPhone has Release builds of both apps** at `74bba353` (personal team, 24 Nov evening, so until 1 Dec), talking to the live demo; they replaced the development build of Mela Business that loaded from this Mac's Metro. Built with `APPLE_PERSONAL_TEAM=<team id>`, `expo prebuild -p ios`, `pod install` and `expo run:ios --device <udid> --configuration Release --no-bundler`, with no address set (1084). A development build on a phone works only on the Mac's Wi-Fi with Metro and `pnpm dev` running and `EXPO_PUBLIC_API_URL` set to the Mac's address before `expo start --dev-client`.
- **The phones' UI pass (decision 1080) ran on the iOS simulator only.** Grouped forms, the date and time sheet, the tick-list picker, dragging tickets and categories, the brand colour and the new skeletons were walked in both apps on the iPhone 18 Pro simulator, in light and dark, with Jest for every form (Mela Business 421 tests, Mela 81). Not yet seen then: Android (since walked, decision 1081), a real phone, Dynamic Type at the largest sizes, and Nepali in the new pickers. What's left as it was:
  - iOS's time wheel draws a 12-hour clock with am and pm on a phone set to it, though the pills over it say 18:00: `locale` doesn't reach the spinner. The palace's shift times (`ClockField`) are iOS's compact time pills, as they hold minutes after midnight, not an instant.
  - A family's gift date in Mela is still Bikram Sambat's year, month and day as three menus (`bs-date-field.tsx`), as the calendar is AD first with BS under it.
  - `PhoneField` has no row of its own in a group: in the box office's buyer it is a boxed field inside the card.
  - Mela's forms (checkout, sign-in, the family's) keep a label over each boxed field, by design: only Mela Business's forms are grouped.
  - The organisation's brand colour (one of ten) is Mela Business's accent for the whole team; a palace that picks Red keeps Mela's own. The dashboard on the web is unchanged.
  - The cache's lost-key recovery (decision 1080) deletes a database its key no longer opens, a door's unsent scans with it, as before; it now keeps the new key, so it happens once rather than at every launch.
- **Mela Business has every tab of the palace's day** (decisions 995 to 1000), with these left on the dashboard: a receipt printed (the app shares it), the bookings list's hall filter and order, a reason when cancelling an enquiry, and a range of days of your own for takings or functions. The family's page link is built in the app (`EXPO_PUBLIC_WEB_URL` + `/ne/f/:id`) rather than sent by the API, as the dashboard builds it too.
- **Decisions 995 to 1000 have run on the iPhone simulator only, in a development build**: the tabs, header, organisation sheet, Today, the calendar, the bookings, a booking's quote, agreement and schedule, the money and the functions. Printing went as far as iOS's print options (the simulator has no printer); a real AirPrint printer, and Android's print service, haven't been tried. Android's two dialogs for a visit's date and time (decision 997) haven't been seen, nor WhatsApp and Viber opening with the quote's message (the simulator has neither, and says so). The share sheet didn't open when chosen from an alert, as iOS can't present it while the alert is dismissing, so the app opens it straight from its button (decision 999). Twice a tap on a sheet's button straight after typing only put the keyboard away, under the simulator's injected taps; Return sends those forms, and it wasn't reproduced by hand. The slot sheet's Cancel is iOS's bar button (`Stack.Toolbar`), so Android's sheet closes with the system's back until it is checked there; a refusal from the API (a slot taken a moment earlier) is covered by tests, not yet seen on a phone. Android's Material tabs, and the splash screen (which shows only in a release build), haven't been looked at. A change to `app.config.ts` reaches a development build only through `expo prebuild` first, as `expo run:ios` keeps the native project it finds.
- **Mela Business's door (decision 1005) has run on the iPhone simulator only, which has no camera**: search, a pass's count, undo, and offline scans sent on reconnecting are proved there; reading a real QR, the torch, haptics felt in a hand, Android, and the 300 ms target wait on the test phones and the camera spike (decision 971), which may swap `code-reader.tsx` for VisionCamera. Late arrivals, a whole order and every door's count came in decision 1006, proved in Jest, as the simulator can't read a pass's QR to bring one back. The verdict's sound (decision 1007) played on the simulator; how loud it is at a door, and that a phone on silent stays silent, wait for a real phone. **The background task that sends waiting scans (decision 1007) has never run:** the iOS simulator can't run background tasks, so it needs a real phone left with scans queued and the app in the background; iOS decides when, often not for hours. It sends only the account in use's scans, and skips doors saved before the vault's third migration (they have no organisation until the door is opened once). A database whose key is lost starts afresh and loses unsent scans with it. The door lists the organisation in use, where the web door lists every organisation's.
- **No push has reached a phone yet** (decision 1001). A token comes from Expo only for a build with an EAS project id (`EAS_PROJECT_ID` in `app.config.ts`), which waits on M0's Expo account; until then the app registers nothing, Settings says "This build can't receive pushes", and the API sends every push to Mailpit (`<user id>@push.localhost`). The simulator proved the offer, iOS's prompt, the switches and a tapped push (`xcrun simctl push`) opening its screen; Expo's service, Apple's and Google's delivery, Android's channel (`default`, made by the app) and Android's prompt haven't been tried. Expo's push receipts aren't read: a token that dies after its ticket said `ok` is dropped only at the next push that names it. A push to an account signed in on a phone but never switched to there since the app was installed isn't sent: an account registers at sign-in and at each switch. The morning job runs once at 07:00 in Nepal and not again if it fails; a worker down until after 11:00 sends that day's nothing.
- **Mela Business has no crash reporting** (decision 994): `@sentry/react-native` 8.28.1 aborts a React Native 0.88 debug build as it loads, as Fabric's interop looks for `RNSentryOnDrawReporterManager` and the class is registered as `RNSentryOnDrawReporter`. It waits for the release builds, where a newer Sentry or a release build may not hit it; until then an app crash reaches no one.
- **The app switcher shows Mela Business's last screen even with the lock on** (decision 990): the lock falls when the app comes back, not as it leaves. Hiding a screen from the switcher and from screenshots is doc 23's `expo-screen-capture` work, for codes, backup codes and the sagun ledger, in their slices.
- **Signing out of Mela Business with no signal leaves the API's session alive until it expires** (decision 989): the phone forgets it at once, and the request that ends it on the server is lost. Anyone holding the phone can't use it, but the dashboard's device list still shows it until then. Retrying it on reconnecting needs it kept outside the account's database, which signing out deletes (decision 994).
- **Mela Business's box office (decision 1008) has run on the iPhone simulator only.** It prints through the phone's own printing (AirPrint, Android's print service) or shares the PDF; Bluetooth thermal printers over ESC/POS wait for the December visits to name the printers box offices use. It lists the organisation in use, where the web door lists every organisation's, so a seller of two organisations switches first. M4's exit test lets a ticket in at the door on another phone: the app's door lists today's events only, so a sale for a later event is scanned at the web door or on its day. Three test sales were left in the development database at Dhun Live (`ML-7JKFHA`, `ML-EDXASS` and `ML-QNU792`, the last made through the API to show the organiser Home updating live); `pnpm db:reset` puts the seed back.
- **Mela Business's organiser Home (decision 1009) has run on the iPhone simulator only.** Since decision 1015 its figures, attention lines, events and orders open where their detail lives (Money, Orders, the event, Issues).
- **Mela Business's orders (decision 1010) have run on the iPhone simulator only.** An order has no timeline on the phone yet: its sentences live in the dashboard's `order-labels.ts`, typed to next-intl, and move to a shared package when the phone shows them. A refund was quoted on the simulator but not sent, to keep the seed; the seed's Riverside orders have no payment, so they offer no refund: M5's exit test needs an order bought on the storefront with Stripe's test card (`pnpm stripe:listen` running), then refunded from the app. Khalti and eSewa sales at Dhun Live can be refunded, by hand by Mela's staff (decision 465).
- **Mela Business's issues (decision 1011) have run on the iPhone simulator only**, and nothing was changed there, to keep the seed: triage, replies, notes and logging are proved in Jest. A lost report and a found item are matched on the dashboard; the phone doesn't make the match yet.
- **Mela Business's Money for organisers (decision 1014) has run on the iPhone simulator only**, as Admin, who is only an admin at Dhun Live, the one seeded organisation with a rupee balance: asking for a payout and taking one back are proved in Jest alone. The owner's identity and bank check (its documents and bank letter) stays on the dashboard, under Settings, Payments, and the app says so.
- **Mela Business's events (decisions 1012 and 1013) have run on the iPhone simulator only.** Nothing was published or cancelled, to keep the seed: the lifecycle and the refund run are proved in Jest. Still the dashboard's: scheduling a publish, setting an event up (M6), the guest list's download and its CSV template. The run left this in the development database (`pnpm db:reset` clears it): three guests on Riverside Festival 2027 (Kiran Rai, taken off; Sunita Lama and Bikash Thapa, from `riverside-guests.csv`), and the VIP entrance saved unchanged. The simulator's Files holds that CSV under On My iPhone.
- **Mela Business's design system (decision 1015) has been seen on the iPhone simulator only**, in light and dark, in English, with Nepali checked on Functions, Settings and the account sheet: every tab and the booking, order, issue, event, door, box office, function sheet and takings pages, and the payment, plates, visit, hold, gate and buyer sheets. Not yet seen: Android (its tab bar, ripples, Material Symbols, HeroUI's Select as a sheet), Nepali on every screen (Devanagari is cut short sooner in one-line rows), Dynamic Type at the largest sizes, the long-list picker's search with a real team of a hundred, and the refund sheet's ticket list (no seeded order had anything refundable). iOS sizes the native tab bar's symbols itself, and the bar does not minimise on scroll. A Release build's start has not been measured since the session fix. Jest stands in for HeroUI's Select (`test/setup.ts`), as its menu measures the field on screen, which Jest never lays out; a picker's look is proven on the simulator only.
- **An organiser's pushes (decision 1016) have run in the integration tests only**: no build with an EAS project has received one yet (M0). A sell-out is a pool that sold and allocated places fill; a ticket on several pools is out when any one is, and one raised and sold out again pushes again. A first sale is the event's earliest paid order that wasn't a guest's, so a box office sale can be it.
- **Mela Business's account settings (decision 1017) have run on the iPhone simulator and in Jest only.** Nothing that changes the account was done on the simulator, to keep the seed: two-step set-up, disconnecting, signing out a device, leaving and creating an organisation are proved in Jest against the screens, and their calls are the dashboard's. Connecting Google or Apple from the phone waits on M0's client ids, so Security sends that to the web. The terms open in the phone's browser, not an in-app one. A Release build of the dev client once left the prebuilt React core, Hermes and Expo's precompiled modules in their Release flavour while their markers said Debug, so the next Debug build failed to link (`Sealable`, `RCTReconnectingWebSocket`), then crashed at launch (Hermes's `CDPDebugAPI`, a bus error in `ExpoViewProps`). Writing `Release` to `ios/Pods/React-Core-prebuilt/.last_build_configuration` and `ios/Pods/hermes-engine/.last_build_configuration`, and `release` to each `ios/Pods/Expo*/artifacts/.last_build_configuration`, makes the next build swap them back; it takes two builds, as the modules are copied into the app before they're swapped.
- **Mela Business's Team (decision 1018) has run on the iPhone simulator and in Jest only.** Inviting, sending again, withdrawing, changing a role and removing someone are proved in Jest; on the simulator the menus and sheets were opened and nothing saved, to keep the seed. General and Plan and limits joined it (decision 1019); branding, the public profile, payments, the rupee check, tax and activity are still the dashboard's, so Settings doesn't list them. Activity waits on `describeAuditEntry` moving out of the dashboard, where it is typed to next-intl.
- **The iPhone simulator's iOS 27.2 runtime lost its dyld shared cache** (23 Nov), so an app launched straight after an install died in `dyld` with "Library not loaded: /usr/lib/libSystem.B.dylib". `xcrun simctl runtime dyld_shared_cache update com.apple.CoreSimulator.SimRuntime.iOS-27-2` rebuilt it, and a launch after restarting the simulator works; a launch right after `expo run:ios` installs may still fail once.
- **Mela Business's venue setup (decision 1020) has run on the iPhone simulator and in Jest only.** On the simulator, as Admin at Utsav Party Palace, every form was opened and one add-on was added and removed; nothing else was saved, to keep the seed. Saving a hall, shift, package, peak price and the terms is proved in Jest against the forms, and the calls are the dashboard's. Still to come: the venue's three setup steps as a strip with links (the app shows what's left as one notice), Android's time dialog (built, not yet run on the emulator), and the shift clock in Nepali digits on the picker itself, which follows the phone's own 12- or 24-hour setting while the lists write the 24-hour clock. The shift and percentage rules both apps use now live in `@mela/contracts` (`shiftEnd`, `endsNextDay`) and `@mela/i18n` (`parsePercent`, `percentFieldText`); each app keeps only how it writes a clock. (Settings' shared `building.2` symbol is fixed: decision 1021.)
- **Mela Business's Branding, Public profile, Activity (decision 1021) and sign-up (decision 1022) have run on the iPhone simulator and in Jest only.** Nothing was saved on the simulator, and no account was made there: saving a colour and a profile, the activity filters, and signing up with the emailed code are proved in Jest. The app's order timeline now uses `describeOrderEvent` from `@mela/i18n` too, in place of its own copy of the dashboard's sentences. The simulator's text injection drops what follows an "@" when typed in one go; type an address in pieces there.
- **Mela Business's Payments, Tax and rupee check (decisions 1025-1027) have run on the iPhone simulator and in Jest only.** On the simulator, Riverside's Stripe was already active and Dhun Live's check was being checked, seen as Admin, so nothing was connected, saved or uploaded: connecting Stripe in the in-app browser, saving VAT or a PAN, and adding a document from Files are proved in Jest against the screens, and the calls are the dashboard's. Stripe returns to the dashboard's own address inside the in-app browser, which says to sign in there; the person closes it, and the app asks Stripe where things stand. A return into the app waits on M0's associated domains. Android's Custom Tabs and document picker haven't run on the emulator.
- **Mela Business's event setup, attendees and issues (decisions 1023, 1024) have run on the iPhone simulator and in Jest only.** As Admin at Dhun Live, every page and form was opened. One option was added from a starter and removed again; nothing else was saved, to keep the seed. Creating an event, saving tickets, options, pools, codes and settings, and the ticket rules are proved in Jest, and the calls are the dashboard's. The photo picker opened, but no image was uploaded. Not in the app: promo code batches and a ticket's own image, which the web sets; reordering is up and down in a menu, not a drag. Android's photo picker and date dialogs haven't run on the emulator. The new-event wizard checks a step with `trigger`, so it checks each change too (`mode: 'onChange'`); without that, a fixed field's message stayed.
- **Mela Business's console (decisions 1029-1032) has run on the iPhone simulator and in Jest only.** Every `/platform` page is built but an organisation's "View as organiser", which switches the account into that organisation's read-only view; the app's organisation switcher doesn't show or end such a view yet, so it stays the web's. On the simulator, as Admin, every page, menu and sheet was opened; nothing was listed, decided, paid, merged, published or changed, to keep the seed. Those are proved in Jest against the forms and their API rules. A check's account number wasn't opened, no reply sent and no bank file made, as each writes to the log or moves money's state. `support@mela.com` has no two-step in the seed, so seeing the console as support needs two-step set up first.
- **Buyer accounts are half-built (decision 1033).** The API reaches orders and family pages through an account's proved contacts, proved by integration tests. Signing in by an emailed or texted code is built in the API for buyers (decision 1034) and in Mela (decision 1035). The storefront's sign-in, account, My tickets, My functions and contacts are built (decisions 1046, 1047), but without Google and Apple: their callback lands on the API's host, so its cookie would be the dashboard's, and they need M0's client ids and a callback through the storefront's own `/v1`. Since ADR 0015 an account made by a code joins a team as it is, and meets two-step at its first protected action; an account made by a mobile can't yet add a sign-in address, only contacts. Still to come: the app's 60-day session, and the privacy notice's words for accounts (the cookie notice says what signing in sets). The account's copy and deletion are on the storefront's account too (decision 1052), so a team member's account is told there, before any code, to close it from Mela Business or the dashboard. A contact's emailed code reuses Find my tickets' email, which says it opens tickets.
- **Mela, the buyers' app, is past B2's tickets (decisions 1035, 1036).** Built and seen on the iOS simulator: Tickets, an order's QR codes (opened offline from the encrypted cache), its calendar entry, sharing, PDF and invoice, sign-in by code, Find my tickets, the account's contacts, name, language and theme. Not yet: Google and Apple (M0's client ids) and the 60-day app session. Android is run on the emulator (decision 1053). Universal links (decision 1040) and tickets kept on the phone (1041) are built; the storefront's link files answer Not found until `APPLE_TEAM_ID` and Mela's `ANDROID_CERT_FINGERPRINTS` are set on its project, and Android 11 and earlier open event links in the browser. The calendar's form was seen on the simulator but not saved, as nothing is saved on it. Mela's Metro runs on port 8082, beside Mela Business's 8081.
- **Mela's discovery and checkout (decisions 1038, 1039) are built and seen on the simulator up to paying.**
  - **Stripe's sheet has not been seen.** The seed's organisers have a stand-in Stripe account (`acct_seeded_riverside`), so starting a payment answers `PAYMENTS_UNAVAILABLE`. To prove the sheet, Apple Pay and Google Pay, connect an organisation to a Stripe test account and buy on the simulator against a database other than the seed's.
  - **Apple Pay's merchant country comes from the currency** (GBP is GB, USD is US, AUD is AU), because the API doesn't name the connected account's country to the app.
  - **Khalti and eSewa** read "coming soon in the app": their in-app browser return (decision 976) isn't built.
  - **Not yet built:**
    - when the API sets `TURNSTILE_SECRET_KEY`, Mela's checkouts will be refused, since the app sends no bot-check token;
    - the event page's Save and following an organiser.
  - **Holds left behind:** holds a crash or a closed app leaves count against the phone's three until they expire.
  - **First tap on Pay:** on the simulator, the first tap on Pay after typing sometimes only dismissed the keyboard. It's unconfirmed on a device.
- **Mela's families and guests (decisions 1042-1045) have run on the iPhone simulator and in Jest only.**
  - **The exit test passed on the simulator** (23 Nov), with the API cut off by a local proxy for the offline part. It made a test Pasni for the Shresthas at Utsav (held, its quote accepted by code), a household on it that answered in Mela, five gifts on the Shresthas' wedding, and a blessing let through. All of it was deleted again but four `audit_log` rows, which the log's trigger keeps on purpose: "Shrestha family" changed by `manager@mela.com` and by SMS code, on booking `01a208a1-0a01-71bc-8518-ecfaba241f15`, which no longer exists. `pnpm db:reset` clears them. The code texts are still in Mailpit.
  - **The background task hasn't been seen to run.** `mela-gift-send` is registered, but the simulator was never made to fire it. On a phone, iOS and Android choose when it runs. Until then, gifts go while the table is open, on returning to the app and on reconnecting.
  - **Blessings will be refused** once the API sets `TURNSTILE_SECRET_KEY`, as Mela's checkouts will be (doc 16): the app sends no bot-check token.
  - **Links from the storefront** open these pages only once the link files exist (M0, as decision 1040). On the simulator they open through `mela://`.
  - **A household's pass needs one read with signal** before it opens offline at the gate: the invitation is kept on the phone from the first time it opens.
  - **Not tried yet:**
    - the sagun QR image, from the phone's photos (the picker is built; nothing was uploaded, to keep the seed);
    - delegates added or changed, and a household edited by the host (proved in Jest);
    - Android;
    - Nepali on every screen.
  - **What the family gave** takes a day in this Bikram Sambat year or the two before.
  - **Simulator typing:** its text injection drops characters typed fast into a field that re-renders as it changes, such as the ledger's search. One test gift was saved as "Test gi". Type in pieces there.
- **Mela's help, rights and pushes (decisions 1048-1051) have run on the iPhone simulator and in the integration tests only.**
  - **The exit test passed on the simulator** (23 Nov): a report from Grace Hopper's Riverside order, Admin's reply, the push in Mailpit to `<user id>@push.localhost` opening `/problem/<reference>`, and the same push through `xcrun simctl push` opening the reply from a cold start; Grace answered back. A stand-in `device` row stood in for the token no build can get yet. The report and its messages, a test complaint, the stand-in row and a throwaway account deleted from the app were removed again; Grace was left signed out on the simulator, which also wiped the orders the phone kept (decision 1041). Expired lookup codes and sent outbox rows remain.
  - **No real push has arrived.** No build has an EAS project (M0), so Account › Notifications says the phone can't receive them, and the offer over Tickets asks iOS but registers nothing.
  - **The day before hasn't been seen on its schedule**: the reminders' 15-minute run writes it from 10:00 to 21:00 on the event's clocks, proved in tests only.
  - **Problems you reported** lists reports made from the account and those made with an address it proved. One made signed out with an address the account never proved is followed by its emailed link only. Reporting signed out emails the link and shows nothing more.
  - **The legal pages** open the storefront's current text, which doesn't speak of accounts yet (B1).
  - **Account scrolls back to its top** on coming back from a screen opened from it.
  - **An order kept on the phone and the same order through the account** both show, as two rows of the same event (decision 1041, before B6).
  - **Not tried yet:** Android; Nepali on the new screens; a real email's code for deletion outside Mailpit.
- **The storefront's `promo-field.spec.tsx` timed out once in the pre-commit hook** (22 Nov, with every app's tests running at once and the iOS simulator up): one `vi.waitFor` in Chromium ran out of time, then all ten passed run alone. A wait sized for an idle machine; widen it if it fails again under load.
- **Two dashboard browser tests were flaky, and are fixed** (24 Nov, after failing the gate on `1eda58e9` three runs in four): `settings.spec.ts` typed into the About field while the profile form, its route's own client component, was still claiming the server's markup after the shell had hydrated, so the text landed in front of what the server sent; it now types until the field holds exactly that and the save bar shows (`change`). `tax-invoices.spec.ts` looked for any link named "Entertainment tax", which mid-navigation is the breadcrumb as well as the Finance tab; it now looks among the tabs. Both kinds are now headed off at the source: every form waits for hydration (decision 1103), and a test that still flakes passes on its retry and is named by the gate rather than failing it (decision 1102). Once (on `095c03a7`) the API's coverage run found "No test files" and reported 0%, with all 237 files in place; the next run passed.
- **`pushes.test.ts`'s "the team's morning" fails late in Nepal's day** (seen 23 Nov at 22:16 in Kathmandu): it holds today's evening shift, which the API rightly refuses once that shift has begun (422 where it expects 201). The test should hold a slot that is still ahead, or fix the clock before it books.
- **The pre-commit hook's unit tests time out under load** (23 Nov, many times while two worktree agents built and Metro ran): `@mela/web#test` and `@mela/pricing#test` fail with timeouts, not assertions, and pass on the next commit attempt. Nothing in either package had changed. If it shows up on a quiet machine, look at the property tests' run counts first. Since decision 1102 the hook and the gate run Turborepo at half the cores, after the gate's first run on 24 Nov had two storefront component tests time out at a load of 30; if timeouts still come, lower it further before raising any test's limit.
- **The build Mac** has Xcode 27.2 with the iOS 27.2 simulator, and the Android SDK with a Pixel emulator, `Mela_Pixel` (20 Nov). Two things trip it: CocoaPods needs a UTF-8 locale (a Terminal has one; a bare shell needs `LANG=en_US.UTF-8`), and the emulator sometimes drops `adb reverse`, after which the app can't reach `pnpm dev` until `adb reverse tcp:4000 tcp:4000` runs again. watchman isn't installed, because Homebrew's `thrift` conflicts with it; Metro watches without it. Once, after Metro had run for hours, it missed a file `tsc --watch` added to `packages/door-core/dist`, and the app called an export that was `undefined` (21 Nov); restarting Metro with `--clear` fixed it. If a workspace package's new export is `undefined` in the app, restart Metro first.
- **Phase M's ground work** (doc 12's M0, doc 23): Apple Developer Program and Google Play developer accounts, personal for now (decision 979); the app ids `com.melatickets.business` and `com.melatickets.app` with Sign in with Apple, and the merchant id `merchant.com.melatickets`; Google OAuth client ids for iOS and Android; an Expo account and a Firebase project for Android push; `api.melatickets.com` serving the API; an iPhone and a low-end Android to test on; twelve testers for Google's closed test. Before M1's build reaches a phone.
