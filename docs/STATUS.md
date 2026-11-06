# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The pre-launch quality pass | `docs/18-codebase-hardening-plan.md` |
| What to do when something is wrong | `docs/runbooks/` |
| Why something was decided | `docs/14-decision-log.md` |

## Now

- **`pnpm test:e2e` could not run at all since `08e260e`; the seed is fixed and the suite ran.**
  The tenant composite foreign keys made `organizationId` relation-managed on `OrderEvent`, so
  Prisma rejected it in the guests seed's nested `timeline.create`. Nothing caught it: `check`,
  `build`, the integration suite and `tsc` all pass on it (doc 20 says why).
- **First run since: 162 passed, 2 failed,** both now fixed: stale assertions in the never-run
  brand spec, neither a product bug (doc 20).
- **`pnpm test:e2e` now runs beside `pnpm dev`, proven.** Own ports (3100 to 3102, 4100) from
  `.env.e2e`, CORS and CSRF following them, and every spec URL from `support.ts`, still defaulting
  to the dev ports for `pnpm test:e2e:dev`. Run with dev up: 170 passed, the dev apps kept their
  PIDs, its database was identical after, and only the dev API blinked for ~2s (decision 314).
- **Phase:** preparing for the release gate and a first real sale. The owner has opened the gate:
  deployment, a GitHub repository and live Stripe are the work now. The platform stack is doc 10's
  as decided (Vercel, Railway, Neon, R2, Cloudflare, Resend). **AWS and Terraform were considered
  and rejected on cost**, on 6 November 2026.
- **Blocking everything:** no domain yet, so Resend delivers no buyer email, cookies can't span
  subdomains, and Apple sign-in and wallets can't work (doc 20).
- **Doc 18:** Phases 0, 2 and 3 complete, Phase 4 done but for its live tables, Phase 7's items 8
  to 12 done. Phase 1 has two guardrails left, and Phases 5 and 6 are untouched.

## Next step

**In progress:** the release gate's work plus doc 18's Phase 7 launch gaps. Done: tenant foreign
keys, the `starts_at` index, outbox retention, Resend, Sentry, the door app's error screens, four
legal pages, renaming an organisation, the deployment configuration, hold limits, listing as an
opt-in, and VAT, which a test through the real checkout path proves.

**Still to do, in order:**

1. Doc 18's Phase 7's remainder: the bot check on checkout, entry windows enforced at the door or
   removed, the four platform actions that email nobody (waiting on the owner for what they say),
   and the self-service GDPR export and erasure.
2. The release gate itself (doc 12). The configuration is written, and
   `docs/runbooks/first-deployment.md` has every step in order. What is left needs the owner's
   accounts and a domain, plus the gate's three proofs: Prisma on Neon's pooled endpoint, the
   oversell test against the deployed stack, and image upload on R2.
3. Phase 1's two guardrails: the native-JSX restriction and the three remaining
   tests-as-guardrails (repository table ownership, response contracts, route states).
4. Phase 4's live tables, and Phase 6's 200 KB budget on the event page, now 308 KB.

**For the owner:** doc 19 says what to test and how, and the things only you can do are at the end
of doc 20, a domain first.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal, so switching shows a brand colour), two more for the platform console,
  six role accounts, and three Riverside events, full, partial and empty. Doc 19 lists them.
- `pnpm db:reset` puts it back to the seed and empties the buckets; anything made by hand goes
  with it. Run on 6 November 2026, it took the owner's "New festival" and its Stripe orders (doc 20).
- Neither test suite touches it: each makes its own database, and `pnpm test:e2e:dev` is the one
  exception. CLAUDE.md has the detail.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- A UI and UX pass. Organiser brand colours end to end: ten measured colours, a picker in
  Settings, and the colour on the dashboard, event pages, checkout, the preview and that
  organiser's emails. Also empty states, skeletons and paging on Finance.
- Opened the release gate's work, keeping doc 10's stack after rejecting AWS on cost. Closed doc
  18's Phase 7 items 5 and 8 to 12, wrote the four legal pages and eight runbooks, and set up the
  deployment configuration. See the Next step above for what is left.
- Found `pnpm test:e2e` had been unrunnable since `08e260e`, fixed the seed, and ran the suite:
  162 passed, 2 failed in the never-run brand spec.
