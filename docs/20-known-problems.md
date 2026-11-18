# 20. Known Problems and Open Requests

Everything known to be broken, unfinished or deliberately left out, and what has to happen outside
the code. Written for a reader who was not there when it was found.

`docs/STATUS.md` holds only what blocks the work in hand. This file is the whole register, and it
is not loaded into an AI session automatically. A fixed bug leaves this file; if it taught a rule,
the rule goes in the doc that owns it.

## Blocking a feature from being seen at all

- **No paid checkout in development gets past "Your details".** `pnpm db:seed` connects Riverside
  Events to `acct_seeded_riverside` (`apps/api/src/seed/shared.ts`), which is not a Stripe account,
  so Stripe refuses the PaymentIntent, `checkout-payments.service.ts` throws
  `PaymentsUnavailableError(NOT_CHARGED)` and the buyer gets a 409 `PAYMENTS_UNAVAILABLE`.
  **Nothing downstream has ever been seen**: the Pay button in place, Stripe Elements, the express
  wallets, the confirming screen, the real confirmation burst. `pay-button.spec.tsx` covers the
  button on a harness, not in the page. **It needs the owner:** a Stripe test-mode Connect account
  on the seeded organisation, with the seed pointed at it (doc 17).
  `pnpm prove:payment-plan <acct_id>` already takes a real account id.
- **The seeded stand-in account warns every hour.** With a Stripe key set, the hourly refresh
  cannot find `acct_seeded_riverside` and logs a warning. It changes nothing.
- **Only plain card payments have run on real Stripe.** 3D Secure, declined cards and the wallet
  buttons are unproven in a buyer's flow. Wallets also need HTTPS and a device with a wallet.
- **Cloudflare Turnstile is built and switched off** (decision 331). With no `TURNSTILE_SITE_KEY`
  the storefront loads no script, with no `TURNSTILE_SECRET_KEY` the API asks for no token, and the
  content security policy allows `challenges.cloudflare.com` only when the site key is set. Proven
  both ways with Cloudflare's always-passes test key; never against a real key. Until then nothing
  proves a buyer is a person — only three open checkouts per device and ten per address
  (decision 308) and 20 requests a minute. A script with rotating addresses can still hoard
  capacity, and a device that blocks `localStorage` looks new each time.
- **Platform actions email nobody until `SUPPORT_EMAIL` exists** (decision 330). Suspending an
  organisation, taking an event down, disabling an account and resetting 2FA each queue a notice
  that the handler drops with a log line. **Fixed on the deployment:** `support@melatickets.com`
  forwards to a real inbox through Cloudflare Email Routing, and `SUPPORT_EMAIL` and
  `EMAIL_REPLY_TO` are set on both Railway services. None of the four has been *seen* yet — doing
  that means suspending something in the platform console and reading the mail.
- **Apple sign-in has never run.** Apple only returns to HTTPS on a registered domain, so it is
  proven at staging and needs the Apple Developer Program. Its client secret is made at boot and
  lasts 180 days, so the API must restart within that (doc 16).
- ~~**Resend has never sent a real email from this codebase.**~~ **Mail works.**
  `mail.melatickets.com` is verified at Resend (`eu-west-1`, all four records), the deployment sends
  as `tickets@mail.melatickets.com`, and real mail has been **read in Gmail**: correct sender,
  **inbox not spam**, and the template renders — logo, header rule, detail table, callout, button
  and footer all intact. `runbooks/domain-setup.md` step 5 has the records and the DMARC entry
  Resend does not generate for you.

  **Two gaps remain, both narrow.** Only **Gmail** has been tried — doc 11 asks for Outlook and
  Apple Mail too, and they render HTML differently, Outlook especially. And the email read was a
  **two-step verification notice**, not a ticket: the ticket email is the one carrying a **PDF
  attachment and a cover image**, which is where attachment handling and image blocking show up.
  A ticket was scanned successfully at the door, so one was delivered; nobody has reported reading
  it in a client.

- **`api.melatickets.com` has no certificate, and nothing on our side explains why.** Railway has
  held it at `CERTIFICATE_STATUS_TYPE_VALIDATING_OWNERSHIP` through two domain creations and an
  explicit `customDomainIssueCertificate` that returned `true`. Ruled out from here: the `CNAME`
  matches `requiredValue` exactly and reads `DNS_RECORD_STATUS_PROPAGATED`; the record is DNS only,
  not proxied; there is **no CAA record** on the zone to block issuance; the service has a healthy
  `SUCCESS` deployment; and Railway's API asked for no `TXT` either time. While stuck, `http://`
  answers 301 and `curl -k https://` answers 404. **It blocks nothing**: every app proxies `/v1`
  server-side to Railway's generated `*.up.railway.app` URL, which is healthy, so the custom API
  hostname only matters for Sign in with Apple and the wallet buttons. **The owner's call was to
  leave it**, so do not spend another session re-testing the DNS: about 25 minutes of polling across
  two separate domain records already did. Two avenues remain, neither tried. Open a Railway support
  ticket with domain id `7dd139f7-8b5b-45d2-9739-a37c51e0a176`; or add a *different* hostname such as
  `api2.melatickets.com` and see whether the block follows the name or the service, which
  distinguishes a wedged domain record from something wrong with the service itself. **That second
  one needs the existing domain deleted first**: the workspace plan allows
  `networking.customDomains: 1` per service, and creating a second is refused outright. Recreating the
  domain changes the required `CNAME` target, so re-read it before blaming DNS
  (`runbooks/domain-setup.md` step 3).

- ~~**The storefront served a build older than the domain work.**~~ **Fixed and verified from the
  rendered HTML**: `/privacy` names `privacy@melatickets.com`, the organiser links point at
  `app.melatickets.com`, and no `*.vercel.app` string survives on the page. Three diagnoses, two
  wrong, and all three were real faults worth knowing about:

  1. **The Vercel env cutover was written as a script and never run** — only Railway's half was
     done, which is why sign-in started working while every rendered *link* stayed stale. Set now
     and verified by reading the values back, not by trusting the write's own reply.
  2. **`turbo-ignore` cancels a build when nothing in that app changed**, and `mela-web` had never
     had a successful deployment to compare against, so it fell back to `HEAD^1` and cancelled
     everything. A commit touching `apps/web` broke the cycle; a redeploy by id never can, because
     `projectSettings` overrides the ignore step only on a fresh build from git.
  3. **The actual cause: `turbo.json` ran tasks in strict env mode** with `typecheck` declaring no
     variables and `build` omitting `LEGAL_*`, so `LEGAL_PRIVACY_EMAIL` was stripped from every
     build however often it was set on the host (decision 390).

  **What guards it now, and what does not.** Decision 389 refuses a production storefront build
  missing `API_URL`, `WEB_URL`, `DASHBOARD_URL` or `STORAGE_PUBLIC_URL`. **It would not have caught
  the `LEGAL_*` bug** — those are optional by design — and it does not catch a *stale* value, only
  an absent one. A wrong URL still builds happily, so the proof is always the rendered page.

## Performance

- **The event page's LCP misses doc 11's 2.0s budget.** Measured 6 November 2026 from a production
  build under Lighthouse's mobile throttling (412×823, 4× CPU, 150ms RTT, 1.6Mbps simulated):
  **3.87s** in the stored trace, `.lighthouseci/lhr-1794003343958.json`, and **4.72s** as the
  three-run figure the CI assertion recorded. The element is the cover image.

  **The cause is request contention, not JavaScript weight.** The phase breakdown is TTFB 465ms,
  load delay 1,191ms, **load time 1,988ms** and render delay 225ms. The image itself transfers
  **5.2 KB**. So almost two seconds of the LCP is a 5 KB image *in flight*, on one origin against
  **27 script requests (432 KB)**, **112 KB of woff2 in two files** and 53 KB of CSS — 40 requests
  and 637 KB in all. The lever is request count and font bytes. An earlier note here blamed
  "~300 KB of framework no page owns"; the trace does not support it, because the shared framework
  is already parsed and the image is already `priority: High` in the observed waterfall.

  The owner is separately changing the font preload and the image's fetch priority; this entry is
  the diagnosis, not a claim about the outcome. The Lighthouse job warns at 2.0s and fails only on
  a regression, so this is visible without a red build every day.
- **The storefront's shared JavaScript is 293.2 KB gzip and no page can change it.** React DOM
  71.9 KB, Next's App Router runtime 44.8 KB, and a 73 KB chunk of React Aria and `Intl`
  formatting. Thirteen of the event page's seventeen chunks are those shared files, so its own
  contribution is **18.1 KB**. Getting under the baseline means changing decision 003 (the App
  Router) or 041 (React Aria everywhere). Doc 11 holds the budgets and the measurement method,
  and decision 338 replaced the old unreachable 200 KB event-page budget.
- **`/find-tickets` ships Zod's whole runtime**, 35.7 KB gzip of its 45.6 KB, to check one email
  address and one six-character code against the shared schema (doc 00's rule 8). `zod/mini` keeps
  the rule and loses most of the bytes, and it changes how every schema in `packages/contracts` is
  written, so it needs deciding rather than doing. Gated at 48 KB.
- **three.js is 129.8 KB gzip, in a chunk of its own**, in the storefront and the dashboard and
  absent from the door app. It is referenced by no prerendered output, so it is in no initial
  payload and neither of doc 11's page budgets is touched — but the storefront home page does
  download it, because the hero field is on screen at load. A hand-written WebGL2 path would remove
  nearly all of it, at the cost of a renderer to maintain (decisions 316 and 318).
- **Each dashboard render costs a few API calls.** A full page load asks who you are, the bell and
  the event list, plus the page's own data; an event's pages add the event and its readiness.
  Decision 286 took a fixed journey from 106 calls to 58. What is left worth doing: readiness
  reloads every ticket's stock on each event page, and the overview and ticket board ask for
  categories, tickets and pools separately.
- **The load target is unproven.** k6 through Docker proves 100 buyers for 1 ticket gives 1 sale;
  a plain host script ran 500 and 1,000 buyers with exact holds, no failures, about 195 holds a
  second and most buyers waiting 3 to 5 seconds. That is a dev build on a laptop against doc 03's
  200 holds a second and 300ms p95. A proper run needs k6 on the host against a production build.
  `core/http/pagination.ts` is `skip`/`take`, used by orders, attendees, the audit log and the
  platform console, and each listing also runs a parallel `count` over the same predicate. `Order`
  already has `@@index([eventId, paidAt DESC, id DESC])` and the `organizationId` equivalent —
  exactly the covering indexes a cursor would seek, and nothing uses them. At page 200 of a
  50,000-order event that is 10,000 rows read and discarded plus a full count. Not changed because
  it is a shape change across every reader and its contract, not a tweak; the fix is a cursor on
  `(paidAt, id)` for the deep pages and an estimated total.
  `scans.repository.ts`'s `manifestTickets` and `manifestAdmissions` have no `take`, so a full sync
  for a 50,000-ticket festival materialises every joined row in the API and ships it to a phone as
  one JSON body. The `since` cursor makes deltas cheap; the first sync and the 12-hour re-sync are
  not. `orderBy: { id: 'asc' }` is already there, so a page cursor is small — but it changes the
  door app's sync loop too, which is why it was left.
- **`/public/events` and `/public/events/:slug` send no `Cache-Control`.** Deliberate, not an
  oversight: the storefront already caches them with `'use cache'`, and an API-level cache on
  `:slug` would *extend* the minute a suspended organisation's or taken-down event's page can stay
  up (decision 118), which is a moderation delay rather than a stale listing. `:slug/availability`
  carries `max-age=3` because three seconds of a sold-out count is harmless. If a CDN is put in
  front at the gate, decide the take-down window first.
- **Search's venue and artist arms scan their tables.** Measured in decision 524: at 2,000
  venues and 5,000 artists the planner seq-scans both rather than use `venue_name_idx` and
  `artist_name_idx`, because it costs pg_trgm's word similarity like a cheap comparison. Through
  the index the artist arm takes 11 ms; scanned, 30 ms for a Latin word and up to 86 ms for a
  Devanagari one, so a whole search is 61 to 126 ms on that data. Harmless at today's size, where
  both tables hold tens of rows. The candidates are raising the operator function's cost (an
  extension object, so it needs checking on Neon) or an exact-word arm on a `tsvector` of names.
- **The card price job prices 200 events a minute.** Decision 523. Every listed event still to
  come is priced again once its price is a minute old, so at more than about 200 listed events a
  price can lag by a few minutes, and each costs four statements. Raise `PRICING_BATCH` or price
  on catalog changes as well, once listings number in the hundreds.
- **Twelve tables carry a lone `@@index([organizationId])` that the planner is unlikely to use.**
  One distinct value per tenant on the leading column, and several are already subsumed by a
  composite starting with the same column. Each still costs write amplification and disk. Settle it
  with `pg_stat_user_indexes` on a database that has seen real traffic, not before.
  `outbox-relay.service.ts` takes `FOR UPDATE SKIP LOCKED`, calls `queue.addBulk` for up to 100
  jobs, then marks them published — and with PgBouncer in transaction mode a server connection is
  pinned for the whole Redis latency. It is the only network call inside a database transaction in
  the API. Low risk, because `jobId` already makes a crash-after-enqueue safe, so the `published_at`
  write does not strictly need to be inside the lock; worth moving before a busy on-sale.
- **Holds and checkout completion use a 30-second transaction timeout against a pool of 20.**
  Deliberate (the comment says waiting for a connection is normal in a rush), but 30 seconds is a
  queue rather than a timeout: it turns overload into half-minute buyer waits instead of fast
  refusals. Measure under k6 on the host before changing it, and collapse `HoldsService.place` to
  one statement at the same time.

## Found by the whole-repository pass, not yet fixed

A second audit read every file (10 November 2026; doc 18 holds the first). What it fixed is in
`git log` and decisions 413 to 416. This is what it found and has **not** fixed, most serious
first in each group. Each was confirmed by reading the code; none is confirmed by a failing test
unless it says so. Delete a line when it is fixed.

### API

- **A draft event can email its guests.** Adding a guest is 60 a minute, an upload 5 in ten minutes, and each organisation has a daily allowance of guest emails (`guestEmailsPerDay`, stream B), but nothing yet decides whether an event nobody can buy from should send tickets at all.
- **OAuth tokens are encrypted from now on, and the ones already stored are not.** `encryptOAuthTokens` is on (decision 418), which covers every sign-in after the next deploy; rows written before it still hold Google's and Apple's tokens in the clear until that person signs in again. Nothing reads them, so nulling `access_token`, `refresh_token` and `id_token` once is safe. **The deployed database has none left:** every account row went with the demo data on 13 November 2026 (decision 612), so only a laptop's database can still hold them. **Not proved by a test:** no suite completes a real Google callback, so sign in with Google once on the deployment after it ships.
- **A promo change that loses to a payment in another tab gives back only the new code's use** (decision 419). If the checkout already had a different code, applying the new one released the old one's use first, so the old code's count is one short until the order confirms it, which `confirm` does without checking the code's limit. Rare, and the order is right; the count can pass `max_uses` by one.
- **Erasure is not proved fast against a remote database.** Its writes are a statement per table now (decision 419), but `erasure.test.ts` runs against a local database where a write per row also fits in five seconds; only the deployment's latency showed the old code failing, by reading it.
- **The hot paths still have room.** Decision 420 took a buyer's ticket list from 27 statements to 13, starting a checkout from 43 to 26 and a door sync from about 17 a scan to 3, and `query-budgets.test.ts` holds them there. What is left: the event is read twice on a public page (by slug, then by id), Prisma loads each `include` as its own statement (`relationJoins` is a preview feature, which doc 05 rules out), and each offline admission is its own transaction, by design. The guest import still takes stock one row at a time.
- **Lists that still skip by page number.** Orders, attendees, the audit log and the console's lists seek by cursor (decision 569). Promo codes, guests, issues, events, team members and the audience still read and discard every row before the page, which is fine at their sizes and is the next place to look when one grows. Past 10,000 matches those lists' total is a floor ("10,000+"), so their last page is only known by Next running out.
- **A first door sync that fails halfway starts again from the first page.** The manifest is read in pages of 5,000 and applied only when every page has come (decision 568), so a phone that loses signal keeps the manifest it had, and the next sync begins from page one. A 50,000-ticket festival is ten requests; resuming from the last page would need the pages kept between syncs.
- **Promo redemptions made before the keyed hash are not recognised** (decision 567): a buyer who used a per-customer-limited code before it shipped can use it once more. Their stored hashes are the old plain SHA-256 and cannot be recomputed from the email. Erasure still leaves the hash, which with the key no longer identifies anyone.
- **Prisma sends a transaction's queries at once, which pg 9 will refuse.** `pg` 8.23 warns "Calling client.query() when the client is already executing a query" from inside Prisma 7.10's interpreter during a transaction. Our own reads inside a transaction run one after another since decision 739. Whoever upgrades `pg` past 8 checks Prisma's support for it first.
- **`catalog` opens transactions in repositories** (17 sites, with `events`, `media`, `checkout` and `privacy`), and two of its repositories inject another module's service. Doc 11 says a use case owns the transaction; `orders`, `refunds` and `promotions` do. It is why a ticket price change cannot be audited in its own transaction.
- **Written out more than once:** an event's when and where for an email (3), and nine scheduler processors of one shape. (Retrying a write whose random code clashed is one helper now, `retryOnUniqueViolation`; the two lookup-code emails already share `LookupCodeIssuer`.)
- **What is left of the API's size warnings is in scripts and one parser.** No API source file is over the 300-line limit since decision 422, and `createAuth` is a page of composed builders. Still over: the seed's `seedCatalog`, `seedOptions`, `seedGuests`, `seedIssues` and `seedOrders`, which are long lists of data, and `parseCsv`, whose branches are RFC 4180's own; `basket.spec.ts` has one long `describe`.

