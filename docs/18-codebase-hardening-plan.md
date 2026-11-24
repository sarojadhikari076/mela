# 18. Codebase Hardening

The record of the pre-launch quality pass: make the codebase one a senior engineer would respect on
inspection, and add the guardrails that keep it that way. **The pass is finished.** This doc holds
what the audit found, what must not be broken, the guardrails that now exist, what was rejected and
why, and what is still open. The work itself is in `git log`.

It came from a ten-part audit of every line of `apps/` and `packages/`, held in full outside the
repository.

**Read this with:** doc 11 for the standards it enforces, doc 14 for the decisions it implements,
doc 16 for the risks it leaves open, doc 20 for what is still broken.

## What the audit found

The owner judged the code by browsing it and listed ten complaints. Measured over the 844
hand-written source files, they split three ways.

| # | Complaint | Verdict | Evidence |
|---|---|---|---|
| 1 | Large files mixing components, types and logic | **Right** | 17 API files and 5 dashboard files over 300 lines; `seed.ts` was 1,871. The second pass found 47 again and split them all (decision 422) |
| 2 | Poor folder and file architecture | **Right, and smaller than it looks** | 46 cross-feature imports in the dashboard, 29 of them into `components/data`; `lib/` was 29 flat files mixing four kinds. Promoting four folders and moving three files took it to 2 |
| 3 | Popular libraries not used | **Partly right** | CASL and TanStack Query were adopted. Biome, dinero.js, tRPC, `@nestjs/schedule` and `sonner` are rejected with reasons below |
| 4 | Inline types in function arguments | **Right, and worse than stated** | 419 inline parameter object types. Not one named prop type existed in 128 dashboard components |
| 5 | Vanilla HTML where a component exists | **Mostly wrong** | Zero native `button`, `input`, `select`, `textarea`, `a`, `label`, `table` or `img` in any app. HeroUI 3 ships no list, description-list or timeline component, so `dl` and `ul` are correct. The real gap was 38 paragraphs and 4 headings bypassing wrappers the same code used 77 and 24 times elsewhere |
| 6 | Very basic UI/UX | **Wrong as a verdict, right as a pointer** | Shell, skeletons and copy are above template quality. But 38 of 50 dashboard page directories had no `loading.tsx`, the app had 2 `error.tsx` for 50 pages and 1 Suspense boundary, and none of bulk actions, inline editing, saved views or undo existed, all four promised by doc 04 |
| 7 | Over-tested some things, under-tested others | **Right, on the wrong axis** | The imbalance was between layers, not features. `domain/` had 2,730 spec lines for 2,400 code lines; `application/` (10,090 lines) and `infrastructure/` (7,836) had none. 373 of their 489 public methods were never named in a test. There were no component tests for 30,753 lines of frontend |
| 8 | `.js` in API imports | **Wrong** | `nodenext` plus `tsc`, which never rewrites specifiers, means naming the emitted file is the only form that both type-checks and runs. All 1,218 are correct and stay |
| 9 | Missing flows in implemented features | **Right** | Entry windows were editable and never enforced; the VAT rate was stored and never applied to an order; an organisation could never be renamed; the dashboard advertised a public organiser page that did not exist; there were no legal pages |
| 10 | Stale comments, dead code, duplicates | **Splits** | Dead code: almost none, one unused icon. Stale comments: none, and all 38 decision numbers cited in code resolved. Stale **docs**: severe — doc 08 listed 27 endpoints that did not exist. Duplicates: real, 205 clones, 131 of them integration-test setup |

### The honest summary

Most prose rules in doc 11 were already obeyed. Measured at zero: `as any`, `as unknown as`
outside tests, `console.*`, `process.env` outside the API's config, hard-coded `'GBP'` or
`'Europe/London'` in the API, import cycles, deep package imports, `@ts-ignore`, TODO markers.
There were 2 `eslint-disable` comments and 1 `any` in 844 files.

So the problem was never that the rules were broken. It was that **nothing checked them**, and the
parts of the architecture that no tool watched had quietly decayed. That is what this pass fixed.

## What must not be broken

The audit named these as the codebase's strongest parts. Any change that would weaken one needs a
decision in doc 14 first.

