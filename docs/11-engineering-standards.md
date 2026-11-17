# 11. Engineering Standards

## Code

- TypeScript `strict`, plus `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedSideEffectImports`, `allowUnreachableCode: false` and `erasableSyntaxOnly`, which is off only for `apps/api`, where NestJS needs constructor parameter properties.
- No `any` without a written reason, and no cast through `unknown` either. Both are lint errors in shipped code, relaxed in test files where a double is built by casting a partial object. The one exception in `apps/api` carries its reason above it.
- **Relative imports name the file that will exist at runtime, so they end in `.js`,** in `apps/api` and in every package. All of them compile with `tsc` under `nodenext`, which never rewrites a specifier. The three Next.js apps are bundled instead and use no extension. `import-x/extensions` enforces both directions, so the question does not have to be asked again.
- File and directory names are kebab-case, except Next.js route conventions: `[eventSlug]`, `(app)` and `@crumbs` are the framework's to name, not ours.
- Business rules live in `domain/`, as plain functions and objects that are testable without NestJS.
- Name things using the glossary in doc 00.
- Prefer explicit code to clever abstractions. Three similar lines beat a premature helper.
- When the same thing is written twice in different places, it has one home: pure rules and the words shown for an enum in `packages/contracts` (such as `isUuid`, `fullName`, `startsLikeFormula` and the role and order status labels), components and hooks in `packages/ui` (such as `FormTextField` and `useBrowserValue`), and API infrastructure in `apps/api/src/core` (such as `isUniqueViolation`). Copy that only looks alike, such as the door app's and the dashboard's sign-in messages, stays apart (decision 287).
- **A field in a form is `FormTextField` from `packages/ui`, not a hand-wired `TextField`.** HeroUI leaves `validationBehavior` at `native`, where the browser owns validation and the `FieldError` holding the schema's message is never rendered: the form simply does nothing on an empty or malformed value, and it is silent, so nothing in `pnpm check` notices. `FormTextField` sets `validationBehavior="aria"` and wires the ref, the value and the blur for you. A form that cannot use it sets `validationBehavior="aria"` on both the `Form` and the field, as `find-tickets.tsx` does.
- **Server-rendered content inside a React Aria collection item sits in its own `Suspense` boundary** (decision 675). A tab, a list box or menu item, a table cell or a breadcrumb renders its content only after the page commits, in an urgent update React will not hold for the network, so a row of the server's response still on its way hides the page behind the route's `loading.tsx`, and React Aria registering its items again as it comes back loops until React gives up with error #185. Hand a collection plain data (strings, ids) where you can; where a server page hands it a node, as the pages' tab icons are, wrap the node. `TabList` in `apps/dashboard/src/shared/url-tabs.tsx` is the model, and `e2e/streaming-tabs.spec.ts` the test.
- A repository is data access. A use case owns the transaction and passes it in, and the audit entry, the outbox event and the live signal that go with a change belong to the use case, not to the repository. `checkout-completion.service.ts` is the model, and `domain-stays-pure` plus the module boundary rules are what keep the layers apart.
- A nullable value in a contract is written `orNull(z.string())`, not `z.string().nullable()`: see doc 08's conventions and decision 297. `nullable-spelling.spec.ts` checks every exported schema.
- Errors are typed domain errors, mapped to problem responses in one place.
- No hard-coded business values: no event names, currencies or fee rates in code. The currency is `DEFAULT_CURRENCY` from `packages/contracts` or the one the data carries, and a time with no event of its own is shown in `HOME_TIME_ZONE` from `packages/i18n`; lint refuses the literals in the three apps (decision 414).
- **A comment says what must stay true and why, in the present tense,** and names the decision when there is one ("Decision 273."). How it was found, what the code used to do, and before-and-after numbers go in the commit message and doc 14, where they are dated; in a comment they go stale and the next reader can't tell (decision 425).
- Logs never include card data, tokens or personal data.
- Dates through a single helper, using event timezone for display.
- Money through a `Money` type from `packages/pricing`.

