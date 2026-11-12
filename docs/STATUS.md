# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The guardrails, and what the audit found | `docs/18-codebase-hardening-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**Phase N, Nepal and Nepalis abroad** (426-445): currencies, the provider seam, Khalti, eSewa, BS
dates and Nepali everywhere are **pushed and deployed (12 Nov)**. **Committed, not pushed:**
slice 8, tickets by phone (447-455: SMS the buyer pays for, in 7 countries; Find my tickets and My
data by a proved number); slice 11, the box office (456-459: door staff and Sellers sell in the
door app, priced as online with Mela's fee owed; allocations, printing, takings by seller); the
shutdown fixes (460, 461). Doc 19 items 17 to 28, and Live updates 13.

## Streams (decision 462)

Four streams build at once, each in its own worktree (doc 13, "Several sessions at once"); doc 12's
"Parallel streams" has their checklists. **Each stream edits only its own line.**

- **A, money** (lead, decisions 462-489): A1 ledger (463), A2 checks (464), A4 rupee refunds (465) and A3 payouts (466) committed; trust-level holds and advances bind to B1's policy at merge. A5a, PAN, VAT and buyers' invoices (467, 468), committed. A5c, the entertainment-tax report (469), and A5b, door fees owed to Mela (470), committed. Stream A is complete; next is integrating every stream once B and D finish. Owner: merge into main only once all four streams are complete.
- **B, platform controls** (490-519): B1 to B5 committed (490-500). B6 complaints desk (501) is a `wip` handover commit: `pnpm check` passed, coverage, e2e and build not run; the lead finishes it.
- **C, discovery** (520-549): C1, C2 and C3 committed (520-534): data and search, the storefront, the event form, profile and console. Done; next is the owner's test (doc 19, Discovery).
- **D, gaps and currencies** (550-579): D1 to D3 and D5 built; full coverage and e2e still owed once load allows; D4 currencies waits for B1.

**The whole-repository pass (413-424) is deployed:** tenant keys and CHECKs, the door app's
cache, abuse limits and encrypted OAuth tokens, refunds that can't stall, fewer statements on hot
paths, accessible errors. **Sign in with Google once after the next deploy** (doc 20).
**What the whole-repository pass left unfixed is in doc 20.**

## Next step

**Owner tests slices 8 and 11** (doc 19, items 17 to 28) while the streams build; nothing merges
into `main` until they say so. Each stream's next step is on its line above. **CI is down until
GitHub billing is fixed** (doc 20). Railway: `main`.

**Push when the owner asks**; on the deploy, sign in with Google once and check doc 19's items 13
to 28. Still open: the slow-connection reload, an AU Stripe account in test mode (doc 16), **the
oversell gate** (2FA off on a deployed organiser, then `BUYERS=100 CAPACITY=1 pnpm load:oversell`),
Outlook and Apple Mail, LCP. **Going public waits on the name** (doc 16).

## The deployment

**The whole stack is live and working** on GitHub (`sarojadhikari076/mela`, private) and Railway:
Neon on PostgreSQL 18.6, 42 migrations, `api`, `worker` and `redis` SUCCESS, three frontends
through each app's own `/v1` proxy, R2. **Mela is on `melatickets.com`** (388; `.co.uk` waits for
launch): eleven Cloudflare records **all DNS only**, four hosts on HTTPS, the old `*.vercel.app`
URLs 403. Mail, Stripe and Google sign-in work on it, and so does the whole buyer loop -- paid
checkout, ticket email, scan at the door, mail in Gmail not spam. Stripe completes
**synchronously** via `/checkouts/:id/payment/confirm`; `API_URL` is the **dashboard** origin, or
Google goes cross-site (389, 390). **`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`;
**don't re-test the DNS**. Railway is on the entry plan and **its API refuses writes** -- set
secrets by hand (doc 20).

## Local data and test data

- `pnpm db:seed`: 6 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars), 3 Riverside events, each full, partial
  or empty so every screen is seen in each state (19). **The deployed database is separate.**
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live),
  `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, and drops the rest.**

## Recent sessions

Newest first. Keep the last three. `git log` is the full record.

- Planned the rest of Phase N, discovery, platform controls and doc 20 as four streams (462).
- Shutdown: the hung dev restart (460), then the database and Redis closing last (461).
- Slice 11, the box office (456-459), then the owner's review: cards, bottom bar, ⌘K.
