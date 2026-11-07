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

**Doc 18 is complete.** Phases 4 to 7 finished in a second session, decisions 332 to 340.
**Verified**: 1281 API tests at 94.4% statements, 28 storefront tests, `pnpm check`, `pnpm
coverage`, `pnpm build`, and 169 of 170 browser tests — the one failure is the worker leak below,
not the code. Nothing is pushed.

- **Six real defects, each found by a guardrail rather than a reading**: orders not owning its
  state machine; six operations with no success response in `openapi.json`; 201 native `<p>`/`<h*>`
  tags at the wrong line height; money formatted as a float in four services; Node and Chromium
  spelling a zero UTC offset differently; and `pnpm test:e2e` leaking its worker, which made the
  *next* run fail on an email a second worker had quietly delivered. Also: **every test run before
  this exercised `apps/api/dist/core/**` and not the source.** Doc 20 has all of them.
- **Phase 6's budget was measuring the wrong thing, and is fixed.** The event page's own
  JavaScript is **18.1 KB**; the other 293 KB is a baseline every storefront page shares and no
  page can change. The 200 KB budget was 100 KB below an empty Next.js page. Two numbers now
  (decision 338), both gated. **LCP is still 4.72s against 2.0s**, and is the last open question.
- **Phase 4's one live table is done**: the event's Orders list reads from the query cache and
  keeps its first paint, through `initialData` — a `prefetchQuery` would have keyed the rows where
  the browser never looks, because the key carries `baseUrl` and the server's is internal.
- **Phase 7's two owner-blocked items are built behind settings**: Turnstile guards checkout once
  its keys exist, platform actions email once `SUPPORT_EMAIL` does.

## Next step

**One thing is still open** (doc 16): the event page's **LCP of 4.72s against 2.0s**. The element
is the cover image, queued behind ~300 KB of framework that no page owns, so closing it means
changing decision 003 or 041 — or serving the image so it does not queue, which is the only
option that is not a product decision, and nobody has measured it.

**Still to do: the release gate** (doc 12). `docs/runbooks/first-deployment.md` has every step;
what is left needs the owner's accounts, a domain, Turnstile's two keys and `SUPPORT_EMAIL`.

**`pnpm test:e2e` will refuse to run until `pnpm dev` is restarted.** It now checks for a worker
left over from an earlier run, and there is one (doc 20). The leak that made it is fixed; the
stray itself could not be stopped from here. A `pnpm dev` restart also tidies the dev API on port
4000, which an earlier session replaced.

**For the owner:** doc 19's "The hardening pass" section says what to look at. **Ready to test
now:** the event's Orders list updating itself while a ticket is bought in another tab, every
dashboard page's loading state, the typography across all three apps, and that the bot check and
platform emails are both off.

## Local data and test data

- `pnpm db:seed` fills the development database: two organisations the owner belongs to (Riverside
  red, Lantern Rooms teal), two more for the platform console, six role accounts, three Riverside
  events — full, partial, empty. Doc 19 lists them.
- `pnpm db:reset` puts it back to the seed and empties the buckets; handmade data goes with it.
- Neither test suite touches it. `holds`, `refunds`, `reconciliation` and `seed` each get a
  database of their own, cloned from a migrated template (`test/support/database.ts`).

## Recent sessions

Newest first. Keep the last three, a sentence or two each. `git log` is the full record.

- Finished doc 18: Phase 5's test work (830 lines and 29 casts of shared support, the
  money-as-a-float defect, coverage floors that found the suites testing `dist/`, the storefront's
  first component tests), then Phase 1's last two rules, Phase 6's budget measured properly, and
  Phase 4's one live table. Decisions 332 to 340.
- Took doc 18 end to end: Phase 1's four missing guardrails and the three defects they found, the
  ratchets and CI jobs, Phase 6's negative result, and Phase 7's two owner-blocked items behind
  settings. 19 commits, decisions 322 to 331.
- Enforced entry windows at the door: an `OUTSIDE_WINDOW` outcome, one shared rule the server and
  an offline phone both run, and a synced scan judged on when the person arrived.
