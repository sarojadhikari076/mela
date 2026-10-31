# Project Status

The live state of the build, loaded automatically into every AI session. Update it in every slice commit, and keep it short: details belong in the other docs and Git history.

## Now

- **Phase:** 1, Walking skeleton. Phase 0's checklist is done, and its owner test is still outstanding.
- **Next milestone:** M1, Demo slice.
- **Build order:** the owner chose backend and dashboard first, then the storefront, as end-to-end slices of API, backend and UI. Use HeroUI components wherever one exists. See doc 14, decisions 041 and 042.
- **Feature in progress:** None. The email and password auth slice is built and waiting for the owner's test. Everything stays on this machine until the release gate in doc 12.
- **Code:** The monorepo, the NestJS API (HTTP and worker processes), both Next.js apps, all eight shared packages, local services, commit hooks, the API image, the CI workflows and dashboard auth and shell, organizations with role-based access, events, capacity pools, ticket types, pricing, inventory holds with expiry, the outbox, and Playwright tests.

## Next step

Don't create a GitHub repository, push or deploy.

1. The owner tests the auth slice and the local stack, using the steps below.
2. Build Stripe Connect onboarding, the last Identity item in doc 12. It needs a Stripe test account from the owner. Without one, the remaining backend and dashboard work is Phase 2's organiser product. The checkout API, public event page and first k6 oversell test follow once the storefront work starts.

## Built and verified

Nothing yet. Items move here once the owner has tested them.

## Built, waiting for the owner to test

**Sign in as `admin@ticketpulse.com` with `Admin@123`.** It owns Riverside Events, with three seeded events. `manager@`, `finance@` and `door@ticketpulse.com` use the same password, to see each role. Run `pnpm db:seed` if they're missing. Browser tests run as admin and remove their `E2E` events at the end of each run, so the list stays as seeded.

**Tickets.** Needs `pnpm dev` restarted, so the new migration and routes load.

1. Open an event and choose the Tickets tab. It explains that a capacity pool comes first, and "Add ticket" is disabled.
2. Add a pool, then a ticket at £20. Before saving, the dialog shows "Buyers pay £20.65. You receive £20.00".
3. Add a free ticket. The price field disappears and the buyer pays £0.00.
4. Try a price of 12.345 or 0.10, and a capacity of "abc". Each is explained.
5. Edit a ticket's price. The all-in price recalculates.

**Events.** Needs `pnpm dev` restarted, so the new migration and routes load.

1. Open Events and choose "Create event". Submit it empty to see what's required, then try an end before the start.
2. Create an event, with the timezone set to Europe/Paris and a start of 19:00. The form still reads 19:00, and the list shows 19:00 CEST.
3. Change the city and save, then save again. Both work.
4. Open the same event in two tabs, save in one, then save in the other. The second tab says someone else changed it, and nothing is overwritten.

**Organizations.** Needs `pnpm dev` restarted, so the new migration and routes load.

1. Create a new account. You're taken to "Create your organisation" and can't reach the dashboard until you do. The web address fills in from the name.
2. Open Team to see yourself as Owner, and Settings for the organisation's details. Settings is read-only for now.
3. From the switcher at the top of the sidebar, choose "New organisation", then switch between the two. Your choice survives a reload.
4. Try a web address that's already taken. The field explains the problem.

**Dashboard shell.** Needs `pnpm dev` running, and a restart if it was already running.

1. Sign in. The sidebar shows Home, Events, Audience, Finance, Team and Settings, and marks where you are.
2. Press ⌘K (Ctrl K on Windows), type "fin" and press Enter. You land on Finance.
3. Narrow the window. The sidebar becomes a menu button that opens a drawer, which closes when you pick a page.
4. Check light and dark by changing the system setting. Sections show empty states, because there's no data yet.

**Dashboard auth, by email and password.** Needs `pnpm dev` running.

1. Open http://localhost:3001. You're sent to the sign-in page, with artwork on the left and the form on the right. Narrow the window to see the form alone.
2. Choose "Create an account" and submit it empty, then with a password under 12 characters. Each field shows what to fix.
3. Create an account. You land on the dashboard, welcomed by first name, and a reload keeps you signed in.
4. Open the avatar menu at the top right and choose "Sign out". You're back at sign-in, and http://localhost:3001 no longer lets you in.
5. Sign in with a wrong password, then the right one. Try a wrong password more than 10 times in a minute to see the limit message.
6. Stop the API while signed in and reload. You get "We couldn't reach the server", not the sign-in page.

