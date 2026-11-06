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

- **Phase:** doc 18's hardening pass. Phase 0, Phase 2 and Phase 3 are complete; Phase 4's
  groundwork, its four drawers and its polling are done. Phase 1 has two guardrails left.
- **Feature work:** none in progress. Everything built is listed in doc 19, waiting for the owner.
- **Build order:** backend and dashboard first, then the storefront, as end-to-end slices of API,
  backend and UI. Use HeroUI components wherever one exists (doc 14, decisions 041 and 042).
- **Everything stays on this machine** until the release gate in doc 12. No GitHub repository, no
  push, no deploy.

## Next step

**One thing is waiting on the owner:** the browser suite has not run against Phase 2 to 4's work.
`pnpm test:e2e` needs port 3000, and a `pnpm dev` stack was up throughout. Stop it and run
`pnpm test:e2e` before treating those three phases as verified. Everything else passes.

**Then, for Claude, in order:**

1. Phase 1's two remaining guardrails: the native-JSX restriction, and the four
   tests-as-guardrails (route ability coverage, repository table ownership, response contracts,
   route states). Route ability coverage is now done, inside `authorization.test.ts`. Doc 18 lists
   each of the others with its measured violation count.
2. Phase 4's live tables, the piece left in it. Doc 18's open question 9 asks which are worth
   moving into the query cache, because each one trades a streamed first paint for a cached read.
3. The event page's JavaScript is 308 KB against doc 11's 150 KB budget. The owner has raised the
   budget to 200 KB and asked for it to be enforced (doc 18, Phase 6). Start with loading the
   ticket picker after first paint.

**Every check but one passes.** `pnpm check` 44 of 44 with 325 unit tests, `pnpm test:integration`
807 of 807, and `pnpm build` 16 of 16. `pnpm test:e2e` is the gap above.

**For the owner:** doc 19 says what to test and how. Start with its first section: nothing an
organiser can see should have changed in Phase 2 to 4, and that is the test.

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

- Finished Phase 2 by moving the last nine repositories' orchestration up a layer, money and
  inventory last, so no repository writes an audit entry, publishes an event or sends a live signal
  any more. Did Phase 3: one `GRANTS` table in contracts behind `@RequireAbility`, with fifteen
  role constants and `lib/roles.ts` deleted. Started Phase 4: a query cache the live stream keeps
  current, and four drawers on it. Two things the plan hadn't foreseen: CASL's `manage` is a
  wildcard that would have let event managers refund, and `z.string().nullable()` was published as
  `string[]` for 28 fields, four of them on a buyer's checkout.
- Gave the browser suite its own throwaway database, Redis database and buckets, added
  `pnpm db:reset`, reshaped the seed into a full, a partial and an empty event plus a second, empty
  organisation, and split this file's test scripts and problem register into docs 19 and 20.
- Phase 2, slices 8 and 9: `guests.service.ts` and `platform-read.repository.ts` split by subject,
  the five dashboard drawers split into fifteen files, and orchestration moved out of
  `infrastructure/` in four modules.