- The oversell guard: `pool_not_oversold` plus the conditional `UPDATE`, with pools locked in id
  order. Decision 004 holds exactly as written.
- `TenantPrismaService` fails closed on an unknown model, an unknown operation and a missing
  tenant, and the forged-`organizationId`-on-create case is tested.
- Every `DomainError` subclass — 110 today — sits behind one RFC 9457 filter, with zero raw Nest
  exceptions thrown from services.
- Nine idempotency invariants enforced by unique and partial-unique indexes rather than by code.
- Every raw SQL site parameterised — 42 today — with the single `Prisma.raw` narrowed to
  `ASC`/`DESC`.
- The audit log is append-only by trigger, written in the action's own transaction.
- `apps/api/test/authorization.test.ts` walks the live route list and asserts every controller
  method declares a policy, and derives tenant-isolation tests from the OpenAPI paths.
- Test assertions are on behaviour, not implementation: they re-read the database, count outbox
  rows, parse responses through the real Zod contracts and assert PII absence by stringifying
  payloads. Zero `any` in any test file.
- Storefront caching, metadata and SEO are complete against doc 05 and decision 118.
- The door app's crypto: a non-extractable AES-GCM key and Ed25519 verification with public keys
  only.
- A use case owns its `$transaction` and a repository is data access. No repository writes an audit
  entry or publishes a live signal. The five exceptions are the files whose *job* is publishing an
  event (`identity/account-outbox.ts`, `identity/password-outbox.ts`,
  `organizations/team-notices.ts`, `organizations/invitation-outbox.ts`) and
  `payments/webhook-events.repository.ts`, which is store-and-forward.

## The guardrails that now exist

All of these are errors at zero violations, run by `pnpm check` and the pre-commit hook.

| Guardrail | Where | What it holds |
|---|---|---|
| Nine type-aware lint rules and six TypeScript flags | `packages/config` | `switch-exhaustiveness-check` protects doc 06's state machines; `no-restricted-syntax` bans `as any` and `as unknown as` in shipped code; `no-console`; `consistent-type-imports`; `prefer-readonly`; `require-array-sort-compare` |
| Forms that wait for hydration | `packages/config/eslint/next.js`, `no-restricted-imports` | The apps take `Form` from `@mela/ui`, never `@heroui/react`, so every form's fields stay disabled until it has hydrated (decision 1103) |
| Named parameter shapes | `packages/config`, `no-restricted-syntax` | A component's shape is `<Name>Props`, anything else's is `<Name>Args`. Not relaxed for tests |
| Import extensions, both directions | `import-x/extensions` | `always` where `tsc` compiles under `nodenext`, `never` in the three bundled Next apps. This is the written answer to complaint 8 |
| Migration SQL floor | `scripts/check-migrations.sh` | Fails on SQL newer than PostgreSQL 17, the floor until Neon's version is settled. It checks vocabulary, not behaviour — see doc 20 |
| Module boundaries | dependency-cruiser, four app configs plus a root config | Doc 05's direction: `contracts`, `pricing` and `db` are leaves; `ui` and `emails` reach no server; no app imports another app; no frontend imports `apps/api`. The storefront's `checkout` and `event` areas may not import `packages/pricing` at all, because the server calculates every price |
| Module table ownership | `apps/api/src/module-tables.spec.ts` | A module's repositories write only its own tables. Declared, not derived, and writes and reads are judged separately: a foreign write is a state machine taken away, a foreign read is a join |
| Route response contracts | `apps/api/test/route-contracts.test.ts` | Every route declares a success response |
| The seed runs | `apps/api/test/seed.test.ts` | `tsc` accepts nested-create bugs the query engine refuses (doc 20), so the seed is run, not read |
| Dashboard page states | `apps/dashboard/src/page-states.spec.ts` | Every page directory has a `loading.tsx`, and the console has an error boundary |
| Native JSX typography | `packages/config/eslint/jsx-typography.js` | Body copy goes through HeroUI's `Paragraph` and `Heading`, so it cannot set two line heights |
| Nullable spelling | `packages/contracts`, `nullable-spelling.spec.ts` | `orNull` rather than `.nullable()`, because nestjs-zod's OpenAPI 3.0 downgrade mistranslated the other spelling for 28 fields |
| Scan order agreement | `packages/contracts/src/scan-order.spec.ts` | The server's and the phone's admission ladders ask in the same order, with one deliberate difference |
| Hard-coded currency and timezone | `packages/config/eslint/next.js` | `'GBP'` and `'Europe/London'` are refused in app source; `DEFAULT_CURRENCY` and `HOME_TIME_ZONE` are their one home each (decision 414) |
| Error logging key | `packages/config/eslint/nest.js` | `logger.*({ error })` is refused in the API: pino serialises `err` only (decision 416) |
| Service worker scope | `apps/door/e2e/door.spec.ts` | The door app's worker caches its shell and nothing under `/v1` (decision 415) |
| Lint ratchet in CI | `.github/workflows/ci.yml` | The checks job runs `pnpm lint:ratchet --check` after `lint`, which until now only the commit hook and `pnpm check` did. It first went in the quality job, which builds nothing, so type-aware rules saw the packages as error types and it failed on its first push (decision 421) |
| Scan vocabulary | `apps/api/src/modules/checkin/domain/scan-vocabulary.spec.ts` | The CHECK on `scan.result` lists exactly `SCAN_OUTCOMES`, so a new outcome cannot ship without its migration (decision 413) |
| Per-glob coverage floors | `apps/api/vitest.config.ts` | Money, inventory, auth and tenancy cannot lose coverage. `core/authorization` is 100% across the board |
| Lint ratchet | `scripts/lint-ratchet.mjs`, `.eslint-ratchet.json` | Per-file warning counts may fall and may not rise, and an unrecorded fall fails too, so slack cannot accumulate (decision 327) |
| Commit messages | commitlint in a `commit-msg` hook | `body-max-line-length` and `subject-case` are off: a body sometimes quotes a path that will not wrap, and a subject may open with a proper noun |
| Byte and timing budgets | `scripts/measure-page-js.mjs`, `lighthouserc.cjs` | Doc 11 holds the numbers and the measurement method |
| One connection per request | `pnpm test:one-connection`, in `pnpm gate` | The integration suite on a one-connection pool: no read waits for a second connection inside an open transaction (decision 1055) |