These passed in a browser, including at phone width and with the API unreachable, and `pnpm test:e2e` now covers them.

**The whole local stack.** Needs Docker running.

1. Run `pnpm install`, then `pnpm dev`.
2. Open http://localhost:3000 and http://localhost:3001. The storefront uses the dark Stage theme from doc 04, and the dashboard stays default HeroUI, following the system's light or dark setting. Each page shows a System status card reading "All systems running", with live data from the API. That's a web page showing an API health call, as in the Phase 0 exit test, but local only.
3. Open http://localhost:4000/docs for the API reference, and http://localhost:4000/health/ready for the raw health report.
4. Stop `pnpm dev`, then run `pnpm check` and `pnpm test:integration`. Both should pass.

These passed in this session, including in a browser, and from a clean clone. The API image also ran its HTTP, worker and migration roles against the local services.

## Known problems

- **The code exists only on this machine,** until the release gate. See doc 16 for the backup advice.
- **Neon is unproven until the release gate.** Prisma transactions, parallel queries and advisory locks pass behind local PgBouncer in transaction mode, which is the same mode as Neon's pooled endpoint, but Neon itself hasn't been tested.
- **CI has never run,** and won't until the release gate. The workflows pass `actionlint`. Until then, run `pnpm check`, `pnpm test:integration`, `pnpm test:e2e` and `pnpm build` before each owner test.
- **The API image is 990 MB.** It works, but about 295 MB of it is Next.js. `better-auth` lists `next` as an optional peer dependency, and pnpm links it from the web apps elsewhere in the workspace. `autoInstallPeers: false` and re-resolving the pruned workspace didn't remove it. Look at this again with the deployment work, without using overrides.
- **ESLint is held at 9, which npm marks as unsupported.** See doc 05 and doc 16.
- **One audit exception.** `multer` has a high-severity advisory that only an override could fix now. No API route reaches it. The exception is in `pnpm-workspace.yaml`, and doc 16 says when to remove it.
- **Not wired up yet, on purpose:** Sentry (installed, needs a DSN, comes at the release gate), general API rate limiting (auth routes are limited, and `apps/api/src/core/redis` is ready for the rest), the parent-domain session cookie (`crossSubDomainCookies`, needed once the dashboard and API are on separate subdomains at the release gate), and a CSP on the Next.js apps (comes with Stripe in Phase 1, and the dashboard's inline theme script will need a hash).
- **Auth isn't finished.** Still to come: Google and passkey sign-up (doc 03, M1, and Google needs OAuth credentials), forgotten password and email verification (both need email delivery, so there's deliberately no "Forgot password?" link yet), a breached-password check (doc 09, not added because it calls an outside service on sign-up), and 2FA (M3).
- **Accounts made before Argon2id can't sign in.** Any local test account created with the old scrypt setup returns an error. Create a new one. No real accounts exist.
- **New routes can 404 under a running `pnpm dev`.** Next's dev server missed folders created before their files. Restart `pnpm dev`, or move the folder out and back. Production builds aren't affected.
- **One unexplained E2E failure.** The finance test in `organizations.spec.ts` failed once, in a run straight after `pnpm build`, and its error wasn't captured. It then passed alone and in three full runs in a row. If it returns, read the error before retrying. The sign-in rate limit is one suspect, because local test runs share one address.
- **E2E tests leave one thing behind.** Each `pnpm test:e2e` run adds one `e2e-*@example.com` user with two organisations, which never appear in the admin's account. Test events are removed at the end of each run. Passing `--no-deps` skips that clean-up.
- **Holds have no route or screen yet.** `HoldsService` is ready for checkout to call. Extending a hold when payment starts, turning it into a sale, and limiting active holds per buyer all arrive with checkout. The "On hold" column only changes through seed data until then.
- **Nothing consumes domain events yet.** `hold.expired` is published and then logged by `DomainEventsProcessor`.
- **The concurrency tests run 100 parallel transactions, not an on-sale load.** The k6 run in doc 12 is still to come.
- **Ticket types and pools can't be deleted yet.** Edits fix mistakes for now. Deleting needs rules for tickets that have sold, so it comes with orders.
- **Fee mode has no setting yet.** Every event passes the fee on to the buyer (doc 14, decision 056). The organiser's choice arrives in Phase 2, with VAT settings. VAT is calculated by `packages/pricing`, but nothing sets a rate yet.
- **Events are drafts only.** Publishing, images, deleting, multi-day scheduling and ticket types don't exist yet. Each event has exactly one occurrence.
- **Event managers can edit every event in the organisation,** not only assigned ones (doc 03). Assignment comes with team invites in Phase 2.
- **The command palette doesn't search events yet.** It only jumps to pages.
- **Organisations can't be edited or deleted yet, and invites don't exist.** Only owners can exist through the product today, so non-owners only come from the seed.
- **Better Auth still has unused invitation tables and a rule from its plugin.** Nothing can reach them while its organization routes are closed.
- **Module boundary rule 2 has no automated check.** See doc 16.

