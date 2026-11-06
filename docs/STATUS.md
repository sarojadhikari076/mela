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

- **A UI and UX pass and organiser brand colours are merged into main.** `pnpm check`,
  `pnpm build` and `pnpm test:integration` pass, and the owner has tried the colours in a browser:
  they work. The brand picker has a spec now, but **nothing in the pass has ever been run by a
  browser test, and two bugs reached the owner because of it** (doc 20). **Next: `pnpm test:e2e`.**
  The dev stack was last started from a session that has ended, so expect to start it yourself.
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
keys, the `starts_at` index, outbox retention, Resend, Sentry on the servers, the door app's error
screens, four legal pages with acceptance at checkout, renaming an organisation, the deployment
configuration, hold limits per device and address, and listing as an opt-in. VAT was already
built, and a test through the real checkout path proves it.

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

- A UI and UX pass. Organiser brand colours: ten measured colours in contracts,
  `organization.brand_color`, ten `data-brand` blocks in `theme.css`, a picker in Settings, and
  the colour on the dashboard, event pages, checkout, the preview and that organiser's emails.
  Also the footer behind the Continue bar, the alert's mark, empty states that fill the page,
  skeletons shaped like their tables and paging on Finance.
- Opened the release gate's work, keeping doc 10's stack after rejecting AWS on cost. Closed doc
  18's Phase 7 items 5 and 8 to 12, wrote the four legal pages and eight runbooks, and set up the
  deployment configuration. See the Next step above for what is left.
- Finished Phase 2 by moving the last nine repositories' orchestration up a layer, money and
  inventory last. Did Phase 3: one `GRANTS` table in contracts behind `@RequireAbility`. Started
  Phase 4: a query cache the live stream keeps current, and four drawers on it.