## Git

- One shared branch: `main`. No pull requests, and nothing but `main` is ever pushed. When sessions
  build in parallel, each works in its own worktree on a local branch, and its slices are rebased
  onto `main` and fast-forwarded in once they pass the gate, so `main`'s history stays a line
  (decision 462).
- Conventional Commits: `feat(checkout): add promo code validation`. Enforced by commitlint in a `commit-msg` hook. `subject-case` is off, because it cannot tell prose written in Sentence case from a subject that opens with a proper noun, and HeroUI, Prisma, Stripe and PostgreSQL all start subjects here.
- Build one vertical slice, then commit it locally. Repeat until the full feature flow is complete.
- Each commit leaves the app building and its tests passing.
- Nothing is pushed before the release gate in doc 12. After that, push only when the full feature flow is complete and the owner has tested it.
- Anything pushed to `main` must be deployable.
- Local hooks run lint, types, boundary checks, secret scanning and affected tests on every commit.

## Review before pushing

There are no PRs, so review happens on the local commits. When a feature flow is complete, run `/review` and `/code-review` on the commits since the last push, and the owner tests the feature and inspects the code. This can take several sessions. Any change touching money, auth or tenancy also gets `/security-review`.

Fixes from that review are new local commits. Record what was tested and any known risks in the docs before pushing.

## Testing strategy

Coverage percentage is not a target. Confidence in the riskiest behaviour is.

**Which is why only four areas have a coverage floor.** `pnpm coverage` runs the API's unit and
integration suites together and fails if money, inventory, auth or tenancy has lost coverage, at
the numbers in `apps/api/vitest.config.ts`. Each is the integer floor of what was measured, so a
fall fails the build and a rise has to be recorded there — the diff is the evidence, the same
bargain as `.eslint-ratchet.json`. A threshold on a module nobody has thought about is a number
somebody raises to make a build pass, so the rest of the codebase has only a floor for the whole.
It needs Docker, as the integration suite does, and CI runs it in place of `test:integration`.

| Layer | Tool | Scope |
|---|---|---|
| Static | TypeScript, ESLint, dependency-cruiser | Types and module boundaries |
| Unit | Vitest, fast-check | Pricing, state machines, schedule calculation |
| Component | Vitest browser mode (Chromium through `@vitest/browser-playwright`) with msw, in `apps/web` | One storefront component at a time, in a real browser rather than jsdom because HeroUI is React Aria and React Aria answers from what the browser reports. **The division with e2e: a journey a buyer takes is e2e, a state a buyer can reach is a component test.** A hold that runs out is fifteen real minutes in Playwright and a prop here; a promo code refused for the wrong event is a second seeded event there and an msw handler here. The worker is strict, so a request no handler names fails the test |
| Integration | Vitest, Testcontainers | Real Postgres and Redis: repositories, use cases, transactions. **The paths a buyer or a door waits on have a statement budget** in `test/query-budgets.test.ts`, counted by `QueryLog`, because a local query takes microseconds and the deployed database is a network hop away: a new round trip fails the test and lists what was sent (decision 420). The five files that run a sweep across every tenant get a database of their own (`useOwnDatabase`), and so does `platform-settings.test.ts`, whose settings reach every tenant's prices, and `assertOwnDatabase` fails their setup if they are not on it |
| API | Supertest | Auth, validation, tenancy, error shapes |
| Contract | OpenAPI diff, which **does not exist**. CI fails a push whose API changed without `pnpm openapi` being rerun, which catches a forgotten regeneration but not a breaking change in the document itself. `nullable-spelling.spec.ts` covers the one conversion gap that has bitten us (doc 14, decision 297) | No accidental breaking changes |
| End-to-end | Playwright | Critical journeys, locally until the release gate and then on staging. Tests live in `apps/dashboard/e2e` and `apps/door/e2e`, and `pnpm test:e2e` runs both against production builds it starts itself, 3 files at a time (`pnpm test:e2e:dev` runs them one at a time against `pnpm dev`). Every page load waits until React has taken over the shell and streamed sections have arrived, through `data-hydrated` on `<html>`, so no test types into a page that can't respond yet. **That mark reports the shell, not the page:** it is set from the root layout, while a route's own client components may still be fetching the chunks that let them claim the DOM the server sent, and a click that lands in that window is lost rather than slow. So following a link goes through `followLink`, and pressing a grid's own control takes a `toPass` retry (decision 382). **A retry presses again only while nothing has happened yet**: on CI's runners a press that worked can still answer after the first attempt has given up, and pressing again then counts a ticket twice or closes the drawer it opened. `addOne` reads a ticket's count before each press, and `openOrder` checks whether the drawer is already open. The door app's tests give the camera a canvas showing real QR codes, and use the browser's offline switch. Every new dashboard screen gets one. They run as the seeded admin, remove the events they create, and fail on any uncaught page error |
| Accessibility | axe with Playwright, in `apps/dashboard/e2e/buyer-accessibility.spec.ts`, against WCAG 2.2 AA in both themes, plus a keyboard-only checkout | Buyer journeys |
| Visual | Neither Storybook nor Playwright snapshots exists. The browser suite asserts behaviour, not pixels | Shared components |
| Load | k6 | On-sale, checkout, scan bursts |
| Failure | Stripe CLI, fault injection | Duplicate, delayed and missing webhooks |

