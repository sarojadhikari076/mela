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

**Doc 18 is being taken end to end in one long session.** Phases 0, 1, 2, 3, 6 and 7 are
complete; Phase 4's tables and most of Phase 5 are not. Every slice is committed on `main`.

- **Phase 1 is finished.** Four guardrails that did not exist: module table ownership
  (`apps/api/src/module-tables.spec.ts`), route response contracts, dashboard page states, and
  the seed actually running against an empty database. Plus the native-JSX rule, the ratchets,
  and knip, jscpd and Lighthouse CI in CI.
- **Three real defects came out of writing them.** `refunds` and `ticketing` were writing
  `order.status` and `order.version`, so orders did not own its own state machine; six operations
  shipped in `openapi.json` with **no success response**, because documenting a route's errors
  silently removes the one `@nestjs/swagger` infers; and 201 native `<p>`/`<h*>` tags set body
  copy at a different line height from the 105 `Paragraph`/`Heading` beside them.
- **Phase 6's honest finding is a negative one.** Two of doc 18's three levers make the event page
  *bigger* (measured), the page is 311.3 KB against a 200 KB budget, and closing that gap means
  the event page not using HeroUI — the owner's call, not a refactor's. Doc 11 has the numbers.
  **Its LCP is 4.72s against a 2.0s budget**, not the 1.68s doc 11 used to record.
- **Phase 7 is finished, both owner-blocked items built behind their settings.** Platform actions
  email the person once `SUPPORT_EMAIL` exists; Turnstile guards checkout once its keys do.
  Neither changes anything until then, and both are tested in the off position first.

## Next step

**In progress: doc 18's Phase 5 and Phase 4.** Done so far in Phase 5: the latent
order-dependence (three files that drove a global sweep with a mocked clock now get a database
cloned from a migrated template), doc 11's missing must-have 2 (`webhook-ordering.test.ts`), and
the check-in ladder guardrail (`packages/contracts/src/scan-order.spec.ts`).

**Still to do, in order:**

1. Phase 5's remainder: shared integration-test factories (jscpd is gated at 2.8% against a
   measured 2.68%, most of it test setup), unit tests for `exportSalesByEvent`,
   `sensitiveAnswers`, `owedOnCancelledEvents`, `markRefunded` and `spendAttempt`, component
   tests, and per-glob coverage thresholds on money, inventory, auth and tenancy.
2. Phase 4's live tables. Doc 18's open question 9 asks **which** ones, and it is unanswered.
3. The doc corrections doc 18 lists: docs 05, 06, 08 and the README.
4. The release gate (doc 12). `docs/runbooks/first-deployment.md` has every step. What is left
   needs the owner's accounts and a domain.

**`pnpm test:e2e` last ran at the start of this session: 169 passed, 1 failed, and that failure
is fixed.** It has not run since. Run it before trusting the suite.

**For the owner:** doc 19 says what to test. **Ready to test now:** every dashboard page's
loading state, the typography pass across all three apps, and `/terms` as the one page
deliberately left alone.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal), two more for the platform console, six role accounts, three Riverside
  events — full, partial, empty. Doc 19 lists them.
- `pnpm db:reset` puts it back to the seed and empties the buckets; handmade data goes with it.
- Neither test suite touches it: each makes its own database, `pnpm test:e2e:dev` excepted.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Took doc 18 end to end: Phase 1's four missing guardrails, its ratchets and CI jobs, Phase 6's
  measurement and its negative result, Phase 7's two owner-blocked items built behind settings,
  and the start of Phase 5. Eleven commits, eleven decisions (322 to 331).
- Enforced entry windows at the door: an `OUTSIDE_WINDOW` outcome, one shared rule the server and
  an offline phone both run, the windows on the manifest, and a synced scan judged on when the
  person arrived.
- Built the confirmation's celebration: a ballistic burst of ticket stubs that provably ends,
  2.8 KB on top of the hero's chunk, and a guardrail that caught three.js reaching a first load.