### Dashboard, storefront and door

- **The event form still asks about eighteen things across its steps.** Its town now follows the listing city, and the ticket form folds its sale dates away (decision 602), but creating an event still shows fee mode, refund policy, age and listing before it exists. A first event could ask for a name, a date and a place, and leave the rest to Settings.
- **The same events repeat across the home page's shelves** while there are few of them: Featured, This week and On sale now can each show the same three.
- **On `next dev` the live indicator can sit on "Connecting"** after a full page load, though the stream opens and answers. Not seen on a production build; watch for it in the browser suite.

Decision 424 fixed the rest of this group. What it left:

- **The storefront's headings now load Archivo's width axis** (decision 423), which decision 373 had dropped for the event page's LCP. The preloaded file is 90 KB with it, beside Space Grotesk's 22 KB; its effect on LCP is not measured, and `pnpm lighthouse` or the deployed page will say.
- **The event's ticket table on a phone is untested by eye.** It now uses the dashboard's card layout (`data-cards`), and its category rows, which are a single cell across the row, have no slot of their own there, so they land as a plain muted line. Nothing automated looks at it.
- **Icon-only buttons on touch screens show no tooltip**, which is React Aria's choice: a tooltip opens on hover and focus. Their names are still read out.
- **Fifteen files are over 300 lines counted raw**, though all pass the rule, which skips blank lines and comments as `max-lines` is configured: fourteen API services and repositories and `apps/door/src/lib/use-door-event.ts`. Their comments are short since decision 425, so what is left is code; bringing them under is a split along their seams, as in decision 422.
- **History deliberately left in comments** (decision 425): the migration SQL under `packages/db/prisma/migrations`, whose checksums an edit would change, and one note inside `ticket-fall-scene.ts`'s shader source, where a comment is part of a string. A few comments still say "we" or "our".

### Contracts, emails, tooling and the docs themselves

- **Every email links a Google Fonts stylesheet**, which tells Google the reader's address in clients that fetch it, and the privacy page does not say so. Either say it on `/privacy` or drop the link and let the fallback stack carry the headings.
- **The Lighthouse budget for the event page's LCP is a warning only**, so it cannot fail a build however far it slips.
- **Nothing proposes dependency updates for the pinned Actions.** They are pinned to commit SHAs with their tag in a comment (decision 570), so a security fix to one reaches this repository only when someone bumps it. Dependabot opens pull requests, which this repository does not use, so it waits on the owner; until then, look at each action's releases when CI is next touched.
- **The API image's health check is unproven on a host.** The Dockerfile declares `HEALTHCHECK` against `/health/live`, and the image was built (1.05 GB, no sources or tests in it) and its packages import and its Prisma CLI runs, but the HTTP process was not started in it, so the check itself has not answered. Railway ignores a Dockerfile health check (it has its own, `/health/ready`), and the worker service runs the same image with no HTTP port, so it must be started with the check off where a host reads it.

### Infrastructure


## Found by the pre-launch hardening pass, not yet fixed

Five audits read the money path, auth and tenancy, inventory and the door, background work, and
the three frontends on 14 November 2026. Decisions 620 to 629 fixed what they found that was
worst; this is what is left, most serious first in each group. Each was confirmed by reading the
code. Delete a line when it is fixed.

### Money

- **eSewa's "not found" is read as "can never be paid".** A signed eSewa form that a second tab
  replaced before eSewa registered it (switching wallet, changing the promo) is forgotten, so if
  the buyer then pays the first form, nothing ever looks at that payment: no order, no refund,
  no alert. The window is the form's auto-submit, so it is short, but the loss is silent. The fix
  is to keep every reference handed out per checkout and to treat `NOT_FOUND` as over only once
  eSewa's session lifetime has passed since the form was signed.
- **A refund still waiting to be sent is held at the buyer's whole amount** (decision 622), which
  over-holds Mela's fee share for the few days it waits.
- **Door fees paid to Mela directly are credited as every unsettled fee**, including ones a payout
  already netted that hasn't been paid yet. The ledger still nets out, but staff can't enter what
  was actually received.

### Auth, tenancy and privacy

- **A buyer whose address staff corrected reaches that order by the old one.** Privacy rights follow the address an order was placed with since decision 806, so a typo fixed by staff leaves My data on the typo; support answers such a request by hand.
- **The staff view's record of pages read stops at 200 paths**, and the platform log keeps its first 2,000 characters (about 25 paths). Only pages that answered are noted since decision 807; a row per page would lift the limit.
- **A checkout started with someone else's address makes it known** to Find my tickets and My data until the checkout is cleared after 30 days. Codes to one address are capped at five an hour and twenty a day since decision 803, so this is a nuisance, not a flood.
- **People named as attendees can't download or erase their data.** Attendee emails and names on
  issued tickets and order items are no privacy key.
- **The door app's origin may make signed-in calls to every API route**, not only check-in and the box office. It is a Mela app people sign in to, so this only widens what an XSS there would reach; none is known. The storefront's half was fixed by decision 733.

### Inventory, events and the door

- **A different person signing in on a door phone loses the last person's unsent scans** (decision
  626 keeps that rule and now applies it after an ended session too). Those admissions never reach
  the server, so those tickets could be used again at another gate. A warning before the wipe, or
  sending them first under the first person's session, is wanted.

### Background work

- **One click can use all three of an order's SMS resends.** `RESEND` message rows have no unique key, so a retried resend job texts again. Key them by the outbox event id, and pass it as Resend's idempotency key for the email that goes with it (decision 624 added the key). A lookup code whose text timed out is kept since decision 804, so its retry texts nothing new.

### Frontends

- **Some refusals on the Nepali storefront are in English.** The ticket picker, the "My data"
  steps and an order's actions show the API's own words instead of `useProblemText`, so a sold-out
  or rate-limit refusal reads in English though `ne.json` has it; and `basket.ts` builds "Choose
  {option} for {ticket}." in English.

## Unproven or untested

