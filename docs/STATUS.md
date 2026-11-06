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

**Doc 18 was taken end to end in one session: Phases 0, 1, 2, 3, 6 and 7 are complete**, with
Phase 5 part done and Phase 4's tables left for the owner. 19 commits, decisions 322 to 331.
**Everything is verified green**: 880 integration tests, 176 browser tests, `pnpm check` and
`pnpm build`. Nothing is pushed.

- **Phase 1's four guardrails found three real defects.** `refunds` and `ticketing` were writing
  `order.status` and `order.version`, so orders did not own its state machine; **six operations
  shipped in `openapi.json` with no success response**, because documenting a route's errors
  silently removes the one `@nestjs/swagger` infers; and 201 native `<p>`/`<h*>` tags set body
  copy at a different line height from the 105 wrappers beside them.
- **Phase 6's finding is a negative one.** Two of doc 18's three levers make the event page
  *bigger* — measured and reverted. It is 311.3 KB against a 200 KB budget and **its LCP is 4.72s
  against 2.0s**, not the 1.68s doc 11 claimed. Closing the gap means the event page not using
  HeroUI, which is the owner's call. The byte budget is measured by `scripts/measure-page-js.mjs`
  now, because Lighthouse's metric counts link prefetches and would not hold still.
- **Phase 7 is complete, both owner-blocked items built behind settings**: Turnstile guards
  checkout once its keys exist, platform actions email once `SUPPORT_EMAIL` does. Neither changes
  anything until then, and both are tested in the off position first.
- **The browser suite caught a regression I introduced** — `Paragraph` does not inherit colour
  like `<p>`, so the emergency note on `bg-danger` became unreadable. Four places, fixed and
  re-verified.

## Next step

**Two things need the owner, and both are sized so a one-word reply settles them** (doc 16): the
event page's JavaScript budget, raised once already for this same reason; and which live tables
move into the query cache — the recommendation is the event's Orders list and nothing else, but
the dashboard has no `prefetchQuery`/`HydrationBoundary`, so it means either losing a first paint
or building that pattern.

**Still to do, in order:**

1. **Doc 18's Phase 5 remainder**: shared integration-test factories (jscpd is gated at 2.8%
   against a measured 2.68%, most of it test setup), component tests with Vitest browser mode and
   msw, trimming the over-tested `catalog/domain`, and per-glob coverage thresholds on money,
   inventory, auth and tenancy. Items 1 and 3 and part of 4 are done.
2. **Phase 1's last two ratchets**: `jsx-no-leaked-render` (304) and `naming-convention` (35).
3. **The release gate** (doc 12). `docs/runbooks/first-deployment.md` has every step; what is
   left needs the owner's accounts and a domain.

**The dev API on port 4000 is a process this session started**, after `pnpm build` wedged the one
`pnpm dev`'s watcher owns and the wedged child could not be stopped. The stack works; a
`pnpm dev` restart tidies it.

**For the owner:** doc 19's "The hardening pass" section says what to look at. **Ready to test
now:** every dashboard page's loading state, the typography across all three apps, `/terms` as the
one page deliberately left alone, and that the bot check and platform emails are both off.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal), two more for the platform console, six role accounts, three Riverside
  events — full, partial, empty. Doc 19 lists them.
- `pnpm db:reset` puts it back to the seed and empties the buckets; handmade data goes with it.
- Neither test suite touches it. `holds`, `refunds`, `reconciliation` and `seed` each get a
  database of their own, cloned from a migrated template (`test/support/database.ts`).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Took doc 18 end to end: Phase 1's four missing guardrails and the three defects they found, the
  ratchets and CI jobs, Phase 6's measurement and negative result, Phase 7's two owner-blocked
  items behind settings, Phase 5's order-dependence and missing must-have, and the doc
  corrections. 19 commits, decisions 322 to 331.
- Enforced entry windows at the door: an `OUTSIDE_WINDOW` outcome, one shared rule the server and
  an offline phone both run, and a synced scan judged on when the person arrived.
- Built the confirmation's celebration: a ballistic burst of ticket stubs that provably ends, and
  a guardrail that caught three.js reaching a first load.
