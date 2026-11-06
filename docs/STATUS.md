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

- **Three dimensions, twice, and one motion system for all three apps.** Both storefront heroes
  and all four auth pages stand on a field of ticket stubs filling as an event sells out (316,
  318); a finished checkout throws a burst of stubs that settles and stops (321). Motion is one
  stylesheet, four durations, **no animation library** (317). three.js is 130 KB gzip in one lazy
  chunk both scenes share, absent from the door and in no initial payload (`scene-payload.spec.ts`).
- **Phase 7: both buyer rights are built.** `/my-data` has two tabs. One downloads everything held
  about an address; the other erases it — the name, address, phone, checkout answers and the name
  on each ticket go, and the order keeps its code, totals, fees and payment (decision 319). Three
  purposes now, hashed separately, so no code opens another's door (315). The guardrail is
  `erasure.test.ts`: it erases a buyer, then reads every row of all ten tables. Doc 20 has the two
  things it won't do.
- **Entry windows are enforced at the door,** online and off: a day pass on the wrong day is
  refused with `OUTSIDE_WINDOW`, judged on when the person arrived, by one rule the server and the
  phone both run (320). Doc 18's Phase 7 is closed but for Turnstile keys and a support address.
- **Phase:** preparing for the release gate and a first real sale. Deployment, a GitHub repository
  and live Stripe are the work now, on doc 10's stack (Vercel, Railway, Neon, R2, Cloudflare,
  Resend). **AWS and Terraform were rejected on cost**, 6 November 2026.
- **Blocking everything:** no domain, so no buyer email, cross-subdomain cookies or wallets.
- **Doc 18:** Phases 0, 2, 3, 7 complete but for Phase 7's two owner-blocked items; Phase 4 but
  for its live tables. Phase 1 has two guardrails left, and Phases 5 and 6 are untouched.

## Next step

**In progress:** the release gate's work plus doc 18's Phase 7 launch gaps. Done: tenant foreign
keys, the `starts_at` index, outbox retention, Resend, Sentry, the door app's error screens, legal
pages, renaming an organisation, the deployment configuration, hold limits, listing as an opt-in,
the GDPR export **and erasure**, **entry windows at the door**, and VAT through the real checkout.

**`pnpm test:e2e` has not run since the entry-window slice.** Run it first (doc 20).

**Still to do, in order:**

1. Doc 18's Phase 7's remainder, both waiting on the owner: the bot check (Turnstile keys) and
   four platform actions that email nobody (a support address).
2. The release gate itself (doc 12). `docs/runbooks/first-deployment.md` has every step in order.
   What is left needs the owner's accounts and a domain, plus the gate's three proofs: Prisma on
   Neon's pooled endpoint, the oversell test deployed, and image upload on R2.
3. Phase 1's two guardrails: the native-JSX restriction and the three remaining
   tests-as-guardrails (repository table ownership, response contracts, route states).
4. Phase 4's live tables, and Phase 6's 200 KB budget on the event page, now 308 KB.

**For the owner:** doc 19 says what to test and how, and the things only you can do are at the end
of doc 20, a domain first. **Ready to test now:** a day pass turned away at the door, on and off
line; the burst behind a finished checkout; and erasure on `/my-data`, picking a buyer you don't
mind losing.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal), two more for the platform console, six role accounts, three Riverside
  events — full, partial, empty. Doc 19 lists them.
- `pnpm db:reset` puts it back to the seed and empties the buckets; handmade data goes with it.
- Neither test suite touches it: each makes its own database, `pnpm test:e2e:dev` excepted.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Enforced entry windows at the door: an `OUTSIDE_WINDOW` outcome, one shared rule the server and
  an offline phone both run, the windows on the manifest, and a synced scan judged on when the
  person arrived. Doc 18's Phase 7 item 4, closed.
- Built the confirmation's celebration: a ballistic burst of ticket stubs that provably ends,
  2.8 KB on top of the hero's chunk, and a guardrail that caught three.js reaching a first load.
- Built self-service erasure: a third lookup purpose, a pseudonym derived from the address, a
  scrubber that takes a person out of free text without destroying the organiser's record, and a
  guardrail that reads all ten tables. `/my-data` is two tabs now.