### Test environments and local data

**No automated test ever writes to the development database.** A developer's database is something
they read with their own eyes, so a test that writes to it both lies to them and depends on what
they did by hand. Each suite gets a database of its own, created for the run and thrown away:

| Suite | Database | Redis | Storage |
|---|---|---|---|
| `pnpm test:integration` | A Postgres container per run, behind its own PgBouncer, through Testcontainers | Its own container | Its own container |
| `pnpm test:e2e` | `mela_e2e`, dropped and recreated by `scripts/e2e.sh`, pooled by `pgbouncer-e2e` on port 6545 | Database 1 on the shared container, flushed each run | `mela-e2e-*` buckets |
| `pnpm test:e2e:dev` | The development database | The development Redis | The development buckets |
| `pnpm dev` | `mela` | Database 0 | `mela-*` buckets |

The browser suite's settings live in `.env.e2e`, which `scripts/e2e.sh` exports over `.env`. Node's
env-file loading never overwrites a variable that is already set, so an exported value wins; a task
run through Turborepo also needs that variable named in `turbo.json`, because Turborepo filters a
task's environment to what it declares.

Two things follow from a database that starts empty every run. A test may change seeded data as
freely as it likes, and nothing has to be cleaned up afterwards. But a test may not depend on
anything a person set up by hand: the seed is the whole of the world it starts in, which is how a
published Moonlight Jazz Night came to be seeded rather than published by an owner.

`pnpm test:e2e:dev` is the exception, for quick iteration against a running `pnpm dev`. It writes to
the owner's data, and `pnpm db:reset` is how they get it back.

**Worktrees** (decision 462). Several sessions can build at once, each in its own git worktree, and
they all share the one set of Docker containers. `pnpm worktree:setup` makes a new worktree ready:
it installs, copies the main checkout's `.env` and points both database addresses at a database of
the worktree's own, `mela_wt_<worktree>`, so a migration made there never reaches `mela`.
Integration tests and coverage run in every worktree at once, on random ports. `pnpm test:e2e`
takes a lock in the shared git directory, so a second worktree's run waits for the first instead
of dropping its database; `pnpm dev` and `pnpm db:reset` stay in the main checkout.

### Local data

`pnpm db:seed` is the shared fixture, one file per area in `apps/api/src/seed/`. It is safe to
repeat, and every step checks before it writes, so a second run never overwrites a choice made on
screen. It refuses any database that is not local, because it writes a known password directly.

It keeps one example of each state a screen has to work in, so none of them has to be made by hand:

