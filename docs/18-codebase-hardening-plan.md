# 18. Codebase Hardening Plan

The plan for the pre-launch quality pass the owner asked for on 5 November 2026: make the codebase one a senior engineer would respect on inspection, and add the guardrails that keep it that way.

It comes from a ten-part audit of every line of `apps/` and `packages/`, held in full outside the repository. The findings are summarised here; this doc is the one that survives.

**Read this with:** doc 11 for the standards it enforces, doc 14 for the decisions it implements, doc 16 for the risks it closes, and `STATUS.md` for where the work has reached.

## What the audit found

The owner judged the code by browsing it and listed ten complaints. Measured over the 844 hand-written source files, they split three ways.

| # | Complaint | Verdict | Evidence |
|---|---|---|---|
| 1 | Large files mixing components, types and logic | **Right** | 17 API files and 5 dashboard files over 300 lines; `seed.ts` is 1,871 |
| 2 | Poor folder and file architecture | **Right, and smaller than it looks** | 46 cross-feature imports in the dashboard, 29 of them into `components/data`; `lib/` is 29 flat files mixing four kinds. Promoting four folders and moving three files takes it to 2 |
| 3 | Popular libraries not used | **Partly right** | CASL and TanStack Query are now adopted (decisions below). Biome, dinero.js, tRPC, `@nestjs/schedule` and `sonner` are rejected with reasons |
| 4 | Inline types in function arguments | **Right, and worse than stated** | 419 inline parameter object types. Not one named prop type exists in 128 dashboard components |
| 5 | Vanilla HTML where a component exists | **Mostly wrong** | Zero native `button`, `input`, `select`, `textarea`, `a`, `label`, `table` or `img` in any app. HeroUI 3 ships no list, description-list or timeline component, so `dl` and `ul` are correct. The real gap is 38 paragraphs and 4 headings bypassing wrappers the same code uses 77 and 24 times elsewhere |
| 6 | Very basic UI/UX | **Wrong as a verdict, right as a pointer** | Shell, skeletons and copy are above template quality. But 38 of 50 dashboard page directories have no `loading.tsx`, the app has 2 `error.tsx` for 50 pages and 1 Suspense boundary, and none of bulk actions, inline editing, saved views or undo exists, all four promised by doc 04 |
| 7 | Over-tested some things, under-tested others | **Right, on the wrong axis** | The imbalance is between layers. `domain/` has 2,730 spec lines for 2,400 code lines; `application/` (10,090 lines) and `infrastructure/` (7,836) have none. 373 of their 489 public methods are never named in a test. There are no component tests for 30,753 lines of frontend |
| 8 | `.js` in API imports | **Wrong** | `nodenext` plus `tsc`, which never rewrites specifiers, means naming the emitted file is the only form that both type-checks and runs. All 1,218 are correct and stay |
| 9 | Missing flows in implemented features | **Right** | Entry windows are editable and never enforced; the VAT rate is stored and never applied to an order; an organisation can never be renamed; the dashboard advertises a public organiser page that does not exist; there are no legal pages |
| 10 | Stale comments, dead code, duplicates | **Splits** | Dead code: almost none, one unused icon. Stale comments: none, and all 38 decision numbers cited in code resolve. Stale **docs**: severe, doc 08 lists 27 endpoints that do not exist. Duplicates: real, 205 clones, 131 of them integration-test setup |

### The honest summary

Most prose rules in doc 11 are already obeyed. Measured at zero: `as any`, `as unknown as` outside tests, `console.*`, `process.env` outside the API's config, hard-coded `'GBP'` or `'Europe/London'` in the API, import cycles, deep package imports, `@ts-ignore`, TODO markers. There are 2 `eslint-disable` comments and 1 `any` in 844 files.

So the problem is not that the rules are broken. It is that **nothing checks them**, and the parts of the architecture that no tool watches have quietly decayed. That is what this plan fixes.

## What must not be broken

The audit named these as the work's strongest parts. Any slice that would weaken one needs a decision in doc 14 first.

- The oversell guard: `pool_not_oversold` plus the conditional `UPDATE`, with pools locked in id order. Decision 004 holds exactly as written.
- `TenantPrismaService` fails closed on an unknown model, an unknown operation and a missing tenant, and the forged-`organizationId`-on-create case is tested.
- 107 `DomainError` subclasses behind one RFC 9457 filter, with zero raw Nest exceptions thrown from services.
- Nine idempotency invariants enforced by unique and partial-unique indexes rather than by code.
- All 40 raw SQL sites parameterised, with the single `Prisma.raw` narrowed to `ASC`/`DESC`.
- The audit log is append-only by trigger, written in the action's own transaction.
- `apps/api/test/authorization.test.ts` already walks the live route list and asserts every controller method declares a policy, and derives tenant-isolation tests from the OpenAPI paths. Doc 11's must-have tests 6 and 7 are done.
- Test assertions are on behaviour, not implementation: they re-read the database, count outbox rows, parse responses through the real Zod contracts and assert PII absence by stringifying payloads. Zero `any` in any test file.
- Storefront caching, metadata and SEO are complete and correct against doc 05 and decision 118.
- The door app's crypto: a non-extractable AES-GCM key and Ed25519 verification with public keys only.

## Decisions the owner made for this plan

Recorded here now and due in doc 14 when the slices land.

| Decision | Choice | Note |
|---|---|---|
| Sequencing | Guardrails first, then the deep restructure in small slices | The 165 browser tests and 806 integration tests are the safety net |
| Dashboard data fetching | Hybrid TanStack Query | Server components keep first paint; query hooks serve drawers, live tables and optimistic mutations |
| Authorization | Adopt CASL | Chosen over a typed permission map. The honest gain is one source of truth, not conditions: see the risk below |
| Event page JS budget | Raised from 150 KB to 200 KB gzipped, and enforced | Doc 11's budget table and its measurement method both need editing |

The sequencing decision held. Phases 0, 1 (bar two guardrails), 2 and 3 are done, and Phase 4's
groundwork, drawers and polling with it. Nothing in them needed a decision in doc 14 reversed, and
the three things they did need — `write` over `manage`, no `@casl/react`, and the query options
behind their own entry point — are decisions 294 to 298.

**Recorded risk on CASL.** No rule in force today uses conditions: authorization is role-set membership plus a tenant scope. The event-id scope cannot move into CASL, because it needs a per-request database read, it would pull the Mongo matcher back into the bundle, and it still would not scope the raw sales queries from decision 282. So the scope stays in `TenantContext`, and `AllowWhileSuspended` and the 2FA assertion stay as their own branches in the guard. The payoff is deleting `apps/dashboard/src/lib/roles.ts`, folding 14 of the 19 role constants into one table, and giving the UI and the API one source. `nest-casl` cannot be used at all: its peers require `@nestjs/graphql` and `@nestjs/apollo`, and `strictPeerDependencies` is on.

## Phase 0: defects

**Done on 5 November 2026**, all ten, and waiting for the owner's test. `pnpm check`, `pnpm test:integration` and `pnpm build` pass; the browser suite did not run, because the API process was down (see `STATUS.md`). Two regression tests came with the work: a lost-reply test in `storefront.spec.ts` and an event-page live-update test in `live.spec.ts`, neither yet executed.

Each was small, isolated and on a path the owner is about to exercise.

| # | Defect | Where | Severity |
|---|---|---|---|
| 0.1 | A lost reply to `POST /checkouts` discards the idempotency key, so a retry takes a second hold on the same capacity | `apps/web/src/components/event/ticket-picker.tsx` | **Critical**, inventory |
| 0.2 | A free order's success is discarded for a follow-up read; if that read fails the buyer owns tickets and is shown the details form, then told they have not been charged | `apps/web/src/components/checkout/checkout-flow.tsx` | **High**, buyer trust |
| 0.3 | Live updates are dead on every dashboard event page: the route matcher expects a 36-character id, and event URLs became slugs | `apps/dashboard/src/lib/live-routes.ts` | **High**, silent regression |
| 0.4 | One migration calls `uuidv7()` at 8 sites, a PostgreSQL 18 built-in, while a sibling backfill uses `gen_random_uuid()` | `packages/db/prisma/migrations/20261102200000_order_timeline` | **Critical** at first deploy |
| 0.5 | The hold timer treats the browser clock as authoritative and locks a buyer out of a live hold | `apps/web/src/components/checkout` | High |
| 0.6 | Three buyer pages tell the buyer their link is broken when the API is unreachable, and the error boundary asserts "You haven't been charged" when that can be false | `apps/web` | High |
| 0.7 | 5 of 11 forms that send `If-Match` have no 409 handling, so three "someone changed it" messages promised in `STATUS.md` do not exist | dashboard drawers and forms | Medium |
| 0.8 | `Problem`, the shared error surface for ten `attempt` sites, has no `role="alert"` | `apps/web/src/components/problem.tsx` | Medium, accessibility |
| 0.9 | Six `api-client` wrappers use `data ?? null`, so a 500 or a 403 silently becomes "no sales" | `packages/api-client/src/index.ts` | Medium |
| 0.10 | The dashboard advertises `ticketpulse.co.uk/o/<slug>` in two places; no such route exists | settings page, create-organisation form | Medium, user-facing |