## Waiting on the owner

These don't block local development. Each one is needed at the point shown.

| Needed | When |
|---|---|
| Stripe account in test mode | Phase 1 payments |
| Google OAuth client id and secret | Google sign-in |
| Open the release gate, and create the GitHub repository | When the MVP is built end to end |
| Accounts: Vercel, Railway, Neon, Cloudflare, Sentry, Resend | Release gate |
| Create the Neon project on PostgreSQL 18, or say if only 17 is offered | Release gate |
| Licence decision (doc 14, decision 021) | Before the repo goes public |
| Which docs stay out of the public repo | Before the repo goes public |
| Brand identity and logo | Phase 0 |

## Recent sessions

Newest first. Keep the last 10.

- Inventory holds: added `HoldsService`, the 15-minute expiry sweeper, the outbox and its relay, and an injectable `Clock`. 100 parallel buyers for 1 ticket gets exactly 1 hold. Three deliberately broken guards were each caught by the tests, and the real worker released an expired hold on the running stack.
- Shared test data: added `pnpm db:seed` with the admin account the owner chose and one account per role, and moved browser tests onto it. Seeded data exposed a hydration failure on the events list that lost early clicks, now fixed, and every browser test now fails on an uncaught page error.
- Ticket types: built `packages/pricing` test-first with property tests, added the inventory and catalog modules, the oversell constraint, and a Tickets tab with a live all-in price.
- Events: added the events module, `TenantPrismaService`, composite tenant foreign keys, list, create and edit screens, timezone-safe times and `If-Match` edit protection. Replaced HeroUI's ComboBox with Autocomplete after repeat runs exposed an intermittent bug.
- Organizations: added the organizations module, deny-by-default `PolicyGuard`, tenant context, Origin checks, a route-driven authorization harness, onboarding, the organisation switcher, and real Team and Settings pages.
- Dashboard shell: added the sidebar, top bar, phone drawer, command palette and empty section pages, using HeroUI parts because v3 has no Navbar or Sidebar. Installed Playwright at the owner's request, with 11 tests across auth and the shell.
- Auth page design: at the owner's request, moved sign-in and sign-up to two columns, with an Unsplash concert photo on the left and a provisional logo above the form. Compared Eventbrite, Stripe and split-screen examples first.
- Dashboard auth: built sign-up, sign-in and sign-out across the API, contracts and dashboard. Added Argon2id, Redis-backed auth rate limits, allow-listed CORS and a server-side session check. The browser test found nested buttons in the account menu and a silent failure when the network drops, both fixed. The owner set the build order: backend and dashboard first, in vertical slices, using HeroUI components.
- Design direction: the owner moved all pushing and deployment to a release gate after the MVP, and asked to stay close to HeroUI's defaults. After comparing real ticketing sites, the owner chose Shotgun's look, applied as the Stage theme on the storefront only.
- Phase 0 scaffold: built the monorepo, API with worker, both web apps, all shared packages, local services with PgBouncer, hooks, API image and CI workflows. Proved Better Auth and BullMQ at runtime, and Prisma behind a transaction-mode pooler. Held ESLint at 9, dropped the Nest CLI, and moved to `@hey-api/openapi-ts`, because a strict install rejected the alternatives.
- Planning: researched the market, wrote docs 00-16, tested the version set, and set up automatic context for AI sessions. A fresh session passed a no-briefing test.
