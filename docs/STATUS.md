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

**The storefront's buttons were rebuilt** (decisions 341 to 343). Three findings drove it, each
measured rather than argued:

- **Every button in all three apps answered a finger 3.5x slower than our own rule.** HeroUI
  ships `transform 250ms var(--ease-smooth)`, and `--ease-smooth` is plain `ease`; doc 04 gives a
  press 70ms. `press` spends two curves on the two directions and wins on layer order.
- **Swapping a padlock for a spinner moved the label 4px as a buyer committed**, because HeroUI
  gives icons `-mx-0.5` and excludes the spinner. `swap-slot` and `swap-label` are fixed stacks.
- **The notched stub was never used where a ticket is actually bought.** Every primary and
  tertiary storefront button wears it now, as a `mask` on a layer *behind* the button: masking the
  button itself would clip the focus ring off every keyboard user's primary action.

**Pay and Start selling hold a field of stubs** on a canvas, in a shallow space seen in
perspective: on the floor at rest, blown by a moving pointer, a tornado while the bank is asked,
settling when a card is refused (decisions 343 to 345). Canvas 2D and
no dependency, and a falling-plate model rather than a particle toy (decision 344): orientation
decides a stub's drag and lift, its own spin drives the flutter, turbulence is curl noise. Two
specs cover it, and writing them found three defects — a field that never came to rest, a
`Loading` leaking into the button's accessible name from HeroUI's spinner, and a cleared canvas
left blank because nothing was moving to redraw it.

**Doc 18 is complete** (decisions 332 to 340), including that **every test run before it
exercised `apps/api/dist/core/**` and not the source**.

## Next step

**No paid checkout in development gets past "Your details", and this is older than any of the
work above.** The seed connects Riverside to `acct_seeded_riverside`, which is not a Stripe
account, so Stripe refuses the PaymentIntent and the API answers 409 `PAYMENTS_UNAVAILABLE`,
measured off the wire. So the Pay button, Stripe Elements, the express wallets, the confirming
screen and the real confirmation burst have never been seen by anyone. **It needs the owner:** a
Stripe test-mode Connect account on the seeded organisation (doc 17); doc 20 has the detail.

**Then the event page's LCP of 4.72s against 2.0s** (doc 16), the one open engineering question.
The cover image queues behind ~300 KB of framework no page owns, so closing it means changing
decision 003 or 041 — or serving the image so it does not queue, which nobody has measured.

**Still to do: the release gate** (doc 12, `runbooks/first-deployment.md`): the owner's accounts,
a domain, Turnstile's two keys and `SUPPORT_EMAIL`.

**For the owner:** doc 19's "The buttons that commit, and the ticket shape" section says what to
look at, including what reduced motion should leave behind.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal), two more for the platform console, six role accounts, three Riverside
  events — full, partial, empty. Doc 19 lists them.
- `pnpm db:reset` puts it back to the seed and empties the buckets; handmade data goes with it.
- Neither test suite touches it. `holds`, `refunds` and `reconciliation` each get a database of
  their own through `test/support/database.ts`, and `seed` clones the same migrated template
  itself, because it asserts what a seed writes into an empty one.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Rebuilt the storefront's commit buttons: the press HeroUI had wrong, fixed-width stacks so a
  button cannot resize under a finger, the notched ticket shape on every call to action, and a
  canvas field of stubs in the Pay button that blows in the wind and turns as a tornado while the
  bank is asked. Decisions 341 to 343.
- Finished doc 18: Phase 5's test work, Phase 1's last two rules — one adopted as an error, one
  rejected with the measurement — Phase 6's budget measured properly, and Phase 4's one live
  table, which found a hydration mismatch and an e2e worker leak. Decisions 332 to 340.
- Took doc 18 end to end: Phase 1's four missing guardrails and the three defects they found, the
  ratchets and CI jobs, Phase 6's negative result, and Phase 7's two owner-blocked items behind
  settings. 19 commits, decisions 322 to 331.
