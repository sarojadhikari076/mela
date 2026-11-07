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

**Doc 18 is complete except Phase 4's tables, which are left for the owner.** Phase 5 finished in
a second session, decisions 332 to 336. **Everything is verified green**: 1281 API tests at 94.4%
statements, 22 storefront component tests, 176 browser tests, `pnpm check`, `pnpm coverage` and
`pnpm build`. Nothing is pushed.

- **Every test run before this was exercising `apps/api/dist/core/**`, not the source** — doc 20
  has how that was proved and fixed. It is why `pnpm test` needs no build now.

- **Phase 1's four guardrails found three real defects**: orders not owning its own state
  machine, six operations shipped in `openapi.json` with no success response, and 201 native
  `<p>`/`<h*>` tags at a different line height from the wrappers beside them. Phase 5 found a
  fourth: `(minor / 100).toFixed(2)` formatted money as a float in four services.
- **Phase 6's budget was measuring the wrong thing, and is fixed.** The event page's own
  JavaScript is **18.1 KB**; the other 293 KB is a baseline every storefront page shares and no
  page can change. The 200 KB budget was 100 KB below an empty Next.js page. Two numbers now
  (decision 338), both gated. **LCP is still 4.72s against 2.0s.**
- **Phase 7 is complete, both owner-blocked items built behind settings**: Turnstile guards
  checkout once its keys exist, platform actions email once `SUPPORT_EMAIL` does. Both are tested
  in the off position first, which is every deployment today.

## Next step

**Two things need the owner, both sized so a one-word reply settles them** (doc 16): the event
page's JavaScript budget, raised once already for this same reason; and which live tables move
into the query cache — the recommendation is the event's Orders list and nothing else, but the
dashboard has no `prefetchQuery`/`HydrationBoundary`, so it means losing a first paint or
building that pattern.

**Still to do, in order:**

1. **Phase 1's last two ratchets**: `jsx-no-leaked-render` (304) and `naming-convention` (35).
   **Doc 18's Phase 5 is now complete**: `pnpm coverage` holds floors on money, inventory, auth
   and tenancy, and the storefront has component tests in a real Chromium with msw.
2. **The release gate** (doc 12). `docs/runbooks/first-deployment.md` has every step; what is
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

- Finished doc 18's Phase 5: shared test factories (830 lines and 29 casts), the money-as-a-float
  defect, three specs each checked by breaking the code, coverage floors — which found the suites
  testing `dist/` — and the storefront's first component tests. Decisions 332 to 336.
- Took doc 18 end to end: Phase 1's four missing guardrails and the three defects they found, the
  ratchets and CI jobs, Phase 6's negative result, and Phase 7's two owner-blocked items behind
  settings. 19 commits, decisions 322 to 331.
- Enforced entry windows at the door: an `OUTSIDE_WINDOW` outcome, one shared rule the server and
  an offline phone both run, and a synced scan judged on when the person arrived.
