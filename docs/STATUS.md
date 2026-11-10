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

**The sheets work is UNCOMMITTED; the page rail (411) is committed.** Every overlay is now
HeroUI 3.2.7's **Sheet** — `Modal`, `Drawer` and `AlertDialog` are gone from the repo (410).
**Stage explicit paths, never `git add -A`** (`deb212a`).

**Three sheets, one rule**, in `packages/ui/src/sheet.tsx` on one `SheetShell`: `SheetPanel`
(right >=600, bottom <600) replaced `SideDrawer` and its 12 callers, `ConfirmSheet` replaced 7
copies of the same AlertDialog (keeping `role="alertdialog"`, which the e2e suite selects on),
and `FormSheet` replaced `FormDialog`. **HeroUI gives no responsive placement** and `sheet.css`
forbids doing it in CSS, so `useIsCompactWindow()` drives the prop; `sheet.tsx`'s comments carry
the traps.

**The whole stack is deployed and working** on GitHub (`sarojadhikari076/mela`, private) and
Railway: Neon on PostgreSQL 18.6, 42 migrations, `api`, `worker` and `redis` SUCCESS, three
frontends through each app's own `/v1` proxy, R2. **The gate is `check`, `coverage`, `test:e2e`,
`build`** — what CI runs (383-387, 407, 408).

## Next step

**Commit the sheets.** Docs 04, 14, 19, 20 written. Green: `build` 16/16, `coverage` 1315 with
floors held, lint 46/46, typecheck 20/20, boundaries, `knip`, `duplicates`, `lint:ratchet`;
`test:e2e` 172/173, its one failure the flake below.

**16 of the 17 failures were one real bug.** A toast is `--z-index-toast` (100001) and
`.sheet__overlay` was `z-50`, so a toast painted over every sheet and, being `pointer-events-auto`,
*swallowed the click* on a confirm button -- harmless while dialogs were centred, fatal once 410
put them on the bottom edge. `theme.css` now puts the overlay above it. **Don't try `placement="top
end"`:** HeroUI 3.2.7's top placements rest 32px above the viewport (measured).

**The one left, `issues.spec.ts`, is the load flake doc 20 records** — not a regression. It
failed 1/6, then 2/6, then **passed 6/6 unchanged**; a `HEAD` worktree passed it but failed a door
test instead, the same noise. Five sheet mechanisms were measured first and are all fine (doc 20).
Its error context shows **no dialog on the page**, so when it fails the panel closes itself — look
again if it ever fails twice running.

**Mela is live on `melatickets.com`** (388; `.co.uk` waits for launch): eleven Cloudflare records
**all DNS only**, four hosts on HTTPS, the old `*.vercel.app` URLs 403. **Mail, Stripe and Google
sign-in all work on it**, and so does the whole buyer loop — paid checkout, ticket email, scan at
the door, mail in Gmail not spam. Stripe completes **synchronously** via
`/checkouts/:id/payment/confirm`; `API_URL` is the **dashboard** origin, or Google goes
cross-site (389, 390).

**`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`; **don't re-test the DNS**. Railway
is on the entry plan and **its API refuses writes** — set secrets by hand (doc 20).

**The oversell gate** now runs. It needs an organiser account on the deployment with **2FA off**,
then `BUYERS=100 CAPACITY=1 pnpm load:oversell`; then Outlook and Apple Mail (doc 20). **Going
public waits on the name** (doc 16's trademark question). **LCP** misses 2.0s. **Doc 16: 13
blockers.**

## Local data and test data

- `pnpm db:seed` fills the dev database: 4 organisations, 5 role accounts, 3 Riverside events,
  each full, partial or empty so every screen is seen in each state (19). **The deployed database
  is separate.**
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed, taking anything made by hand with it.**

## Recent sessions

Newest first. Keep the last three. `git log` is the full record.

- A **page rail** under the header says a page is coming: indeterminate per 341, fed by a counted
  registry, silent under 180ms, with `AppLink` the one house anchor. 411.
- Every dialog, drawer and alert became one HeroUI Sheet: right on a pointer, up from the bottom
  on a phone, over one media query because HeroUI has no responsive placement. 410.
- Checked the deploy on the live site, and made the gate run what CI runs. 407-409.
