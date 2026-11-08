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

**Nothing is in progress.** The last slice was a pre-launch audit of the whole codebase — security,
performance, accessibility and the docs — and the fixes it found (decisions 364 to 379).

**Two were serious.** A rate limit's tracker read the session cookie *without verifying it*, so
varying it opened a fresh bucket per request and every limit in the API fell at once. And an
organiser's ticket reads checked the organisation but not the event, so an event manager could pull
a PDF of working QR credentials for an event they do not work, rewrite that attendee's address and
mail the live ticket to it. Both are fixed with tests that fail if either returns.

**Also fixed:** a declined 3-D Secure return dead-ended the buyer for ever; duplicate ids in a
refund selection inflated the amount; buyer addresses reached the logs through search query strings;
production could boot with rate limits and two-step verification off; the domain-events queue ran
one job at a time; failed jobs were kept for ever against a `noeviction` Redis; three sweeps had no
index that could serve them; a Stripe-refused refund told the organiser nothing; and an
accessibility pass across all three apps (skip links, the door's contrast, focus, live regions).

`pnpm check` 46/46, `pnpm build` 16/16, `pnpm test:integration` 885.

## Next step

**No paid checkout in development gets past "Your details."** The seed connects Riverside to
`acct_seeded_riverside`, which is not a Stripe account, so Stripe refuses the PaymentIntent and the
API answers 409 `PAYMENTS_UNAVAILABLE`. So the Pay button, Stripe Elements, the express wallets and
the real confirmation burst have never been seen. **It needs the owner:** a Stripe test-mode Connect
account on the seeded organisation (doc 17).

**Then the event page's LCP**, the one open engineering question: 3.87s in the stored Lighthouse
trace and 4.72s across three runs, against a 2.0s budget. **The cause is request contention, not
JavaScript weight** — a 5.2 KB cover image spends 1,988ms in flight against 27 script requests,
112 KB of woff2 in two files and 53 KB of CSS on one origin, 40 requests in all. The levers are
request count, font bytes and when the image is discovered. Docs 11 and 20 have the trace.

**Three owner decisions:** the domain the docs should name, trademark clearance in classes 35, 41
and 42, and whether a `DataGrid` becomes cards below `sm` — a phone sees three columns and an
email shredded mid-word, which doc 20 says cannot be fixed inside a table. Doc 16 has all three,
with every launch blocker marked.

**Still to do: the release gate** (doc 12, `runbooks/first-deployment.md`).

## Local data and test data

- `pnpm db:seed` fills the dev database: two organisations the owner is in (Riverside red, Lantern
  Rooms teal), two for the console, five role accounts, three Riverside events: full, partial, empty.
- Accounts are `admin@mela.com`, `manager@`, `finance@`, `door@` and `support@mela.com`, all
  `Admin@123`. The Compose project is `mela`, so the old `ticketpulse_*` volumes still hold
  pre-rename data; doc 20 removes them. **`pnpm db:reset` restores the seed, empties the buckets
  and takes anything made by hand with it.**
- Neither test suite touches it: `test/support/database.ts` explains which files get their own.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Audited the whole codebase for launch and fixed what it found: the rate-limit tracker bypass, the
  event-scope hole on ticket PDFs and attendee edits, the 3-D Secure dead end, the duplicate-id
  refund inflation, PII in the logs, production booting with its controls off, queue concurrency and
  unbounded failure retention, three unindexed sweeps, and an accessibility pass across all three
  apps. Rewrote the README for a reader who has never seen the repository, cut docs 18, 19 and 20
  from 2,708 lines to 1,540, corrected the LCP diagnosis in four places, and added `LICENSE`
  (AGPL-3.0). Decisions 021 and 364 to 379.
- Made every drawer full-bleed on a phone, gave overlay headings room for their close button and
  that button a finger-sized hit area, stopped the breadcrumbs painting over the navbar at tablet
  width, and stopped the event page sliding 19px left. Decisions 359 to 363.
- Took the ticket shape and the in-button stub field back out at the owner's word, kept the press
  and stacks that were fixes, settled where a button's icon goes (onward trails, naming leads,
  back is a left arrow), killed a 4px icon drop, and kept the icon marigold. Decisions 355 to 358.