Ratchets still carrying a falling count, rather than closed: native semantic JSX (the justified
`dl` and `ul` cases), `max-lines-per-function`, `max-lines` at 300, `complexity`, and `max-params`
excluding Nest constructors.

## Rejected, with reasons

Keep these in mind so they are not reopened without new evidence.

| Candidate | Verdict | Reason |
|---|---|---|
| Biome 2 | Reject | Type-aware rules are a subset of `strictTypeChecked`, which is what produces this repo's zero-`any` result; Tailwind sorting is nursery; no `eslint-config-next` equivalent |
| `jsx-no-leaked-render` | Reject | 326 violations and no bug class the relaxed `strict-boolean-expressions` does not already catch. Proved with a three-line component: on `{count && …}` both rules fire, on the safe `{name && …}` only this one does. It is auto-fixable, and the fix rewrites 326 call sites for no change in behaviour |
| `explicit-module-boundary-types` | Reject | 506 violations, no bug class |
| Strict `strict-boolean-expressions` | Reject in favour of the relaxed form | Strict is 447 violations; relaxed is 40 and keeps the one real bug class, truthiness on nullable numbers, which matters for zero quantities and zero prices |
| `noPropertyAccessFromIndexSignature` | Reject | 134 violations, all route params |
| `@vitest/eslint-plugin` | Reject | Its peers would pull test tooling into `packages/config` to lint files the Playwright plugin and the base rules already cover |
| `nest-casl` | Impossible | Peers require `@nestjs/graphql` and `@nestjs/apollo` under `strictPeerDependencies` |
| `@casl/react` | Reject, for now | Every role check in the dashboard is in a server component and reaches the client as a prop, so the provider and `<Can>` would have no consumer. Revisit when a client component has to decide from a role |
| CASL's `manage` action | Reject | It is a wildcard matching every other action, so `write Order` would have carried `refund Order`. The actions are `read`, `write` and `refund` |
| `@casl/prisma` | Reject | Reintroduces the forgettable-filter failure mode the tenant extension prevents |
| tRPC, oRPC, ts-rest | Reject | Doc 08 chose OpenAPI for the public API and mobile; ts-rest drops built-in Zod in v4 |
| dinero.js | Reject | 220 lines of own code with 14 property-test blocks and explicit half-up rounding tied to doc 07 |
| `@nestjs/schedule` | Reject | The 6 BullMQ scheduler sites are cluster-safe; cron would fire per replica |
| `erasableSyntaxOnly` in the API, Node type stripping | Blocked permanently | 478 parameter properties across 114 injectable classes, with `emitDecoratorMetadata` on |
| `rewriteRelativeImportExtensions` | Reject | It would work, but the `.js` specifiers are already correct, so it is pure churn |
| `sonner`, `cmdk` | Reject | HeroUI ships `toast`, used at 18 sites; the palette is HeroUI plus React Aria by decision 047 |
| `size-limit` for the budget | Reject in favour of Lighthouse CI | Doc 11 already names LHCI and it covers LCP in the same run |
| `prefetchQuery` with a `HydrationBoundary` | Reject | The generated query key carries `baseUrl`, and the server's `API_URL` is an internal address, so a server prefetch keys the rows where the browser never looks. `initialData` on the client's own query needs neither (decision 339) |
| Deleting `catalog/domain` tests to balance a ratio | Reject | It is the best-covered part of the codebase at 97.6% statements, and each test names a distinct rule. Deleting good tests to move a ratio is how a suite stops being worth running |
| Scoping the global sweeps so tests can share a database | Reject | A parameter only tests pass makes the test prove something production never does. Each sweep test gets its own database instead. **That did not take effect until decision 420**: the config had read `DATABASE_URL` at import, so the three files stayed on the shared database |