0.1, 0.2, 0.5 and 0.6 are all symptoms of one cause: the checkout is not a state machine. It has nine state variables and a seven-branch early-return ladder, with the authoritative `checkout.status` shadowed by three local booleans. Phase 5 replaces it; Phase 0 fixes the defects where they are.

## Phase 1: guardrails

The enforcement layer, before any structural move.

### Slice 1, done on 5 November 2026

In `packages/config`, so every workspace inherits them. Nine rules and six TypeScript flags, all as errors:

`switch-exhaustiveness-check` (which protects doc 06's state machines), `consistent-type-imports`, `consistent-type-definitions`, `method-signature-style`, `prefer-readonly`, `require-array-sort-compare`, `max-depth`, `no-console`, and `no-restricted-syntax` banning `as any` and `as unknown as` in shipped code.

TypeScript: `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters`, `allowUnreachableCode: false`, `noUncheckedSideEffectImports`, and `erasableSyntaxOnly` in the base config, off in `tsconfig/nest.json` where Nest's 507 parameter properties need it. All six measured zero errors across all 20 projects.

What the new rules actually found, against a report that predicted zero:

| Finding | Where | Outcome |
|---|---|---|
| 9 interface declarations | `pricing` 7, `emails` 1, `door` 1 | Converted to type aliases |
| 9 numeric `.sort()` calls with no comparator | `apps/api/test` | Given an explicit comparator. Each sorted status codes or money amounts as strings, which happened to be safe for comparing multisets but stated the wrong intent |
| 1 `as unknown as` in shipped code | `session-throttler.guard.ts` | Kept, with its reason written above it: `@nestjs/throttler` types the parameter as `Record<string, unknown>` while passing an Express request, and no narrowing bridges the two |
| 1 interface needing declaration merging | `test/support/global-setup.ts` | Disabled with its reason: augmenting another package's types needs an interface |
| 6 `console` calls | 2 error boundaries, 3 CLI entry points, 1 demo script | Allowed by scope, not by weakening the rule: an error boundary runs in a browser with no pino and is where Sentry goes at the release gate, and a command-line program printing its result is the job |

Also in this slice: `lint-staged.config.mjs` replaces the inline config and runs `eslint --max-warnings 0` **per workspace**, grouping staged files by the workspace that owns them, because each has its own flat config bound to its own `tsconfig` and there is no root config to fall back on. Warnings stay allowed repository-wide, so the ratcheted rules in slice 3 can carry a falling count instead of needing a flag day, while nothing you touch may add one.

The hook earned its keep immediately by refusing this slice's own commit: `packages/config`, the package that defines every other workspace's rules, had no `eslint.config.js` and no `lint` script, so it had never been linted at all. It now has both, and the grouping skips any workspace that still cannot lint itself rather than failing the commit.

And `apps/api/build.sh` replaces `rm -rf dist && tsc`: the new output is compiled beside the old one and moved into place in a single rename, so a build can no longer leave `dist` missing under a running `node --watch`. That failure cost a browser-test run on 5 November 2026.

### Slice 1b, done on 5 November 2026

`scripts/check-migrations.sh`, wired into `pnpm check` and CI, fails when a migration uses SQL newer than PostgreSQL 17, which is the floor until Neon's version is settled. It is the guardrail for Phase 0's fourth defect: the integration suite replays every migration, but against `postgres:18.6`, so a backfill calling an 18-only function passed every run and would have stopped a first deploy on 17. The check is text, so it catches a difference in vocabulary and not one in behaviour; replaying the chain against the floor version is what would prove the rest, once the floor is known.

### Slice 1c, done on 5 November 2026

Five ESLint plugins and commitlint, all in the catalog, installed with no peer conflict under `strictPeerDependencies`. `eslint-plugin-unicorn` is pinned at 65.0.1, because 70 and above need ESLint 10.4 and decision 034 holds ESLint at 9.

- **`import-x/extensions`** is the written answer to the `.js` question, and it enforces both directions: `always` in the base preset, because `apps/api` and every package compile with `tsc` under `nodenext`, which never rewrites a specifier; `never` in the Next preset, because those three apps are bundled. Measured first, and the convention turned out to be exactly consistent already: 1,218 extensioned imports in the API and 260 across the packages, 326 bare ones in the three apps, and the single counter-example was a line inside a doc comment in Prisma's generated code.
- **`import-x/no-duplicates`**, zero violations.
- **`unicorn/filename-case`** at kebab-case, which all 844 files already are, ignoring Next.js route shapes: `[eventSlug]` is the name the param arrives under in code, `(app)` groups routes without appearing in a URL, and `@crumbs` is a parallel route slot. Without those exemptions it demanded `[event-slug]`, which would rename the param to something unusable.
- **`unicorn/prefer-node-protocol`**, zero violations.
- **`eslint-plugin-react-hooks` 7.1.1 and `eslint-plugin-jsx-a11y`** in a new `eslint/react` preset for `packages/ui` and `packages/emails`. Both hold React components and had no React or accessibility linting whatsoever, so a bad hook dependency or an unlabelled control in the one place every app reuses was checked nowhere. The three Next apps already get both through `eslint-config-next`, so they are untouched. Note for anyone wiring this again: the plugin's `configs['recommended-latest']` is the eslintrc shape, whose `plugins` is an array that flat config refuses; the flat one is under `configs.flat`.
- **`eslint-plugin-playwright`** on `e2e/**`, which found the most interesting things in this slice. A real `page.waitForTimeout(3000)`, against doc 11's "never use real sleeps": it stays, because the claim is that no email exists and there is no event that signals the absence of one, which is the one case the rule cannot cover. Two forced clicks on HeroUI switches and radios, where React Aria's hidden input defeats Playwright's actionability check. Two conditionals, one narrowing Playwright's optional fixtures and one in a Mailpit polling helper. Each now carries its reason. `expect-expect` needed the repo's three assertion helpers named, and is off for setup and teardown files, which have nothing to assert.
- **commitlint** in a `commit-msg` hook. All 99 commits pass. `body-max-line-length` is off, because a body sometimes quotes a rule name or a path that will not wrap, and `subject-case` is off, because it cannot tell prose in Sentence case from a subject opening with a proper noun; one existing commit starting "HeroUI components in place of…" tripped it while being correctly written.

The whole repository now lints with zero errors and zero warnings across 21 tasks.

`@vitest/eslint-plugin` is deliberately not added: its peers are `vitest` and `@typescript-eslint/eslint-plugin`, which would pull test tooling and a bundled sub-package into `packages/config` to lint test files that the Playwright plugin and the base rules already cover.

### Slice 2, done on 5 November 2026: the boundary configs

dependency-cruiser now guards all four apps and the package graph, and **every rule is an error at zero violations**. It was already a dependency of `apps/api` and already ran through `turbo run boundaries`, so this added one devDependency per app, one config each, and one root config.

**The dashboard.** The report measured 46 cross-area imports against a target structure. Treating `components/{data,live,charts,shell}` as the cross-area layer, which is what they already are, took that to 11 without moving anything. Four files then explained all 11, and moving them took it to zero:

| Moved | From | To | Why |
|---|---|---|---|
| `event-artwork.tsx` | `components/events/` | `components/` | 33 lines of presentation, used by two routes, the shell's event picker and the events browser |
| `form-dialog.tsx` | `components/tickets/` | `components/` | A generic dialog shell with no area knowledge, used by tickets, team and events |
| `confirm-dialog.tsx` | `components/team/` | `components/` | Generic, used by promotions, platform, guests, door and team |
| `order-labels.ts` | `components/orders/` | `lib/` | Label maps and one formatter, no JSX, joining the five `*-labels.ts` files already there |

One cross-area import is left and is correct: the guest list opens the order drawer, because doc 05 says a guest is an order. It is an exception in the config with that reason, not a warning.

**The storefront.** Two components sat inside the event area while the checkout used them too: `event-image.tsx` and `option-field.tsx` moved up to `components/`. Zero after that. Its extra rule is the valuable one: non-negotiable 2 says the server calculates every price, so `components/checkout` and `components/event` may not import `packages/pricing` at all. The marketing area still may, because its calculator and figures are illustrations, and that is exactly where all four of its pricing imports are.

**The door app.** Clean from the start. Its two rules guard what matters at a gate: only `lib/vault.ts` may open the local database, so there is one encrypted way in and out, and the scan and verify rules may not import the API client, so what a scan decides never depends on having signal.

**The package graph.** The root config encodes doc 05's direction: `contracts`, `pricing` and `db` are leaves, `ui` and `emails` reach no server, no app imports another app, and no frontend imports `apps/api`. Zero violations.

Two things worth knowing for anyone editing these. A workspace import is reported by its bare specifier, `@ticketpulse/pricing`, not by a path, because pnpm links it and `doNotFollow` stops the cruise at the link. An earlier version of the root config matched only paths, so it passed while not one rule had ever fired; the matcher now covers all three spellings and was proven by making a rule fire on a real edge. And cruising whole workspaces needed an 8 GB heap, while scoping to `apps/*/src packages/*/src` covers the same graph in 744 modules with no special heap.

### Slice 3, done on 6 November 2026: the four guardrails, and three defects

The tests-as-guardrails and the native-JSX restriction, and **each of the first three found a
real defect while being written**, which is the argument for writing them rather than trusting
the prose.

| Guardrail | Where | What it found |
|---|---|---|
| Module table ownership | `apps/api/src/module-tables.spec.ts` | `refunds` and `ticketing` wrote `order.status`, `order.refunded_minor` and `order.version`, so orders did not own its own state machine. Fixed, not allow-listed |
| Route response contracts | `apps/api/test/route-contracts.test.ts` | Six operations shipped with **no success response at all** |
| The seed runs | `apps/api/test/seed.test.ts` | Nothing. It reproduces the bug that broke `pnpm test:e2e` for two sessions, and `tsc` still accepts that bug |
| Dashboard page states | `apps/dashboard/src/page-states.spec.ts` | 18 pages with no loading state, and a console with no error boundary |
| Native JSX typography | `packages/config/eslint/jsx-typography.js` | 201 native tags setting body copy at a different line height from the 105 wrappers beside them |

Ownership is **declared, not derived**: the Prisma schema is filed by subject, so `IssuedTicket`
and `TicketLookup` live in `orders.prisma` and belong to `ticketing`. Writes and reads are judged
separately, because a foreign write is a state machine taken away while a foreign read is a join
— a refund run asking which orders it still owes is honest, and moving that query into `orders`
would put `refund.run_id` in a module that must never hear of refunds (decision 322).

The route guardrail turned up the more interesting defect. `@nestjs/swagger` infers a success
response from `@HttpCode`, but **only while no method-level `@ApiResponse`-family decorator has
written to that metadata first** — so documenting a route's failures silently removes its
success. Of 25 routes with an explicit `@HttpCode` and no success decorator, the 6 that also
carried `@ApiParam` or `@ApiProblems` shipped with none. The document got worse the more
carefully the errors were documented (decision 323).

### Ratcheted, with a baseline

**The ratchet itself was rebuilt** (decision 327). `--max-warnings 0` on staged files, from slice
1, conflates adding a warning with editing a file that already had some: taking one unused
`export` out of a 382-line service demanded the service be split before the commit could land,
which is how a check gets bypassed rather than obeyed. `scripts/lint-ratchet.mjs` holds per-file
counts in `.eslint-ratchet.json` instead — a count may fall and may not rise, and an unrecorded
fall fails too, so slack cannot accumulate. Today's baseline is **272 across 148 files**.

| Rule | Violations today | Note |
|---|---|---|
| Inline parameter object types | 419, measured again at 422 | **Done** in Phase 2, slice 2, and now an error |
| Native semantic JSX (`p`, headings, `dl`, `ul`) | 372 | Allow-list the justified cases; the target is the 43 typography ones |
| `jsx-no-leaked-render` | 304, measured again at 326 | **Rejected** on 7 November 2026. See below |
| `import-x/order` | 110 | **Done** in Phase 2, slice 2, and now an error |
| `max-lines-per-function` | 108 | |
| `max-lines` at 300 | 43 files | |
| `complexity` | 41 | |
| `naming-convention` | 35, and **zero** once the vocabulary that is not ours is left alone | **Done** on 7 November 2026, as an error rather than a ratchet |
| `max-params` | 52 | Exclude Nest constructors, which are 50 of them |

### Rejected, with reasons

**`jsx-no-leaked-render`** (326 violations, no bug class that is not already caught). The bug is
`{count && <Thing/>}` rendering a literal `0` above an empty table, which this product hits
constantly — and the relaxed `strict-boolean-expressions` already on the ratchet catches exactly
that. Proved with a three-line component: on `{count && …}` and `{items.length && …}` both rules
fire, and on the safe `{name && …}` only `jsx-no-leaked-render` does. So all 326 of its extra
warnings are the case that cannot leak anything, because React renders `''` as nothing. It is also
auto-fixable, and the fix rewrites every one of them to `{name ? <X/> : null}` — wordier at 326
call sites for no change in behaviour. `eslint-plugin-react` was added for this one rule and
removed again with it.

`explicit-module-boundary-types` (506 violations, no bug class), strict `strict-boolean-expressions` (447), `noPropertyAccessFromIndexSignature` (134, route params only). The **relaxed** boolean form is 40 violations and keeps the one real bug class, truthiness on nullable numbers, which matters for zero quantities and zero prices: adopt that instead.

Biome is rejected: its type-aware rule set is a subset of `strictTypeChecked`, which is what produces this repo's zero-`any` result, and its Tailwind sorting is still nursery.

### Boundaries

`dependency-cruiser` runs only in `apps/api`, with four rules. Add configs for the three Next apps and `packages/`: `no-server-in-client`, `no-browser-in-server`, `no-cross-feature`, `shared-is-leaf`, `lib-has-no-react`.

Close the two rules nothing checks:

- **Boundary rule 2**, a module's repositories touch only its own tables, has decayed to 7 foreign tables across 24 call sites in 5 modules. The refunds module now writes `order.status`, `order.refunded_minor` and `order_item.refunded_quantity`, so orders no longer owns its own state machine. Enforce with a test over a per-module `MODULE_TABLES` map, seeded with today's 24 sites as an explicit shrinking allow-list.
- **Route response coverage**: 125 of 162 API routes carry `@ZodResponse`. Allow-list the 37 gaps and shrink to zero.
- **Page states**: 38 of 50 dashboard page directories have no `loading.tsx`. Same pattern.

### Hooks and CI

The pre-commit hook already runs lint, types, boundaries, affected tests and gitleaks. Two gaps: add `eslint --max-warnings 0` to lint-staged, which is the flag that makes every ratchet real, and add commitlint, which doc 11 requires and nothing enforces, though all 96 commits already comply.

CI gains sharded e2e, knip, jscpd and a budget job. For the budget use **Lighthouse CI 0.16.0**, which doc 11 already names and which covers LCP in the same run; Next 16 writes no `app-build-manifest.json` to parse, so a byte-summing gate is not available. Land it at 308 KB as a non-regression gate and tighten to 200 KB when the page gets there.

### Version constraints

`eslint-plugin-unicorn` must be pinned at 65.0.1, because 70 and above need ESLint 10.4 and would fail the install. Add `eslint-plugin-import-x` 4.17.1, since `eslint-plugin-import` reaches only the Next apps. `packages/ui` currently gets no `react-hooks` or `jsx-a11y` linting at all, a real hole in the shared component package. Any path alias must use `paths` with no `baseUrl`, which TypeScript 6 deprecates.

Adopt alongside: knip 6.44.1, `prettier-plugin-tailwindcss` 0.8.1, `@commitlint/cli` 21.2.4, `eslint-plugin-perfectionist` 5.13.0. Already present through `eslint-config-next` 16.4.3 and needing nothing: `eslint-plugin-react-hooks` 7.1.1 and `jsx-a11y`.

## Phase 2: structure

With the rules in place, the moves they describe.

### Slice 1, done on 5 November 2026: the dashboard's folders

`components/{charts,data,live,shell}` and the 22 single-file components that sat loose beside the
areas are now one `src/shared/` layer, with the form fields under `shared/forms/`. Ten of those
loose files turned out to belong to a single area, so they moved into it, which added `audit`,
`settings` and `organizations` as areas and put the user menu in the shell. `components/` now holds
nothing but areas, so the boundary config no longer has to name two shapes of shared code: six
rules became five, and all of them are errors at zero.

`lib/` splits by what a module needs to run, as the plan asked: `server/` for the reads that use
`next/headers`, `browser/` for code that touches `window`, `labels/` for the label and copy maps,
and pure helpers at the top. Two files were mixtures and split: `invitation-link.ts` became
`lib/auth-params.ts` plus `lib/browser/fragment-token.ts`, and `event-route.ts` moved into
`server/` when a new rule caught it reading the session. Two rules are new and both passed at once:
a pure helper may not import `server/` or `browser/`, and those two may not import each other.

Doc 05 now carries the four-layer table, so the next session does not have to read the config to
learn the shape.

### Slice 2, done on 5 November 2026: named shapes

All 422 inline parameter object types are gone, measured with the TypeScript parser rather than a
grep: a component's shape is `<Name>Props` and anything else's is `<Name>Args`, declared above the
function it belongs to and above its doc comment. 400 were mechanical. The 22 that were not each
needed a decision: four generic components take their type parameter with them
(`DataGridProps<Row>`), and the rest were local helpers, a structural description of a foreign
client, or a callback's profile shape, which are now named where they are declared.

A `no-restricted-syntax` selector holds the line, including inside function types, where five of
the 22 were. It is **not** relaxed for tests: a test helper's argument shape is named like any
other, and naming them is what showed that several were shared.

Naming the shapes made four duplicates visible, and all four are now one declaration:

| Was | Now |
|---|---|
| Next's error-boundary contract, written out in 3 `error.tsx` and 2 `global-error.tsx` | `ErrorBoundaryProps` and `GlobalErrorProps` in `packages/ui` |
| `Record<string, string \| string[] \| undefined>` in 17 route files | `ListQuery`, exported from the `lib/list-params.ts` that already parsed it |
| `{ params: Promise<{ eventSlug: string }> }` in 13 event routes | `EventRouteProps` and `EventListRouteProps`, beside `requireEvent` |
| A form's values declared twice in one dialog, once for `useForm` and once for its submit handler | One `RoleFormValues` |

`import-x/order` came with this slice rather than waiting as a ratchet, because the folder move
rewrote about 500 relative paths and left them in the order the old ones happened to fall in. It
is entirely auto-fixable: Node's modules, then everything from `node_modules` including our own
packages, then parent and then sibling imports, each block sorted and blank-line separated. It
found one real mess a human had been reading past: a `type IssueRow` declaration sitting inside
`issues-manager.tsx`'s import block.

### Slice 3, done on 5 November 2026: `#core/*`, and one less dependency

`@nestjs-cls/transactional` and its Prisma adapter are gone from `database.module.ts`, from
`apps/api/package.json` and from the catalog. Nothing shipped used them. `nestjs-cls` itself stays,
because `TenantContext` and `AuditLog` read its request store.

`apps/api/test/transactions.test.ts` was the one caller, and it proved PgBouncer's behaviour
through the plugin rather than through the style the API actually writes. It is rewritten with
`prisma.$transaction` and a client passed by hand, so its five assertions — two services
committing as one unit, a rollback, one backend connection per transaction, 200 parallel queries,
and 25 writers serialised by an advisory lock — now prove the thing in production. Doc 05's version
table called this the unit of work; it now says what the code does and why.

`#core/*` replaces 493 deep relative imports across 216 files, including the integration tests'
`../src/core/…`. It is a Node subpath import, not a bundler alias, and it needs four places to
agree, which is worth writing down:

| Reader | How it resolves `#core/foo.js` |
|---|---|
| Node, at runtime | `package.json` `imports`, whose `default` is `./dist/core/foo.js` |
| TypeScript | `paths` in `tsconfig.json`, `./src/core/foo.ts`, with no `baseUrl` |
| Vitest | `resolve.conditions: ['source', …]`, which picks the `source` branch of the same `imports` entry |
| dependency-cruiser | the same `source` condition, in `conditionNames` |

The cruiser is the one that matters and the one that nearly went wrong: with the default conditions
it followed `imports` to `./dist`, found nothing, and reported 439 `#core/…` edges as unresolved
while still passing. A rule can only judge a dependency it can see, so the graph was checked for
unresolved local specifiers after the change, and there are none. `#modules/*` is still deliberately
not aliased, so `module-public-surface` keeps working on paths.

### Slice 4, done on 5 November 2026: the DTO ceremony

`createZodDto` calls go from 208 to 185, and the generated OpenAPI from 157 schemas to 134, with
the same 134 paths and the same 585 responses. Nothing about the API changed: the duplicates were
in how it described itself.

- **One `ProblemDto`**, in `core/http/problem-responses.ts`, replaces 24 wrappers of
  `problemSchema` under 24 names. A reader of the OpenAPI file had 24 identical error schemas to
  tell apart; now there is one.
- **`@ApiProblems('unauthorized', 'forbidden', …)`** replaces 133 `@Api…Response({ type:
  XProblemDto.Output })` decorators. It takes the failures a controller or route can answer with,
  in HTTP order, and it covers 428 as `preconditionRequired`, which `@nestjs/swagger` has no named
  decorator for and which eight controllers had written out as a raw `@ApiResponse`.
  `platform.controllers.ts` had hand-rolled its own class decorator calling three of them with
  `target as never`; it is now `applyDecorators` with `ApiProblems`.
- **One `EventDto`**, owned by `events/api/event.dto.ts` and exported from that module's index,
  replaces three wrappers of `eventSchema` in two modules. `catalog` takes it through the index, so
  `module-public-surface` still holds.

`ZodResponse` stays everywhere, as the plan says: it is the only thing that fails compilation when
a handler's return type drifts from the schema it claims. The 24 controllers are 166 lines shorter.

### Slice 5, done on 5 November 2026: one home for the duplicates

Three of the four the audit named are now one declaration each.

- **`Problem`** in `packages/ui` replaces `apps/web`'s `problem.tsx` and the dashboard's
  `form-error.tsx`, which were the same component under two names, down to the `role="alert"` and
  the comment explaining it. The dashboard's 41 call sites now read `<Problem message={problem} />`,
  which several of them already called their variable, and the name ties to the RFC 9457 problem
  the API answers with.
- **`inCurrency`** in `packages/pricing` replaces six hand-written `money` closures in the API,
  which doc 11 already forbade: "money through a `Money` type from `packages/pricing`". `Money` is
  now a type parameter over its currency, so `inCurrency('GBP')` keeps the literal the API's
  `moneySchema` asks for rather than widening it to `string`. Two of the six took a `bigint`
  straight from a SQL `SUM` and called `Number()` on it with no check; `money` refuses anything
  that lost precision on the way, so a total too large to be a number now throws instead of being
  quietly wrong. Three new tests cover it.
- **`authFailureMessage`, `runAuthCallFor` and `runAuthCallWith`** in `packages/contracts`, beside
  the auth schemas, replace the copies in the dashboard and the door app, which had already
  drifted. The message maps stay in each app, because the wording is deliberately different: one
  is read at a desk, the other at a gate where the usual trouble is signal.

**The palette is not a duplicate, and the audit was wrong about it.** Measured: the hex in
`packages/emails/src/components/theme.ts` and in `apps/web/src/lib/stripe-appearance.ts` share six
values — the accent, its foreground, the danger red, and the ink, muted and inverse-ink greys — and
then diverge, with 8 values only in the emails palette and 5 only in Stripe's. They are not
transcriptions of named HeroUI tokens either: the emails palette has its own names and deliberately
darkens muted text to pass AA on white, and Stripe's has a field-and-edge pair with no token behind
it. `packages/ui/theme.css` is a generated vendor block, not a hand-kept source to derive from.

So the only real duplication is six brand constants, and a single home for them needs a new leaf
package, because the boundary rules rightly stop `packages/emails` importing `packages/ui` (it
would put HeroUI in the API's image through the email templates). That is a decision for the brand
work the owner still has open, not for this phase. Doc 16 carries it.

`FormSection` is a near-miss worth naming: the dashboard's and the storefront's share a name and a
prop shape but render differently, `section` with an `aria-label` against `fieldset` with a
`legend`. The storefront's markup is the correct one for a group of fields, so folding them means
changing how the dashboard's drawers look, which is the owner's call rather than a refactor's.

### Slice 6, done on 5 November 2026: `seed.ts`

1,881 lines become a 112-line entry point and 15 files under `apps/api/src/seed/`, one per area, in
the order `seed()` runs them. The entry point stays at `src/seed.ts`, so `dist/seed.js` is still
what `pnpm db:seed`, the image and the docs name. The biggest file left is `event-data.ts` at 394
lines, which is the seeded events themselves: data, not logic. Each module exports only what the
others use — 26 names went back to being private once the split made it visible which were which.
Proven by running `pnpm db:seed` against the local database.

The split also settled two "cause not found" entries in `STATUS.md`, and both are now written where
the code is:

- **Riverside reads 1,239 sold against a seeded 1,240.** `seedOrders` writes orders straight to the
  tables to add up to `pool.sold` from `event-data.ts`, rather than buying them through checkout. An
  order cancelled by hand afterwards decrements the pool, while `seedOrders` sees orders already
  there and leaves them alone. Seeding through the real services is Phase 5 work and needs the
  Stripe test account in open question 4.
- **Two seeded tickets show as on sale rather than paused.** `seedEvent` returns early for an event
  that already has its first category, so `seedCatalog` never runs again and a status changed on
  screen stays changed. That early return is deliberate — a second seed must not overwrite an
  organiser's own choices — so the behaviour stays and the reason is now a doc comment.

Both of these are drift between a seed that may not overwrite and a database nobody ever resets.
`pnpm db:reset` is now the answer to both (decision 291), and the browser suite no longer writes to
that database at all (decision 289), so the drift has one source left: the owner's own hands.

### Slice 7, done on 5 November 2026: two more of the named splits

`orders.service.ts`, 486 lines, split where it was already two subjects: a new `SalesService` holds
what Home, an event's overview and Finance read, and `OrdersService` keeps what is about particular
orders and the people on them. Both are under 300.

`checkouts.service.ts`, 509 lines, split three ways with the flow untouched. The 78-line buyer's
view is `toCheckoutView` in `domain/`, pure and typed structurally like `priceOf`, so it can be
checked with no database or renderer. `CheckoutAccess` holds the one answer to "may this request
touch this checkout, and is it still open?", and owns the signed token that is the whole of a
buyer's authority. `CheckoutPayments` takes the payment step, including the free-order path and the
`assertChargeable` guard the hardening pass added. Phase 5 is still expected to replace the flow
itself with a state machine; this moved only what was never part of it.

### Slice 8, done on 6 November 2026: the last two API splits, and the drawers

`guests.service.ts` (571) became four files, with `GuestWriter` holding the 92 lines that adding
one guest and importing a thousand both need, and `toGuestView` in `domain/`.
`platform-read.repository.ts` (551) became four, split by subject: the shared SQL and money helper,
the overview's figures, who sells and what they have on sale, and how support finds a person. Each
platform controller now injects only the repository it reads. Checked line by line against the
original: splitting the user select is where a regression could hide, and one did for a moment —
the membership count behind "organisations" on a person's page — which is why that check is worth
doing rather than trusting the diff.

The five dashboard drawers became fifteen files, none over 300 lines. Each was a shell plus parts
that only ever appear inside it: the issue drawer's conversation and triage, the order drawer's
body, the two form drawers' schemas and their shared field groups, and the ticket drawer's three
groups of decisions — price and places, sale rules, and the collapsed advanced section. The order
drawer keeps its shell at the same path, so the one cross-area exception in the dashboard's
boundary config still points at the right file.

### Slice 9, done on 6 November 2026: orchestration out of four modules

Item 5, for the four modules where the move is clean, with `checkout-completion.service.ts` as the
model: the application service owns the `$transaction`, the repository takes it, and the audit
entry is written inside it, which doc 09 requires and doc 18 lists among the things that must not
be broken.

| Module | What moved |
|---|---|
| `events` | Four writes to `application/event-transitions.service.ts` (slice 7) |
| `checkin` | Three gate writes to `GatesService`; the repository is data access only |
| `organizations` | `EventStaffRepository`'s two writes to `StaffService`, which also took `assignedByName` out of the repository: it is a column on the row, so it is passed in like the rest of the data |
| `catalog` | `EventCopyRepository` was a use case wearing a repository's name — it drives five other modules' services inside one transaction — so it is now `application/event-copier.service.ts` and `EventCopier` |

**Nine files still hold orchestration, and the reason is the same in each: the audit or outbox write
sits inside a conditional `UPDATE` that enforces a business invariant.** Moving it means moving
that transaction boundary up, and the audit payload is built from the Prisma row read inside it,
so the repository has to hand back domain-shaped before-and-after values first. Measured:

| File | Writes | Why it resists |
|---|---|---|
| `inventory/holds.repository.ts` | outbox 1, live 3 | The outbox write is inside the oversell guard's conditional `UPDATE`, which decision 004 fixes exactly as written |
| `orders/orders.repository.ts` | outbox 1, live 2 | `order.paid` is written in the same transaction as the order, which is what stops a paid order with no ticket email |
| `ticketing/tickets.repository.ts` | live 2 | Issuing and voiding tickets, in the order write path |
| `checkout/checkouts.repository.ts` | outbox 1 | Inside the checkout's own transaction |
| `issues/issues.repository.ts` | outbox 1 | Inside the reference-retry loop |
| `promotions/promo-codes.repository.ts` | audit 5 | The audit entry's before and after come from `termsOf(row)`, and `used: 0` is in the same statement as the update |
| `organizations/invitations.repository.ts` | audit 4, outbox 2 | Same shape |
| `organizations/organizations.repository.ts` | audit 3, outbox 2 | Same shape |
| `payments/payment-accounts.repository.ts` | audit 3, notice 1 | Same shape, plus a team notice |

Three more files name the outbox and are correct where they are, because writing an event *is*
what they do: `identity/account-outbox.ts`, `identity/password-outbox.ts` and
`organizations/team-notices.ts`, along with `payments/webhook-events.repository.ts`, whose job is
store-and-forward.

The nine want one slice per module, with the money and inventory ones last, as the plan's sequence
says — and they want the owner to have tested this batch first, because they touch the paths a sale
goes through.

### Slice 10, done on 6 November 2026: the nine files, and Phase 2 is finished

Item 5 for the last nine, one slice per module, with money and inventory last as the sequence
asks. In each the use case took the transaction and the repository became data access, returning
a row count or the ids it wrote so the caller decides what that means.

| Module | What moved |
|---|---|
| `issues` | Both services own the transaction and the reference-retry loop; the repository no longer takes a callback. The two topics move to `domain/issue-topics.ts` |
| `promotions` | Five audit entries to `PromoCodesService`, `changesTerms` to `domain/promo-rules.ts`, and `asPromoWriteError` exported, because the caller that owns the transaction is the one that catches |
| `organizations` | Nine transactions across the two repositories. `writeInvitationSent` joins `writeTeamNotice`, and `team-notices.ts` gains `writeMemberRoleChanged` and `writeMemberRemoved` beside the schemas that already described them |
| `payments` | `application/payout-account-writer.service.ts`, used by Settings and by the hourly reconciliation |
| `checkout` | `markRefunded` returns whether this call was the first; `CheckoutCompletion` writes the outbox event |
| `ticketing` | Issuing and voiding become `application/ticket-issuer.service.ts`, and the row arithmetic `domain/order-tickets.ts`, with a structural type instead of a Prisma payload |
| `orders` | `create` no longer chooses between GUEST_ADDED and ORDER_PLACED by reading `kind` off the row it just wrote: each caller writes its own entry and the `order.paid` event. The three "this email went" writes become `application/order-timeline.service.ts` |
| `inventory` | `HoldsService` owns `place`, `release` and the sweep. Every guard is unchanged and still in the same statement as its write, decision 004 included, and `hold.expired` becomes `HOLD_EXPIRED_TOPIC` |

**Phase 2 is complete.** The only files left under `infrastructure/` that name the outbox are the
four whose job is publishing an event — `identity/account-outbox.ts`, `identity/password-outbox.ts`,
`organizations/team-notices.ts` and the new `organizations/invitation-outbox.ts` — plus
`payments/webhook-events.repository.ts`, which is store-and-forward. No repository writes an audit
entry or publishes a live signal any more.

Found on the way: `outbox.test.ts` had a latent order-dependence of the kind Phase 5 names. One
case published a single batch and expected its own row to be in it, while 46 other files write to
the same table; the case above it already drained in a loop. Now both do.

## Phase 3: CASL

**Done on 6 November 2026**, in two commits rather than four: the dual check is the spec, which
survives, so the role constants went in the same change as the routes that used them.

`@casl/ability` 7.1.1. `packages/contracts/src/ability.ts` holds three actions, sixteen subjects
and a `GRANTS` table keyed by role, so adding a role to `ORGANIZATION_ROLES` without deciding what
it may do is a compile error. `Ability`, not `createMongoAbility`: no rule carries conditions, so
the Mongo matcher is never needed, and a check of the built bundles confirms neither it nor CASL
itself reaches any client — every role check is in a server component.

Two things the plan did not foresee.

- **The action is `write`, not `manage`.** CASL's `manage` is a wildcard that matches every other
  action, so an event manager allowed to change an order would silently also have been allowed to
  refund one. The spec caught it on its first run, before any route moved.
- **`@casl/react` is not adopted.** Every role check in the dashboard is in a server component and
  reaches the client as a `canEdit` prop, so `AbilityProvider` and `<Can>` would have no consumer.
  Revisit it if a client component ever has to decide from a role rather than a prop.

`RequireRole(...)` is now `RequireAbility(action, subject)` on all 118 routes, and the guard asks
`abilityFor(role).can(...)`. Deny by default is untouched. The fifteen role constants are gone and
`apps/dashboard/src/lib/roles.ts` with them; the reasons they carried are comments in the table.
`LIVE_TOPIC_ROLES` became `LIVE_TOPIC_ABILITY`, so hearing a topic takes being able to read the
thing that changed. The twelve routes that listed no roles each name what they read, so "any
member" is a grant every role holds rather than the absence of a check.

`authorization.test.ts` gained the coverage test: every tenant route's grant is a published action
and subject, and at least one role holds it.

## Phase 4: TanStack Query

**The groundwork and four screens are done on 6 November 2026.** TanStack Query 5.106.1, the Hey
API `@tanstack/react-query` plugin for query options only, and a `QueryProvider` around the app.

The generated key is `[{ _id, baseUrl, path, query }]` and carries no hierarchy, as the plan said,
so `LIVE_TOPIC_OPERATIONS` in `packages/api-client` stands in for one and its spec checks every
name in it against `openapi.json`. `LiveProvider` now drops the stale cached reads and then reads
the server components again, on the one three-second beat it already had. `useLiveSignal` is
deleted.

Moved: the order drawer, the issue drawer, the refund-run panel and the ticket details drawer.
Each loaded itself with an effect, an `attempt` and a counter it bumped to reload. The order
drawer's reads now stop while a form is open, which is what its `view === 'details'` check used
to do; the issue drawer's candidate list waits for the report it matches against; the refund
panel's hand-rolled poll is `refetchInterval`, still 15 seconds while the stream is up and 3 when
it isn't.

Two things worth recording.

- **The query options live behind `@ticketpulse/api-client/query`.** Re-exporting them from `.`
  put `@tanstack/react-query` in reach of the storefront's import graph and added 84 KB to its
  chunks — on the app that has the byte budget. With the split the storefront builds to 1,944 KB,
  441 KB gzipped, exactly what it was before this phase.
- **A defect in the published contract, found because `setQueryData` refused the issue detail.**
  `z.string().nullable()` was published as `type: 'array'`. Zod collapses a nullable value with no
  other constraint into `type: ['string', 'null']`, which is JSON Schema 2020-12, and nestjs-zod
  5.5.0's OpenAPI 3.0 downgrade translates only the `anyOf` spelling, so the array form reached
  `@nestjs/swagger` untouched. Twenty-eight fields were wrong in the document and in every
  generated client, among them a checkout's `clientSecret`, `orderToken` and `promoCode`. `orNull`
  in contracts is the spelling that survives, and `nullable-spelling.spec.ts` walks every exported
  schema so another one can't appear.

### What Phase 4 deliberately left alone

`attempt` is down from 55 sites to 49 and `router.refresh()` from 51 to 50, well short of the
plan's "about 35" and "roughly 20". That estimate counted every site; what remains is narrower,
because the rest are not reads:

- The four other client components that fetch in an effect are mutations in all but name: the
  payouts card's one-shot refresh after returning from Stripe, the refund form's debounced quote,
  the event form's and the guest import's uploads. A query would gain them nothing.
- `invitation-panel.tsx` reads a preview keyed by a fragment token, on the public invitation page,
  which sits outside the app layout and so has no provider. Moving it means deciding where the
  provider belongs first.
- The 50 `router.refresh()` calls are server-component reads, which decision 296 keeps. They
  become fewer only where a page's table itself moves into the cache — and **the one table that
  moved did not reduce them**, because the rest of that page is still server-rendered, so the
  refresh stays and what changed is that the rows no longer wait for it. That was sized correctly
  below and is the honest figure: the numbers in this phase's estimate were never reachable by
  moving reads, because most of the sites are not reads.

**Done on 7 November 2026: the event's Orders list, and nothing else.** The recommendation below
was taken, and the crux it describes turned out to have a third way out that costs nothing.

`prefetchQuery` with a `HydrationBoundary` would have been wrong here, and not just heavy. That
pattern fetches *inside* the query client on the server, and this page has already fetched —
through `getApiClient()`, which forwards the reader's cookie and whose `API_URL` is an internal
address in a real deployment. The generated key carries `baseUrl`, so a prefetch through that
client keys the rows where the browser never looks: the cache is seeded under one name, read under
another, and nothing says so. `initialData` on the client's own `useQuery` sidesteps the question
entirely — the page passes the rows it already has as a prop, there is one fetch and one key, and
the key is the browser's. See decision 339.

**The browser suite then caught what reading could not.** Moving the table means the rows are
formatted in the browser on every read after the first, and `formatDateTime` asks `Intl` for the
zone's short name — which comes from whichever ICU the runtime was built with. Node's says `GMT`
for `Europe/London` in winter and Chromium's says `GMT+0`. One hydration mismatch per row, on the
screen this change exists to improve. `OrderRow`'s comment had said "formatted on the server,
because browsers name timezones differently" and it was right. `@ticketpulse/i18n` normalises the
zero offset now, and the same six assertions are made in Node and in Chromium so a future ICU
upgrade fails a test rather than a page (decision 340).

**The `router.refresh()` count did not move, exactly as sized below**: the rest of the page is
still server-rendered, so the refresh stays and what changed is that the rows no longer wait for
it.

Open question 9 asks *which* tables, and it
is the one question in this plan that genuinely needed them rather than a sensible default. What
a session needs to know, and what was decided:

Every one of these pages is a server component that does five things before it renders a row:
resolves the organisation and the event, which is where tenancy and the role check happen; reads
the list parameters; fetches the page; answers the forbidden and empty cases; and formats each
date in the **event's** timezone rather than the reader's. Moving the table into the cache moves
the last three into the browser and gives up streaming the first paint of that section.

What it buys is narrower than the `router.refresh()` ratchet suggests. The rest of each page is
still server-rendered, so the refresh stays; what changes is that the rows update from the cache
instead of waiting for it. That is worth real money on a table somebody is watching while tickets
sell, and worth nothing on one they open twice a week.

**The recommendation, if the owner wants one in a word: the event's Orders list, and nothing
else.** It is the only table anybody watches live, `LIVE_TOPIC_OPERATIONS` already maps the
`orders` topic to `ordersControllerList`, and the work is one page and one component. The
Audience, Audit log, Finance and platform console tables should stay server components: nobody
watches them, and they would lose their first paint for nothing.

**The crux, which is why this was not simply done.** Losing the first paint is avoidable — the
usual answer is `prefetchQuery` on the server with a `HydrationBoundary`, so the table arrives
rendered and the cache takes over. **This codebase has neither**: Phase 4 landed query *options*
and a provider, and every read so far has been a drawer or a poll that starts empty, where there
is nothing to hydrate. So moving a table is not one page and one component after all; it is
introducing server-side hydration as a pattern, on the screen an organiser watches while tickets
sell, and that is a decision for doc 14 rather than a refactor. The two ways out —
accept the lost first paint, or build the hydration — are a real choice, and it is the owner's.

## Phase 5: tests

Target about 1,560 tests, with integration deliberately held flat near 800, because with real Postgres and a transactional outbox that is where this product's risk lives.

**Items 1, 2 and 3 are done, and part of 4.** On 6 and 7 November 2026:

- **The order-dependence is fixed.** Three files drove a global sweep with a mocked clock on a
  database shared with 48 others, and each now gets one of its own, cloned from a migrated
  template in about a fifth of a second. Scoping the sweeps was rejected: a parameter only tests
  pass makes the test prove something production never does, and the value of those tests is that
  the sweep really is global. The suite is **870 tests in 47 seconds**, faster than 846 in 52.
- **Must-have 2 is written.** `test/webhook-ordering.test.ts` covers the half that was missing:
  the same event twice, two events for one payment processed newest-first, a payment arriving
  after the buyer already finished, a refund event for a refund this side has not written yet, a
  bad signature, and an event for an unknown account.
- **The two blocked must-haves are marked as such in doc 11**, with what they wait on, so future
  sessions stop rediscovering it: seats on Phase 6's seating, instalments on Phase 5's plans.
- **`checkin`'s agreement with the door is tested.** `packages/contracts/src/scan-order.spec.ts`
  reads both ladders and asserts they ask in the same order, which is where the difficulty is: a
  void ticket at the wrong gate must read `VOID`, and a ticket outside its window must be refused
  before it is admitted. The two ends differ in exactly one place and it is deliberate — the
  server admits atomically and learns "already" from the write returning nothing, which is how a
  race between two doors is settled; a phone has no race and looks first. `SCAN_ADMISSION_ORDER`
  names both, and the spec asserts that this is the only difference.

- **The shared factories have landed, in three files.** `test/support/payloads.ts` holds
  `eventPayload`, `ticketTypePayload` and `buyerPayload`, each typed as its contract schema's
  input type; `emails.ts` holds `fakeEmails()`, the recording stand-in for `EmailSender` that
  fourteen files were each casting into existence; `handlers.ts` holds `NO_REGISTRY` and
  `orderPaidHandler()`, the one hand-assembled handler two files had identically. **830 lines and
  29 of the 43 `as unknown` casts went with them** — more than the 900 and 21 the item estimated,
  counted together. Duplication across `apps/` and `packages/` fell from 2.68% to 1.70%, and
  `.jscpd.json` is gated at 1.9% now rather than 2.8%.
- **The payload rewrite was computed, not read.** Each file's overrides came from diffing its own
  literal against the factory's base, so it preserved behaviour by construction: 880 tests passed
  with no assertion edited. What a call site shows now is the test's subject — a free Community
  Pass, a ticket backed by a pool and nothing of its own — instead of 22 fields of `null`.
  `catalog.test.ts` keeps a loose `invalidTicket()` for its table of deliberately refused bodies,
  because those rows prove the server says no to what the compiler does.
- **Booting the worker instead was considered and rejected.** `app.get(OrderPaidHandler)` finds
  nothing because the email handlers live in the worker's modules, and starting those alongside 52
  other test files would start their queue consumers too — the interference `support/database.ts`
  describes. So the wiring is still by hand, in one place, and `worker-app.test.ts` is still what
  proves the worker's own module wires the same thing.

- **Item 4's named gaps were mostly a coverage artefact, and one was a real defect.** Taken one
  at a time: `spendAttempt`, `markRefunded`, `owedOnCancelledEvents`, `sensitiveAnswers` and all
  twelve destructive platform actions are repository queries or CASL decorators, and each is
  already tested where it can fail — `ticket-lookup.test.ts` even covers six parallel guesses
  against a limit of five. A unit test there would mock the only thing that can go wrong. What a
  coverage number cannot tell apart is a line nothing tests from a line tested through HTTP.
- **`exportSalesByEvent` was the real one**: `(minor / 100).toFixed(2)`, written out six times in
  four services, converting money to a float on the way to an accountant's spreadsheet. It is now
  `minorToDecimal` in the contracts, which divides the integer and pads the remainder, with a
  spec that includes the cases a float gets wrong.
- **Three new specs, each checked by breaking the code it tests**:
  `ticketing/domain/order-tickets.spec.ts` (25 tests) holds the **idempotency of issuing** — drop
  the already-issued filter and three tests fail — and that an add-on never becomes an admission;
  `checkout/domain/checkout-price.spec.ts` holds which lines a promo code reaches, which the
  pricing package is never told; `checkout/domain/checkout-view.spec.ts` holds that a lapsed hold
  reads as expired on the server's clock and that each line total lands against its own line.

- **Item 7 found that the suites were testing the build output, not the source.** Setting up the
  per-glob thresholds meant reading the numbers, and 26 files in `src/core/**` read 0% —
  `tenant-context.ts`, `clock.ts`, `policy.ts`, all of them exercised by every test in the suite.
  The cause is in doc 20 and it is not a coverage bug: `#core/*` resolved to `dist/`, because
  `resolve.conditions` is Vite's *client* environment and a `node` project reads
  `ssr.resolve.conditions`. A `resolve.alias` for that one specifier fixes it, and the suites now
  need no build: with `dist` moved aside they pass, where before they could not even load. The
  same 1281 tests measure **94.4% statements against 89.6%**.
- **The floors are in `apps/api/vitest.config.ts`, on the four areas item 7 names and nothing
  else**, each the integer floor of the measurement: money (`payments` 84/69, `refunds` 96/85,
  `orders` 98/90, `checkout` 96/85 statements/branches), inventory (99/88), auth
  (`core/authorization` **100 across the board**, `identity` 88/66), tenancy (94/85), plus 94/81
  for everything. `pnpm coverage` runs it and CI runs that in place of `test:integration`. Proved
  by raising the tenancy floor to 99 and watching three lines fail.
- **Item 6's premise does not hold, and the measurement is why.** `catalog/domain` is 95 of the
  API's 401 unit tests, not "142 ... a third", and it is the **best-covered** part of the
  codebase: 97.6% statements, 98.2% branches. Read through, each of those tests names a distinct
  rule — a boundary (low stock *at* a tenth of capacity, not above), a precedence (low stock
  before a closing window), a release chain one link at a time, a cycle that must not hang, health
  data kept off a printed ticket while still being charged for. There is nothing to delete that
  would not lose a rule, and deleting good tests to move a ratio is how a suite stops being worth
  running. The `emails.spec.tsx` half is 22 exact assertions, 15 of them subject lines — which are
  the specification of what lands in an inbox, not incidental copy — and item 6 made it
  conditional on a copy review that has not happened.

- **Item 5 is done, and `apps/web` has test tooling of its own.** Vitest 5 browser mode with
  `playwright()` from `@vitest/browser-playwright`, plus msw, in `apps/web/vitest.config.ts`. Two
  components to start, 22 tests in three seconds: `hold-timer.spec.tsx` for the countdown a buyer
  watches while deciding to pay, and `promo-field.spec.tsx` for every way a code can be refused.
  **Each spec was checked by breaking the code it covers** — drop the once-per-hold guard and
  three fail, warn only in colour and one fails, show a generic message instead of the server's
  and three fail, drop the checkout-token header and two fail.
- **The division with e2e is written down** (doc 11): a journey a buyer takes is e2e, a state a
  buyer can reach is a component test. A hold that runs out is fifteen real minutes in Playwright
  and a prop here; a promo code refused for the wrong event is a second seeded event there and an
  msw handler here.
- **Four things worth knowing before writing one of these from memory.** `render` from
  `vitest-browser-react` is **async**, and so is `rerender`. msw 3's strict setting is
  `onUnhandledFrame`, not `onUnhandledRequest` — the old name type-checks nowhere and silently
  does nothing. `shouldAdvanceTime` makes a timer test flake, because `expect.element` polls while
  the clock moves and a test that asks for `3:09` is shown `2:41`, so time moves only where a test
  moves it. And `msw init public` would have shipped a request interceptor to buyers in the
  storefront's build, so the worker lives in `test/public` and Vite's `publicDir` points there.

**Phase 5 is complete.**

### Phase 6's finding, corrected on 7 November 2026

Phase 6 concluded that "the gap is not closable by configuration" and that closing it meant the
event page not using HeroUI. The first half is right and the second half was aimed at the wrong
page. Setting doc 11's budgets properly meant measuring what each page actually owns:

| Page | Its own first-load JS |
|---|---|
| `/organisers` | 1.2 KB |
| `/pricing` | 3.5 KB |
| `/` | 6.6 KB |
| the event page | **18.1 KB** |
| `/find-tickets` | **45.6 KB** |

Against a **shared baseline of 293.2 KB** that every storefront page loads. Three measurements
settle it: thirteen of the event page's seventeen chunks are shared; a route rendering one
`<main>` and importing nothing is **301.4 KB**; and removing the header, the footer and
`ThemeProvider` from the shared layout made `/terms` **bigger**, at 300.3 KB. Deferring the theme
switcher with `next/dynamic` — the lever that worked for `OptionField` — moved nothing either.

So the 200 KB budget was 100 KB below an empty page of this stack, and no change to the event
page could ever have reached it. Decision 338 replaces it with the two numbers above, and
`scripts/measure-page-js.mjs --shared-with` is how they are measured. **The next real lever is
`/find-tickets`**, where 35.7 KB of its 45.6 is Zod's whole runtime, shipped so one email field is
checked against the shared schema; `zod/mini` keeps doc 00's rule 8 and loses most of the bytes,
and it is a change to every schema in `packages/contracts` rather than a budget decision.

1. **Fix the latent order-dependence first.** `HoldsRepository.expireDue` is a global unscoped sweep, correct for production, called in tests with a clock mocked 16 minutes forward while 43 other files run in parallel on one database. `RefundSettlement.sweep()` and `RefundRunsService.advance()` are likewise global. `refunds.test.ts`, 1,352 lines, reassigns its file-level fixtures mid-file and hides must-have test 8 inside itself.
2. **Shared factories.** 131 of 205 clones are integration-test setup, with 14 files sharing one identical 14-line block and the ticket-type payload repeated 20 times. `test/support` already exists. This deletes about 900 lines and 21 casts.
3. **The two missing must-haves**: an out-of-order *payment* webhook, and seats for the oversell test when seating exists. Mark seats and instalments as blocked on their features in doc 11, so future sessions stop rediscovering it.
4. **Unit-test the layers that have none**, starting with the named high-risk gaps: `exportSalesByEvent` (the Finance download), `sensitiveAnswers` (health-data gating), `owedOnCancelledEvents`, `markRefunded`, the 12 destructive platform actions, `spendAttempt` (the brute-force lockout), and `checkin`, which is 1,316 lines with no unit specs and no test that its server rules agree with `gate-rules.ts`.
5. **Component tests**: Vitest 5 browser mode with `playwright()` from `@vitest/browser-playwright`, plus msw. `apps/web` has no test tooling of its own today; its tests live in the dashboard's e2e folder.
6. **Trim the over-tested**: `catalog/domain` is 7 specs and 142 tests on badges and checklists, a third of the unit layer. The 17 exact copy assertions in `emails.spec.tsx` should not survive the copy review that `STATUS.md` still asks for.
7. Per-glob coverage thresholds on the money, inventory, auth and tenancy modules only.

## Phase 6: bundle

**Done on 6 November 2026, and the result is a negative one worth more than the bytes.**

**The measurement had to be rebuilt first.** Doc 11's stated method is gone — Next.js 16 prints
no byte column — and the obvious replacement does not hold still: Lighthouse's
`resource-summary:script:size` counts whatever the page fetched during the run, and Next.js
prefetches the routes whose links are on screen, so one unchanged build of the event page
measured 344.8 KB over 18 scripts and then 432.0 KB over 27. `scripts/measure-page-js.mjs` counts
the page's own first load instead and gives the same answer every time (decision 328).

Doc 18 estimated the three levers would reach 215 to 240 KB. Measured:

| Lever | Effect |
|---|---|
| `optimizePackageImports` for `@heroui/react` | **8 KB bigger** |
| `sideEffects: false` on `ui`, `i18n`, `pricing`, `api-client` | **12 KB bigger**: it split the page from 18 chunks into 24, and the per-chunk overhead cost more than the shaking saved |
| `next/dynamic` on `OptionField` | **7.5 KB saved**, and right anyway |

Both losing levers are reverted, with the measurements kept in doc 11 so nobody tries them again.
What is left is React DOM at 71.9 KB gzip, Next's App Router runtime at 44.8 KB and React Aria at
about 73 KB — **all of it in a baseline every storefront page shares**, which is why none of these
three levers could have worked and why "the event page not using HeroUI" was the wrong remedy.
The correction, and the budget that replaced the 200 KB one, are in the section at the end of this
doc and in decision 338; the event page's own weight is **18.1 KB**.

Two things the measuring turned up. The event page's **LCP is 4.72s against doc 11's 2.0s**, not
the 1.68s doc 11 recorded; the element is the cover image, behind 311 KB of script and 111 KB of
fonts on a 1.6Mbps simulation. And zod is **not** on the event page: an earlier reading of the
chunks said it was, and measuring with the contracts import removed changed nothing.

Doc 11 now states the measurement method, which it did not.

## Phase 7: launch gaps

From the product audit, the items that block an organiser or a buyer. The long "Known problems" list in `STATUS.md` already covers the rest.

1. **Done, both halves.** Four pages exist and are accepted at the point a buyer commits (decision 303). Both buyer rights are now self-service at `/my-data`, each behind a purpose-bound emailed code: `POST /v1/buyer-data` with a `purpose`, then `/export` or `/erasure`. The export covers orders, items with their attendee answers, order answers including sensitive ones, tickets, and reports with the reporter's own words but not an organiser's internal notes (decision 315). Erasure pseudonymises the person and keeps the money, reaching the addresses in `order_event.data`, `order_item.attendees` and `ticket` that made it the harder half, and scrubbing the person out of free text rather than blanking it (decision 319). The guardrail is `apps/api/test/erasure.test.ts`: it erases a buyer and then reads every row of the ten tables that held them, so a table added later and forgotten fails the suite. Two limits are recorded in doc 20 — an organiser's own account is kept, and staff notes on *other* people's reports are not reached.
2. **Done on 6 November 2026.** Open checkouts are counted per device and per address, three and ten (decision 308), and the bot check is Cloudflare Turnstile — **built, and off until it has keys** (decision 331). All three reasons this waited are answered by tying everything to the keys: without `TURNSTILE_SITE_KEY` the storefront loads no script and renders no widget, without `TURNSTILE_SECRET_KEY` the API asks for no token, and the content security policy allows `challenges.cloudflare.com` only when the site key is set, so a deployment with no bot check does not carry the allowance for one. Measured both ways. A verify call that cannot reach Cloudflare lets the buyer through, deliberately: the check makes hoarding expensive, it does not stand between a paying customer and a ticket when a third party is down.
3. **Already done, and now proven.** The audit missed it: a checkout stores the organisation's rate and `checkout-completion.service.ts` writes it, with `vatMinor`, onto the order and every item. What was missing was a test through the real path, since the only VAT assertions were on a hand-built fixture. `checkout-payment.test.ts` now proves both the capture and that a later rate change leaves a taken order alone.
4. **Done.** A ticket outside its entry window is refused, with a `OUTSIDE_WINDOW` outcome of its own (decision 320). The three things this item said it needed are all there: the new `SCAN_OUTCOMES` member, which the door app's `Record<ScanOutcome, …>` made a compile error until it was handled; the window reached through `catalog`'s `TicketTypesService` rather than by reading `ticket_type` from the `checkin` module; and the offline manifest, where the compromise this item expected turned out to be unnecessary — the windows are a handful of rows per event, so the manifest carries them all, in deltas too, and a phone with no signal refuses a day pass on the wrong day exactly as the server does. The rule is one pure function in contracts so the two cannot drift. A synced scan is judged on when the person arrived. No browser test covers the screen, which doc 20 records.
5. **Done.** The organiser page was already un-advertised by an earlier session; Settings showed the slug alone with a comment saying why. Renaming is now a `PATCH /v1/organizations/:orgId` behind `write Organization`, audited, with the slug deliberately untouched (decision 304).
6. **Done on 6 November 2026, behind `SUPPORT_EMAIL`** (decision 330). Each of the four actions writes a `platform.notice` in its own transaction, so an email can never claim something that did not happen, and restoring or reinstating writes nothing. **Nothing is sent without a support address**, and the skip is logged rather than silent — which was the right reason to wait, and the wrong reason to leave the code unwritten. An organisation's suspension and an event's takedown go to the owner and admins; disabling an account and resetting two-step verification go to that person alone.
7. **Done.** `event.is_listed` is the organiser's request and an event is listed only when it is both requested and approved (decision 307). The review queue asks for both, so staff never see a private event.
8. **Done.** Sentry is wired on the servers only, by decision 301: `apps/api/src/instrument.ts` in both entry points, `SentryModule.forRoot()` in both app modules, a 5xx reported from `ProblemDetailsFilter`, every processor on `ReportingWorkerHost`, and `sentry-server.ts` plus `instrumentation.ts` in all three Next apps. `apps/door` has the dependency now. No browser SDK anywhere, and no source map upload yet.
9. **Done.** `apps/door` has both, worded for someone holding a phone at a gate.
10. **Done, differently.** A published row is deleted after 7 days, in batches, by the daily retention job. Passing the email hash instead cannot work: the handler has to email that address and ask whether it has orders. Decision 300 has the reasoning.
11. **Done.** `order_answer`, `order_event`, `refund`, `refund_run` and `scan` now carry composite keys, and so do `issue`'s order and `scan`'s occurrence. The migration added the constraints against the seeded database with nothing to backfill, which is the proof every copy was correct. Decision 299.
12. **Done**, in the same migration.

## Doc corrections

The audit found the docs drifted further than the code. These are doc-only edits and make a safe first commit.

- **Doc 08** lists 27 `/v1` endpoints that do not exist, omits 4 that do, duplicates 3 lines, and lists a superseded lookup route 72 lines above its live replacement. It also documents `Idempotency-Key` as required when no route reads it; the property holds through `clientKey` and deterministic Stripe keys.
- **Doc 05** presents 23 modules when 17 exist, and leaves 5 of the 6 unbuilt ones unmarked although the same doc marks two correctly. Its repo layout puts the seed in `packages/db` when it is correctly in `apps/api`. Its claim that plain HTML appears only for layout and five commented exceptions is wrong: the four code exceptions check out, the 43 typography ones are not among them.
- **Doc 11** promises Storybook, Lighthouse CI, `docs/runbooks/` and an OpenAPI diff contract test; none exists, and the Lighthouse sentence contradicts itself two lines later. Its `Money` rule is not what the code does. Its budget table needs the new 200 KB figure and a measurement method.
- **Doc 06** documents four `OrderStatus` values and a `RESERVED` state that do not exist, and omits `EventDiscovery` entirely.
- **README** omits `apps/door` and still credits `apps/web` with the scanner, as does `apps/web/package.json`.
- Two `STATUS.md` claims are stale in the code's favour: the event page does have add-to-calendar, and the refund policy is shown before purchase.

## Rejected, with reasons

Keep these in mind so they are not reopened without new evidence.

| Candidate | Verdict | Reason |
|---|---|---|
| Biome 2 | Reject | Type-aware rules are a subset of `strictTypeChecked`; Tailwind sorting is nursery; no `eslint-config-next` equivalent |
| `nest-casl` | Impossible | Peers require `@nestjs/graphql` and `@nestjs/apollo` under `strictPeerDependencies` |
| `@casl/react` | Reject, for now | Every role check in the dashboard is in a server component and reaches the client as a prop, so the provider and `<Can>` would have no consumer. Revisit when a client component has to decide from a role |
| CASL's `manage` action | Reject | It is a wildcard matching every other action, so `write Order` would have carried `refund Order`. The actions are `read`, `write` and `refund` |
| `@casl/prisma` | Reject | Reintroduces the forgettable-filter failure mode the tenant extension prevents |
| tRPC, oRPC, ts-rest | Reject | Doc 08 chose OpenAPI for the public API and mobile; ts-rest drops built-in Zod in v4 |
| dinero.js 2.0.2 | Reject | 220 lines of own code with 14 property-test blocks and explicit half-up rounding tied to doc 07. Add only an `allocate` helper, about 15 lines, which fixes the refund-by-amount gap |
| `@nestjs/schedule` | Reject | The 6 BullMQ scheduler sites are cluster-safe; cron would fire per replica |
| `erasableSyntaxOnly` in the API, Node type stripping | Blocked permanently | 478 parameter properties across 114 injectable classes, with `emitDecoratorMetadata` on |
| `rewriteRelativeImportExtensions` | Reject | It would work, but it is pure churn: the `.js` specifiers are correct |
| `sonner`, `cmdk` | Reject | HeroUI ships `toast`, used at 18 sites; the palette is HeroUI plus React Aria by decision 047 |
| `size-limit` for the budget | Reject in favour of Lighthouse CI | Doc 11 already names LHCI and it covers LCP in the same run |

## Open questions for the owner

1. Does the `reporting` module start now? It would break the two worst edges in `catalog`, where cross-module reads concentrate.
2. Should `outbox_event` gain an `organization_id`? Three repositories inject both the tenant client and the raw client solely because the extension refuses that table. The alternative is a pass-through allow-list in the extension.
3. Should a `@BuyerToken` decorator exist, so the route-coverage test can tell a deliberately public buyer route from a forgotten one?
4. Is a real Stripe test-mode account in the seed, behind a key guard, acceptable? It is the only way to get a card payment into the browser tests.
5. Are Storybook and Lighthouse CI still intended at Phase 8, or dropped? Doc 11 currently promises both.
6. ~~How should planned endpoints and modules be marked in docs 05 and 08?~~ **Answered on 6 November 2026:** a `(planned)` marker naming the phase of doc 12 that builds it. Doc 05's module table marks six of its 24 rows and says 18 exist; doc 08 marks every route that does not exist yet and says plainly that the generated `openapi.json` is the list, because a page repeating 165 operations is wrong within a week — and was.
7. Should the 17 exact email-subject assertions survive the copy review that `STATUS.md` still asks for?
8. Where should the query provider live, so the public invitation page can read through the cache
   too? It sits outside `(app)`, so it has no provider today, and it is the one remaining
   effect-based read that is genuinely a read.
9. Phase 4's live tables are the piece left. Each one is a server component that a live signal
   refreshes, and moving it into the cache means the page gives up streaming its first paint for
   that section. Worth it for the tables an organiser watches during an on-sale; probably not for
   the rest. Which ones?

## Sequence

Phase 0, then 1, then the rest in order, with one exception: the doc corrections can land first, since they carry no risk.

Phase 2's `TenantPrismaService` change is the riskiest single commit in the plan and gets its own. The money modules go last in Phase 3. In Phase 6, the ticket-picker deferral is the only change touching a buyer's path to a purchase and needs its own owner test.
