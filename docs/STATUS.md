# Project Status

The live state of the build. This file is loaded into every AI session, so it stays short: **keep it
under 80 lines.** Detail belongs elsewhere.

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The pre-launch quality pass | `docs/18-codebase-hardening-plan.md` |
| Why something was decided | `docs/14-decision-log.md` |
| What changed, and when | `git log` |

## Now

- **Phase:** doc 18's hardening pass. Phase 0's ten defect fixes and Phase 1's three slices are
  done; Phase 2, the restructure, is nine slices in with one piece left.
- **Feature work:** none in progress. Everything built is listed in doc 19, waiting for the owner.
- **Build order:** backend and dashboard first, then the storefront, as end-to-end slices of API,
  backend and UI. Use HeroUI components wherever one exists (doc 14, decisions 041 and 042).
- **Everything stays on this machine** until the release gate in doc 12. No GitHub repository, no
  push, no deploy.

## Next step

**Next for Claude, in order:**

1. Phase 1's two remaining guardrails: the native-JSX restriction, and the four tests-as-guardrails
   (route ability coverage, repository table ownership, response contracts, route states). Doc 18
   lists each with its measured violation count.
2. Phase 2's last piece: nine repository files still write an audit entry or an outbox event inside
   a conditional `UPDATE` that enforces a business invariant, so moving them moves a transaction
   boundary. Doc 18 lists each; one module per slice, with inventory, orders, checkout and
   ticketing last, because they are the paths a sale goes through.
3. The event page's JavaScript is 308 KB against doc 11's 150 KB budget. The owner has raised the
   budget to 200 KB and asked for it to be enforced (doc 18). Start with loading the ticket picker
   after first paint.

**Every check passes.** `pnpm check` 44 of 44 with 314 unit tests, `pnpm test:integration` 806 of
806, and `pnpm test:e2e` 161 browser tests for the dashboard in 3.6 minutes plus 6 for the door app.
That was the first browser run since the hardening pass began, and the first on a database of its
own; the development database read 296 organisations, 326 users, 73 events and 1,751 audit entries
both before and after two full runs.

**For the owner:** doc 19 says what to test and how. Test it in the order that file lists, newest
first.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to, two more
  for the platform console, six role accounts, and three Riverside events in a full, a partial and
  an empty state. Doc 19's table lists them, and doc 11 explains why each is there.
- `pnpm db:reset` puts that database back to the seed and empties the storage buckets. Anything made
  by hand goes with it, including an organisation connected to a real Stripe test account. It was
  run on 6 November 2026, which cleared the test data of every earlier run and took the owner's
  "New festival" and its real Stripe orders with it (doc 20).
- `pnpm test:e2e` and `pnpm test:integration` never touch it. The browser suite creates and drops
  its own `ticketpulse_e2e` database for each run, with its own Redis database and buckets
  (`.env.e2e`), and the integration suite runs its own containers. `pnpm test:e2e:dev` is the one
  exception: it drives a running `pnpm dev`, on the owner's own data.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Gave the browser suite its own throwaway database, Redis database and buckets, so a test run can
  no longer leave anything in the database the owner looks at; added `pnpm db:reset`; reshaped the
  seed into a full, a partial and an empty event plus a second, empty organisation; and split this
  file's test scripts and problem register into docs 19 and 20. The fresh database found two real
  things at once: the suite had come to depend on an owner having published Moonlight Jazz Night by
  hand, and the Phase 0 accessibility fix had wrapped `Problem`, which is already `role="alert"`, in
  a second one in two drawers, so a screen reader would have said it twice.
- Phase 2, slices 8 and 9: `guests.service.ts` and `platform-read.repository.ts` split by subject,
  the five dashboard drawers split into fifteen files, and orchestration moved out of
  `infrastructure/` in four modules.
- Phase 2, slices 1 to 7: the dashboard's `src/shared/` layer, all 422 inline argument shapes named,
  `#core/*` in place of 493 deep relative imports, one `ProblemDto`, `seed.ts` as 15 per-area files,
  and the events repository split with its use cases moved up a layer.