| | |
|---|---|
| Riverside Events | The owner's main organisation: five seeded accounts, VAT, a stand-in Stripe account |
| Riverside Festival 2027 | Full. Six categories, releases, add-ons, options, 1,240 sold, guests, promo codes, gates, reports |
| Moonlight Jazz Night | Partial. Published, four tickets, 40 places sold, five guests |
| Community Picnic | Empty. A draft with no categories, pools or tickets, and no refund policy |
| Lantern Rooms | The owner's second organisation, with no events at all |
| Harbour Sound Co., Midnight Collective | Two other organisers, one suspended, for the platform console |
| Saptarangi Events | A Sydney organiser with six orders in AUD, so the console has a second currency (decision 431) |

Keep it that way. A new feature adds realistic data to the full event, and leaves the partial and
empty ones alone: they are the only place those screens can be seen with little or nothing in them.

### Must-have tests

Write these before or with the feature.

1. **Oversell:** 100 parallel buyers for 1 ticket yields exactly 1 sale, across pools. `pnpm load:oversell` and `holds.test.ts`. **Seats are blocked on reserved seating**, which is doc 12's Phase 6, so stop rediscovering it.
2. **Webhook replay:** each event delivered twice and out of order. `test/webhook-ordering.test.ts`.
3. **Crash safety:** stop between payment and order creation, then recover through reconciliation.
4. **Instalments:** a mocked clock runs a whole plan, including failures, retries and default. **Blocked on payment plans**, which are doc 12's Phase 5.
5. **Pricing properties:** parts always sum to totals, and nothing goes negative.
6. **Tenant isolation:** auto-generated from the route list.
7. **Authorization:** a test fails if any route has no policy, and every route's grant is one a role actually holds.
8. **Double scan:** concurrent scans admit only once.
9. **Refund consistency:** money, tickets and inventory stay aligned.

Use a fake clock for all time-based logic. Never use real sleeps in tests.

## Definition of done

- [ ] Acceptance criteria met
- [ ] Tests added at the right layer
- [ ] Types, lint and boundaries pass
- [ ] Every state handled: empty, loading, error
- [ ] Checked on a real phone, if user-facing
- [ ] Accessible by keyboard
- [ ] Authorization and tenant scope verified
- [ ] Logs and metrics added for new critical paths
- [ ] `docs/STATUS.md` and any other affected docs updated
- [ ] Owner has tested it and inspected the code
- [ ] After the release gate: pushed to `main` and passing on staging

## Performance budgets

Enforced in CI by two things, because no one tool does both well:

| What | How | Where |
|---|---|---|
| Bytes | `pnpm measure:js <url> --max <kb>` | `scripts/measure-page-js.mjs` |
| Timings and scores | Lighthouse CI 0.15.1 on a simulated mid-range phone | `lighthouserc.cjs` |

**How a budget is measured is part of the budget**, and the method this page used to name is gone:
Next.js 16 prints no byte column in its route table, so there is no "first-load JavaScript Next.js
reports for the route" to read. Lighthouse's `resource-summary:script:size` was tried as the
replacement and is **not stable enough to gate on**: it counts whatever the page fetched during
the run, and Next.js prefetches the routes whose links are on screen, so one unchanged build of
the event page measured 344.8 KB over 18 scripts and then 432.0 KB over 27. `measure-page-js.mjs`
counts the page's own first load — the scripts the document references plus the chunks it
preloads, gzipped — and gives the same answer every time. A link's prefetch is the next page's
weight, not this one's.

`@lhci/cli` is pinned at **0.15.1, not the 0.16.0** this page used to name: 0.16.0 pulls
`proxy-agent` 6.5.0 while `@puppeteer/browsers` wants `>=8.0.1`, and `strictPeerDependencies`
fails that install rather than warning (doc 14, decision 326).

