# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The pre-launch quality pass | `docs/18-codebase-hardening-plan.md` |
| What to do when something is wrong, and why it was decided | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**The storefront's buttons are ordinary again** (decisions 355 to 358). The owner did not want
the notched ticket shape or the canvas field of stubs inside Pay and Start selling. Both are gone:
`globals.css` is back to a single `@import`, and `ticket-field.tsx` and its physics module are
deleted. What stays is the part that fixed real defects — `press` (70ms, against HeroUI's 250ms),
the `swap-slot`/`swap-label` fixed stacks, and `work-rail`. `StartLink` hugs its words at ~146px
again, not the 288px the field needed.

**Three buttons had an arrow at the front,** pinned to the left of a full-width button with the
words centred. Decision 341 had already said Continue's arrow "goes out to the right" and the
event page did that, so the checkout's own Continue was a bug against a recorded decision. One
rule now covers it: an onward icon goes after the words, a naming icon before them, back is a
leading left arrow. Doc 04 has it.

**Every slotted icon sat 4px below its label** — HeroUI's `margin: 4px -2px` on an svg in a
button, whose `-2px` decision 341 worked around and whose `4px` it never did. Now 0. A
`swap-label` wording may also carry its own trailing icon, because a stack is as wide as its
widest wording, so an icon beside the *stack* sat ~50px from the *words*.

**The app icon stays marigold** (decision 358): the owner was asked and chose to keep it, because
marigold is the identity colour and red is the action colour. The tab not matching the product is
an accepted cost.

`pnpm check` 46/46, `pnpm build` 16/16, `pnpm test:integration` 880, `pnpm test:e2e` 170.

## Next step

**No paid checkout in development gets past "Your details", and this predates the rebrand.** The
seed connects Riverside to `acct_seeded_riverside`, which is not a Stripe account, so Stripe
refuses the PaymentIntent and the API answers 409 `PAYMENTS_UNAVAILABLE`. So the Pay button,
Stripe Elements, the express wallets and the real confirmation burst have never been seen. **It
needs the owner:** a Stripe test-mode Connect account on the seeded organisation (doc 17).

**Then the event page's LCP of 4.72s against 2.0s** (doc 16), the one open engineering question.
The cover image queues behind ~300 KB of framework no page owns.

**Two new owner decisions:** the domain the docs should name as intended, and trademark clearance
in classes 35, 41 and 42 across the UK, EU and Nepal. Doc 16 carries both.

**Still to do: the release gate** (doc 12, `runbooks/first-deployment.md`).

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal), two more for the platform console, six role accounts, three Riverside
  events — full, partial, empty. Doc 19 lists them.
- **Accounts are now `admin@mela.com`, `manager@`, `finance@`, `door@` and `support@mela.com`,**
  password `Admin@123` as before.
- The Compose project is `mela`; the old `ticketpulse_*` volumes still hold pre-rename dev data
  and doc 20 says how to remove them. `pnpm db:reset` restores the seed and empties the buckets.
- Neither test suite touches it. `holds`, `refunds` and `reconciliation` each get a database of
  their own through `test/support/database.ts`, and `seed` clones the same migrated template.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Took the ticket shape and the in-button stub field back out at the owner's word, kept the press
  and stacks that were fixes, settled where a button's icon goes (onward trails, naming leads,
  back is a left arrow), killed a 4px icon drop, and kept the icon marigold. Decisions 355 to 358.
- Renamed the product to Mela and rebuilt the identity around it: the canopy mark and its two
  masters, marigold as a measured dark-surface token with red kept as the action colour, all
  fifteen app icons regenerated, four SEO fixes, and the React Aria collection bug that had
  `platform.spec.ts` failing a quarter of the time. Decisions 347 to 354.
- Rebuilt the storefront's buttons: the press HeroUI had wrong, fixed-width stacks, the notched
  ticket shape on every call to action, and a canvas field of stubs inside Pay. Decisions 341-346.
