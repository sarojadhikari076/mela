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

- **A second session** did a UI and UX pass and built organiser brand colours, on
  `claude/ui-ux-custom-branding-dc1c70`, waiting for the owner (doc 19, "Brand colours").
- **Phase:** preparing for the release gate and a first real sale. The owner has opened the gate:
  deployment, a GitHub repository and live Stripe are the work now. The stack is doc 10's (Vercel,
  Railway, Neon, R2, Cloudflare, Resend); **AWS and Terraform were rejected on cost**, 6 Nov 2026.
- **Blocking everything:** there is no domain yet, so Resend delivers no buyer email, cookies
  can't span subdomains, and Apple sign-in and wallets can't work (doc 20).
- **Doc 18:** Phases 0, 2 and 3 complete, Phase 4 done but for its live tables, Phase 7's items 8
  to 12 done. Phase 1 has two guardrails left, and Phases 5 and 6 are untouched.
- **Build order:** backend and dashboard first, then the storefront, as end-to-end slices, using
  HeroUI components wherever one exists (doc 14, decisions 041 and 042).

## Next step

**In progress:** the release gate's work, in doc 12's order, plus doc 18's Phase 7 launch gaps.
Done so far: the tenant foreign keys and the `starts_at` index, outbox retention, Resend, Sentry on
the servers, the door app's error screens, four legal pages with acceptance at checkout, and
renaming an organisation. The VAT item turned out to be already built, and is proven by a test
through the real checkout path.

**Still to do, in order:**

1. Doc 18's Phase 7's remainder: hold limits and a bot check, entry windows, the four platform
   actions that email nobody, discovery opt-in, and self-service GDPR export and erasure.
2. The release gate itself (doc 12). The configuration is written, and
   `docs/runbooks/first-deployment.md` has every step. What is left needs the owner's accounts and
   a domain, plus the gate's three proofs: Prisma on Neon's pooled endpoint, the oversell test
   against the deployed stack, and image upload on R2.
3. Phase 1's two guardrails: the native-JSX restriction and three tests-as-guardrails (repository
   table ownership, response contracts, route states).
4. Phase 4's live tables, and Phase 6's 200 KB budget on the event page, now 308 KB.

**For the owner:** doc 19 says what to test and how, and the things only you can do are at the end
of doc 20, a domain first.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal, so switching shows a brand colour), two more for the platform console,
  six role accounts, and three Riverside events, full, partial and empty. Doc 19 lists them.
- `pnpm db:reset` puts that database back to the seed and empties the storage buckets. Anything
  made by hand goes with it. It was run on 6 November 2026, which cleared every earlier run's test
  data and took the owner's "New festival" and its real Stripe orders with it (doc 20).
- `pnpm test:e2e` and `pnpm test:integration` never touch it: the browser suite creates and drops
  its own `ticketpulse_e2e` database, Redis database and buckets each run (`.env.e2e`), and the
  integration suite runs its own containers. `pnpm test:e2e:dev` is the one exception.

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- A UI and UX pass, on its own branch. Organiser brand colours: ten measured colours in contracts,
  `organization.brand_color`, ten `data-brand` blocks in `theme.css`, a picker in Settings, and the
  colour carried into the dashboard, the event page, checkout, the preview and that organiser's
  emails. Also the footer behind the Continue bar, the alert's mark, empty states that fill the
  page, skeletons shaped like their tables, paging on Finance, one radius ladder, and the email
  sheet's dark-mode edge.
- Opened the release gate's work, rejecting AWS with Terraform on cost. Closed doc 18's Phase 7
  items 8 to 12: composite tenant keys and the `occurrence` index, outbox retention, Resend behind
  `EmailSender`, Sentry on the servers only, and the door app's two error screens.
- Finished Phase 2 by moving the last nine repositories' orchestration up a layer. Did Phase 3:
  one `GRANTS` table in contracts behind `@RequireAbility`. Started Phase 4: a query cache the live
  stream keeps current, and four drawers on it.