Two configuration levers for the storefront bundle were tried and **reverted with their
measurements**, so nobody tries them again: `optimizePackageImports` for `@heroui/react` made the
event page 8 KB bigger, and `sideEffects: false` on four packages made it 12 KB bigger by splitting
18 chunks into 24. Doc 11 holds the numbers. `next/dynamic` on `OptionField` saved 7.5 KB and
stayed.

## The pre-launch pass (14 November 2026)

Five audits read the money path, auth and tenancy, inventory and the door, background work and the
frontends, each checking findings against the code before reporting them. None was critical and no
cross-tenant read was found; what was worst is decisions 620 to 628, and what is left is doc 20's
"Open problems". Guardrails it added:

| Guardrail | Where | What it holds |
|---|---|---|
| No personal data to Sentry | `errorReportDataCollection()`, each app's `Required<DataCollection>` | Every Sentry category is decided; one a later SDK adds fails the build (623) |
| Organiser files kept from staff | `@KeptFromStaff()`, `view-as-organiser.test.ts` | Every organisation route that answers with a file, read from the OpenAPI document and called in three spellings, is refused to the staff view (625) |
| Caught failures reach Sentry | `reportProblem` | A failure code moves past is logged and reported, with only plain values as tags (624) |
| Foreign reads declared | `module-tables.spec.ts` | Payouts read `Event` and `Refund`, catalog reads `Order` and `Allocation`, each with its reason |

## Still open

1. Does the `reporting` module start now? It would break the two worst edges in `catalog`, where
   cross-module reads concentrate. Doc 12 has it at Phase 4.
2. Should `outbox_event` gain an `organization_id`? Three repositories inject both the tenant
   client and the raw client solely because the tenant extension refuses that table. The
   alternative is a pass-through allow-list in the extension.
3. Should a `@BuyerToken` decorator exist, so the route-coverage guardrail can tell a deliberately
   public buyer route from a forgotten one?
4. Should the 15 exact email-subject assertions in `emails.spec.tsx` survive a copy review? They
   are the specification of what lands in an inbox, so the answer depends on the review happening.
5. Where should the query provider live, so the public invitation page can read through the cache?
   It sits outside `(app)`, so it has no provider, and it is the one remaining effect-based read
   that is genuinely a read.
6. Are Storybook and Lighthouse CI still intended at Phase 8? Lighthouse CI now exists; Storybook
   does not, and doc 11 no longer promises it.

Four questions this pass asked were answered by measuring and are now decisions rather than
questions: the event page's JavaScript budget (decision 338), which live tables move into the
query cache (339), how planned endpoints and modules are marked in docs 05 and 08, and the
`(planned)` convention itself.
