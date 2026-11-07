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

**TicketPulse is now Mela** (decisions 347 to 351). The name had to carry a two-sided marketplace
across the UK and Nepal, not just UK ticketing. One mechanical pass renamed 1,574 occurrences
across all 657 tracked files: `TicketPulse`→`Mela` and `ticketpulse`→`mela`, which covers the
`@mela/*` package scope, the seeded accounts, the Compose project, the database and the buckets.

**The mark is a canopy** — two bays of a market stall, in `currentColor`, with the valance
overhanging the roof by four units each side. The overhang is the whole fix: drawn flush, the
shape reads as two mountains, and five proportion studies showed an awning overhangs its frame
where a mountain does not. The valance's eight bites are the product's own ticket notch from
`stubPath()`. A bay tiles, so two bays is the logo and N bays is the marketplace texture.

**Marigold is a dark-surface colour and the accent stays red.** Measured: `#f8a300` is 1.89:1
against the light page — under the 3:1 WCAG 1.4.11 asks of a control's edge, so on white it does
not read as a shape. There is no compromise shade; at `#a96b00` both white and ink fail. On dark
it is 9.86:1. So `branding.ts`, the ten organiser colours and the email hexes did not move.

**Four SEO fixes landed:** the storefront's title template was `'%s'`, a no-op, which is why 13
pages hand-appended the name with two different separators; an `Organization` and `WebSite` now
say who is selling; the door app had no `robots.ts` at all, so `/robots.txt` was a 404, which
means "crawl everything"; and every icon was regenerated from the mark.

`pnpm check` (46/46), `pnpm build` (16/16), `pnpm test:integration` (880) and `pnpm test:e2e`
all pass. The platform test that flaked a quarter of the time is fixed (decision 354).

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
- The Compose project is `mela`, so Docker made fresh volumes. The old `ticketpulse_*` volumes
  still exist with the pre-rename dev data; doc 20 says how to remove them.
- `pnpm db:reset` puts it back to the seed and empties the buckets; handmade data goes with it.
- Neither test suite touches it. `holds`, `refunds` and `reconciliation` each get a database of
  their own through `test/support/database.ts`, and `seed` clones the same migrated template.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Renamed the product to Mela and rebuilt the identity around it: the canopy mark and its two
  masters, marigold as a measured dark-surface token with red kept as the action colour, all
  fifteen app icons regenerated, four SEO fixes, and the React Aria collection bug that had
  `platform.spec.ts` failing a quarter of the time. Decisions 347 to 354.
- Rebuilt the storefront's buttons: the press HeroUI had wrong, fixed-width stacks, the notched
  ticket shape on every call to action, and a canvas field of stubs inside Pay. Decisions 341-346.
- Finished doc 18: Phase 5's test work, Phase 1's last two rules, Phase 6's budget measured
  properly, and Phase 4's one live table. Decisions 332 to 340.