| Budget | Limit | Measured, 11 November 2026 |
|---|---|---|
| Storefront shared JS, first load | 300 KB gzip | **251.9 KB** on `/terms` (13 November, with the share cards; 0.4 KB of it is the runtime `next/og` brings, decision 587) |
| Event page's own JS | 25 KB gzip | **21.1 KB** |
| Home page's own JS | 12 KB gzip | 6.7 KB |
| `/find-tickets`'s own JS | 120 KB gzip | **112.2 KB**: React Aria's form parts, Zod and the schemas |

| Checkout JS, excluding Stripe | 25 KB gzip own | Not measured: its URL needs a live checkout |
| LCP on mid-range mobile | 2.0s | **3.87s to 4.72s** on the event page — see below |
| API query count per request | Investigated above 10 | |

**The shared baseline was carrying what no page asked for** (11 November 2026). `/terms` had grown
to 318.4 KB: `@mela/ui`'s barrel re-exports `SystemStatus`, which imports `@mela/i18n`, and neither
package said it had no side effects, so every storefront page shipped `@mela/i18n` whole, twice,
with the Bikram Sambat calendar (decision 439) and the ICU parser only its tests use, and React
Aria's form parts besides. `"sideEffects": false` in both packages let the bundler drop what is
unused, and `/terms` fell to **250.3 KB**, the event page's total from 305.7 to 271.4 KB and Home's
from 296.8 to 257.0 KB. The finding below that 300 KB could only be reached by changing the stack
was wrong: it was measuring this leak. The per-page budgets are measured against that baseline, so
what it no longer carries now counts as a page's own: `/find-tickets`'s figure rose although its
total is 362.5 KB, 28.7 KB above 7 November's, which is next-intl's client runtime for a storefront
in two languages (decision 440) and the larger lookup schema. Its budget was rebased to match.

**Nepali's font is fetched only where Nepali is drawn.** Noto Sans Devanagari (120 KB) arrived
with decision 440 and was preloaded on every page, and the header's "नेपाली" link would have
fetched it anyway: find-tickets' LCP went from passing to 5.2s in CI. The font is no longer
preloaded, and the link draws its one word in the system's own Devanagari face, so an English
page fetches two fonts, not three, and a `/ne` page fetches all three as it needs them.

**find-tickets' LCP is its script, not its content.** Unthrottled, it paints its paragraph at first
paint (94ms); Lighthouse's simulation then waits for every script requested before that paint, so
its LCP equals its TTI and moves only with the page's JavaScript. Next-intl's client runtime, the
price of a storefront in two languages, took it from under 4.0s to 4.4s in CI; the gate is 4.6s,
so a further rise still fails. The same pass stopped the header's and footer's links prefetching
as a page loads (17 requests, now on hover, focus or touch), kept server-only messages out of
every page's HTML (find-tickets' fell from 21 to 15.5 KB gzipped), and moved the ticket-lookup
schemas out of `checkout.ts`, so a page asking for a code no longer builds checkout's. **The
lever left is next-intl's `precompile`**, which drops the message parser from every page; it is
experimental in next-intl 4, so it waits for a stable release.

**The event page's LCP misses its budget, and the cause is request contention rather than
JavaScript weight.** Measured 6 November 2026 from a production build under the mobile settings in
`lighthouserc.cjs`: the stored trace, `.lighthouseci/lhr-1794003343958.json`, records **3.87s**, and
the three-run assertion recorded **4.72s**. The element is the cover image, and the trace's phase
breakdown is what matters:

| Phase | Timing |
|---|---|
| TTFB | 465ms |
| Load delay | 1,191ms |
| **Load time** | **1,988ms** |
| Render delay | 225ms |

The image itself transfers **5.2 KB**. So almost two seconds of the LCP is a 5 KB image *in flight*,
on one origin against **27 script requests (432 KB)**, **112 KB of woff2 in two files** and 53 KB of
CSS — 40 requests and 637 KB in all, with the image already at `priority: High` in the observed
waterfall. **The levers are request count, font bytes and when the image is discovered**, not the
shared framework's kilobytes: that framework is in the baseline below, already parsed, and shrinking
it would not move a queue of 40 requests. An earlier reading of this that blamed the cover image
queueing "behind 311 KB of script" is not supported by the trace.

