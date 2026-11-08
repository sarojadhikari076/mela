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

**In progress: getting CI green**, below. Before that, a pre-launch audit of the whole codebase —
security, performance, accessibility and docs — and its fixes (decisions 364 to 382).

**Two findings were serious, and both have a test that fails if they return** (decisions 364 and
368): a rate limit's tracker read the session cookie *without verifying it*, so varying it opened a
fresh bucket per request and every limit fell at once; and an organiser's ticket reads checked the
organisation but not the event, so an event manager could pull a PDF of working QR credentials for
an event they do not work and mail the live ticket wherever they liked.

**The release gate is open and the code is on GitHub**, `sarojadhikari076/mela`, **private** —
decision 020 wants it public, and the trademark question and the history note below come first.

`pnpm test:e2e` is green locally, 170 dashboard and 6 door. Lint, types, boundaries, migrations and
the ratchet pass on this change; the last full `pnpm check` was 46/46, `pnpm build` 16/16 and
`pnpm test:integration` 885, all before it.

## Next step

**Finish getting CI green.** It had never run anywhere, and **six faults are fixed, not one of them
a product defect** (decisions 381 and 382): two `turbo.json` files replaced the root tasks and lost
`^build`; the browser job had no `.env`; the checks job was OOM-killed rather than failing; `lint`
judged `as Route` against route types it never generated; the browser jobs uploaded nothing, because
`reporter: 'list'` never writes `playwright-report`; and a link click in a browser test was lost.

**That last one is understood, from the trace the artifact fix finally kept.** A link inside a client
component is a real `<a href>` long before `next/link` claims it, and a click in that window is
**lost, not slow**: React suppresses the browser's own navigation and the handler meant to replace it
does not exist yet. `data-hydrated`, which every test waits on, reports the **shell, not the page** —
the trace has it set at 0.98s, the click at 1.32s, and that row's Link mounting at 1.91s. So
`followLink` in `apps/dashboard/e2e/support.ts` presses again until the page moves, **reproduced at
20x CPU throttling**, where a bare click never arrives and `followLink` does. The one-worker guess
before it is reverted: the failure repeated with a single worker.

**Before it can go public:** the design partner's name and `docs/15-portfolio-career-plan.md` are
out of the tree but **still in the history**, so going public exposes both unless the history is
rewritten first. CodeQL stays skipped while it is private, by design.

**Then: no paid checkout in development gets past "Your details."** Riverside is seeded against
`acct_seeded_riverside`, which is not a Stripe account, so Stripe refuses the PaymentIntent and the
API answers 409 — the Pay button, Stripe Elements, the wallets and the confirmation burst have never
been seen. **It needs the owner:** a Stripe test-mode Connect account (doc 17). Then the deployment,
in `runbooks/first-deployment.md`.

**The event page's LCP** is the one open engineering question: 3.87s in the stored trace, 4.72s
across three runs, against 2.0s. The cause is request contention, not JavaScript weight — a 5.2 KB
image waits behind 27 scripts, 112 KB of fonts and 53 KB of CSS (docs 11 and 20). **Doc 16 marks
fourteen launch blockers**, every one the owner's or a solicitor's: domain, entity, trademark, ICO.

## Local data and test data

- `pnpm db:seed` fills the dev database: two organisations the owner is in, two for the console,
  five role accounts, three Riverside events — full, partial, empty. Doc 19 lists what is in them.
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed and takes anything made by hand with it.**

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Audited the codebase for launch and fixed it: the rate-limit bypass, the event-scope hole on
  ticket PDFs, the 3-D Secure dead end, refund inflation, PII in the logs, production booting with
  its controls off, queue concurrency, three unindexed sweeps and an unbuildable API image. Rewrote
  the README, added `LICENSE`, pushed to GitHub, then got CI green. Decisions 021, 364-382.
- Made the interface work at small widths: full-bleed drawers, room for a close button, breadcrumbs
  off the navbar, and the event page no longer sliding 19px left. Decisions 359 to 363.
- Took the ticket-shaped buttons back out, and settled where a button's icon goes. Decisions 355-358.
