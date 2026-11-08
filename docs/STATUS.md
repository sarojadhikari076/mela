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

**Nothing is in progress.** The last slice audited the whole codebase for launch — security,
performance, accessibility, the docs — and fixed what it found (decisions 364 to 380, with the
reasoning; doc 20 holds what was deliberately left).

**Two findings were serious, and both have a test that fails if they return.** A rate limit's
tracker read the session cookie *without verifying it*, so varying it opened a fresh bucket per
request and every limit in the API fell at once. And an organiser's ticket reads checked the
organisation but not the event, so an event manager could pull a PDF of working QR credentials for
an event they do not work, rewrite that attendee's address and mail the live ticket to it.

**The release gate is open and the code is on GitHub**, `sarojadhikari076/mela`, **private** —
decision 020 wants it public, and the trademark question and the history note below come first.

`pnpm check` 46/46, `pnpm build` 16/16, `pnpm test:integration` 885. `pnpm test:e2e` was 169 of 170;
the failure was a spec racing the product, and the two specs fixed for it were re-run green (26
dashboard, 6 door) — but **the full browser suite has not run end to end since**, so run it first.

## Next step

**Watch the first CI run and expect to fix it, not to watch it pass.** It has never run anywhere.
`Secrets and dependencies` passed — gitleaks over the whole history, and `pnpm audit`. The other
six were still going: checks, the API image, dead code and duplicates, three browser shards, the
performance budgets. `gh run list`. Note the API image **could not be built at all** before this
slice (`bash build.sh` on Alpine), so that job had never had a chance to pass (decision 380).

**Before the repository can go public:** the design partner's name and
`docs/15-portfolio-career-plan.md` are out of the current tree but **still in all 214 commits of
history**. Going public exposes both unless the history is rewritten first — a squashed initial
commit, or `git filter-repo`. CodeQL stays skipped while it is private, by design.

**Then: no paid checkout in development gets past "Your details."** The seed connects Riverside to
`acct_seeded_riverside`, which is not a Stripe account, so Stripe refuses the PaymentIntent and the
API answers 409 `PAYMENTS_UNAVAILABLE` — so the Pay button, Stripe Elements, the wallets and the
confirmation burst have never been seen. **It needs the owner:** a Stripe test-mode Connect account
(doc 17). Then the deployment itself, in `runbooks/first-deployment.md`.

**The event page's LCP** is the one open engineering question: 3.87s in the stored trace and 4.72s
across three runs, against 2.0s. The cause is request contention, not JavaScript weight — a 5.2 KB
cover image spends 1,988ms in flight behind 27 scripts, 112 KB of fonts and 53 KB of CSS. Docs 11
and 20 have it. **Doc 16 marks fourteen launch blockers**, every one needing the owner or a
solicitor: the domain, the trading entity, trademark clearance, consumer law, retention, ICO.

## Local data and test data

- `pnpm db:seed` fills the dev database: two organisations the owner is in (Riverside red, Lantern
  Rooms teal), two for the console, five role accounts, three Riverside events: full, partial, empty.
- Accounts are `admin@mela.com`, `manager@`, `finance@`, `door@` and `support@mela.com`, all
  `Admin@123`. **`pnpm db:reset` restores the seed, empties the buckets and takes anything made by
  hand with it.** The old `ticketpulse_*` Docker volumes still hold pre-rename data (doc 20).
- Neither test suite touches it: `test/support/database.ts` explains which files get their own.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Audited the codebase for launch and fixed it: the rate-limit bypass, the event-scope hole on
  ticket PDFs, the 3-D Secure dead end, refund inflation, PII in the logs, production booting with
  its controls off, queue concurrency, three unindexed sweeps, an unbuildable API image, and an
  accessibility pass. Rewrote the README, cut docs 18 to 20 from 2,708 lines to 1,540, corrected the
  LCP diagnosis, added `LICENSE`, and pushed to a private GitHub repository. Decisions 021, 364-380.
- Made every drawer full-bleed on a phone, gave overlay headings room for their close button and
  that button a finger-sized hit area, stopped the breadcrumbs painting over the navbar at tablet
  width, and stopped the event page sliding 19px left. Decisions 359 to 363.
- Took the ticket shape and the in-button stub field back out at the owner's word, kept the press
  and stacks that were fixes, settled where a button's icon goes (onward trails, naming leads,
  back is a left arrow), killed a 4px icon drop, and kept the icon marigold. Decisions 355 to 358.
