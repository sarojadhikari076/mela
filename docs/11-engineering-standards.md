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
- A repository is data access. A use case owns the transaction and passes it in, and the audit entry, the outbox event and the live signal that go with a change belong to the use case, not to the repository. `checkout-completion.service.ts` is the model, and `domain-stays-pure` plus the module boundary rules are what keep the layers apart.
- A nullable value in a contract is written `orNull(z.string())`, not `z.string().nullable()`: see doc 08's conventions and decision 297. `nullable-spelling.spec.ts` checks every exported schema.
- Errors are typed domain errors, mapped to problem responses in one place.
- No hard-coded business values: no event names, currencies or fee rates in code.
- Logs never include card data, tokens or personal data.
- Dates through a single helper, using event timezone for display.
- Money through a `Money` type from `packages/pricing`.

## Git

- One branch only: `main`. No feature branches and no pull requests.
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

| Layer | Tool | Scope |
|---|---|---|
| Static | TypeScript, ESLint, dependency-cruiser | Types and module boundaries |
| Unit | Vitest, fast-check | Pricing, state machines, schedule calculation |
| Integration | Vitest, Testcontainers | Real Postgres and Redis: repositories, use cases, transactions |
| API | Supertest | Auth, validation, tenancy, error shapes |
| Contract | OpenAPI diff, which **does not exist**. CI fails a push whose API changed without `pnpm openapi` being rerun, which catches a forgotten regeneration but not a breaking change in the document itself. `nullable-spelling.spec.ts` covers the one conversion gap that has bitten us (doc 14, decision 297) | No accidental breaking changes |
| End-to-end | Playwright | Critical journeys, locally until the release gate and then on staging. Tests live in `apps/dashboard/e2e` and `apps/door/e2e`, and `pnpm test:e2e` runs both against production builds it starts itself, 3 files at a time (`pnpm test:e2e:dev` runs them one at a time against `pnpm dev`). Every page load waits until React has hydrated and streamed sections have arrived, through `data-hydrated` on `<html>`, so no test types into a page that can't respond yet. The door app's tests give the camera a canvas showing real QR codes, and use the browser's offline switch. Every new dashboard screen gets one. They run as the seeded admin, remove the events they create, and fail on any uncaught page error |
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
| `pnpm test:e2e` | `ticketpulse_e2e`, dropped and recreated by `scripts/e2e.sh`, pooled by `pgbouncer-e2e` on port 6545 | Database 1 on the shared container, flushed each run | `ticketpulse-e2e-*` buckets |
| `pnpm test:e2e:dev` | The development database | The development Redis | The development buckets |
| `pnpm dev` | `ticketpulse` | Database 0 | `ticketpulse-*` buckets |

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

### Local data

`pnpm db:seed` is the shared fixture, one file per area in `apps/api/src/seed/`. It is safe to
repeat, and every step checks before it writes, so a second run never overwrites a choice made on
screen. It refuses any database that is not local, because it writes a known password directly.

It keeps one example of each state a screen has to work in, so none of them has to be made by hand:

| | |
|---|---|
| Riverside Events | The owner's main organisation: six role accounts, VAT, a stand-in Stripe account |
| Riverside Festival 2027 | Full. Six categories, releases, add-ons, options, 1,240 sold, guests, promo codes, gates, reports |
| Moonlight Jazz Night | Partial. Published, four tickets, 40 places sold, five guests |
| Community Picnic | Empty. A draft with no categories, pools or tickets, and no refund policy |
| Lantern Rooms | The owner's second organisation, with no events at all |
| Harbour Sound Co., Midnight Collective | Two other organisers, one suspended, for the platform console |

Keep it that way. A new feature adds realistic data to the full event, and leaves the partial and
empty ones alone: they are the only place those screens can be seen with little or nothing in them.

### Must-have tests

Write these before or with the feature.

1. **Oversell:** 100 parallel buyers for 1 ticket yields exactly 1 sale. Repeat across pools and seats.
2. **Webhook replay:** each event delivered twice and out of order.
3. **Crash safety:** stop between payment and order creation, then recover through reconciliation.
4. **Instalments:** a mocked clock runs a whole plan, including failures, retries and default.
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

To be enforced in CI with Lighthouse CI 0.16.0, which does not exist yet: doc 18's Phase 1 adds it, landing at today's 308 KB as a non-regression gate and tightening to the budget below as the event page comes down.

**How a budget is measured is part of the budget**, and the method this page named is no longer available: Next.js 16's route table prints no byte column, so there is no "first-load JavaScript Next.js reports for the route" to read. Until Lighthouse CI lands, a figure must come from Lighthouse's own report on a production build, or from one `@next/bundle-analyzer` run, and the measurement must be stated beside the number. A change claiming an improvement without one is not measured.

| Budget | Limit |
|---|---|
| Event page JS, first load | 200 KB gzip |
| Checkout JS, excluding Stripe | 200 KB gzip |

The hero field is the one deliberate exception to the spirit of these, and it is not an exception to them: three.js is 129.8 KB gzip in a chunk of its own, measured from a production build on 6 November 2026, loaded only once a storefront hero is on screen, and it reaches neither of the two pages above. Doc 20 has the method.
| LCP on mid-range mobile | 2.0s |
| API query count per request | Investigated above 10 |

Last measured on 5 November 2026 on production builds on the laptop with Lighthouse's mobile settings: a 412 by 823 phone, four times slower CPU, 150ms latency and 1.6Mbps. Riverside Festival 2027's event page loads 308 KB of JavaScript, gzipped: React DOM 71, Next.js 44, HeroUI and React Aria about 115, and the rest is the page. LCP is 1.68s, from the cover, and CLS is 0.02.

The event page's budget was 150 KB until 5 November 2026, when the owner raised it to 200 KB. React and Next.js alone are about 115 KB, so 150 KB meant the most visible page in the product could not use HeroUI at all, which contradicts decision 041. The budget is now a number this stack can meet, and doc 18's Phase 6 lists the work to reach it: 108 KB to find, starting from one bundle-analyzer run, because 78 KB of today's total is unattributed.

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
| Components | Storybook, which **does not exist**. Either build it in Phase 8 or drop this line (doc 18's open question 5) |

`docs/` is the single source of truth for people and AI. Never keep plans or design docs anywhere else. Check it before starting work, and update it in the same commits as the code it describes.
