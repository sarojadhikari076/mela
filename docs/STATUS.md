# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The guardrails, and what the code audit found | `docs/18-codebase-hardening-plan.md` |
| What to do when something is wrong, and why it was decided | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**The tree holds two sessions' work, and the sheets half is UNCOMMITTED.** Every overlay is now
HeroUI 3.2.7's **Sheet**: `Modal`, `Drawer` and `AlertDialog` are gone from the repo (410), and
none of that has been committed. The **page rail is committed** (411). **Stage explicit paths;
never `git add -A`**, or you ship a peer's half-built work as `deb212a` did — and note that
`packages/ui/src/index.ts` carries a block from each session, so it is staged a hunk at a time.

**Three sheets, one rule**, in `packages/ui/src/sheet.tsx` on one `SheetShell`: `SheetPanel`
(right >=600, bottom <600) replaced `SideDrawer` and its 12 callers, `ConfirmSheet` replaced 7
copies of the same AlertDialog (keeping `role="alertdialog"`, which the e2e suite selects on),
and `FormSheet` replaced `FormDialog`. **HeroUI gives no responsive placement**, and `sheet.css`
forbids moving a panel in CSS, so `useIsCompactWindow()` drives the prop. Two traps are in
`sheet.tsx`'s own comments: **`isDetached` and `mx-auto` are needed together**, or a card is
either full width or flush to the edge; and a sheet **taller than its window never scrolls its
body**, because `[data-expanded]` never arrives.

**The whole stack is deployed and working** on GitHub (`sarojadhikari076/mela`, private) and
Railway: Neon on PostgreSQL 18.6 with 42 migrations, `api`, `worker` and `redis` SUCCESS, three
frontends answering through each app's own `/v1` proxy, R2, two demo events. **The gate is
`check`, `coverage`, `test:e2e`, `build`** — what CI runs (383-387, 407, 408);
`runbooks/first-deployment.md` holds every trap it cost.

## Next step

**Finish the sheets slice.** Checked by hand at 1440x900 and 375x812, every placement. Green:
`check`'s lint 46/46, typecheck, boundaries, tests, `knip`, `duplicates`. **Still to run:
`coverage`, `test:e2e`, `build`**, then docs **04** (its overlay section still says drawers and
`SideDrawer`), **14** (410), **19**, **20**, then commit explicit paths. **Two gate failures are
the other session's**: `prettier` on its `page-rail.tsx`, and `lint:ratchet` crashing on the
`hover-prefetch-link.tsx` it deleted mid-write.

**Mela is live on `melatickets.com`** (388; `.co.uk` waits for launch). Eleven Cloudflare records,
**all DNS only**; four hosts on HTTPS. **The old `*.vercel.app` URLs 403** — three origins.

**Mail, Stripe and Google sign-in all work on the domain**, and the whole buyer loop runs on it:
paid checkout, ticket email, scan at the door, mail read in Gmail and not in spam. Stripe
completes **synchronously** via `/checkouts/:id/payment/confirm`, webhook as backstop; `API_URL`
is the **dashboard** origin, or Google goes cross-site (389, 390).

**`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`; **don't re-test the DNS**. Railway
is on the entry plan and **its API refuses writes unpredictably** — set secrets by hand (doc 20).

**The oversell gate** now runs (it hardcoded an `ORIGIN` the API refuses and a bouncing email). It
needs an organiser account on the deployment with **2FA off**, then
`BUYERS=100 CAPACITY=1 pnpm load:oversell`; then Outlook and Apple Mail (doc 20).

**Going public waits on the name** — doc 16's **trademark question** is a solicitor's. **LCP** misses 2.0s. **Doc 16: 13 blockers.**

## Local data and test data

- `pnpm db:seed` fills the dev database: 4 organisations, 5 role accounts, 3 Riverside events,
  each full, partial or empty so every screen is seen in each state (19).
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, taking anything made by hand with it.**
- **The deployed database is separate**, holding two demo events; `scripts/demo-*.local.*` loads them, **gitignored** (383).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- A **page rail** under the header says a page is coming: indeterminate per 341, fed by a counted
  registry `useLinkStatus` and `useTransition` publish to, silent under 180ms. `AppLink` is now
  the one house anchor, so no link site can forget to report it. 411.
- Every dialog, drawer and alert became one HeroUI Sheet, from the right on a pointer and up from
  the bottom on a phone, over one media query because HeroUI has no responsive placement. 410.
- Checked the deploy on the live site: ledger rows, the Orders day filter and the console all
  render. CI was red, so the gate now runs what CI runs, and the console's 40-character release
  SHA no longer draws over the cell beside it. 407-409.