**One page's JavaScript is two numbers, and the old budget confused them.** Thirteen of the event
page's seventeen chunks are files every other page loads too, so its 311.2 KB total says almost
nothing about the page: a route rendering one `<main>` and importing nothing measured **301.4 KB**,
and removing the header, the footer and `ThemeProvider` from the shared layout made `/terms`
**bigger**, at 300.3 KB, because fewer shared chunks means less deduplication. `--shared-with`
separates the two, and the per-page budgets above are on the part a page can actually change.

So the single 200 KB "event page" budget was **100 KB below an empty Next.js 16 page** and could
never have been met. The remedy once recorded for it — "the event page not using HeroUI" — was
wrong, because the event page's own contribution is 18.1 KB and HeroUI is in the shared baseline. **Getting under 300 KB means changing the stack** — the App Router (decision 003) or
React Aria everywhere (decision 041) — and is nothing a page or a bundler setting reaches.

`/find-tickets` is the heaviest page in the storefront, at 45.6 KB of its own, and 35.7 KB of
that is **Zod's whole runtime**, shipped so one email field and one six-character code are checked
against the shared schema. Rule 8 in doc 00 is why it is there, and `zod/mini` is the lever that
would keep the rule and lose most of the bytes. That is a change to how every schema in
`packages/contracts` is written, so it is not a budget decision.

The CI gates sit a little above those measurements, not at the budgets, so they catch a
regression rather than failing on every commit. The honest finding of the pass that tried to close
the gap is that **it is not closable by configuration**:

- `optimizePackageImports` for `@heroui/react` and `@gravity-ui/icons` made the event page
  **8 KB bigger**, not smaller.
- `sideEffects: false` on `ui`, `i18n`, `pricing` and `api-client` made it **12 KB bigger**: it
  split the page from 18 chunks into 24, and the per-chunk overhead cost more than the shaking
  saved. Both were reverted, with the measurements kept so nobody tries them again.
- Splitting `OptionField` out of the ticket picker with `next/dynamic` saved **7.5 KB**, and is
  right anyway: it is the only thing on the page that needs HeroUI's `Select`, `ListBox`,
  `Checkbox` and `TextField`, and most baskets never show a question.

What is left is React, Next.js and the component library, and **all of it is in the shared
baseline rather than on the event page**: React DOM is 71.9 KB gzip, Next's App Router runtime
44.8 KB, and a 73 KB chunk of React Aria and `Intl` formatting. The budget was rewritten around
that measurement (decision 338), which is also why none of the three configuration levers could
have worked: none of them touches a shared chunk.

The hero field is the one deliberate exception to the spirit of these, and it is not an exception
to them: three.js is 129.8 KB gzip in a chunk of its own, and it reaches neither of the two pages
above. It **is** downloaded on the storefront home page, where the hero is on screen at load —
nothing preloads or blocks on it, and doc 20 has the method.

## Dependencies

Each new dependency must justify itself. Check maintenance, size, licence, security and whether it fits the tested version set. Follow the version policy in doc 05: no overrides, forced installs or pre-release versions.

Update dependencies deliberately, as their own task. A major upgrade happens only when the whole set supports it.

## Documentation

| What | Where |
|---|---|
| Product, plans, research, architecture | `docs/` |
| Decisions | `docs/14-decision-log.md` |
| Domain language | Glossary in doc 00 |
| Operational procedures | `docs/runbooks/` |
| Live build state | `docs/STATUS.md` |
| Repo basics | `README.md` for setup, and `CLAUDE.md` for AI session instructions |
| API | Generated OpenAPI |
| Components | Storybook, which **does not exist**. Either build it in Phase 8 or drop this line (doc 18's open questions) |

`docs/` is the single source of truth for people and AI. Never keep plans or design docs anywhere else. Check it before starting work, and update it in the same commits as the code it describes.