| What | Note |
|---|---|
| The browser's address behind the `/v1` proxy (decision 589) | Proved against the API in `edge-address.test.ts`, with the header set by hand. That Vercel passes the header a `proxy.ts` sets on to a rewrite's destination is from Next's docs, not from the deployment. Set `EDGE_PROXY_SECRET` on all four, then compare `checkout.client_address` from two networks |
| Statement and lock timeouts on the database role | The pool now gives up waiting for a connection after ten seconds, but nothing ends a slow statement. A pooler in transaction mode refuses them as connection parameters, so they go on the role: `ALTER ROLE ... SET statement_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout`, on Neon, by hand |
| A paid order whose ticket job failed ten times | About 43 minutes of retries, then a failed job the console can retry for 7 days. Nothing yet sweeps for paid orders with no tickets, or alerts on the failure |
| Neon is unproven | Prisma transactions, parallel queries and advisory locks pass behind local PgBouncer in transaction mode, the same mode as Neon's pooled endpoint, but Neon itself has not been tested |
| The integration suite proves migrations on PostgreSQL 18 only | `postgres:18.6` in `test/support/global-setup.ts`. `pnpm check:migrations` fails on SQL newer than 17, but that is a check on vocabulary, not behaviour. Replaying the chain against the floor version is the real proof, and it needs the owner's answer on which PostgreSQL Neon gives them |
| Sentry has never run | The API's two processes and the three Next apps report server-side once `SENTRY_DSN` is set. No app has a browser SDK by decision 301, so a buyer's own JavaScript error is invisible. Source maps are not uploaded, so a stack trace will name built files until `withSentryConfig` is added with a `SENTRY_AUTH_TOKEN`. A missed webhook reaches Sentry through `reportProblem` (decision 624), but nothing alerts anyone until the DSN and an alert rule exist |
| The API image is 1.05 GB, and about 300 MB of that is Next.js | `better-auth` declares `next` as an **optional peer dependency** for its Next.js helpers, and `pnpm-workspace.yaml` has `autoInstallPeers: true`, so a production install of the API pulls Next and `@next/swc-linux-musl` — neither of which the API ever loads. `@sentry/nextjs` declares the same peer. Not fought, because the levers are an override or turning off `autoInstallPeers`, and doc 00's rule 9 forbids overrides and forced installs; the carefully-tuned version set is worth more than 300 MB of layer that Railway caches between deploys. The Prisma CLI, Studio and `pglite` are another ~140 MB and are deliberate: `runbooks/first-deployment.md` runs `prisma migrate deploy` from inside this image. Revisit if deploys get slow, by giving migrations an image of their own |
| Image storage is unproven on R2 | Waits for the release gate (docs 10 and 16). **`sharp` in the image is no longer part of this**: the image has now been built and run, and `sharp` works in it (libvips 8.18.7, a real webp out). What is left for R2 is whether a signed `Content-Length` is enforced the way SeaweedFS enforces it, and the bucket rules |
| The door app has never run on a real phone or real camera | Browser tests feed real QR frames to the real reader through a simulated camera and use Chrome's offline switch. A phone needs HTTPS. Doc 16 has the outdoor test and the iOS question |
| The door app's service worker only runs in a production build | So reloading with no signal needs `pnpm build` and `next start`, not `pnpm dev` |
| No browser test covers the door's "Not for today" screen | Entry windows are enforced online and offline (decision 320) and proved by unit and integration tests, but a seeded ticket with a window would either be a time bomb — the seed's day passes are fixed to July 2027 — or odd fixture data in the owner's demo. The door app's `Record<ScanOutcome, …>` makes an unhandled outcome a compile error, so what is untested is one line of copy and the window under it |
| Nothing automated proves the hero field or the confirmation burst draws | `motion.spec.ts` checks the motion vocabulary, `ticket-fall-flight.spec.ts` the burst's arithmetic and `celebration.spec.ts` that a canvas exists for a buyer and never for someone who asked for less movement. Whether WebGL produced the right pixels, and whether the loop really stops, is verified by eye. A regression that blanks the field shows as the gradient, which is a complete hero, so nothing breaks loudly |
| The browser suite runs with reduced motion, so no test sees anything move | Right for a suite that asserts behaviour, and also necessary: every spec signs in through a page running a 60fps WebGL loop. The honest cost is that the animated half of the work has no browser coverage |
| Reduced motion was reasoned about, not switched on | Every utility carries its own `prefers-reduced-motion` guard and a spec fails the build without one, but the OS setting has never been turned on against a running app. Doc 19 has it for the owner |
| Scroll-driven reveals are a young baseline | `animation-timeline: view()` became Baseline in October 2026 with Firefox 159. Every `reveal` sits inside `@supports`, so an older browser shows the section with no animation, which is the correct fallback. Nobody has looked at that page rhythm |
| The sign-in page's look is unproven on a phone | The form is taller relative to the window there, and the pool of page colour under it may not reach the foot of a long sign-up form |
| The brand picker is the only part of the UI pass with a browser test | `apps/dashboard/e2e/organizations.spec.ts`, which asks for the swatches by the `radio` role — exactly what the original bug had none of. The empty states, skeletons, the sticky bar and Finance's paging are untested |
| No screen reader pass has been done on checkout | axe and a keyboard-only test pass. Doc 04's VoiceOver pass is in doc 19 and Phase 8's audit. The payment step's heading focus has never run in a browser test either, because Riverside's stand-in Stripe account never reaches it |
| The declined 3-D Secure return path is fixed but unexercised | Only `redirect_status=succeeded` and `pending` now enter the confirmation poll, and `failed` goes back to the form with the declined notice (decision 371). It cannot be driven end to end without a real Stripe test account, which is the blocker at the top of this file. The nearest thing to a test is appending `?redirect_status=failed` to a checkout's address by hand |
| Server-side field errors are shown against a field on one form only | `attempt()` returns `meta.fields` as `fields` and `applyFieldProblems` in `@mela/ui` puts each on its own field (decision 557), but only the order drawer's buyer form calls it. Every other form still shows the form-level "The request is not valid" for a divergence between its schema and the server's, which shared schemas make rare. The storefront's checkout is the one to wire next, and it needs a way to word a server message in Nepali by field, since `errorKeyFor` there is keyed by Zod issue type, which the server does not send |
| On a slow or loaded connection the dashboard can reload itself, and a save in flight is lost. **Cause not found** | First seen with every RSC response delayed (a report's drawer: 7 reloads in 8 runs); seen again on 12 November 2026 on a loaded machine, in `tickets.spec.ts`'s arrow-key test, where the trace shows the second move's `POST …/move` aborted and a **plain `GET /events/<slug>/tickets` document request 87 ms after it**, with every RSC response a 200 `text/x-component`. So the page threw itself away, by script. **Ruled out by reading Next 16.4.3's router:** a different root layout (the dashboard has one), a deployment-id mismatch (one build), a non-flight or non-200 RSC answer, and a failed RSC fetch, which logs `Failed to fetch RSC payload` and the spec watches for it. **Not reproduced** by `e2e/slow-network.spec.ts` on a production build, with RSC and API answers delayed up to 2 s at random, the CPU throttled 8x, six arrow-key moves 250 ms apart, a guest added every 350 ms as a second source of live signals, and a report drawer taking three notes and a resolve (decision 562). That spec logs the caller's stack for every new document the page loads (the Navigation API), so the next failure names its cause; it stays as a guard. Still to try: `next start`'s 5-second keep-alive racing a reused connection (a reset socket is the one fetch failure that logs), and three workers' real writes rather than one |
| A frontend that needs a new API field still breaks if it is released on its own | `pnpm release` puts the API first and starts the apps only once it has succeeded (decision 614), which answers the outage of 12 November 2026: the signed-in dashboard returned 500 for everyone, because it parses `/v1/me` with `currentUserSchema`, which by then required `language`, and the API was two days old. `pnpm release web` alone can still do it. A field a frontend adds stays optional until the API that sends it is live |
| **CI is off, deliberately** | Decision 614: a push runs no CI and deploys nothing until Mela earns money, because the private repository's Actions minutes ran out on 12 November 2026. The local gate (`pnpm check`, `coverage`, `test:e2e`, `build`) is all that stands before `pnpm release`, so it has to be run on the commit being released. `gh workflow run ci.yml --ref main` runs CI by hand; making the repository public makes it free |
| Railway's link to `main` can drop silently, and then nothing deploys | Found on 12 November 2026: the api and worker services had **no branch connected to production** (Settings → Source showed "Connect Environment to Branch"), so no push since 10 November had deployed, with no failed or skipped deployment to show for it. Reconnected to `main`, with auto-deploy and Wait for CI on for both, and deployed by hand. The cause is unknown. Railway's Wait for CI note asks the owner to accept updated GitHub permissions, which is a likely suspect. After a push that changes the API, check the api service's Deployments list for that commit, rather than taking a green CI as proof |

## Traps when writing tests

- **`platform-policy.spec.ts`'s negotiated fee fails under `--repeat-each`.** It ends its override
  and expects one **Ended** on Lantern Rooms, and every earlier repeat in the same database leaves
  another, so the second run is a strict-mode failure on 2 elements. `pnpm test:e2e` starts from a
  fresh database and runs it once. Seen 17 November 2026; repeat the other console files, not this
  one.
- **A render loop that only a loaded production build shows needs that build to find it.** The
  console's #185 (decision 675) never looped under `next dev`, even at 20x CPU, and looped on about
  one cold visit in four to a production build. `next build --no-mangling` keeps React's and React
  Aria's function names in the stack, and V8's `--js-flags=--stack-trace-limit=200` keeps the
  frames past the first ten.
- **`door.spec.ts` can time out in `buyTicket` while `pnpm dev` is starting.** Its setup waits 10
  seconds for the e2e worker to issue a ticket, and a dev stack building, migrating and seeding at
  the same moment can starve it. Seen once on 14 November 2026; the suite passed 9 of 9 alone. Start
  `pnpm test:e2e` once dev is up, not beside its start.
- **`pay-button.spec.tsx` can time out under the commit hook's load.** It runs in a real
  Chromium, and the hook runs every workspace's tests at once; on 14 November 2026 it took 28
  seconds and failed once, then passed alone (3 of 3). Rerun the file alone before suspecting the
  change.

- **A retried click inside a sheet swipes the sheet shut. Fixed in `issues.spec.ts`.** Every
  overlay is React Aria's scroll-snap sheet (decision 410), and when a click cannot land at once,
  Playwright retries and scrolls the target into view with a forced alignment on **both** axes —
  `end`, then `center`, then `start` (`_retryPointerAction` in playwright-core 1.64). The inline
  half scrolls the sheet's own snap container towards its closed point, which is exactly a swipe
  away: React Aria's IntersectionObserver sees the sheet leave, closes it, and the call log reads
  "element is outside of the viewport", then "detached". So any reason to retry is fatal in a
  sheet: a control still disabled by a save in flight, a sheet still sliding in, a toast on top.
  `issues.spec.ts` failed this way in nearly every run during slice 9b, and this doc blamed the
  three `router.refresh()` calls a save makes; measured, they leave every element of the drawer in
  place, and one `scrollIntoView({ block: 'end', inline: 'end' })` on its reply button removes the
  drawer outright. What made it click early were two checks that passed before the save had
  answered: the live update shows a new note before its own POST returns, and **a React Aria
  `Select` keeps every option's text in a hidden native `<select>` inside the drawer**, so
  `toContainText('<an option's words>')` is true before anything is chosen. `pressInDrawer` in
  that file waits for the sheet at rest (`toBeInViewport({ ratio: 1 })`) and the control enabled,
  and brings it to the middle along the sheet's own axis only, clear of the toasts at the bottom;
  the checks now wait for the box to empty and the "Matched with" link. Proved by delaying every
  RSC and API response by up to 1.5s at random through `page.route`: 3 of 8 failed before; after,
  the only failures were the reload under "Unproven or untested", and five plain runs in a row
  passed. The door's `pressInSheet` is the same idea; other dashboard specs that press inside a
  sheet have not been moved to it.

- **Three workers on one organisation means another spec's writes are real live signals, and that
  can be a real bug rather than noise. Fixed, decision 412.** `pnpm test:e2e` runs 3 files at a
  time against one `mela_e2e` database, all signed in as the same seeded admin, so every order
  another file creates reaches the page under test over the event stream and `LiveProvider`
  refreshes it. That is how the first CI run including `page-rail.spec.ts` failed: a beat landing
  on an uncommitted navigation superseded it, and the address never changed. **Do not reach for
  the load row below first.** The trace named it exactly — the same `_rsc` address fetched four
  times, the first with the page segment marked `refetch` and the rest with the **root** marked
  `refetch`, which is `router.refresh()` and nothing else — and the failure snapshot's audience
  table listed the other files' buyers, stamped the minute it failed. A browser failure on one of
  the pages in `live-routes.ts` deserves that read of the trace before it is called flaky. A test
  that needs a signal should post it on the `mela-live:<organisation id>` `BroadcastChannel`
  itself, as `page-rail.spec.ts` now does, rather than waiting for one to happen.

- **Two tests asking the same address for an emailed code is a race, and a timestamp cannot settle
  it. Fixed.** `my-data.spec.ts` has a buyer take a copy of their data and a buyer ask to be
  erased, both for the same seeded address, and `.env.e2e` gives a run its own database, Redis and
  buckets but **not its own Mailpit**. Every code email to one address has the same recipient and a
  subject that is only the code, so the two are indistinguishable by anything except identity. The
  helper used to take "anything newer than a second before this test started", and the erasure read
  the copy's code: a code is spent once and scoped to what it was asked for, so the server answered
  "That code didn't work" and the test timed out waiting for a confirmation that was never coming.
  It had passed for weeks and failed the moment the tests before it ran a little faster. It now
  snapshots the message ids for that address **before** asking, and waits for one that is not in
  the set, so no clock is involved. **If another spec needs a seeded address's email, use that
  shape**; the heavier fix, a second Mailpit for the run, is still open and is what `.env.e2e`
  already does for everything else.
- **Reloading after an optimistic change races the save. Fixed in one place, and the pattern is
  general.** The ticket board moves a card or a column on screen before the request finishes, so
  `expect.poll(titles)` and a focus assertion both pass while nothing has been written yet —
  `tickets.spec.ts`'s "columns can be reordered" then reloaded and sometimes read the old order
  back. It waits for the `PUT .../ticket-categories/order` response now, armed *before* the
  keypress. Any spec that reloads, or reads the database, after an optimistic change needs the same
  thing; polling the screen is not evidence that anything was saved.
- **A `getByText` for anything announced now matches twice.** `Announce` (decision 379) is a polite
  `sr-only` region holding the same words as the visible element, because a live region has to be
  mounted *before* its text arrives to be spoken — so it cannot be the visible element itself. Any
  spec locating announced copy by its text hits Playwright's strict mode with two matches;
  `my-data.spec.ts` did. Locate it by role instead. Where the visible element is already present
  and only its contents change, `role="status"` on that element is the better shape and is what
  `list-pagination.tsx` uses.

- **A link click can be lost rather than slow, and `data-hydrated` does not protect you. Fixed
  where it bit, and the helper is general.** A link inside a client component is a real `<a href>`
  in the server's HTML long before `next/link` has mounted and claimed it. React's delegated
  listener at the root suppresses the browser's own navigation in that window, but the Link handler
  that should have taken its place does not exist yet, so the press does nothing at all: no URL
  change, no request, no retry, and a 10-second assertion that reads as a missing element.
  `data-hydrated` cannot gate it, because `HydrationMarker` sits in the root layout and reports the
  **shell** — the CI trace that found this has the mark at 0.98s, the click at 1.32s and that row's
  own Link mounting at 1.91s. `followLink` in `apps/dashboard/e2e/support.ts` presses again until
  the page moves, and `platform.spec.ts`, `openEvent` and `openHarbour` go through it.
  **About forty other link clicks are still bare.** Most are sidebar and breadcrumb links, which
  hydrate with the shell and have never flaked; a link inside a grid, a card or a panel is the
  at-risk shape, so use `followLink` there and reach for it the moment one of them fails this way.
  Reproduce it with `Emulation.setCPUThrottlingRate` at 20 rather than guessing (decision 382).
  **This is not only a test problem:** at that throttle a real press on a grid's row link is
  lost the same way, which is a second reason to care about how much script a page ships
  before its content can answer (Performance, above). Only the dashboard was measured.

## Local development traps

- **The dev API hung mid-restart while a dashboard tab was open. Fixed.** After a build,
  `node --watch` signals the old `main-http.js` and waits for it to exit, and it never did: the
  API stayed down, the worker came back, and every app said "We couldn't reach the server" until
  someone killed the old process. Inspected live, that process had stopped listening and was
  serving a live stream that opened **minutes after** it was told to stop, on the one connection
  the dashboard's Next proxy kept to it. Nest's last step is `server.close()`, which waits for
  every connection, and Node goes on answering new requests on a kept-alive one. `LiveHub` did end
  the open stream, but the EventSource reconnected 3 seconds later on that same connection, inside
  Node's 5-second keep-alive timeout, and got a new stream nothing would end for 5 minutes; then
  again, for good. The proxy was not leaking: it aborts upstream when the browser goes. Now the hub
  refuses streams once stopping (503 `LIVE_RESTARTING`), and once the server stops listening each
  connection closes the moment it falls idle, so the old process exits about 0.1 s after its stream
  ends and a request in flight still finishes (decision 460, `apps/api/test/shutdown.test.ts`).
  **Any process that hung before this needs one `kill -9`**, since it runs the old code.

- **The four-command gate was not what CI runs, and `b31d104` went red on `main` because of it.
  Fixed.** `pnpm check` left out `knip` and `jscpd`, and the gate named `pnpm test:integration`,
  which runs the integration suite without the coverage floors. CI has a job for each, so the
  first commit pushed after the release gate opened failed on two of them at once: two exports
  nothing imported (`toOrderRow`, `POOL_SORTS`), and `src/modules/orders/**` at 88.81% branches
  against a floor of 90, from one defensive line in `sales-calendar.ts` that no real timezone
  reaches. Neither is subtle; nothing local was asking. `pnpm check` now ends with `knip` and
  `duplicates`, and the gate is `check`, `coverage`, `test:e2e`, `build` -- `coverage` in place of
  `test:integration`, because it runs that same suite and holds the floors as well. **A guardrail
  that only fires after a push is a guardrail that fires too late.**

- **`pnpm test:e2e:dev` takes no arguments, and silently runs everything against the owner's data.**
  The script is two filtered runs joined by `&&`, so a spec path given to it lands after the join
  and is never read: the whole suite runs, on the development database, and the cleanup teardown
  only tidies the events it made. One such run left four `e2e-…@example.com` accounts, three
  `Riverside <digits>` organisations and a stray support note behind — harmless, additive, and
  visible in the organisation picker until `pnpm db:reset`. CLAUDE.md used to promise the argument
  worked and now gives the form that does: `pnpm --filter @mela/dashboard exec playwright test
  e2e/<file>`.

| Trap | What to do |
|---|---|
| A nested Prisma `create` can set a tenant column the query engine rejects, and `tsc` accepts it | `OrderEvent.order` is `@relation(fields: [orderId, organizationId], …)`, so Prisma treats `organizationId` as relation-managed and leaves it out of `OrderEventCreateWithoutOrderInput` — while a caller passing it in a nested `create` type-checks, because the generated `XOR<A, B> \| A[] \| B[]` defeats the excess-property check on the array form. The schema has forty composite relations: every `@relation(fields: [` naming `organizationId`. Only a seed against an **empty** database fails, which is `pnpm test:e2e` or `pnpm db:reset`. `apps/api/test/seed.test.ts` is the guardrail, and it exists because a guardrail here has to *run* the seed, not read types |
| Seeded orders may still read `TP-…` | The prefix became `ML-` (decision 352) but `pnpm db:seed` upserts, so rows written before the change kept their codes. Only seeded data, only in development. `pnpm db:reset` fixes it, and takes anything made by hand with it |
| A ticket status or a sold figure changed by hand stays changed | `seedEvent` returns early for an event that already has its first category, so `seedCatalog` never runs again — deliberate, so a second seed cannot overwrite an organiser's own choices. Likewise `seedOrders` writes orders straight to the tables to add up to a hand-set `pool.sold` and skips an event that already has them, so an order cancelled by hand leaves Riverside reading 1,239 of a seeded 1,240. Browser tests read the figure rather than expecting it. `pnpm db:reset` is the way back for both (decision 291) |
| `pnpm check`, `pnpm build`, `pnpm test:integration` and `pnpm test:e2e` restart a running `pnpm dev`'s API | For about two seconds, because they rebuild `apps/api`. `build.sh` compiles into `dist.next` and renames it into place, so the watcher restarts cleanly rather than losing its entry point (decision 314). It did not always recover: a green `pnpm test:e2e` once left the worker restarted and the `main-http.js` child no longer listening, which was the hang a dashboard tab caused, fixed by decision 460 |
| `pnpm test:e2e` shares Mailpit with `pnpm dev` | `.env.e2e` gives a run its own database, PgBouncer, Redis database and buckets, but not its own mail: both deliver to port 8025. It only matters for a spec reading email for a **seeded** address, which `my-data.spec.ts` is; it ignores anything sent before it started. A second Mailpit for the run is the real fix if another spec needs one |
| Only `pnpm test:e2e:dev` leaves anything behind | `pnpm test:e2e` works in a database it drops, so its `e2e-*@example.com` users, events and audit entries go with it. The dev run adds them to the owner's database, and its audit entries are append-only, so `pnpm db:reset` is the only way back. **This is why these tests may never run against a production database** |
| A `pnpm test:e2e` run leaves the Next builds pointing at the test buckets | The storefront bakes `STORAGE_PUBLIC_URL` into its image settings at build time. `next dev` recompiles, so `pnpm dev` is unaffected, but a `pnpm build` straight afterwards rebuilds rather than hitting the cache |
| Browser and integration tests can fail on a busy machine | Every failure so far has been load, never the same test twice; limits are 10 seconds a step and 60 a test. **One of these was never load:** `checkout.test.ts`'s "100 parallel buyers" and `checkout-payment.test.ts`'s "extends the hold once" failed when `holds.test.ts` ran beside them, because its "own database" was the shared one and its sweep, with the clock moved forward, expired their live holds. Fixed in decision 420: those three and the two checkout files now each have a database of their own, and `assertOwnDatabase` fails a file that is not where it thinks. Running `pnpm test:integration` twice back to back can still fail to start with "No test files found"; leave a moment between runs. The door's "signing out with unsent scans" timed out twice clicking **Stay signed in**, and that one was never load: Playwright pressed the button while the sheet was still sliding up, found it outside the viewport and scrolled to it, and scrolling a scroll-snap sheet is how it is dismissed. It now waits for the button to be in view first (`pressInSheet` in `door.spec.ts`); any spec pressing a button in a sheet wants the same, and the first trap under "Traps when writing tests" says why it is a *retried* click that does the scrolling. **The browser suite does it too, and its snapshot says so plainly:** `buyer-accessibility.spec.ts` and `issues.spec.ts` failed together in one 170-test run, and the checkout page in the saved error context was still the event page carrying `We couldn't reach the server. Try again in a moment.` — the request never reached the API with three workers on it. The same spec's dark-theme twin had passed the identical flow seconds before, and both files passed alone. **Read `test-results/<test>/error-context.md` before calling a browser failure flaky; a new run wipes that folder.** On 13 November `options.spec.ts`'s "the editor explains the rules before anything is saved" failed once in a full 222-test run (a removed choice's row still visible after 10 seconds) and passed alone; its error context was wiped by that rerun before it was read, so if it fails again, read it first. **On 17 November, during P1c's gate** (load average 30 to 48, two worktree streams gating at once), `switch-account.spec.ts`'s "signing out of one account keeps the other" failed in two full runs and once in three runs alone against `pnpm dev`. Its error context shows Admin's home with the account menu closed: the menu had opened, then `admin@mela.com` never showed in it. That reads as a race, not load alone: the test opens the menu while sign-out's switch back to the other account is still refreshing the page, and the refresh closes it. Waiting for that refresh before `expectSignedInAs` should end it; not changed yet. The door's "with no signal it checks tickets itself" failed once in the same runs and isn't read yet. In decision 678's gate, the door's "signing out with unsent scans" timed out once waiting 10 seconds for its offline list to hold the ticket (the helper's `expect.poll` on `tickets.length`); the dashboard passed all 239 |
| `platform-policy.spec.ts` once failed both its tests with the console's organisation page showing "Error 500" (13 November 2026) | In one full run of three; the run before and the code since were the same, and the page renders cleanly on the dev stack. The trace shows the page refreshed several times and a "Lantern Rooms has a new fee in GBP" notice from another file, so a live refresh landing mid-test is the likely cause, as in the `page-rail.spec.ts` entry above. The server's own error was not logged, so the 500 itself is unexplained. If it comes back, read the trace's last `_rsc` response for the digest |
| `lookups-by-phone.test.ts`'s "keeps no code it could not text, so asking again tries again" failed once in `pnpm coverage` (13 November 2026) | Expected one stored code and found none, at line 160. It passed three runs out of three on its own and in the next full `pnpm coverage`. Load, by this table's rule, until it fails twice |
| Renaming a file that `instrumentation.ts` imports needs a `pnpm dev` restart | Until then **every route in that app answers 500**, not just the one that changed, because Next loads that file once at server start. If all three Next apps 500 everywhere while the API is healthy, this is why |
| New routes can 404 under a running `pnpm dev`, and a stale Turbopack cache can reload pages forever | The cache sends `HMR hash mismatch` and forms never hydrate. Restart `pnpm dev`; for the cache, delete `apps/dashboard/.next` first. Production builds are unaffected |
| `pnpm db:seed` under a running `pnpm dev` can leave the API without a port | Seeding rebuilds `apps/api/dist`. Touch `apps/api/dist/main-http.js`, or restart `pnpm dev` |
| Changing `infra/seaweedfs/s3.json` needs `docker compose restart storage` | It is mounted read-only and read at boot, so `pnpm services:up` will not pick up a new bucket rule |
| Deleting the `storage-data` Docker volume alone leaves seeded events pointing at missing images | Reseed with it |
| The old `ticketpulse_*` Docker volumes are still on disk | They hold the pre-rename development database, Redis data and uploads, mounted by nothing, costing disk and nothing else. `docker volume ls \| grep ticketpulse` lists them; `docker volume rm` removes them **permanently** |
| A helper exported from a `'use client'` file is a **client reference** in a server component | Importing a plain function across that boundary hands back a reference, not the function, so calling it on the server throws and the route renders nothing at all. **`tsc` sees a function either way**, so nothing catches it until the page is loaded: `toOrderPage` lived in `orders-table.tsx` and took the whole Orders list down -- no grid, no pager, no links -- while typecheck, lint and the unit suite stayed green. Shared helpers that a server component calls belong in a module with no `'use client'`, as `lib/order-rows.ts` now is |
| Sessions can share this checkout | Check `git status` and stage only your own files, and check with other sessions before restarting `pnpm dev` |
| `pnpm check` in a fresh worktree can fail the lint ratchet on a cast that is needed | Turbo replays `lint` from the shared cache, so `next typegen` never runs there, and without Next's route types `Route` is `string`: the ratchet's own ESLint run then calls `as Route` in `event-card.tsx` unnecessary. Run `pnpm --filter @mela/<app> exec next typegen` for web, dashboard and door first, as the release gate of 14 November did. The main checkout has the types from `pnpm dev` |
| Rate limits are off locally through `RATE_LIMITS=off` | Because every test comes from one address. New clones get it from `.env.example`, and deployed environments are on by default |
| Accounts made before Argon2id cannot sign in | Create a new one. No real accounts exist |
| Sortable tables log a hydration warning in development | React Aria renders `aria-sort="none"` on the server and leaves it off in the browser, so Next's dev badge can show "1 Issue". Nothing changes on screen, and it is in the library's output, not ours |
| If `src/core/**` ever reads 0% coverage again | The `resolve.alias` for `#core/*` in `apps/api/vitest.config.ts` has stopped matching and the suites are running `dist/` instead of the source. Check `src/core/tenancy/tenant-context.ts` in `apps/api/coverage/coverage-summary.json` |

## Accepted limits and deliberate omissions

- **Discovery, slice C1 (decisions 520 to 528).** Deliberately left for later slices or out:
  - **A card's from price can be a minute behind its page** (decision 523); the page is always
    live, and checkout prices on the server either way.
  - **Bristol, Bath and Leeds are not cities**, so Riverside's events are listed but not under a
    city, and don't appear in "abroad". Staff add cities in the console (slice C3).
  - **"Abroad" means a known city outside Nepal**, not "for Nepalis": a British gig in London
    would count once London has one. Good enough while diaspora cities are the curated ones.
  - **An organiser's logo** is the organisation's `logo` column, which nothing sets yet (see C3).
  - **Following an artist, venue or organiser, and alerts**, are not in this round (doc 12).
- **Discovery, slice C3 (decisions 532 to 534).**
  - **An organiser's logo can't be uploaded yet**: the profile has words and links, and the page
    shows the organisation's initial. Uploads are per event today (doc 06, Media).
  - **A merge can't be undone from the console**, and a city can't be deleted. Both are rare and
    safer done in the database by someone who has read decision 533.
  - **A venue or artist made by a save that then fails stays**, unused, until staff merge it.
  - **Venue and artist search match a name containing the words**, not a typo; the console's merge
    finds the typos people actually made.
- **Discovery, slice C2 (decisions 529 to 531).**
  - **A city, artist, venue or organiser page shows its first 48 dates**, with no paging; a city
    page links to `/events` with its filter for the rest. Nothing has that many yet.
  - **`/events` can't be filtered by artist, venue or organiser from its own chips**; their pages
    are the way in. The API takes all three (decision 525).
  - **"This weekend" is Saturday and Sunday** everywhere, though Nepal's weekend is Saturday.
  - **The sitemap stops at 4,800 events** (100 pages of 48), well inside a sitemap's 50,000.
  - **The header's links show only from `md` up**: at 375 px the header is the logo, My tickets
    and a menu button, and the menu has What's on, the organiser pages, the language and the theme
    (decision 581).
  - **`/events` blocks rather than streams** (`instant = false`), so its results are in the HTML
    and work without JavaScript; it shows no skeleton while a search loads.
  - **Instant search replaces the address on each pause in typing**, so the back button goes to
    the page before the search, not to each word typed. That is on purpose.

Each row is a thing the product does not do, with what a reader needs to know before changing it.

### Branding and interface

| Limit | Note |
|---|---|
| A popover in the storefront keeps the house red | `data-brand` is on the page's own element and HeroUI portals popovers, drawers and toasts to `document.body`, outside it. The dashboard is fine because its `data-brand` is on `<html>`. Fixes in order of preference: React Aria's `UNSAFE_PortalProvider` pointing inside the branded subtree, or resolving the brand in the storefront's proxy and passing it as a request header |
| The brand colour reaches neither the Stripe Payment Element nor the PDF ticket | Both use hard-coded hex. The palette now carries a hex per colour, so each is a small change. Doc 16 has the open question about where brand constants live |
| Changing the brand colour writes an audit entry per click | Six colours in four seconds left six entries. Each is a true settings change. Worth deciding whether to fold runs together |
| The dashboard's sign-in still uses an Unsplash concert photo | A placeholder the brand identity (decisions 347 to 349) did not replace. The canopy and the bay texture are what should be there |
| The favicons and share image use the provisional mark | An event's share image is its cover, falling back to the site's |
| A long email can still wrap over two lines in a narrow table column | Only between 600 and roughly 800px of table width: below 600 a row is a card and the address sits on one line (decision 394), and the card layout doc 16 had as an open question is therefore answered. In the band that remains it wraps at its own joints rather than mid-word — `sam.` `seacole.` `379@` `example.` `com`, not `sam.sea` `cole.379` — because `Breakable` in `@mela/ui` keeps the one-character column minimum and supplies `<wbr>` break opportunities (decision 393). Any new table showing an address or an identifier should use `Breakable`, never `break-all` |
| Some touch targets are below the 44px doc 04 asks for | The navbar's menu, notifications and account buttons at 36, 36 and 32; a table's row action at 36; the storefront's theme control at 28 a segment. All clear WCAG 2.5.8's 24px, so this is the project's own standard, not a conformance failure. Decision 360 widened the one that mattered most, and **decision 392 did the storefront's header and footer links**, which were 18px. What is left is the hard half: those controls sit 8px apart in a row, so a blanket invisible hit area would overlap its neighbour. The footer links were the easy half precisely because they stack, where `pointer-coarse:min-h-11` grows the row instead of spilling over it |
| A landscape phone gets a side panel, not a bottom one | At 812×375 the window is 812 wide, which is past the 600 threshold, so a panel comes in from the right and a question is a centred card. That is the rule working as written — the sheet decides on **width**, not on whether the device is a phone — and it is the better answer here, because a bottom sheet in 375px of height would leave almost no body. Worth knowing before it is reported as a bug |
| The organisation's Settings page failed to render twice under the full browser suite | `shell.spec.ts`'s "the sidebar moves between sections" reached `/settings` and got the dashboard's own "This page didn't load" (its `error.tsx`, Error 500) in two consecutive full runs while slice 9b was being gated, then passed in the third, and it passes alone. It is not the API: every VAT and payouts request in that run's `api.log` was a 200. The dashboard's server log held one line, `undefined`, so something in the page's own render threw a value with no error in it, and only under three workers. The page's suspects are `getActiveMembership`, `getOrganizationPayouts`, `getOrganizationVat` and the `LiveSystemStatus` boundary (`connection()` then `getReadiness`). **Probably decision 675's loop**: Settings is built on the same `UrlTabs` with icons from the server, and that loop's page reads exactly this, Error 500 with every request a 200, only under load; so it may not come back, and a React #185 in its console would say 675 missed a case. **If it fails again, open its trace** (`test-results/`, kept on failure) before rerunning: its console and network show which request or component it was |
| CI's browser jobs keep no server logs | The first CI run on `56b6778` failed `my-data.spec.ts` ("a buyer asks to be forgotten") and passed on a rerun of that shard. Its trace shows `POST /v1/buyer-data` answered **500** through the storefront's proxy, so the page said "We couldn't reach the server". Nothing that run changed touches that route. Why it was a 500 can't be told, because `scripts/e2e.sh` writes the API's and the apps' logs to a `mktemp` folder that CI never uploads. The fix is to upload that folder with the traces when a shard fails; until then, a 500 in a browser job is a guess |
| Nothing automated checks that a sheet is on the right edge | `useIsCompactWindow` reads `matchMedia` in the browser, and the e2e suite runs at one width, so both placements have only ever been checked by hand (decision 410). A test would set two viewports and assert `[data-placement]` on `[data-slot="sheet-content"]`, which React Aria writes for us |
| A sheet taller than its window would not scroll its body | Not reachable today: a panel is `h-full` and a bottom sheet is capped at `calc(100% - 2rem)`, and `theme.css` pins `.sheet__dialog` to `max-h-full` to keep it that way. It is written down because the failure is silent — HeroUI only makes the body scrollable once React Aria sets `[data-expanded]`, which an `IntersectionObserver` only sets when it can see the whole panel |
| HeroUI presets are corrected in `theme.css`, so a call site can look wrong and behave right | Decision 391 made `.typography--align-start` inherit and `.chip` `nowrap`. Both are patches to the vendor's own classes rather than props at the call site, so searching the components for `text-center` or `whitespace-nowrap` will not find them. `packages/ui/theme.css`'s `@layer components` block is the one place to look when a HeroUI component behaves differently here than its docs say |
| Nothing automated checks any layout width | Only two `viewport: { width: 375 }` blocks exist, in `shell.spec.ts` and `storefront.spec.ts`, and neither looks at layout. Every width finding here was measured by hand |
| A rolling figure shows an intermediate price for under half a second | `AnimatedNumber` renders the value it is on, so the DOM briefly holds a figure that is neither price. It always lands on the new one and is not a live region, so nothing is announced — but anything reading the page by its text can catch it mid-roll |
| The page rail covers links and list changes, not a `router.refresh()` after a save | Deliberate (decision 411). `LiveProvider` refreshes whenever the event stream says something changed, and a rail appearing because another member sold a ticket would be movement with no cause on screen. A drawer that saves already has its own button spinner. `useProgressRouter` is there for any call site that should report, so wiring one is a one-word change |
| The storefront's **Change tickets** button has no pending feedback at all | It cancels the hold over the network and then navigates to a server-rendered page, with nothing on screen for either. The page rail was wired and then taken out again: `checkout-flow.tsx` is at the 300-line budget `max-lines` enforces, and the four lines it cost pushed it over. The house instrument for a button is the button rail anyway — `work-rail` with `swap-slot`, as the Continue button beside it already does (decision 341) — so the fix is to give that button the same treatment, not to spend the file's budget on a page-level one |
| A link inside a drawer, the notifications menu or the platform tables does not report | `AppLink` covers the sidebar, text links, buttons, action links and event cards. `ticket-details-drawer.tsx`, `issue-drawer.tsx`, `platform-tables.tsx`, `sidebar-brand.tsx` and `notifications-menu.tsx` still use `next/link` directly, so a slow navigation from one shows nothing. Swapping the import is all each needs; they were left because another session held those files |
| The door app has no page rail | The owner scoped it out: it is a scanner, and it barely navigates between pages |
| Nothing automated proves that a *fast* navigation shows no rail | It cannot be asserted against a server. `pnpm test:e2e:dev` compiles each page as it is first asked for, so a navigation there outlasts the 180ms delay and the rail correctly appears, while the same test against a production build would pass — an answer that depends on how busy the machine was. The delay is asserted exactly on a fake clock in `packages/ui/src/pending-work.spec.ts`, and `e2e/page-rail.spec.ts` covers only the cases that hold either way |
| A beat can still land in the instant between a click and the counter hearing about it | `ListScope` and `useProgressRouter` report through `usePendingWork(isPending)`, which is an **effect**, so the count rises on the render after the click rather than inside it. A beat firing in that window -- about a frame, against a beat at most every 3s -- supersedes the navigation once, which costs it a round trip rather than starving it: decision 412 measured a single beat at 7.9s against 5.4s and the click still landed. Closing it means reporting synchronously at each call site and handing over to the declarative report, a mechanism with no deterministic test of its own. The starvation is what was worth fixing |
| No browser test exercises the rail's sweep | `playwright.config.ts` sets `reducedMotion: 'reduce'` for the whole suite, so `page-rail.spec.ts` asserts the still bar that reduced motion gets. The travelling segment is covered by the compiled CSS and by eye |

### Events, tickets and capacity

| Limit | Note |
|---|---|
| An event's actions are on its Overview only (decision 616) | Publish, schedule, duplicate, move back to draft, archive and cancel are not on Orders, Settings or any other event page. The Overview tab and the sidebar reach them. On a phone the event's name shows only on its Overview, since the breadcrumb is hidden below `md` |
| Events cannot be deleted, and each has exactly one occurrence | Multi-day scheduling does not exist |
| Ticket types and pools cannot be deleted | Deleting needs rules for tickets that have sold |
| Organisations cannot be edited beyond their name, or deleted | |
| Tickets, options and pools can still be edited on a cancelled or archived event | Only the event's own details are locked. Nothing can be sold, so it is harmless, but those screens still offer their controls |
| Archiving and cancelling cannot be undone | Each asks first, and cancelling needs the event's name (decision 092) |
| Options are asked oldest first and cannot be reordered | Attaching one to many tickets means editing each ticket |
| With several shared pools, the overview's Sold figure shows the largest only | Coming up also leaves out releases, which have no date |
| Unlisted tickets have no link | A code can be limited to one, but nothing reveals it to a buyer |
| Copying an event: prices copy as they are, and dates move by an exact gap | Nothing suggests next year's prices. A sales date on the other side of a clock change from the event lands an hour out (doc 16). A failed database step after files were copied leaves unused images |
| Scheduled publishes can be up to a minute late, and only run while a worker is up | Overdue events publish on the next run, or fail if the event has ended. No dead-letter alert (doc 07), and no warning of a scheduled time in the checklist or the ticket pages |
| Publishing can race a ticket change | Readiness is checked just before the write, so pausing the last ticket at that moment could publish an event with nothing on sale. The organiser sees it on the overview |
| The preview uses the dashboard's type, not the storefront's | It does not count required options in its prices, shows no options, add-ons or checkout, has no phone-sized frame and no link to share (decision 115). Its prices are a browser estimate from `packages/pricing` — the same code the API uses — because the fee choice may not be saved |
| Unused images stay for 30 days (decision 283) | So a replaced cover stays in sent emails for a month and counts towards an event's 200 until then. The uploads bucket needs a one-day expiry rule at the release gate (doc 10) |
| Organisation logos are not built (doc 03) | The event page shows the event's own logo |
| An event is listed publicly only if its organiser asked and staff approved (decision 307) | An organiser who left the switch off is not on the home page and nothing tells them. The switch is in the event editor's Sales rules tab |
| Event edits take up to a minute to reach the public page (decision 118) | A just-published page can stay missing for about 10 seconds. Prices and ticket states are always live. The same cache is why a suspended organiser's or taken-down event's page can take a minute to go — the API refuses it at once, so nobody can start a checkout |
| The event page has no location map, lineup, FAQs, organiser page or event theming | |
| The first visit to an event renders on request | Only a placeholder path is built ahead, so nothing is prerendered per event, and this has not been load tested |
| Public event reads have no rate limit | The Next server reads them for everyone, so `Cache-Control` on availability does nothing until a CDN sits in front, and limits belong there |
| The sidebar's event picker lists the newest 100 events by start date | The event filters and Finance's names read the same list. An event past that still works by its address. It needs server search once an organiser gets near that many |
| A restricted account's events stay listed | Checkout refuses anything with a price at Continue and again before payment; free tickets still go through. The event page does not yet say paid tickets are unavailable |

### Checkout, orders and money

| Limit | Note |
|---|---|
| Going back from checkout leaves the earlier hold in place | Continue starts a new one and the first lapses after 15 minutes, so a buyer who goes back on the last ticket can be told it is gone until then |
| Stripe's form also offers Pay by Bank, Klarna, Revolut Pay and Amazon Pay | `automatic_payment_methods` follows the organiser's account. Doc 03 plans only cards and wallets for M1, so the owner decides which to allow |
| Webhooks only reach this machine while `pnpm stripe:listen` runs | `pnpm dev` does not start it. Without it, a buyer who closes the tab gets their order from reconciliation 5 to 15 minutes later |
| Refund and disconnect events need configuring at Stripe | At the release gate: `refund.*` and `account.application.deauthorized` on the Connect endpoint, `v2.core.account.closed` on the accounts destination |
| A payout status can be up to an hour old if no webhook arrives | Until the hourly refresh, or an owner opens Settings. Settings has no link to the Stripe Dashboard, and only an owner can connect (decision 122) |
| An event's currency is its organisation's when it is made | Decision 433. A touring promoter selling in two currencies changes the organisation's between events. Choosing per event comes later (doc 12); the database already lets a draft with nothing priced switch (430), but nothing on screen offers it |
| The seeded Kathmandu event is on sale, and Continue refuses without a rupee wallet | Dhun Live's event (decision 435) is published so its page and basket can be seen in rupees. Checkout refuses before any hold until Khalti or eSewa is set up (doc 17); eSewa's public test merchant is enough, and goes to eSewa's test server |
| A paid NPR event sells only where Khalti or eSewa is set up | They are the providers for rupees (decisions 436 and 437), and a server with neither keeps paid rupee events from going on sale, as before. QR and ConnectIPS are Phase N's next slice |
| Khalti is the sandbox only | Live needs Khalti's merchant agreement and the Nepali lawyer's view on Mela collecting (decision 427), both the owner's (doc 12's ground work) |
| eSewa is its test server only | Live needs eSewa's merchant agreement, its own product code and key, and the Nepali lawyer's view on Mela collecting (decision 427), both the owner's (doc 12's ground work), and the live URLs and `SUPPORT_EMAIL` in the deployment's secrets (doc 17) |
| A buyer who gave only a phone hears of nothing but their tickets | Reminders, refund and cancellation notices and a late payment's refund go by email, so a phone-only buyer gets none (decision 451); the tickets page shows the order's state. Texting these needs its own design: each is an SMS nobody paid for, since the buyer's fee covers the tickets text |
| The buyer's SMS fees are stand-ins | `MESSAGE_FEES` in `packages/pricing/src/messages.ts` is Rs 10 at home and Rs 50 abroad, 25p and 40p, A$0.40 and A$0.70, a flat fee per order (decision 453), until Sparrow and Twilio quote in writing (doc 16). Each must stay above what an order's texts cost Mela: a code or two and the tickets, more for a Nepali text, which is two SMS |
| SMS is Mailpit only until Sparrow and Twilio are set up | Neither account exists yet, so every SMS lands in Mailpit locally and a deployment offers SMS to no country. Doc 17 has the steps for both, and the questions for Sparrow. Twilio's US and Canadian senders need carrier registration before those countries can be turned on |
| Free orders can't have their tickets texted | SMS is offered only on an order with something to pay, because the buyer pays for it and no card or wallet takes a payment as small as one text (decision 453). A free order's buyer gives an email |
| Yen, and a currency per event, aren't built | Decision 572 adds USD, CAD, EUR and NZD. JPY has no minor unit, so every place an amount is typed or written as a decimal (`parseAmount`, `formatAmount`, `minorToDecimal`, about 90 call sites, and the storefront's structured data) must learn each currency's digits before it can be offered. An event still sells in its organisation's currency: a touring promoter selling in two needs two organisations (decision 433) |
| The new currencies have no SMS and no VAT | In USD, CAD, EUR and NZD, tickets go by email only, until Twilio's prices for those countries are checked and `MESSAGE_FEES` gains them (and the US and Canada, which share +1, are told apart by more than the dial code). Nothing is charged as VAT through Mela in them: US sales tax, Canada's GST and the euro area's VAT each need their own rules (decision 572) |
| Door fees owed are chased by hand | Decision 470 lists who owes Mela door fees and records a payment once it arrives, but nothing asks for it: no monthly email or statement goes to the organiser, and Mela has no account details to give them until its companies exist (doc 16). Staff email them the total from the console |
| Sealed bank account numbers depend on `BETTER_AUTH_SECRET` | Decision 464 derives the key that seals an organiser's account number from the server's secret, so rotating that secret makes every sealed number unreadable: the owner would have to type it again. Rotate with a re-seal step, or move the key to its own `PAYOUT_SEAL_KEY` first (the `v1.` prefix lets old and new be told apart). `runbooks/` should say so before anyone rotates it |
| Identity documents are kept for good | Nothing deletes an organiser's uploaded documents, nor a replaced one. Nepal's rules ask for records kept five years (doc 02); the retention rule, and whether a refused check's documents are deleted, are the lawyer's question (decision 427, doc 16) |
| Payouts happen only when the owner asks | Holds and advances follow each organisation's terms (decisions 466 and 491): a new organiser's money waits for its event's end plus the hold, a standard or trusted one's from the payment, and only a trusted one may be advanced, up to its limit per currency. Nothing pays out on a schedule: a weekly payout for owners who want one isn't built |
| A refund doesn't issue a credit note | Decision 468's invoices are append-only, as Nepal asks, but a refund of an invoiced order writes nothing against its invoice. Nepal expects a credit note (a sales return) with its own series; until then the invoice and the refund both stand, and an accountant has to match them |
| Mela's own fee has no invoice | A buyer's invoice names Mela's booking and message fees as Mela's (decision 468), and nothing invoices them: Mela needs its Nepal company's PAN first (doc 16). The monthly fee invoice to organisers (A5's next part) is the same question |
| Invoices are not reported to Nepal's tax office | IRD's CBMS takes invoices from businesses above its threshold in real time. Nothing sends them: it needs IRD credentials per organiser, and doc 16 asks the accountant whether Mela or each organiser must |
| The entertainment-tax rate is the organiser's guess | The report starts at 5% (decision 469) because Kathmandu is reported to charge that on cinema tickets; concerts and other municipalities are unconfirmed (doc 16). The report starts from the platform setting `tax.entertainmentRateBp`, which staff change in the console; the organiser can apply another, but nothing stores theirs: it is in the address only. A rate per municipality, once the accountant answers, would replace it |
| One organiser's payments queue on its invoice counter | The next invoice number is taken last in each payment, and its row stays locked until that payment commits (decision 468), so an on-sale with hundreds of payments a second for one organiser waits on it. Each wait is one statement long; measure it under `pnpm load:oversell` with a PAN set before a big Nepali on-sale |
| The bank file is a plain CSV, not a bank's own format | Decision 466's bank file has one line per payout: reference, organiser, holder, bank, branch, account number, amount, currency and a narration. Nepal's banks each take their own bulk transfer layout (and connectIPS its batch format). Until Mela has its bank, staff copy these columns into whatever its portal takes; ask the bank for its template and match it |
| Nothing tells staff a payout is waiting | The console's **Payouts** lists them, but the platform overview's attention list doesn't count them, and no email reaches `SUPPORT_EMAIL`. Add them to the overview's attention list (stream B owns it) |
| A box office order can be cancelled, not refunded | Its money was paid at the door, so there is no provider to send a refund through. Cancelling voids its tickets; the cash goes back by hand. Refund in the dashboard stays hidden for these orders |
| No promo codes, options or add-ons at the box office | A door sale sells tickets sold on their own, at their price; a code, a choice with a price or an add-on needs the checkout (doc 07, "Box office") |
| A box office sale needs a connection | Capacity is decided on the server, so a phone with no signal can't sell; scanning still works offline. A queue of offline sales to sync later would risk overselling, and is left out on purpose |
| Allocations go to people, not places | An outlet is a member with the Seller role. Two staff at one café are two sellers with an allocation each, or share one account |
| SMS reaches seven countries | Nepal, the UK, Ireland, the US, Canada, Australia and New Zealand (decision 454). A diaspora buyer in the Gulf, Malaysia, Japan, Korea or India uses email until each country is priced and its sender rules checked; India needs DLT registration first |
| An English ticket SMS can trim a long event name | One SMS holds 160 characters, and the link and the full date with its Bikram Sambat day take about 100 of them, so a name past about 30 characters is cut with "..." (decision 448). Locally the link starts `http://localhost:3000`, longer than `melatickets.com`, so names are cut sooner there than they will be live |
| An eSewa page left open blocks paying that checkout another way | eSewa keeps a posted, unpaid payment `PENDING`, for at least 19 minutes on its test server, and it could still be paid, so until eSewa lets it go no other payment starts on that checkout, through either wallet, and a promo change waits (decision 437). The hold may end first; the buyer then starts again. Not yet known: how long `PENDING` lasts on live, and whether **Cancel payment** on eSewa's page ends it at once (doc 16) |
| Refunds of rupee orders are sent by hand, except a whole Khalti payment | Decision 465: Khalti's refund call takes no idempotency key and its lookup can't say how much went back, so only the whole of an unrefunded payment goes through it; part of one, and every eSewa refund, waits in the console's **Refunds to send** for staff to send from the wallet's merchant portal, with Nepal's seven days. Nothing reminds staff of one nearing its seven days but the queue's own badge; an email to `SUPPORT_EMAIL` or the platform overview's attention list would |
| A late payment owed back through eSewa is still asked for by email | A paid checkout that can't become an order (decision 437) has no order or refund row, so it isn't in Refunds to send: `SUPPORT_EMAIL` is still emailed and nothing records that it was sent |
| A refund run waits for refunds sent by hand | Refund everyone on a cancelled rupee event makes each eSewa refund a by-hand one, and the run reads as running until staff have sent them all |
| A few words a reader meets are still English | Slices 9b and 9c (decisions 440 to 444) put the storefront, the dashboard, the door app and every email into the reader's language. Still English: Stripe's card form; the root error page each app shows when its whole layout fails (`global-error.tsx`, outside the language provider); free text the API writes itself, such as system lines in an issue's thread, a guest import's row problems, a refund's failure reason and an image upload's refusal; an API refusal whose code the dashboard doesn't know, or the door app's scan refusals; option presets' choice names (Wheelchair space, Vegetarian) from contracts; date pickers' calendars, kept under `en-GB` so a browser without Nepali data can't hydrate differently; the door app's install name; the refund-by-hand notice to Mela's own support inbox, by design. A named attendee's email is in the buyer's language; nothing asks the attendee |
| The Nepali legal pages are a translation nobody has checked | The privacy notice, ticket terms, organiser terms and cookie policy have full Nepali versions (`apps/web/src/components/legal/*-ne.tsx`), each opening with a note that the English applies if the two differ. A Nepali lawyer should read them with the view decision 427 asks for, before Nepal sells for real |
| The Nepali wants a Nepali speaker's eye | Every Nepali message was written by Claude and none has been read by a Nepali speaker: `apps/web/messages/ne.json`, `apps/dashboard/messages/ne/*.json` (one file per area), `apps/door/messages/ne.json` and `packages/emails/src/messages/{ne,team-ne}.ts`. The terms were made consistent across them in one pass. The ticket terms note keeps the English one's 14-day sentence, which is UK law; the lawyer's view (decision 427) should say what a Nepali buyer is told. A report's English receipt still says only 999; the Nepali adds Nepal's police, 100 |
| A browser without Nepali data names countries in English | Dates on a Nepali page are written by `@mela/i18n` and look the same everywhere, but the country list asks the browser, and a Chromium built without Nepali (the Claude app's own) answers in English. Chrome, Safari and Firefox carry Nepali |
| Bikram Sambat shows only for events in Nepal, only to BS 2090 | Decision 439: an event in `Asia/Kathmandu` gives its BS date after the AD one on buyer pages, tickets and emails. A Nepali event abroad (Sydney, London) is dated as there. The dashboard shows it too, wherever it gives an event's own date. The calendar library's table ends at BS 2090, about 2033 AD; a later date shows AD alone. The months' spelling is ours and wants the owner's eye |
| A Khalti payment left open blocks a promo change for up to an hour | Khalti can't cancel a payment link, so a checkout with an open one refuses a promo change (`PAYMENT_IN_PROGRESS`) until the buyer cancels on Khalti's page or the link expires (60 minutes) |
| A Stripe account stays in the country it opened in | Stripe can't move one, so an organisation that changes currency keeps the account it has: one opened in pounds still takes Australian dollars, which Stripe converts. An Australian account from Mela's UK platform is proven only against a stand-in (doc 16) |
| Sorting the audience by spending sorts by the organisation's main currency | A buyer's spending is one amount per currency (decision 431), and amounts in two currencies can't be compared, so the main one, with the most orders, decides the order |
| The seeded Sydney organiser has orders but no catalogue | Saptarangi Events exists to give the console a second currency (decision 431), like the other organisers in `platform.ts`, which have no tickets either. Its orders hold their tickets as a snapshot, and none of them issued a ticket to scan |
| No zero-decimal currency, such as JPY, is supported | `minorToDecimal`, `parseAmount` and the spreadsheet helpers assume two decimal places. Formatting already follows the currency (`formatMoney` asks `Intl`), so JPY needs those three and a test before it joins `SUPPORTED_CURRENCIES` |
| There is no nightly financial reconciliation | Doc 07's comparison with Stripe's balance transactions comes with Phase 4's financial reports. Refunds settle through their own sweep each minute |
| Cancelling an order keeps the money and takes it out of every total | So an organiser who keeps a cancelled order's money sees less in Revenue than Stripe does. A cancelled event's orders likewise count in Revenue until refunded, because the money is still with the organiser; the bell says what is owed |
| A cancelled event's refunds wait for someone to press Refund everyone (decision 203) | The owner, admins and finance are emailed once and the bell shows what is owed (decision 281). No reminder after that |
| Bulk refunds have no pause and start whatever the Stripe balance | They go one at a time, emails and tickets cannot be held back, and nothing has run above a handful of orders |
| Partly refunded orders cannot be cancelled (doc 06) | Refund the rest instead |
| Seeded orders cannot be refunded | They have no payment through a provider. They can be cancelled |
| A refund Stripe fails after succeeding leaves its tickets void | While the order reads Paid or Partly refunded. Only the audit log and the drawer show it, and the buyer is not told. Should be very rare |
| Revenue by ticket does not reflect refunds by amount | They touch no single line. Order and event totals do |
| Donation tickets charge their minimum | Buyers cannot choose to give more |
| VAT: one rate per organisation, format-checked numbers, hard-coded rates | So a ticket and an add-on cannot differ, and a change in the law needs a release. The VAT a booking fee carries is still open (doc 16), because the fee is Mela's supply, not the organiser's. A rate captured on an order is never changed afterwards, which `checkout-payment.test.ts` proves |
| New events always start by passing the fee on | There is no organisation-wide default, and it can only be chosen per event. Seeded VAT applies only until the settings are first changed, because the seed respects the owner's choice |
| Finance's "By event" table is paged in the page, not by the API | The endpoint returns every event's figures in one reply, because the Events page reads it as a lookup. The ranking, total and address are right; the payload is proportional to the number of events. Give it a page and an `eventIds` filter when an organiser has enough events for it to matter |
| Exports download in the request, not by expiring link | Doc 09 asks for signed links that expire. That comes with Phase 4's reporting module (decision 263) |
| Bulk promo codes cannot be deleted together | A batch can be paused, and unused codes deleted one at a time |
| Per-customer promo limits count email addresses | Editing a buyer's email does not update the hash behind one |

### Tickets, attendees and the door

| Limit | Note |
|---|---|
| Anyone with an order's link can see its tickets, and a stolen link cannot be revoked | Find My Tickets does not change that, because its tokens are the same ones. It also misses orders under an old address after an organiser edits a buyer's email, and attendees cannot use it at all (decision 211). Editing a buyer's email does not withdraw links already sent |
| Lookup requests put the address in the outbox as plain text | The handler has to email it. The row is deleted 7 days after publishing (decision 300) |
| `TICKET_SIGNING_SECRET` must never change | Losing it voids every ticket. It needs careful backup at the release gate |
| The QR code is plain | No rotating anti-screenshot option and no wallet pass |
| A scanned ticket's PDF and QR still show as usable | A ticket page does not read scans |
| PDF tickets use a built-in font | So buyer and attendee names outside Latin characters print as question marks. A TTF needs bundling. The cover is fetched on each render and left out after 3 seconds |
| Buyers cannot change attendees after paying | Only organisers can, from the drawer. Changing an email does not withdraw the ticket already sent, because decision 209 leaves every copy working and the first scan wins |
| Attendee emails are not resent with Resend email | That goes to the buyer only. Each ticket has its own send in the drawer |
| The attendee form has no email typo check | Buyers get `suggestEmail` on their own address; a mistyped friend's address fails with no sign to the buyer |
| Whole-order and per-ticket answers belong to the buyer's line | Two attendees on one line share its answers, so sizes for different people stay as two lines |
| Order timelines stop at the newest 200 entries | Orders older than the timeline show one email however many went |
| Offline scanning lets a used or refunded ticket in at that door | Sync flags it; nobody is stopped. It stops after 12 hours without signal |
| Undo needs signal | A name changed in the dashboard reaches phones only on a full manifest fetch — after signing in again, or after 12 hours offline |
| The door app's encryption guards copied files, not an unlocked phone | Anyone holding a signed-in phone can read that event's names and door codes |
| Door staff see no health-related answers | So nothing tells them someone needs a wheelchair space (doc 16) |
| Door staff are assigned per event, with no invite flow for it | Invite them in Team, then add them on the event's Door page. Someone with a pending invitation cannot be assigned |
| The door app has no Forgot password? link | Staff reset from the dashboard's sign-in page |
| An owner made to set up 2FA sees no events in the door app | Until they do it in the dashboard, because the app reads the refusal as having no events |
| There are no attendance reports or gates beyond the scanner's count | And no report of conflicts across devices beyond the count and each order's timeline. Both are Phase 4 |

### Guests and issues

| Limit | Note |
|---|---|
| Guests change the Sold figure and nothing splits them out | Sold comes from the pools, which count every place taken. The guest list shows its own "places given" |
| Guests are not asked a ticket's options, and an option's own stock is not taken (decision 243) | Such as a size |
| Guests cannot be moved to another ticket or quantity | Take them off and add them again |
| Revoking a guest never emails them | Nothing tells a guest their place was taken back |
| A large guest upload has not been timed | One transaction of up to 2,000 guests, then tickets issued in the request (doc 16) |
| Guest list changes reach the page live only through the `orders` and `checkin` topics | So a second organiser's note edit shows on their next refresh |
| Attendee reports have no photos | Public uploads from people with no account need their own abuse and storage rules |
| Nothing deletes attendee reports | They hold contact details and can hold health or safety information. Retention is an open question for the solicitor (doc 16) |
| Only safety reports email the team (decision 268) | Everything else waits in the Issues inbox and the bell. There is no per-person unread state, and the door app does not show reports |
| Issue references are not in ⌘K search | Search the Issues page instead |
| A leaked report link is replaced by hand | Raising `link_version` works; nothing in the dashboard does it |

### Auth, team and audit

| Limit | Note |
|---|---|
| An organisation's time zone comes from its currency (decision 597) | A US organiser in Los Angeles reads New York time on orders and the ledger. A day filter on the cross-event Orders list and its export still reads London days. A zone the organisation chooses fixes both |
| Switching accounts (decision 615) loads the home page, never the page you were on | That page belonged to the other account's organisation, which the new one may not be in. At most 8 accounts per browser: a ninth signs in but is not added to the switcher. The door app has no switcher; it signs in one person, as before. Signing out from the menu with several accounts ends them all, which the label says |
| The account page has no email change and no list of signed-in devices | An email change needs verification, which isn't built. Changing the password signs every other device out |
| Auth is not finished | Still to come: passkeys (doc 03, M1), email verification, and a breached-password check (doc 09, left out because it calls an outside service on sign-up) |
| 2FA is not asked for Google or Apple sign-ins (decision 249) | Security says to turn it on in that account instead. A Google-only account adds a password from Security, by emailed link |
| Linking Google or Apple needs matching emails | Seeded accounts cannot link, because their addresses are not real. Neither provider ever joins an existing account by itself (decision 248) |
| 2FA and connected accounts are not in the audit log | They belong to the person and the log is per organisation. The person is emailed each time instead |
| Reset emails are limited to 3 a minute per address | So many addresses could still send many emails to one person |
| Invitations are limited to 20 a minute per person | Nothing longer-term. A daily limit may be worth adding once real organisers use it |
| Anyone can check whether an email has an account, because sign-up says it is taken | Accepted until email verification exists, when sign-up can answer the same way either way (doc 16) |
| Owners cannot be changed, removed or transferred (decision 097) | And nobody can leave an organisation by themselves |
| Accepted and expired invitations are not cleaned up | They stay in the table, and only pending ones are listed |
| The invite page does not fill in the email on sign-up | A new person types the invited address themselves. Using a different one reaches the "signed in as" message |
| Better Auth's organization routes stay closed apart from `set-active` | Invitations use its table shape and none of its code |
| The audit log covers team changes, event lifecycle and scheduling, promo codes, fee mode, VAT, order actions and exports only | Ticket price changes and other event edits are not recorded. Each new action must call `AuditLog.record` in its own transaction |
| The audit log keeps personal data with no retention rule | Doc 16 has it with the solicitor |
| IP addresses depend on `TRUSTED_PROXIES` | Unset, the API trusts no forwarded address, which is right locally. Behind a host's proxy it must be set at the release gate (doc 10), or every audit entry and limit uses the proxy's address — including the per-address hold limit, so the tenth open checkout anywhere would refuse everyone |
| Not wired up yet, on purpose | The parent-domain session cookie (`crossSubDomainCookies`). Decision 388 keeps the `/v1` proxy instead, so the only thing the cookie would buy is one sign-in covering `app.` and `door.` rather than one each. Also HSTS on the Next apps, which comes from the host |
| The storefront and door app allow inline scripts | Their pages are cached, so they cannot carry a nonce (decision 280). The policy still limits where scripts, frames and connections come from, and stops framing. Next's hash-based SRI is experimental |

### Live updates and the platform console

| Limit | Note |
|---|---|
| Live updates only reach the dashboard | The storefront's ticket list and the door app poll or read on load, so a sold-out ticket shows to buyers on their next reload |
| A live signal is lost while Redis or the API restarts | Until the screen reconnects and reads again. Nothing catches a single dropped message (decision 227) |
| Forms, settings and the ticket board do not update live | On purpose (decision 230). Reopen them to see someone else's change |
| A live beat waits while the person is waiting for a page | Decision 412. `router.refresh()` is a root refetch and therefore a new transition, so a beat landing before React commits a navigation throws that navigation away -- on a slow connection a busy on-sale starved it indefinitely and the click looked ignored. The beat now asks the page rail's counter (`isBusy`) and takes the next clear moment (`whenIdle`). Nothing is lost by waiting: a navigation is itself a server render |
| Only the event's Orders list reads from the query cache (decision 339) | Every other table is a server component a live signal refreshes. That is decision 296's hybrid working as designed, and it is why doc 18's `router.refresh()` count barely moved |
| The public invitation page still reads with an effect | It sits outside the app layout, so there is no query provider around it |
| The platform console has no "view as organiser" | Doc 03's read-only, audited view is still to come. Staff see an organisation's figures, team and events, not its dashboard |
| Urgent attendee reports on the overview link to Organisations | There is no cross-organisation issues page yet |
| The review queue includes suspended organisations' events | So staff can decide on them before reinstating |
| Only team emails switch organisation | Team notices and the payouts email go through `/switch` (decision 284). Account emails are about the person and link straight in |
| A team notice can repeat for the first recipients if a later send fails | The outbox retries the whole handler and nothing carries an idempotency key. Resend accepts an `Idempotency-Key` and the outbox event id would be a stable one, but the registry hands a handler only the payload |
| Buyer emails have no reply-to, and the email footer has no company details | There is no organisation support address and no company yet (doc 16) |
| Named holders get no reminder, only the buyer | Reminders also skip guests added without email |
| Delivery failures retry 5 times over about 2 minutes, then stop | The organiser is not told. The failure reaches Sentry |

### Platform controls (stream B)

- **A switched-off feature is hidden in the dashboard and door app, not yet in the storefront.**
  The storefront's report form still shows with attendee reports off, and says so when sent; an
  event already listed stays listed when discovery is switched off, because only approving one is
  refused (stream C owns the listing). Organisers keep reading reports already made.
- **A view that runs out is logged when its owner next starts or ends one,** not at the moment it
  expires, because nothing sweeps them. The grant's `expires_at` is when it really stopped working.
- **While viewing, the dashboard still shows buttons that change things,** such as Create event,
  because it draws them from the admin role the view reads as. Pressing one is refused with "You
  are viewing this organisation as Mela staff"; nothing changes.
- **A view hides the staff member's own organisations** while it lasts (support has none; an
  admin who is also a member sees only the viewed one until Exit).
- **Two staff adding overlapping fee overrides at the same instant:** the database lets only one
  through, and the other waits for it and is refused with 409. Under very heavy load that wait can
  outlast Prisma's 5-second transaction timeout, and the loser is told 500 instead; nothing is
  written either way. Seen once in a loaded `pnpm coverage` run, never alone.
- **A notice to chosen organisations picks from the first 100 organisations** by name; past that,
  the console needs a search in the picker.
- **A notice shows to everyone in the organisation, whatever their role,** including door staff
  and sellers when they open the dashboard. There is no audience by role.
- **The SMS limit can be passed by the texts already in flight.** Texts are counted when sent and
  never refused there, because the buyer has paid (decision 497); what stops at the limit is the
  next phone code and the next texted box office sale. A few checkouts proving a number at the
  moment the limit is reached can still each send one.
- **Lowering a limit below what is used refuses only what comes next.** Nothing is unpublished or
  removed; an organisation at 5 live events with a new limit of 3 keeps all 5 and can't publish a
  sixth until two end.
- **A daily limit resets at midnight UTC**, which is 5:45 in Nepal and 0:00 or 1:00 in the UK. The
  Plan page says so.
- **The payout hold and advance limit do nothing on their own.** They are read through
  `OrganizationPolicies.payoutHoldDaysFor` and `policyFor`, for stream A's payouts (A3).
- **The organisers page, the organiser terms and the home page's product pictures still quote the
  code's GBP fee.** Only `/pricing` and its calculator read `GET /v1/public/fees`. Moving the legal
  terms onto a setting is a question for the owner: a contract that changes when a setting does is
  unusual (doc 16).
- **Orders placed before decision 495 have no recorded fee schedule.** Their three columns are null
  rather than a guess, because earlier pricing versions may have charged differently.
- **A cache can be up to 30 seconds behind if a Redis message is lost.** Every process drops its
  cached settings and terms when one changes, over Redis; a reconnect drops everything. A message
  lost without a reconnect waits out the 30-second time to live.
- **Nothing deletes complaints,** resolved or not, until their retention is decided (doc 16).
- **A complaint's order code is not proved.** Anyone can name any order; the console shows the
  organiser it belongs to, so staff should check the email against the order before acting on it.
  A code that matches no order is kept as written, with no organiser.
- **The console's overview has no count of overdue complaints;** staff find them through the
  queue's **Overdue** filter. Nothing emails staff when one comes in or goes overdue.
- **A buyer can't reply on the page.** They answer by email, which goes to `EMAIL_REPLY_TO` (or
  `EMAIL_FROM`), not into the complaint; staff read that inbox and carry anything new across by hand.
- **The grievance officer is named nowhere until the owner sets `LEGAL_GRIEVANCE_OFFICER_NAME`**
  (and its email) on the storefront.

### Legal and marketing

| Limit | Note |
|---|---|
| The legal pages are unreviewed drafts | `/terms`, `/organiser-terms`, `/privacy` and `/cookies` are written, linked from every footer and accepted at the point of commitment (decision 303), and **no solicitor has seen a word of them**. They describe what the code actually does, so they are honest, but they are not advice and have not been checked against UK consumer law, an organiser's data processing terms, or the liability caps they claim. Doc 16 has the questions |
| The legal pages name no company until `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS` are set | A UK trading website must name the entity behind it, with a company number and registered office for a limited company. The trading entity is undecided (doc 16) |
| Two promises the code must be checked against | The ticket terms say a cancelled event is refunded in full "including our booking fee", which matches a cancelled event's bulk refund setting `includeFees: true`. They also say our fee is not returned on a refund an organiser simply chooses to make, which matches the refund form's default. If either default changes, the terms change with it |
| The marketing claims are unreviewed | The fees are doc 01's hypotheses, and every claim needs the owner's approval before anything is public (doc 16). **Khalti and eSewa are named as ways to pay, and work only in their test environments** until the merchant agreements and the lawyer's view (doc 12's ground work); the rupee payouts, tax invoices and box office are built but have not run on a real event |
| The figures are illustrations | Dhun Nights, its buyers, the payout statement, the PAN numbers on the tax invoice and the tour dates are invented. They say nothing about real sales |
| A Nepali share card's alt text is English | Each organiser page's card is its own, in its own language (decision 587), but `og:image:alt` and `twitter:image:alt` read the English headline on both. Next can vary it only through `generateImageMetadata`, which can't be built ahead under `[locale]`. A route handler of our own, with each page's metadata pointing at it, would fix it |
| The share cards cost every storefront page 0.4 KB of JavaScript, by the owner's choice | Not their own code, none of which reaches the browser: Turbopack adds its async-module helper to the browser's runtime once `next/og` is anywhere in the build (decision 587). `/terms` went from 251.5 to 251.9 KB. Setting the card as one SVG and turning it into a PNG with resvg ourselves would drop `next/og` and the 0.4 KB with it, and **the owner chose to keep `next/og`** (13 November): it is the convention Next documents, and 0.4 KB sits well inside the budget. Revisit only if the shared budget runs short |
| A changed headline leaves the old card on posts already shared | Facebook, WhatsApp and the rest keep a link's picture by its address, and a card's address only changes when its route file does, not when its message does. The home page's card, which every page without its own shares (decision 618), is named by hand as `/en/opengraph-image` with no such suffix, so its address never changes. After changing a heading, paste the page into Facebook's Sharing Debugger and press **Scrape Again** |
| Messenger previews a Mela link as the bare address | Since 14 November, WhatsApp and Facebook's Sharing Debugger show each page's card, title and description, and Vercel's logs show Messenger fetching `/` with a 200 and the tags in the page's head. Messenger itself still shows "melatickets.com" alone, even for `/organisers`, which Facebook had never seen. Facebook had kept two dead records from the domain's earlier owners, `https://` from 2014 and `http://` from 2022, both re-scraped that day; Messenger keeps its own previews and may hold the dead one for longer. Check it again in Messenger before treating it as the site's fault |
| Facebook shows the cards' old pictures after a change to how they are drawn | Facebook keeps a picture by its address, and a card's address changes only with its route file's own text: Next's `?hash` on a card file follows that file, not `share-card-image.tsx` or `LOCKUP` that it imports, and the home card's `/en/opengraph-image` has no hash at all. So after 619 went live, Scrape Again re-read the page but the preview kept the misaligned logo. The fix, parked by the owner on 14 November: name every card in `pageAddresses` with a drawing version in its address (and a Nepali alt), drop the five `twitter-image.ts` files so `twitter:image` follows, and update `page-alternates.spec.ts`, `share-image.spec.ts` and the e2e's share-card test, which expect the opposite |
| An event with no cover shares the home page's card | Since decision 618 every page has a picture, and an event without a cover image takes the home page's "Find your next night out" card, which names neither the event nor its date. A card of its own, drawn like the organiser pages' from its name, date and place, would sell it better; the organiser can add a cover meanwhile |
| No analytics | Nothing measures visits or which post brought an organiser. Anything that does needs doc 09's consent rules, so a cookieless counter is the place to start |
| Talk to us is email only | The site's footer, `sameAs` and every email's footer name Facebook, Instagram, YouTube and LinkedIn (released in `8477bb66`, doc 21). `SALES_WHATSAPP` waits for a WhatsApp Business number, and TikTok and X don't exist yet |
| `/organisers` and `/pricing` block rather than stream | `instant = false` (decision 582), because they read the cached fees before their language. Both are still built ahead |
| There are no help docs and no case studies | |
| The sitemap has no `lastModified` | Giving it one is not local to the storefront: `publicEventCardSchema` in `packages/contracts/src/event.ts` does not carry `updatedAt`, so it means the contract, the API's list query and a `pnpm openapi` regeneration |

### Erasure

Erasure is built and self-service on `/my-data`'s **Delete it** tab (decision 319), covering all ten
tables a buyer's words reach, with `apps/api/test/erasure.test.ts` as the guardrail — it erases a
buyer and then reads every row of those ten tables, so a table added later and forgotten fails the
suite. Four things it deliberately does not do, each an open question in doc 16:

| Limit | Note |
|---|---|
| An organiser's or platform admin's own sign-in account is kept | Deleting it would cascade their membership away and could leave an organisation with no owner. The page says to leave the organisation first, which they cannot do either (decision 097), so that request still reaches a person |
| A staff note on somebody else's report can name an erased buyer | Erasure reads only the reports that address raised. The guardrail cannot catch this, because it only creates reports the erased buyer raised |
| Nothing is emailed to confirm an erasure | By then we no longer hold the address. The page is the only confirmation |
| The audit log is untouched | A buyer can appear in its `target_label`. It is append-only by trigger, and its retention is still with the solicitor |

### Party palaces (Phase P)

- **The "My data" page doesn't yet name bookings** in what it says it erased, though the result
  counts them (decision 801), and `/privacy` doesn't yet say that palace families ask their venue.
- **A waitlist text can go at night.** It goes when a hold lapses, which is the hold's length to
  the minute after it was made; reminders keep to 09:00 to 20:00 (decision 738), these don't yet.
- **Check the deployed `limits.new` before Sparrow goes on.** A value saved in the console before
  decision 738 still says 100 texts a day for a new organisation; set it to 0.
- **What an organisation offers changes its menus, not its routes** (decision 670). A venue-only
  organisation can still open `/events` or `/orders` by typing the address, and they work as they
  always did. That is on purpose: hiding a menu must never strand an order.
- **Role names don't change at a venue; only their hints in the team dialogs do** (decision 671).
  "Event manager" and "Finance" are still the names on the team list, the account menu and the
  audit log. Whether palaces want "Booking manager" and "Cashier" is a question for the December
  visits; changing them means a venue variant of the `roles` messages at about fifteen call sites.
- **Door staff and sellers have nothing to do at a venue-only organisation yet.** The gate at a
  function is P2's household passes, and a palace's public nights are P3's. Their venue hint says
  "Will count guests in at the gate, with the family pack".
- **The price card, P1b (decisions 672 to 674).** Deliberately left for later slices or out:
  - **Nothing is priced yet.** The price card is what P1e's quote will be priced from, by a pure
    function; until then nothing adds plates, rent, add-ons and peak prices together.
  - **Peak prices are by saait dates or whole BS months only.** A festival's single dates, such as
    Dashain's or New Year's Eve, wait for a palace that asks. Saait dates themselves are P1c's.
  - **The last save wins.** Two admins changing the same package at once each save, and the second
    stands. Only owners and admins write here, and a quote will copy what it used (decision 674).
  - **The audit log says what changed, not the old and new price.** "Changed Standard on the price
    card" names the package and who changed it; the figures before and after aren't kept.
  - **Halls, packages and add-ons can't be put in an order of your own.** Halls and add-ons list
    as they were added, packages by price, shifts by start.
  - **A combined hall's capacity is typed, not summed** from its parts, on purpose (decision 672).
  - **A shift's rents are kept when the shift is removed**, unread, for the bookings P1d will add.
- **Saait dates, P1c (decision 676).** Deliberately left for later slices or out:
  - **Only BS 2083's marriage dates are loaded.** Hamro Patro and Merokalam published those 41;
    neither listed bratabandha or pasni dates for 2083, so staff add them in the console when the
    patro does. BS 2084's list goes in the same way once it is published, before its Baisakh.
  - **Nothing reads the list yet but the console.** `SaaitDates.between` (in `platform-settings`)
    is the read P1d's calendar marks saait days with, and P1e's quote applies "on saait dates" peak
    prices from it; until they land a venue sees no saait day.
  - **A day can't be edited, only taken off and added again**, because a corrected day is a
    different day. Each is its own platform log entry.
  - **Patros sometimes disagree by a day.** Mela keeps one list; if palaces in a town follow a
    different patro, that is for the December visits to show.
- **The quote's pricing, decision 677.** `priceQuote` in `venues/domain` has no caller on `main`
  yet: P1e's quote in `bookings` is its first. Deliberately left out:
  - **Raised prices round to a whole rupee** (the extra, half up), so a 25% rise on Rs 1,950 reads
    Rs 2,438. A currency without whole units of 100 minor would round wrongly; venues price in NPR.
  - **No price for a festival's single date, a Saturday or a weekday.** Peak rules are saait days
    or whole BS months (decision 673); one rule applies a day, the dearest.
  - **A per-plate add-on counts the plates charged**, the guarantee included, never a smaller
    number of its own; an add-on for some guests only is an add-on a booking at a set price.
  - **A discount is one amount**, not a percentage, and has no reason of its own yet.
  - **The currency's description in Settings mentions Stripe** for a venue that will never use it.
  - **The platform console doesn't show a venue's setup.**
- **The calendar and bookings, P1d (decisions 690 to 698).** Deliberately left for later slices
  or out:
  - **A family on the waitlist is texted by the worker** once the step that freed their slot
    commits (decision 727), and their entry is marked "Free now: call them" either way.
  - **Only the advance confirms a booking**, through P1f's payments; the seed's confirmed bookings
    were written directly.
  - **The dashboard's cancel asks no reason**, though the API stores one.
  - **A hold's length can't be set by hand.** Holding the same slot again renews it for the full
    hold days, as often as a manager likes; there is no cap on renewals.
  - **Each tab of the bookings list is its newest 200, with no search or paging.** Enough for a
    season; a search by name or number comes when a palace has more.
  - **Every venue's clock is Asia/Kathmandu** (decision 693). A venue abroad would need a column.
  - **Shifts show in start order**, so Whole day can sit between Morning and Evening.
  - **Released holds are kept as released blocks** forever; nothing prunes them yet.
- **The quote, P1e (decisions 699 to 703).** Deliberately left for later slices or out:
  - **Nothing confirms a booking until P1f records payments.** `BookingConfirmations` is ready for
    it, and `PaidSoFar` answers "nothing paid" until P1f provides the real one.
  - **Texts go straight through `SmsSender`**, so they aren't recorded as messages yet; they do
    follow the venue's SMS switch and count against its daily limit. Recording waits for the
    booking message seam (721).
  - **Once a quote is accepted, a hold moves only by Move the date** (P1g), never by Hold.
  - **An add-on is priced once or per plate, never several of one** from the dashboard: the sheet
    sends a quantity of one. The API takes a quantity.
  - **A family can't change their number on the quote page**; the venue changes it on the booking,
    and the code goes to whatever number is there.
  - **An accepted quote doesn't stop the hold lapsing**, by decision 702: until the advance comes,
    the manager renews the hold by holding the slot again.
  - **Money on the family's page is in Latin digits** ("Rs 6,00,000.00"), as Nepal prints prices;
    dates and counts are in Devanagari.
  - **The terms' cancellation rules aren't spelt out on the family's page**, only the advance, the
    balance days and the venue's notes. P1g applies them.
- **P1i, the demo palace (decision 730).** Left as it is:
  - **The demo test books as `manager@` and takes the advance as `finance@`**, the roles a palace
    has; doc 19's script uses `admin@`, who can do both on one phone.
  - **Utsav's VAT registration and the new states reach a database seeded before them only after
    `pnpm db:reset`**: the seed adds them to a palace once, and never changes one already there.
  - **The calendar's shift names wrap at 375 pixels** instead of being cut; a long shift name takes
    two lines in the header.
- **Changes after agreement, P1g (decisions 705 to 710).** Deliberately left for later or out:
  - **A cancellation's settlement isn't previewed before it is confirmed**; the booking shows it once
    cancelled. The dialog says the terms decide it.
  - **Inside the nearest cancellation rule Mela keeps that rule's share** (decision 705); doc 16
    asks the visits what palaces do.
  - **A change re-quotes the agreed choices**, so a family changing package as well as date gets a
    new quote for the date first, then the venue's next change.
  - **A confirmed booking whose advance falls short after a void stays confirmed** (decision 710);
    the money panel says so, and nothing else flags it: the forward book (decision 679) counts
    money, not bookings short of their advance.
- **The platform console doesn't show what an organisation offers.** Its organisation page and list
  read as before; add it when staff need to tell palaces from organisers.
- **P1h, the forward book (decision 679).** Left out or for later:
  - **An organisation that sells tickets and runs a venue gets the ticket home.** The forward book
    is the home of a venue-only organisation; one offering both reaches its venue through the
    calendar and bookings. Decide with the visits whether such a home shows both.
  - **"Due this week" leaves out money already overdue**, which **Money due** lists; the home has
    no overdue figure.
  - **The rows' AD dates stay in Latin digits in Nepali** ("(शुक्र 20 Nov)"), as every booking row
    does; the BS date beside them is in Nepali digits.
- **P1h, the function sheet (decision 680).** Left out or for later:
  - **The menu is the card's as it is now**, not copied when the family agreed. Editing a package's
    menu changes every sheet that uses it; a package archived since shows its name and no menu.
  - **Door staff read the sheets in the dashboard, not the door app.** The door app is for tickets;
    a venue's gate is P2's private event.
  - **The printed copy is one A4 page per function**, with no day's bundle to print at once; each
    sheet has its own **Print for the kitchen**.
  - **A name typed in Latin prints in Latin on the Nepali sheet**, as on the receipt; the sheet's
    own words, digits and the BS date are Nepali.
  - **Plates fall back to the guests expected** before a quote is agreed, and for a hall let alone.
- **P1f, money in (decisions 720 to 726).** Deliberately left for later slices or out:
  - **Before a quote is accepted, a schedule's total is typed** and its advance is the terms' share
    in whole rupees; nothing confirms the booking then, since only an accepted quote's advance does
    (P1e). Once accepted, the schedule keeps the quote's total and advance.
  - **Voiding a payment doesn't put a confirmed booking back to HELD.** Changes after
    confirmation, and what a cancellation keeps or refunds, are P1g's.
  - **The dashboard sets the payers, not instalments in between.** The API takes `between`; the
    sheet sends none, so a schedule is the advance and the balance.
  - **A payment can't be edited**, only voided and recorded again, which is the point.
  - **The receipt is a link page, with no PDF.** The family can print it from the browser. It
    opens in Nepali; the family's own language isn't stored, and `?language=en` gives English.
  - **The Money page shows today's takings only**, with no date picker, and money due for the
    week ahead.
  - **Reminders are in Nepali**: once for an instalment due in the next three days, once after its
    day if still owed (up to 30 days on), with no setting per venue, and one text a booking and day
    whoever the payers are.
  - **A sum of a venue's money is an `Int`**: past about Rs 2 crore of advances held at once,
    `heldAdvances` would need a `bigint` sum. Not reached by any palace yet.
  - **The waitlist text is in Nepali only**, and goes to an enquiry still waiting; one that has
    since been held elsewhere or cancelled isn't texted.
  - **A venue's texts are counted, not billed or capped by the month.** `BookingMessages.sentSince`
    counts them; the plan's allowance waits for the price decision (668). The only cap is the
    organisation's `smsPerDay`, which a reminder shares with its buyers' phone codes when it sells
    tickets too. A text the gateway refuses still uses one of the day's.
  - **The table is still called `invoice_sequence`** though it numbers receipts as well. Renaming it
    would break the release still running, for nothing a reader can't learn from its comment.
  - **The receipt's Nepali wants a Nepali speaker's read.** The labels (बुझिलिएको, भुक्तानी
    माध्यम, बुझिलिने, हालसम्म भुक्तानी, बाँकी), the dashboard's `money.json` and the words for
    numbers below a hundred in `receipt-amount-words.ts` follow common spellings; some, such as
    उनान्सय or छयसट्ठी, are written more than one way.
  - **A payment goes to its own payer's instalments first**, so a father who pays more than his
    advance pays his balance before his brother's advance shows as paid. The advance still counts
    as covered on the total.

### Dependencies

| Limit | Note |
|---|---|
| `multer` 2.4.0 has a high-severity advisory and only an override could fix it now | No API route reaches it: the API has no multipart routes, and uploads go directly to R2. The exception is in `pnpm-workspace.yaml`. Remove it when Nest ships the fix, and do not add an upload route through Nest before then |
| `pnpm audit` reports 3 high js-yaml advisories | Through `@hey-api/openapi-ts`, a build-time tool. Check for an upgrade |
| ESLint is held at 9, which npm marks as unsupported | Decision 034, doc 16 |
| `@lhci/cli` is pinned at 0.15.1, not 0.16.0 | 0.16.0 pulls `proxy-agent` 6.5.0 while `@puppeteer/browsers` wants `>=8.0.1`, and `strictPeerDependencies` fails that install rather than warning (decision 326) |
| The API image is 990 MB, about 295 MB of it Next.js | `better-auth` lists `next` as an optional peer and pnpm links it from the web apps. `autoInstallPeers: false` and re-resolving the pruned workspace did not remove it. Look at this again with the deployment work, without using overrides |
| ~~The code exists only on this machine~~ — it is on GitHub, private, and deployed | Resolved at the release gate |

## Left by the pre-launch redesign

What the 18 November redesign streams built only in part, or left out, by stream.

### Storefront and door (stream C, 780-797)

- **Checkout details and payment step (spec 4.1) are only partly done.** C3 gave checkout its focus chrome, pinned the summary with the promo code inside it, moved Change tickets to a back link and shortened hints. Not built: the 'More options' disclosure for 'Someone else is going' / billing address, first and last name paired, the phone field with an inline country select, the payment-start error 'We couldn't start the payment. You haven't been charged.' with Try again and the held-until line on a second failure, Express Checkout before the Payment Element, NPR wallets as radio cards with one Pay button, and the hold-expired sheet ('Your hold ended' / Hold them again).
- **The order page (spec 4.2), Find my tickets (4.3) and Your data (4.4) were not restructured.** C3 only limited the email/mobile switch to deployments that can text. Still to do: the order page's order and actions row, InputOTP code entry with resend countdown, my-data's verify-first then Download/Delete cards, and the help form's fields from 7 to 5 (4.5).
- **Event page leftovers (spec 3.4, 3.6):** the time still shows its UTC offset ('18:00 GMT+5:45') because `eventWhen` in packages/i18n is shared with emails and tickets; the `LocalTime` island ('· 11:15 pm your time') is not built. 'Tickets aren't on sale yet' has no on-sale time or add-to-calendar, and a sold-out event has no 'Sold out' line in the panel footer (rows show chips).
- **The dashboard's event preview still passes `feesNote`**, so it shows 'incl. fees' under every price while the storefront says it once over the list. Stream A owns that page; dropping the prop there and passing `ticketsNote` makes them match.
- **The organiser card has no Contact button**: the public organiser has no support email field.
- **No 'Kathmandu Valley' region** (spec 2.4): `Place` has no `region`, so Lalitpur's events don't count for Kathmandu and there is no /events?where=valley.
- **/events (spec 2.3) is unchanged in this stream**: filter triggers, one SearchField, the 'Search' placeholder and the 1-up grid on a phone were not done. 404 and bad-request (2.5) don't have search or Find my tickets yet.
- **Door app leftovers (spec 6.2–6.5):** gate codes are not built (see notDone). Not built either: skipping the list when there is one event and one gate, Screen Wake Lock, the torch toggle and 'Type a code' in the scanner, the Stats tab's display number and progress bar, the box office's takings chip opening a sheet, and a danger bar for 'too long offline'.
- **NPR prices still show paise** ('Rs 1,575.00'): decision 731 (NPR written whole) isn't in `formatMoney` on this branch.
- **With reduced motion on, the home page's document is 1265–1583px wide at 375** (`documentElement.scrollWidth`), and it is the same on main. The page doesn't scroll sideways, and a full-page screenshot comes out that wide. It looks like the hero field's static frame. It needs a look before anyone relies on the 'no horizontal scroll' crawl with reduced motion.
- **`fromPaidPrice` is empty until the pricing job runs** after the migration, about a minute. Until then a mixed event's card reads 'Free' alone.

### Dashboard shell and system (stream A, 740-747)

- **discovery-dashboard.spec.ts "an organiser places an event in a city, at a new venue, with a lineup in order" fails on this branch, and also with the API client reverted to main's** (artist suggestions never open for "Asha Gur" although the API answers 200). Not caused by stream A as far as measured; it lives in the event Settings lineup field (stream B's 4.13 rework replaces that field). Needs a look on main.
- **The door project's e2e tests failed twice once (a scan lets someone in once; offline scan) on one run and passed 9/9 on four others**: looks like a load flake, not a regression.
- **Board drag at compact is still on** (spec 4.4 asked for it off below 600px); the groups are always open rather than `Disclosure`s; there is no toolbar-level "Add ticket" (a ticket needs a category, so each group carries its own) and no Tickets › Table view. The search shares its row with the status select at 375 rather than taking the whole row.
- **Not built from 02-dashboard 4.x:** Events state Segmented (Upcoming · Drafts · Past · All, needs an API time filter); Issues "To do · Waiting · All" view; Attendees Checked in column (no check-in time in the attendee API); Door "Gate codes" sheet; Box office "Copy link"; Payouts "Ask for a payout" header action (rupee payouts read Coming soon per the owner); platform overview day boundary by currency and NPT times; organisation detail KPIs by product line and the Terms two-column inline edit; event Settings save bar (depends on stream B's SaveBar).
- **Consolidation left:** 10 direct `ConfirmSheet` uses (C7) stay, since most carry fields or money flows; `PanelsSkeleton` still serves venue, settings, account and some console pages (wave 2 / stream B own them); `EventCardsSkeleton` and `FormPageSkeleton` kept; raw `TextField`s (C15) untouched; DataGrid row height kept at HeroUI's default rather than the spec's 52px.
- **Seed admin is still named "Admin"** (spec asks "Asha Admin"); the greeting reads "Welcome, Admin" only for a new organisation, since Home's title is the sales sentence.
- **Doc 04 now describes** the Settings one-form/one-save-bar pattern, the Focused template, the two-column storefront event page from 1024px and the typographic placeholder only as rules: they are built by streams B and C. The lead should confirm those landed, or soften doc 04 to match.
- **EmptyState's frame change is shared with apps/web and apps/door** (default is now a surface card, no dashed edge, icon without a disc). Stream C should look at the storefront's empty states on the dark ground.
- **Copy-lint script** (01-system §5.9, 02-dashboard §6) is not built; hints touched here were shortened by hand. Nepali for the new and shortened strings (door, box office, payouts hold notes, options, capacity, home "managing", audience ledger) wants a native speaker's read.

### Onboarding, settings and account (stream B, 760-767)

- **Settings layout is still the horizontal tab strip** (decision 766 is partial): no vertical sub-navigation at expanded widths, no path routes (`/settings/branding` etc.), no separate Branding/Payments/Danger-zone sections, and the brand colour, profile and VAT forms keep their own buttons. Only General has the save bar.
- **The page address can't be changed after setup.** Editing the slug needs old slugs kept as redirects on the storefront (stream C's app); Settings shows it read-only.
- **Account (B7) is only partly built:** delete account is done; Preferences (date display AD/BS, start page, stored per user), Notifications (`user_preference` table and `PATCH /v1/me/preferences` honoured by the team/order email handlers), Sessions (Better Auth list/revoke, Sign out everywhere else), Organisations (leave, refused for the last owner) and merging /security into /account?tab=security were not built. Email change was left out (needs a verified-new-address flow).
- **Deleting the last member of an organisation leaves it with no members** when it had nothing to come (no events, bookings or payouts in flight). Nothing reaches it, but the row stays.
- **Account deletion's money check counts payouts in flight only**, not an unpaid ledger balance with no payout requested yet.
- **The venue setup path is a strip of three links**; the hall sheet has no shift presets (Morning/Whole day/Evening) and the package sheet no setup defaults (2.7).
- **Rupee 'coming soon' follows the khalti/esewa platform switches.** Locally they are on, so readiness shows rupee payments as done; production must keep both switched off until the merchant agreements exist (launch scope).
- **First-ticket sheet:** a paid rupee ticket while wallets are off saves as STAFF_ONLY (sold by door staff and sellers); there is no explicit "door only" flag. "More options" goes to the ticket board, not a pre-filled drawer.
- **Publish confirm has no "Schedule instead" button** (ConfirmSheet's cancel button can only close); scheduling stays in the ⋯ menu.
- **`apps/web/src/lib/markets.ts` still has its own zone→market map**, now duplicated by `packages/contracts/src/org-countries.ts`; stream C should move the storefront onto the shared one.
- **The timezone field draws a placeholder shape until hydrated** (React Aria builds its list only in the browser, which caused React #418 on Settings); a brief swap is visible on a full page load.
- **Sales trend and entertainment tax still pick their zone from the currency**, not `organization.time_zone`; identical for every existing row, differs only if someone changes the home zone in Settings.

## Outside the code

What nobody can do from the repository, with the point each is needed.

**Railway's settings no longer have to be set by hand.** Its API refused variable writes for long
stretches with `Not Authorized`, because the token was a workspace token. With a project token for
`production` (`RAILWAY_TOKEN`, doc 17), `pnpm ops railway variable set … --skip-deploys` wrote on
13 November 2026, proved by writing `STORAGE_REGION` back with the value it already had. Two traps
remain: a name pasted with a leading space reads as absent and looks identical in the list, and a
Stripe signing secret is shown only when its endpoint is created. `railway variable delete` has
no `--skip-deploys`, so deleting a variable redeploys that service.

**`RELEASE` on Railway is a fixed value, so `/health/ready` and Sentry name the wrong commit.** It reads `4129fa51`, an older commit, whatever is deployed: the first `pnpm release` deployed `fb86d34c` on 13 November 2026 and the health check still said `4129fa51`. Setting it to Railway's own `${{RAILWAY_GIT_COMMIT_SHA}}` on `api` and `worker` would make it follow every release with no code change. The owner chose to leave it on 13 November 2026, so the deployment list (`pnpm ops railway deployment list`) is where the real commit is.

**Every deployment CLI works through `pnpm ops` (decision 613, doc 10)**: Railway, Vercel,
Cloudflare, Neon, Stripe, Resend and Sentry, each checked on 13 November 2026. The Cloudflare
token, "Mela domain", gained R2, Email Routing and zone settings that day. Two things found on the
way: **the Vercel team is on Hobby**, which Vercel does not allow for commercial use, where doc 10
budgets Pro, so it has to be upgraded before launch; and **the three Vercel projects build on Node
26.x**, where the repository pins Node 24 (doc 05), since no app's `package.json` names an engine
and the projects' own setting wins.

**Email Routing forwards `support@`, `privacy@` and `dmarc@melatickets.com`** to the owner's
verified inbox, and `SUPPORT_EMAIL` is set on both Railway services. Since 13 November 2026 the
seeded staff addresses do too (`admin@`, `manager@`, `finance@`, `door@` and `seller@`, one rule
each, named for decision 612), so the live site's password resets and invitations can be
followed. The catch-all stays off, so any other address is refused. When the demo data goes
before launch, delete those five rules with it.

**Stripe on the deployment is in test mode.** Both keys and both webhook signing secrets are set
on the `api` service, and a real delivery from Stripe's Workbench has verified. A charge completes
through `/checkouts/:id/payment/confirm`; the webhook and reconciliation are the net under it.

**The deployed database holds the seed, as demo data (decision 612, 13 November 2026).**
Everything made on the live site before then is gone, including the owner's Google account and its
platform role, and the three organisations made there, the design partner's demo among them with
its Stripe link. `scripts/demo-data.local.mjs`, which is not in the repository, can put that demo back. A Neon
branch, `before-demo-seed-2026-11-13`, keeps the rows as they were. The two event images R2 held,
which those rows point at, are gone from R2; their only copy was in that session's temporary
folder. Staff accounts are `@melatickets.com` with `DEMO_PASSWORD` from `.env.deploy` (doc 19, "On
the live site"). As on a laptop, paid checkout fails on the seeded organisations, whose Stripe
accounts are stand-ins, and the worker logs a warning for each one it cannot refresh. Redis was not
emptied, because it is reachable only inside Railway. `runbooks/deployed-demo-data.md` repeats it,
and only until launch: after that, demo data needs a staging environment.

**Check the Railway plan before a real on-sale.** Three containers run continuously, and the
workspace is on the entry tier, not the one doc 10 budgets for. An API that stops for an unpaid
allowance looks the same as an outage.

**`EDGE_PROXY_SECRET` has to be set on the API and all three Vercel projects** before launch
(decision 589), or every buyer shares one rate limit. Then prove it, as "Unproven" says above.

**Before the first real sale: what the 18 November audit asks of the owner.** None of these is
code; each is a setting or an account.

- **Move the API, worker and Redis next to the database.** Railway runs them in `iad` (Virginia)
  while Neon is in London, so every query crosses the Atlantic; a cold dashboard sign-in measured
  2.56 s. Europe (Amsterdam) for Railway and `lhr1` for the Vercel functions puts all of it within
  about 10 ms; Singapore for all three is the Nepal-first choice, after a latency test from Kathmandu.
- **External uptime checks**, on the storefront, the dashboard's sign-in and `/health/ready` with a
  keyword check on the worker, paging the owner. Nothing alerts anyone today when the worker dies,
  which freezes held capacity and ticket email.
- **Statement, lock and idle-in-transaction timeouts on the production role** (`ALTER ROLE … SET
  statement_timeout = '10s', lock_timeout = '3s', idle_in_transaction_session_timeout = '15s'`).
- **A custom domain for the R2 public bucket** (`cdn.melatickets.com`, with long cache rules), in
  place of the rate-limited `r2.dev` URL, then `STORAGE_PUBLIC_URL` on the API, worker and storefront.
- **Vercel Pro and a paid Railway plan**, and `DEMO_MODE=on` on the storefront until the demo data
  goes (decision 781).
- **Sentry source maps** (`SENTRY_AUTH_TOKEN` at build), and `RELEASE` set to the commit on Railway.
- **One Neon restore drill**, timed, written into `runbooks/database-restore.md`.

These do not block local development. Each is needed at the point shown.

| Needed | When |
|---|---|
| See a UK accountant about the UK company's tax residency and VAT once you live in Nepal, and confirm Stripe accepts a representative who lives abroad (doc 16) | Before you move to Nepal |
| A Nepali lawyer's written view on collecting buyers' money (decision 427) and on hosting data in Nepal (doc 16) | Before Phase N takes real money |
| Phase N's ground work (doc 12): the Nepal company, PAN, VAT and e-commerce registration; merchant agreements and written fee quotes from Khalti, eSewa, a Fonepay or NepalPay bank and ConnectIPS; interviews with 30 organisers in Nepal, 10 abroad and 5 venues; a trademark search in Nepal | Phase N |
| Phase N's slice 7 (decision 438): email connectIPS support for a ConnectIPS test merchant (merchant id, app id, password and the test PFX certificate) and for NepalPay QR test access, and ask a bank whether Mela should take QR payments through Fonepay or NepalPay QR | Before slice 7 |
| Phase N's slice 8 (decisions 448, 453 and 454): open a Sparrow SMS account at sparrowsms.com and put its token in `.env` as `SPARROW_SMS_TOKEN` (and its sender as `SPARROW_SMS_FROM`); ask Sparrow (1) whether test credits come with it, (2) whether the token works without a list of IP addresses, since Railway's outbound address isn't fixed, and (3) for a written price per SMS. Registering a `MELA` sender ID needs the Nepal company's papers, so test sends use Sparrow's shared sender until then. Open a Twilio account too, with a Messaging Service and geo permissions for the six countries (doc 17). Then confirm the buyer's fees in `MESSAGE_FEES`. Building doesn't wait on any of this: locally SMS goes to Mailpit | Before SMS is offered on the live site |
| Phase N's slice 8c: WhatsApp Business and Viber Business accounts through Sparrow, and approval of a ticket template and a code template on each | When the Nepal company exists |
| Phase P0's ground work (doc 12, doc 22): visit 30 or more Valley palaces with P1 on a phone and ask for a prepaid founding plan; count the Valley's palaces; a chartered accountant on VAT for advances, service charge and IRD's software approval, including whether Mela's own ticket tax invoices (decision 468) need it; a lawyer on payment requests into venues' own merchant accounts, acceptance by SMS code and guest data; ask Fonepay, Khalti and eSewa the same; meet the party palace federation and EVAN | From 4 December 2026, once P1 can be shown |
| A Stripe test-mode Connect account on the seeded organisation, so a paid checkout can be seen at all (doc 17) | Now |
| Google OAuth client id and secret, in `.env` (doc 17) | Google sign-in, now |
| Empty the demo data from the deployed database (`runbooks/deployed-demo-data.md` steps 1 and 2, no seed), then sign up as yourself and grant your account its platform role, and delete the five staff forwarding rules in Cloudflare Email Routing (decision 612) | Before launch |
| Buy `melatickets.co.uk` and do step 7 of `runbooks/domain-setup.md` | At launch — the owner's call (decision 388) |
| If the Cloudflare DNS token was created with an expiry, note when it lapses. Nothing warns you: DNS automation simply starts failing, and the symptom is "Invalid API Token" on every endpoint — which is also what an under-scoped token looks like | Whenever DNS next changes |
| Trademark clearance for "Mela" in classes 35, 41 and 42 (doc 16) | Before the name is used publicly |
| Whether a `DataGrid` becomes cards below `sm` (doc 16) | Before real organisers |
| Choose whether buyers may use Klarna, Revolut Pay, Amazon Pay and Pay by Bank | Before release |
| Check Vercel's image optimisation allowance, or choose a Cloudflare image loader (doc 16) | Release gate |
| Say whether Riverside's mixed-up board was your own test: Weekend Parking is under Camping, and Sunday Day Pass is under Parking. Left as it is | Next time you are testing |
| Join the Apple Developer Program and make the Services ID and key (doc 17) | Apple sign-in, at staging |
| Create the Neon project on PostgreSQL 18, or say if only 17 is offered | Release gate |
| Accounts: Vercel, Railway, Neon, Cloudflare, Sentry, Resend | Release gate |
| Which docs stay out of the public repo | Before the repo goes public |
| Take the design partner's name out of commit `358369b3` (doc 20's demo-data paragraph, 13 November 2026), with `git filter-repo` as decision 383 did; a later commit removed it from the files | Before the repo goes public, unless the history is rewritten sooner |
| Open the release gate, and create the GitHub repository | When the MVP is built end to end |
