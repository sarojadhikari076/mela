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

**Every drawer is the whole screen on a phone** (decision 359). HeroUI's right panel is
`w-80 max-w-[85vw]`, so inside its padding a 375px phone had 271px of content: the order drawer's
actions took three rows and an email broke after `@example.co`. `SideDrawer` is now
`max-sm:w-full max-sm:max-w-full max-sm:p-4` — 343px and the page's own gutter. Phone
**navigation** stays 85vw: you are navigating away from the page behind it.

**Two defects in HeroUI's overlays went with it** (decision 360). Nothing reserved room for the
close button, so a long heading ran under the cross — `pe-8` clears it at both `p-6` and `p-4`.
That button is 24px and now the only exit from a full-screen sheet, so an invisible `::after` at
`inset: -10px` widens its hit area where the pointer is coarse.

**At tablet width the breadcrumbs painted over the navbar** (decision 361): a crumb is `shrink-0`
in HeroUI, so 222px of trail sat in a 206px box. They truncate now, and the one that gives way is
whichever is *between* the section and the page you are on. The squeeze was the search field
opening at `md`, where the crumbs appear; it opens at `lg`, and 768px fits the trail whole.

**The storefront's event page slid 19px left** (decision 362) whenever anything was focused or
`#tickets` was followed: the glow is `scale-110` and `overflow-hidden` still makes a scroll
container, so the article scrolled and stayed, eating the left gutter. `overflow-clip` cannot.
A toolbar's filters also fill their row on a phone now (decision 363).

`pnpm check` 46/46, `pnpm build` 16/16, `pnpm test:integration` 880, `pnpm test:e2e` 170.

## Next step

**No paid checkout in development gets past "Your details", and this predates the rebrand.** The
seed connects Riverside to `acct_seeded_riverside`, which is not a Stripe account, so Stripe
refuses the PaymentIntent and the API answers 409 `PAYMENTS_UNAVAILABLE`. So the Pay button,
Stripe Elements, the express wallets and the real confirmation burst have never been seen. **It
needs the owner:** a Stripe test-mode Connect account on the seeded organisation (doc 17).

**Then the event page's LCP of 4.72s against 2.0s** (doc 16), the one open engineering question.
The cover image queues behind ~300 KB of framework no page owns.

**Three owner decisions:** the domain the docs should name, trademark clearance in classes 35, 41
and 42, and whether a `DataGrid` becomes cards below `sm` — a phone sees three columns and an
email shredded mid-word, which doc 20 says cannot be fixed inside a table. Doc 16 has all three.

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

- Made every drawer full-bleed on a phone, gave overlay headings room for their close button and
  that button a finger-sized hit area, stopped the breadcrumbs painting over the navbar at tablet
  width, and stopped the event page sliding 19px left. Decisions 359 to 363.
- Took the ticket shape and the in-button stub field back out at the owner's word, kept the press
  and stacks that were fixes, settled where a button's icon goes (onward trails, naming leads,
  back is a left arrow), killed a 4px icon drop, and kept the icon marigold. Decisions 355 to 358.
- Renamed the product to Mela and rebuilt the identity around it: the canopy mark and its two
  masters, marigold as a measured dark-surface token with red kept as the action colour, all
  fifteen app icons regenerated, four SEO fixes, and the React Aria collection bug that had
  `platform.spec.ts` failing a quarter of the time. Decisions 347 to 354.
