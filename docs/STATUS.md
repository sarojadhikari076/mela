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

- **Phase:** preparing for the release gate and a first real sale. The owner has opened the gate:
  deployment, a GitHub repository and live Stripe are the work now. The platform stack is doc 10's
  as decided (Vercel, Railway, Neon, R2, Cloudflare, Resend). **AWS and Terraform were considered
  and rejected on cost**, on 6 November 2026.
- **Blocking everything:** there is no domain yet. Without one, Resend delivers no buyer email,
  cookies can't span subdomains, and Apple sign-in and wallets can't work (doc 20).
- **Doc 18:** Phases 0, 2 and 3 are complete, Phase 4 is done but for its live tables, Phase 7's
  items 8 to 12 are done. Phase 1 has two guardrails left, and Phases 5 and 6 are untouched.
- **Build order:** backend and dashboard first, then the storefront, as end-to-end slices of API,
  backend and UI. Use HeroUI components wherever one exists (doc 14, decisions 041 and 042).

## Next step

**In progress, this session:** the release gate's work, in doc 12's order, plus doc 18's Phase 7
launch gaps. Done so far: the tenant foreign keys and the `starts_at` index, outbox retention,
Resend, Sentry on the servers, the door app's error screens, four legal pages with acceptance at
checkout, and renaming an organisation. The VAT item turned out to be already built, and is now
proven by a test through the real checkout path.

**Still to do, in order:**

1. Doc 18's Phase 7's remainder: hold limits and a bot check, entry windows, the four platform
   actions that email nobody, discovery opt-in, and the self-service GDPR export and erasure that
   makes item 1 only half done.
2. The release gate itself (doc 12). The configuration is written: `vercel.json` per app, the
   Railway shape and the pre-deploy migration, and `docs/runbooks/first-deployment.md` has every
   step in order. What is left needs the owner's accounts and a domain, and the three proofs the
   gate asks for — Prisma on Neon's pooled endpoint, the oversell test against the deployed stack,
   and image upload on R2.
3. Phase 1's two guardrails: the native-JSX restriction and the three remaining
   tests-as-guardrails (repository table ownership, response contracts, route states).
4. Phase 4's live tables, and Phase 6's 200 KB budget on the event page, now 308 KB.

**For the owner:** doc 19 says what to test and how. The things only you can do are listed at the
end of doc 20, and a domain is the first of them.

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

- Opened the release gate's work. Considered AWS with Terraform and rejected it on cost, keeping
  doc 10's stack. Closed doc 18's Phase 7 items 8 to 12: the five tables' composite tenant keys and
  the `occurrence` index, published outbox rows deleted after 7 days, Resend behind `EmailSender`
  with a boot that fails in production without a key, Sentry on the servers only, and the door
  app's two error screens.
- Finished Phase 2 by moving the last nine repositories' orchestration up a layer, money and
  inventory last. Did Phase 3: one `GRANTS` table in contracts behind `@RequireAbility`. Started
  Phase 4: a query cache the live stream keeps current, and four drawers on it.
- Gave the browser suite its own throwaway database, Redis database and buckets, added
  `pnpm db:reset`, reshaped the seed into a full, a partial and an empty event, and split this
  file's test scripts and problem register into docs 19 and 20.
