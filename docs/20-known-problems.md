# 20. Known Problems and Open Requests

Everything known to be broken, unfinished or deliberately left out, and everything waiting on the
owner. Written for a reader with no memory of the session that found it. Add to it as soon as
something is found, rather than at the end of a session.

`docs/STATUS.md` holds only the problems that block what is being worked on now. This file is the
whole register, and it is not loaded into an AI session automatically.

## Known problems

- **A React Aria collection item cannot change its `id`, and a bare ternary made one do it.
  Fixed.** `platform.spec.ts` "takes an event down and restores it" failed about a quarter of the
  time: 2 in 8 runs of that test alone, and 1 of 2 full suite runs.

  **What happened.** The event actions menu rendered its last item as a ternary between two
  elements of the same type in the same position:

  ```tsx
  {event.takenDownAt ? <DropdownItem id="restore" .../> : <DropdownItem id="take-down" .../>}
  ```

  React reconciles siblings by type and position, so when `takenDownAt` cleared it reused the
  mounted instance and only updated its props -- including `id`. A React Aria collection node's id
  is fixed for its lifetime, so `setProps` threw `Cannot change the id of an item`, the page fell
  into its error boundary showing "Error 500", and the row the test was reading froze on its old
  "Taken down" text. There was never a 4xx or 5xx: the failure was entirely client-side, which is
  why the network trace looked clean.

  **Why it was intermittent.** It only throws when the previous render's collection node is still
  mounted. If the popover had already been torn down, the next render built a fresh node and
  nothing complained.

  **The fix** is a `key` on each arm, so React unmounts one and mounts the other instead of
  reusing. The two items above it were always safe, because `x ? <Item/> : null` unmounts rather
  than reuses -- the hazard is specifically two *elements of the same type* in the two arms.

  **Where else to look.** A scan of every `.tsx` for the same shape across `DropdownItem`,
  `MenuItem`, `ListBox.Item`, `Table.Row`, `Table.Cell` and friends found one other match, in
  `shared/shell/sidebar-picker.tsx`. That one is **not** affected: it is the render function of a
  dynamic collection (`items={...}`), where React Aria keys each node by the item's own `id`
  rather than by sibling position, so no node's id can change. Keys were deliberately not added
  there, because they would imply that form needs them.


- **Seeded orders in the development database still read `TP-…`.** The order-code prefix became
  `ME-` (decision 352), but `pnpm db:seed` upserts rather than regenerating, so rows written
  before the change kept their codes. Only the seed data is affected and only in development:
  every *new* order gets `ME-`, and the e2e suite builds its own database from scratch so its
  codes are correct. **`pnpm db:reset` fixes it**, which needs `pnpm dev` stopped first — the
  script refuses while the ports are held, because open connections keep the database open.
  Left for the owner rather than done automatically, since a reset also throws away anything
  made by hand.

- **`pnpm test:e2e` refused to start whenever `pnpm dev` was running. Fixed.** The guard added to
  `scripts/e2e.sh` to catch a leftover worker told a dev worker from a run's worker by looking for
  `--watch` in the worker's own command line. But `node --watch` runs the script in a **child**
  process, and that child's argv carries no `--watch` — so the dev stack always presents a worker
  that looks like a leftover, and every run was refused with "A worker from an earlier browser run
  is still going". That defeats the separate ports, which exist precisely so the owner can keep
  testing during a run. The guard now reads the worker's **parent** command line too, and only
  reports a worker when neither it nor its parent is under `--watch`. Pre-existing; found because
  the rename slice ran the suite with `pnpm dev` up for the first time.

- **The sitemap has no `lastModified`, and giving it one needs an API change.** Every entry in
  `apps/web/src/app/sitemap.ts` omits it, so a crawler has nothing to tell it an event page has
  changed. The fix is not local to the storefront: `publicEventCardSchema` in
  `packages/contracts/src/event.ts` does not carry `updatedAt`, so adding it means the contract,
  the API's list query and a `pnpm openapi` regeneration. Left out of the rename slice
  deliberately to keep a branding change from touching the public API contract.

- **The old `ticketpulse_*` Docker volumes are still on disk.** The rename changed the Compose
  project name from `ticketpulse` to `mela`, so Docker treats the stack as a new one and made
  fresh volumes. Nothing was destroyed: the pre-rename development database, Redis data and
  uploaded files are all still in `ticketpulse_postgres-data`, `ticketpulse_redis-data` and
  `ticketpulse_storage-data`, just not mounted by anything. They cost disk and nothing else.
  `docker volume ls | grep ticketpulse` lists them and
  `docker volume rm ticketpulse_postgres-data ticketpulse_redis-data ticketpulse_storage-data`
  removes them **permanently** — only do it once you are sure nothing in the old dev data matters.

- **The dashboard's sign-in still uses an Unsplash concert photo.** It was a placeholder waiting on
  the brand identity, and the identity has now landed (decisions 347 to 349) without replacing it.
  The canopy and the bay texture are what should be there instead.

- **The rename silently reordered imports, and lint caught only some of it at first.** `@mela`
  sorts before `@playwright`, `@prisma` and `@stripe` where `@ticketpulse` sorted after all three,
  so `import-x/order` failed in files that had been correct for a year. `eslint --fix` across
  every workspace package settled it, and `pnpm check` passes — but if a future session renames
  anything scoped, expect the same and run the fixer rather than hand-editing.

- **`pnpm test:e2e` leaked its worker, and `my-data.spec.ts`'s erasure test then failed on an
  email that never arrived.** Two separate findings, and only the first is proven.
  **Proven: the script could leave a worker running.** Its cleanup was `kill` and `wait`; BullMQ
  drains in-flight jobs before it exits, which takes longer than the shell waited. The Next
  servers are backgrounded through `pnpm`, so `$!` was pnpm's pid and killing it orphaned the
  server. One worker from a run at 06:37 on 7 November 2026 was still alive afterwards.
  **Fixed**: the cleanup sends TERM, allows five seconds, then KILLs, children first. And because
  a worker listens on no port, the port check that catches a half-finished run could never see
  one — so the script now refuses to start while a worker without `--watch` is alive and prints
  its pid. `pnpm dev`'s own worker runs with `--watch` and is expected, because the suite uses its
  own ports so the owner can keep testing.
  **Not proven: that the leftover worker is why the email went missing.** The test failed twice
  with "No email sent since this test started" while every log said success, and a leftover worker
  was alive both times — but BullMQ claims jobs atomically, which is exactly why
  `runbooks/on-sale-day.md` says a second worker is safe and doubles throughput. So a second
  worker should deliver the email, not swallow it. A **stale** one might not: it was built from
  the previous run's code. That is a guess, and it is written here as one. What to do next time
  it happens: look in the leftover worker's output before killing it, which is the one piece of
  evidence this diagnosis lacked.
  **The two hold tests that "failed together under load"** in the entry below are also worker
  jobs, so the same unproven mechanism could explain them. Both remain unproven.
  **The stray from that run is still alive** (pid 63432) and could not be stopped from the session
  that made it, so `pnpm test:e2e` refuses until a `pnpm dev` restart or that pid is killed.

- **Every test run before 7 November 2026 exercised `apps/api/dist/core/**`, not the source.**
  `#core/*` is a Node subpath import whose `package.json` entry is
  `{ "source": "./src/core/*.ts", "default": "./dist/core/*.js" }`, and `vitest.config.ts` set
  `resolve.conditions` to ask for `source`. That setting is Vite's **client** environment —
  browser mode and jsdom. A Vitest project in the `node` environment resolves through
  `ssr.resolve.conditions`, which defaults to `import` and `default` and inherits nothing, so
  `source` was never asked for and `default` won.
  **Proved, not inferred**: `dist/core/time/clock.js` was edited to export a different value from
  the source's, and the test read the `dist` one. With the setting removed and `dist` moved aside,
  every suite failed with `Cannot find module '#core/tenancy/tenant-context.js'`.
  **Fixed** with a `resolve.alias` for that one specifier, so the suites run the TypeScript and
  need no build at all. `ssr.resolve.conditions` is the documented fix and breaks 57 suites with
  `Class extends value [object Module] is not a constructor`, because the condition reaches every
  dependency and not only ours.
  **What it cost.** Nothing visibly: `pnpm dev`'s watcher keeps `dist` within a second of the
  source, so in practice the two matched, and all 1281 tests pass either way. What it hid was the
  coverage of 26 files in `src/core/**` — they read 0% because the report's `include` names
  `src/**/*.ts` and the loaded file was in `dist/`. Reading that as a test gap is the mistake this
  entry exists to prevent: `core/tenancy` is 94%, `core/authorization` is 100%. The whole API
  measures 94.4% statements now, where the same suites measured 89.6%.
  **What to check if it comes back.** `pnpm --filter @mela/api test:coverage`, then look at
  `src/core/tenancy/tenant-context.ts` in `apps/api/coverage/coverage-summary.json`. A 0 there
  means the alias has stopped matching.

- **The event page's LCP is 4.72s against doc 11's 2.0s budget.** Measured on 6 November 2026
  from a production build with Lighthouse's mobile throttling — a 412 by 823 phone, four times
  slower CPU, 150ms latency and 1.6Mbps. Doc 11 used to record 1.68s, which does not reproduce.
  The element is the cover image, and on that connection it is behind 311 KB of script and 111 KB
  of fonts. The Lighthouse job warns at 2.0s and fails only on a regression, so this is visible
  without being a red build every day.

- **The storefront's shared JavaScript is 293.2 KB gzip, and no page can change it.** Every
  storefront page loads it: React DOM at 71.9 KB, Next's App Router runtime at 44.8 KB, and a 73 KB
  chunk of React Aria and `Intl` formatting. Thirteen of the event page's seventeen chunks are
  those shared files, so its 311.2 KB total was never a measurement of the page — its own
  contribution is **18.1 KB**.
  **This supersedes the entry that said the event page was 311.3 KB against a 200 KB budget.**
  That budget was 100 KB below a route rendering one `<main>` and importing nothing, which
  measures 301.4 KB, so it was unreachable; and the remedy doc 11 recorded — the event page not
  using HeroUI — was aimed at the wrong page. Decision 338 replaces it with a 300 KB shared
  baseline and a 25 KB budget for the event page's own weight, both gated in CI.
  **What is still true from Phase 6**: none of its three configuration levers helped, and two made
  the page bigger. Deferring the theme switcher with `next/dynamic` moved nothing either, and
  stripping the header, footer and `ThemeProvider` out of the shared layout made `/terms`
  **bigger** at 300.3 KB — fewer shared chunks, less deduplication. Getting under the baseline
  means changing decision 003 (the App Router) or 041 (React Aria everywhere).

- **`/find-tickets` ships Zod's whole runtime, 35.7 KB gzip of its 45.6 KB.** It is the heaviest
  page in the storefront, and all it validates on the client is one email address and one
  six-character code — against the shared schema, which is doc 00's rule 8 and the reason the
  runtime is there at all. `zod/mini` keeps the rule and loses most of the bytes, and it changes
  how every schema in `packages/contracts` is written, so it needs deciding rather than doing.
  Gated at 48 KB so it cannot grow.

- **The storefront home page downloads three.js.** 132 KB more script than the event page,
  because the hero field is on screen at load. Nothing preloads or blocks on it and it reaches
  neither page doc 11 budgets, so the earlier entry below is true in the sense it was written —
  but a visitor to the front page does download it, which that entry did not say.

- **A browser test found the platform events row by its accessible name, and that was fragile.**
  The spec resolved the row twice with stale text after Take down and then stopped resolving it,
  while the product had done the right thing — the platform-log test in the same file passed. The
  first guess was that React Aria's `aria-labelledby` ids go stale across a `router.refresh()`.
  **Checked, and that is not it:** on `/platform/events`, every row's `aria-labelledby` resolves
  to an element that exists, at rest and after a server re-render. So there is no accessibility
  defect here; the locator simply could not resolve during the moment the table remounts, and it
  reads the row's own text now. Recorded because the wrong explanation was nearly written down.

- **The bot check is built and switched off.** Cloudflare Turnstile guards checkout the moment
  `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` exist, and until then the storefront loads no
  script, the API asks for no token, and the content security policy does not mention Cloudflare
  (decision 331). It has been proven both ways with Cloudflare's published always-passes test
  key. What has **not** happened is a real key against real Cloudflare, which is the owner's step.

- **Platform actions email nobody until `SUPPORT_EMAIL` exists.** Suspending an organisation,
  taking an event down, disabling an account and resetting two-step verification each queue a
  notice, and the handler drops it with a log line while there is no address to appeal to
  (decision 330). It needs a domain first.

- **`@lhci/cli` is pinned at 0.15.1, not the 0.16.0 doc 18 named.** 0.16.0 pulls `proxy-agent`
  6.5.0 while `@puppeteer/browsers` wants `>=8.0.1`, and `strictPeerDependencies` fails that
  install rather than warning. Revisit when Lighthouse CI updates its transitive dependency.

- **CI's three new jobs have never run either.** knip, jscpd and the budget job are written and
  their YAML parses; `actionlint` could not be run on this machine. The same is true of the whole
  workflow, which the entry further down already records.


- **three.js is 130 KB gzip, in a chunk of its own.** Measured on 6 November 2026 from clean
  production builds of all three apps, by gzipping the emitted chunks: **129.8 KB gzip** for
  three.js tree-shaken plus the scene, one chunk each in the storefront and the dashboard,
  **absent entirely from the door app**, and referenced by no prerendered output anywhere — so it
  is in no initial payload and doc 11's two budgets are untouched. It is fetched only once a field
  is on screen. If it ever needs to come down, the renderer is most of it and a hand-written
  WebGL2 path would remove nearly all of it, at the cost of a renderer to maintain (doc 14,
  decisions 316 and 318).

- **The sign-in page's look is unproven on a phone.** The auth pages are a centred column on the
  field now, checked at 1400 wide in dark and light. The narrow case is a plain centred form, as
  it always was below `lg`, with the field behind it rather than nothing — but nobody has looked
  at it on a real phone, where the form is taller relative to the window and the pool of page
  colour under it may not reach the foot of a long sign-up form.

- **Nothing automated proves the hero field draws.** `motion.spec.ts` checks the motion
  vocabulary — every duration comes from the scale, every utility answers `prefers-reduced-motion`,
  every keyframes is used — and that is all it can check. Whether WebGL produced the right pixels
  is not something Playwright can usefully assert, so the field is verified by eye only, in the
  browser pane, at 1280 and 1440 wide, in light and dark. A regression that blanks it would show
  as the gradient, which is a complete hero, so nothing breaks loudly. The component throws rather
  than swallowing in development, which is the thing most likely to catch it.

- **A rolling figure shows an intermediate price for under half a second.** `AnimatedNumber`
  renders the value it is on, once, so while a total rolls the DOM briefly holds a figure that is
  neither the old price nor the new one. It always lands exactly on the new one, and the element
  is not a live region, so nothing is announced; but anything reading the page by its text — a
  browser extension, a scraper, a test without `reducedMotion` — can catch it mid-roll. That is
  how `storefront.spec.ts` came to pass by racing the animation before this was found.

- **The browser suite runs with reduced motion, so no test sees anything move.** Both Playwright
  configs set `reducedMotion: 'reduce'`. It is the right setting for a suite that asserts
  behaviour and not pixels — nothing waits on an animation and nothing races one — and it was
  also necessary: with the field behind the auth pages, every spec signs in through a page
  running a sixty-a-second WebGL loop, and the slowest spec (three sign-ins and a mailbox poll)
  went past its minute. The honest cost is that the animated half of this work has no browser
  coverage at all, on top of the field never having had any.

- **Nothing automated proves the burst settles, only that it starts.** `ticket-fall-flight.spec.ts`
  proves the arithmetic — every stub lands, the whole burst is over in under four seconds, nothing
  moves after that — and `celebration.spec.ts` proves a canvas is drawn for a buyer and never
  built for someone who asked for less movement. What no test sees is the pixels between those two
  facts, or the loop actually stopping: that is `requestAnimationFrame` returning 0, which nothing
  outside the component can observe. It was watched by eye in the browser pane, light and dark, at
  1280 wide and at 375.

- **A development server fetches the burst's scene module even under reduced motion.** The
  component never runs the `import()` — there is no canvas and no three.js — but Turbopack's dev
  server eagerly fetches the 2.8 KB scene chunk anyway. A built storefront does not: no server
  output references that chunk or three.js, so nothing preloads either. `celebration.spec.ts`
  deliberately does not assert on it, because a test that passes under `pnpm test:e2e` and fails
  under `pnpm test:e2e:dev` is a trap; `scene-payload.spec.ts` holds the line instead, by reading
  the module graph.

- **Reduced motion was reasoned about, not switched on.** Every utility carries its own
  `prefers-reduced-motion` guard and the spec fails the build without one, and the field renders a
  single still frame when the query matches. But the OS setting was never actually turned on
  against a running app in this session: that check is in doc 19 for the owner.

- **Scroll-driven reveals are one month old as a baseline.** `animation-timeline: view()` became
  Baseline in October 2026, with Firefox 159. Every `reveal` sits inside `@supports`, so an older
  browser never applies the hidden starting state and simply shows the section with no animation,
  which is the correct fallback rather than a bug. It does mean a visitor on Firefox 158 sees a
  different page rhythm from everyone else, and nobody has looked at that.

- **`pnpm test:e2e` shares Mailpit with `pnpm dev`.** `.env.e2e` gives a run its own database,
  its own PgBouncer, Redis database 1 and its own buckets, but not its own mail: both deliver to
  the one Mailpit on 8025. It has never mattered, because every spec that reads email invents an
  address first (`e2e-${Date.now()}@example.com`). `my-data.spec.ts` is the first to read email
  for a **seeded** address, and it failed on the first run by picking up a code the development
  stack had sent to that same buyer minutes earlier. The spec now ignores anything sent before it
  started, which is enough. The real fix, if another spec needs a seeded address, is a second
  Mailpit for the run, in the same way `.env.e2e` already separates everything else.

- **Erasure keeps an organiser's own sign-in account.** It is built and self-service now, on the
  **Delete it** tab of `/my-data` (decision 319), and it covers all ten tables a buyer's words
  reach. Two things it deliberately does not do, both recorded as open questions in doc 16:
  - If the address is also an organiser's team member or a platform admin, the buyer data goes and
    the **account stays**, because deleting it would cascade their membership away and could leave
    an organisation with no owner. The page tells them to leave the organisation first, which they
    cannot do by themselves either (owners can't be removed, decision 097), so in practice that
    request still reaches a person.
  - A **staff note on somebody else's report** can name an erased buyer, and nothing reaches it:
    erasure reads only the reports that address raised. The guardrail test cannot catch this,
    because it only creates reports the erased buyer raised.
  - Nothing is emailed to confirm an erasure, deliberately: by the time it is done we no longer
    hold the address. The page is the only confirmation, so a buyer who closes the tab too early
    has no record of it.
  - The **audit log** is untouched, and a buyer can appear in its `target_label`. It is
    append-only by trigger, and doc 16 has been asking the solicitor about its retention since
    before this was built.

- **A nested Prisma `create` can set a tenant column that the query engine rejects, and no check
  in the repository catches it.** `pnpm test:e2e` could not start at all between `08e260e` and
  6 November 2026: the seed died in `seedGuests` with "Unknown argument `organizationId`" and the
  browser suite never ran. The cause is the tenant composite foreign keys. `OrderEvent.order` is
  `@relation(fields: [orderId, organizationId], references: [id, organizationId])`, so Prisma
  treats `organizationId` as relation-managed, sets it from the parent order, and leaves it out of
  `OrderEventCreateWithoutOrderInput` — while the guests seed still passed it in the nested
  `timeline.create`. The same trap exists wherever a nested create sits under a parent that owns a
  composite relation, and the schema has forty such relations — every `@relation(fields: [` line
  naming `organizationId` is a composite one.
  **Why nothing caught it.** `pnpm check`, `pnpm build`, 817 integration tests and
  `pnpm --filter @mela/api typecheck` all pass on the broken code. The generated nested
  type is `create?: XOR<A, B> | A[] | B[]`, and TypeScript's excess-property check does not reach
  the elements of the array form, so `tsc` accepts a key the engine refuses. Only a seed against
  an **empty** database fails, which means `pnpm test:e2e` or `pnpm db:reset` — and `pnpm db:seed`
  on an already-seeded development database skips the guest path entirely, so it kept reporting
  success for two sessions. A guardrail would have to run the seed, not read the types; doc 18's
  Phase 1 is where that belongs.

- **Nothing in the UI pass has a browser test, and two bugs reached the owner because of it.**
  The brand picker rendered ten `<div>`s and no `input[type=radio]`, because HeroUI's `Radio` is
  only the field wrapper and the swatches sat outside `Radio.Content`; clicking did nothing, and
  `pnpm check`, `pnpm build` and 817 integration tests all passed anyway. Before that, the brand
  scope sat on the dashboard shell, so every popover, dialog and toast stayed red, because HeroUI
  portals them to `document.body`. Both were found by driving the running app, neither by reading
  the code. The brand picker now has a spec in `apps/dashboard/e2e/organizations.spec.ts` — it
  asks for the swatches by the `radio` role, which is exactly what the broken version had none of.
  **It has now been run, and it failed twice — both times its own fault, not the product's.** The
  settings assertion read the organisation name as panel text after `4ca3973` turned it into an
  editable field, and the swatch click targeted the `radio` element while `Radio.Content` draws a
  pressable label over it, which is what an organiser actually clicks. Both are fixed, and the
  role assertion that guards the original bug is untouched. It reads the current colour and puts
  it back rather than assuming the seed's, so `pnpm test:e2e:dev` can run it against the owner's
  own database without failing or leaving a colour behind. The empty states, skeletons, the
  sticky bar and Finance's paging are still untested.
- **Changing the brand colour writes an audit entry per click.** Trying six colours in four
  seconds left six entries. Each one is a true settings change, so none is wrong, but a log read
  for accountability now carries someone playing with a picker. Worth deciding whether to fold
  runs of changes together, or leave it.


- **A popover in the storefront keeps the house red.** `data-brand` is on the page's own element
  there, and HeroUI portals its popovers, drawers and toasts to `document.body`, which is outside
  it. So a select's chosen row in the checkout's Details step is red on an organiser who picked
  teal. The dashboard does not have this: its `data-brand` is on `<html>`, set from the path the
  proxy records, so every portal is inside it. The storefront cannot do the same yet, because the
  organiser is known from the route and `<html>` is rendered by the root layout. Fixes, in order
  of preference: React Aria's `UNSAFE_PortalProvider` pointing at a container inside the branded
  subtree, or resolving the brand in the storefront's proxy and passing it as a request header.
- **The brand colour does not reach the Stripe Payment Element.** Its appearance is built from
  hard-coded hex in the checkout (doc 16's open question about where brand constants live), so the
  Pay form stays on the house red while the page around it is the organiser's colour. The palette
  now carries a hex per colour, so this is a small change whenever the checkout's appearance is
  next touched.
- **An organiser's colour does not reach the PDF ticket.** The PDF is drawn separately from the
  email and still uses the preset's red.
- **Finance's "By event" table is paged in the page, not by the API.** `GET /v1/organizations/
  :orgId/sales/events` still returns every event's figures in one reply, because the Events page
  reads it as a lookup to put revenue on each card. The finance page ranks the whole set and cuts
  the page out of it, so the ranking and the total are right and the address works, but the payload
  is still proportional to the number of events. Give the endpoint a page and an `eventIds` filter
  when an organiser has enough events for it to matter.

- **A worktree left inside the repository makes `pnpm format:check`, and so `pnpm check`, fail.**
  The merged UI and UX session left a whole checkout at
  `.claude/worktrees/ui-ux-custom-branding-dc1c70`, and Prettier walked into it: 90 of the 102
  files it complained about were someone else's branch, not this one. `.prettierignore` now has
  `.claude/`, which is right whatever the worktree's state, since formatting another branch's
  files from here would be wrong. `turbo run lint` was never affected, because it only visits this
  repository's own workspaces. That worktree has since been removed with `git worktree remove`,
  which freed 2.2 GB; its branch is kept and fully merged, and the app re-checks a branch out if
  its session is ever resumed. The `.prettierignore` entry stays, because the next worktree would
  otherwise do the same thing.
- **Two hold tests can fail together on a loaded machine.** `checkout.test.ts`'s "100 parallel
  buyers of one ticket" and `checkout-payment.test.ts`'s "extends the hold once" failed as a pair
  on 6 November 2026, in a run started straight after `pnpm check` had finished 45 turbo tasks.
  Four runs either side of it passed 880 of 880, and each file passes alone. They are the two
  most timing-sensitive tests in the suite, so load is the likely cause and it is **not proven**.
  If it returns, that pair is where to look, and the thing to rule out first is a global sweep
  from another file — `test/support/database.ts` explains which files have their own database and
  why, and a fifth would be cheap to add.

- **Running `pnpm test:integration` twice back to back can fail to start at all,** with "No test
  files found" and `TypeError: code.charCodeAt is not a function` from Vite's module runner. It is
  a startup race, not a test failure: the second run begins while the first is still releasing
  its workers. Leave a moment between runs.

- **`pnpm check` failed once with "[vitest-pool]: Worker forks emitted error",** on 5 November 2026, and passed unchanged on an immediate re-run. `turbo.json` runs 20 tasks at a time and eight are Vitest projects that fork their own workers, so a loaded machine can run out. A second apparent sighting the same day was something else entirely, a real lint error that killed its sibling tasks, and three consecutive runs after that passed 44 of 44. So it is rare rather than routine: if it returns, cap Vitest's workers or turbo's concurrency, with a measurement rather than a guess.
- **`pnpm check`, `pnpm build` and `pnpm test:integration` restart a running `pnpm dev`'s API.** They used to wedge it: `apps/api`'s build began `rm -rf dist`, so the `node --watch dist/main-http.js` the dev stack runs lost its entry point and stopped listening, which happened on 5 November 2026 and cost a browser-test run. `build.sh` now compiles into `dist.next` and renames it into place, so the watcher sees one change and restarts cleanly instead of losing its entry point. What is left is a restart of the dev API and worker of about two seconds, and `pnpm test:e2e` causes the same during its build. **It does not always recover.** On 8 November 2026 a `pnpm test:e2e` run finished green and left the dev API dead: every dashboard page served "Error 500 — We couldn't reach the server", `curl :4000/health/live` answered nothing, and `ps` showed the worker restarted at 13:40 during the build while the `main-http.js` child was still the one started at 12:33 and no longer listening — so the watcher restarted one process and not the other. Seen once. If it happens, restart `pnpm dev`; there is nothing to recover, because the test run has its own database. Building the API somewhere else was tried and did not help: Node's `--watch` restarts on the new directory appearing under `apps/api/` regardless (doc 14, decision 314). Stopping `pnpm dev` first still avoids it.
- **`pnpm test:e2e` used to refuse to start while anything held port 3000.** It now runs on 3100 to 3102 and 4100, from `.env.e2e`, so a `pnpm dev` can stay up through a run. Only a second browser run clashes, and the guard says so. If you do need to stop a dev stack left by another session, find it with `lsof -nP -iTCP:3000 -sTCP:LISTEN` and stop the `pnpm turbo run dev` process, not the Next.js ones, or the watcher restarts them.
- **The integration suite proves migrations on PostgreSQL 18 only.** `apps/api/test/support/global-setup.ts` uses `postgres:18.6-alpine`, which is why a backfill that called `uuidv7()`, an 18-only function, passed every run while it would have stopped a first deploy on 17. `pnpm check:migrations` now reads the migration SQL and fails on anything newer than 17, but that is a check on vocabulary, not behaviour. Replaying the chain against the floor version is the real proof, and it needs the owner's answer on which PostgreSQL Neon gives them.

- **Phase 4's live tables are not moved.** The drawers and the polling read through the query cache; every page's table is still a server component that a live signal refreshes. Nothing is broken by that — it is decision 296's hybrid working as designed — but doc 18's `router.refresh()` ratchet has barely moved, 51 to 50, and will not until the tables do. Doc 18's open question 9 asks which ones are worth it.
- **The public invitation page still reads with an effect.** It sits outside the app layout, so there is no query provider around it. Doc 18's open question 8.
- **The platform console has no "view as organiser".** Doc 03's read-only, audited view is still to come. Staff see an organisation's figures, team and events, not its dashboard.
- **Suspended organisers and taken-down events aren't emailed,** and neither are accounts that are disabled or have their 2FA reset. They see a banner or a notice in the dashboard, with the reason. This is waiting on the owner, not on code: the email has to say who to contact, and there is no support address until there is a domain (doc 16). Doc 18's Phase 7, item 6.
- **A suspended or taken-down event's page can take up to a minute to go,** because event pages are cached (decision 118). The API refuses it straight away, so nobody can start a checkout.
- **The review queue includes suspended organisations' events,** so staff can decide on them before reinstating.
- **Platform totals add every order as pounds,** because only GBP is sold (SUPPORTED_CURRENCIES). A second currency needs totals per currency.
- **Urgent attendee reports on the overview link to Organisations,** because the console has no issues page across organisations yet.
- **The owner's "New festival" organisation is gone,** with its real Stripe test-mode orders, including ME-9KTU5U and ME-F93T5E. `pnpm db:reset` was run on 6 November 2026 at the owner's request, which cleared 292 organisations, 319 users and 70 events of accumulated test data along with it. Connecting a Stripe test account again is a new organisation and Stripe's onboarding, as doc 19's "Stripe payouts" describes.
- **A `pnpm test:e2e` run leaves the Next.js builds pointing at the test buckets,** because the storefront bakes `STORAGE_PUBLIC_URL` into its image settings at build time. `next dev` recompiles, so `pnpm dev` is unaffected, but a `pnpm build` straight afterwards rebuilds rather than hitting the cache. Separate output directories per environment would settle it.
- **Changing `infra/seaweedfs/s3.json` needs `docker compose restart storage`.** The file is mounted read-only and read at boot, so `pnpm services:up` won't pick up a new bucket rule. It bit the addition of the test buckets.
- **Mailpit is shared with the browser suite.** A `pnpm test:e2e` run fills the inbox at http://localhost:8025 alongside the owner's own emails. Each email carries a tag, so Mailpit's tag filter still finds the one being looked for.
- **The code exists only on this machine,** until the release gate. See doc 16 for the backup advice.
- **Neon is unproven until the release gate.** Prisma transactions, parallel queries and advisory locks pass behind local PgBouncer in transaction mode, which is the same mode as Neon's pooled endpoint, but Neon itself hasn't been tested.
- **CI has never run,** and won't until the release gate. The workflows pass `actionlint`. Until then, run `pnpm check`, `pnpm test:integration`, `pnpm test:e2e` and `pnpm build` before each owner test.
- **The API image is 990 MB.** It works, but about 295 MB of it is Next.js. `better-auth` lists `next` as an optional peer dependency, and pnpm links it from the web apps elsewhere in the workspace. `autoInstallPeers: false` and re-resolving the pruned workspace didn't remove it. Look at this again with the deployment work, without using overrides.
- **ESLint is held at 9, which npm marks as unsupported.** See doc 05 and doc 16.
- **One audit exception.** `multer` has a high-severity advisory that only an override could fix now. No API route reaches it. The exception is in `pnpm-workspace.yaml`, and doc 16 says when to remove it.
- **Not wired up yet, on purpose:** the parent-domain session cookie (`crossSubDomainCookies`, needed once the dashboard and API are on separate subdomains at the release gate). HSTS on the Next.js apps comes from the host at the release gate.
- **Sentry reports from the servers only, and has never run.** The API's two processes and the three Next.js apps' server side report once `SENTRY_DSN` is set; no app has a browser SDK, by decision 301, so a buyer's own JavaScript error is still invisible. Nothing has been proven against a real Sentry project: the owner creates one at the release gate, and the first proof is a deliberate error on staging. Source maps aren't uploaded either, so a stack trace will name built files until `withSentryConfig` is added with a `SENTRY_AUTH_TOKEN`.
- **The storefront and door app allow inline scripts.** Their pages are cached, so they can't carry a nonce (decision 280). Their policy still limits where scripts, frames and connections come from, and stops framing. Next's hash-based SRI is experimental, so it's not used yet.
- **Auth isn't finished.** Still to come: passkeys (doc 03, M1), email verification, and a breached-password check (doc 09, not added because it calls an outside service on sign-up).
- **Google sign-in worked for the owner locally,** on 3 November 2026. Tests prove the redirect, its state and PKCE, and that it only returns to our own sites.
- **The door app has no Forgot password? link.** Door staff reset theirs from the dashboard's sign-in page.
- **Reset emails reach Mailpit locally,** and Resend wherever a key is set. Asking 3 times a minute per address is the only limit, so many addresses could still send many emails to one person.
- **Apple sign-in has never run at all.** Apple only returns to HTTPS on a registered domain, so it's proven at staging, and needs the Apple Developer Program. Its client secret is made at boot and lasts 180 days, so the API must restart within that (doc 16).
- **Nobody can reset someone's 2FA.** An owner who loses their phone and backup codes is locked out. A support reset with identity checks is needed before real organisers (doc 16).
- **2FA isn't asked for Google or Apple sign-ins,** by decision 249, and Security says to turn it on in that account instead. A Google-only account adds a password from Security, by emailed link.
- **Linking Google or Apple needs matching emails,** and seeded accounts can't link, because their addresses aren't real. Google and Apple never join an existing account by themselves (decision 248).
- **2FA and connected accounts aren't in the audit log.** Turning 2FA on or off and connecting a provider belong to the person, not an organisation, and the audit log is per organisation. The person is emailed each time instead.
- **An owner made to set up 2FA sees no events in the door app** until they do it in the dashboard, because the door app reads the refusal as having no events.
- **Accounts made before Argon2id can't sign in.** Any local test account created with the old scrypt setup returns an error. Create a new one. No real accounts exist.
- **New routes can 404 under a running `pnpm dev`.** Next's dev server missed folders created before their files. Restart `pnpm dev`, or move the folder out and back. Production builds aren't affected.
- **Renaming a file that `instrumentation.ts` imports needs a `pnpm dev` restart.** Next loads that file once, at server start, so a rename leaves the running server resolving a module that no longer exists and **every route in that app answers 500**, not just the one that changed. It happened on 6 November 2026: `sentry.server.config.ts` became `sentry-server.ts` to satisfy `import-x/extensions`, which rejects both a `.js` specifier and the `.config` in the middle of the name, and all three Next apps served `Module not found: Can't resolve './sentry.server.config.js'` until they were restarted. The source was correct the whole time. If the three apps 500 everywhere at once while the API is healthy, this is why.
- **Browser tests can still fail on a busy machine.** Each failure in parallel runs has been load: a page or step outrunning its time limit, never the same test twice. Limits are now 10 seconds a step and 60 a test, which made the last ones pass. Another project's Docker containers running at the same time slow it noticeably.
- **Each dashboard render still costs a few API calls.** A full page load asks for who you are, the bell and the event list, plus the page's own data, and an event's pages add the event and its readiness. `router.refresh()`, after a save or a live update, pays the same again. Measured on production builds with a fixed journey, decision 286 took it from 106 calls to 58, and a whole browser test run from 5,838 to 3,927. What's left worth doing: readiness reloads every ticket's stock on each event page, and the overview and ticket board ask for categories, tickets and pools separately.
- **Only `pnpm test:e2e:dev` leaves anything behind.** `pnpm test:e2e` works in a database it drops at the start of the next run, so its `e2e-*@example.com` and `invited-*@example.com` users, its events and its audit entries all go with it. The dev run still adds them to the owner's database, and `pnpm db:reset` is the way back. The Playwright teardown that removes test events stays, because it is the dev run's only clean-up.
- **The load target is unproven.** k6 through Docker proves 100 buyers for 1 ticket gives 1 sale. Docker Desktop's bridge drops connections above about that, so a plain script on the host ran 500 and 1,000 buyers instead: exact holds, no failures, about 195 holds a second, with most buyers waiting 3 to 5 seconds. That's the dev build on a laptop, against doc 03's 200 holds a second, 1,000 concurrent buyers and 300ms p95. A proper run needs k6 on the host against a production build.
- **Real payment webhooks work, and real account webhooks are only half proven.** With `pnpm stripe:listen`, a test payment with no browser open reached an order, tickets and an email. Real `v2.core.account` events arrive with valid signatures, but all so far were ignored, because they came during account creation, before the app had saved the account. An account changing status after that has only run with signed test events. Settings still refreshes the status for an owner.
- **Webhooks only reach this machine while `pnpm stripe:listen` runs.** `pnpm dev` doesn't start it. Without it, a buyer who closes the tab gets their order from reconciliation, 5 to 15 minutes later.
- **Finance and admins can see a payout status up to an hour old,** if no webhook arrives, until the hourly refresh or an owner opening Settings.
- **Sortable tables log a hydration warning in development.** React Aria renders `aria-sort="none"` on the server and leaves it off in the browser, so Next's dev badge can show "1 Issue" on list pages. Nothing changes on screen, and it's in the library's output, not ours.
- **The sidebar's event picker lists the newest 100 events by start date,** and the event filters and Finance's names read the same list. An event past that still works by its address, and the picker reads "Choose an event". It needs server search once an organiser gets near that many.
- **Rate limits are off locally,** through `RATE_LIMITS=off` in `.env`, because tests all come from one address. New clones get it from `.env.example`. Deployed environments are on by default.
- **Bulk codes can't be deleted together.** A batch can be paused, and unused codes deleted one at a time.
- **Going back from checkout leaves the earlier hold in place.** Continue starts a new one, and the first lapses after 15 minutes, so a buyer who goes back on the last ticket can be told it's gone until then.
- **The favicons and share image use the provisional mark.** Replace them once the brand identity is decided, which is on the owner's list. An event's share image is its cover, and one with no cover falls back to the site's.
- **A restricted account's events stay listed.** Checkout refuses anything with a price as soon as the buyer chooses Continue, before any hold, and again before payment. Free tickets still go through. The event page itself doesn't yet say paid tickets are unavailable.
- **Reconnecting Stripe with a checkout mid-payment.** Checkouts don't store their Stripe account, so if an organiser reconnects with a new account while a buyer is paying on the old one, cancelling or reconciling that payment asks the new account and fails. It needs a closed account and a reconnect inside one checkout's 25 minutes.
- **A missed webhook is logged, and now reported.** Reconciliation logs each one it finds as an error, and a job that runs out of retries reaches Sentry through `ReportingWorkerHost`. Nothing alerts anyone until the owner sets `SENTRY_DSN` and an alert rule on that project (doc 16).
- **The seeded stand-in account warns every hour.** With a Stripe key set, the hourly refresh can't find `acct_seeded_riverside` at Stripe, and logs a warning for it. It changes nothing.
- **There's no nightly financial reconciliation.** Doc 07's comparison of totals with Stripe's balance transactions comes with Phase 4's financial reports. Refunds already settle through their own sweep each minute.
- **Settings has no link to the Stripe Dashboard,** and only an owner can connect (doc 14, decision 122).
- **A cancelled event's refunds wait for someone to press Refund everyone** (decision 203). The owner, admins and finance are emailed once, and the bell shows what's owed until it's paid back (decision 281). There's no reminder email after that.
- **Cancelling an order keeps the money and takes it out of every total,** because cancelled orders aren't counted. An organiser who keeps a cancelled order's money sees less in Revenue than Stripe does.
- **Partly refunded orders can't be cancelled,** as doc 06's states say. Refund the rest instead.
- **A refund Stripe fails after succeeding leaves its tickets void,** and the order reads Paid or Partly refunded. Only the audit log and the drawer's Refunds section show it, and the buyer isn't told. This should be very rare.
- **Revenue by ticket doesn't reflect refunds by amount,** which touch no single line, though the order and event totals do.
- **The door app has never run on a real phone or real camera.** Browser tests feed real QR frames to the real reader through a simulated camera, and use Chrome's offline switch. HTTPS is needed for a phone, and doc 16's outdoor test and its iOS question are still to do.
- **Offline scanning lets a used or refunded ticket in at that door.** Sync flags it, but nobody is stopped. It stops after 12 hours without signal.
- **The door app's encryption guards copied files, not an unlocked phone.** Anyone holding a signed-in phone can read that event's names and door codes on screen.
- **Undo needs signal,** and a buyer's name changed in the dashboard reaches phones only when their manifest is next fetched in full, which happens after signing in again or after 12 hours offline.
- **The service worker only runs in a production build.** `pnpm dev` doesn't register it, so reloading with no signal only works after `pnpm build` and `next start`. That ran once, by hand, in this session.
- **Door staff are assigned per event, with no invite flow for it.** Invite them in Team, then add them on the event's Door page.
- **There's no live attendance page beyond the Door page's figures,** and no report of conflicts across devices beyond the count and each order's timeline.
- **Door staff see no health-related answers,** so nothing tells them someone needs a wheelchair space. See doc 16.
- **No browser test covers the door's "Not for today" screen.** Entry windows are enforced now, online and offline (decision 320), and the logic is proved by unit tests on the shared rule and the offline path and by integration tests on the server path, each checked by breaking the implementation first. What no test covers is the screen itself: a seeded ticket with a window would either be a time bomb, since the seed's day passes are fixed to July 2027, or a fixture with a deliberately closed window sitting oddly in the owner's demo data. **`pnpm test:e2e` has not been run against this slice at all** — the owner skipped it — so nothing has exercised the door app end to end since entry windows landed; run it before trusting the suite. The risk is small — the door app's `Record<ScanOutcome, …>` makes the outcome a compile error until it is handled, so what is untested is one line of copy and the formatted window under it. Doc 19 says how to see it by hand.
- **There are no attendance reports or gates.** Only the count at the top of the scanner. Both are Phase 4.
- **A scanned ticket's PDF and QR still show as usable,** because a ticket page doesn't read scans.
- **Editing a buyer's email doesn't withdraw links already sent,** and doesn't update the hash behind a promo code's per-customer limit.
- **PDF tickets use a built-in font,** so names outside Latin characters print as question marks. A TTF needs bundling before non-Latin audiences. The cover is fetched on each render, and left out if it takes over 3 seconds.
- **Refund and disconnect events need configuring at Stripe** at the release gate: `refund.*` and `account.application.deauthorized` on the Connect endpoint, and `v2.core.account.closed` on the accounts event destination.
- **A bulk refund has no pause, and starts whatever the Stripe balance.** If it runs out, the rest fail, and the retry picks them up. Refunds go one at a time, so a very large event takes a while. It hasn't run above a handful of orders.
- **Bulk refund emails and tickets can't be held back.** Each buyer is emailed as their refund finishes.
- **Seeded orders can't be refunded,** because they have no Stripe payment. They can be cancelled.
- **Tickets, options and pools can still be edited on a cancelled or archived event.** Only the event's own details are locked. Nothing can be sold, so it's harmless, but those screens still offer their controls.
- **Archiving and cancelling can't be undone,** even by a mistake. Each asks first, and cancelling needs the event's name. See doc 14, decision 092.
- **Scheduled publishes can be up to a minute late,** and only run while a worker is up. After downtime, overdue events publish on the next run, or fail if the event has ended. Job failures are logged, and there's no dead-letter alert yet (doc 07).
- **A scheduled time has no warning in the event's checklist or the ticket pages.** Pausing the last ticket shows on the notice, not at the moment of pausing.
- **The preview uses the dashboard's type,** not the storefront's, and doesn't count required options in its prices, so a ticket with a paid required choice reads higher on the live page. It shows no options, add-ons or checkout. Unsaved images aren't in it, because images save as they're chosen. There's no phone-sized frame on a wide screen, and no link to share. See doc 14, decision 115.
- **The preview's prices are an estimate from the browser,** because the fee choice may not be saved. `packages/pricing` is the same code the API uses.
- **Publishing can race a ticket change.** Readiness is checked just before the write, so pausing the last ticket at the same moment could publish an event with nothing on sale. Nothing breaks, and the organiser sees it on the overview.
- **Copying an event can leave image files behind.** If the database step fails after files were copied, they go unused. A source image missing from storage makes the copy fail, which only happens locally after deleting the `storage-data` volume.
- **Ticket dates move by an exact gap, not by wall-clock time.** A date on the other side of a clock change from the event moves by an hour. Check dates after copying across a large gap. See doc 16.
- **Prices copy as they are.** Nothing suggests next year's prices.
- **Unused images stay for 30 days.** The daily media sweep removes unfinished uploads after a day, and images nothing shows after 30 days, so a replaced cover stays in sent emails for a month (decision 283). Until then they count towards an event's 200. The uploads bucket also needs a one-day expiry rule at the release gate (doc 10).
- **Image storage is unproven on R2, and the API image hasn't been rebuilt with `sharp`.** Both wait for the release gate. See docs 10 and 16.
- **Organisation logos (doc 03) aren't built.** The event page shows the event's own logo.
- **Local data needs a matching volume.** Deleting the `storage-data` Docker volume alone leaves seeded events pointing at missing images.
- **Wallet buttons are built, and have never appeared.** They need HTTPS and a phone or browser with a wallet. The API now registers the storefront's domain on each connected account during its refresh, skipping localhost, and that has only run against a stand-in for Stripe. If Stripe wants Apple's domain file, doc 17 says where it goes.
- **Only plain card payments have run on real Stripe.** Order ME-9KTU5U paid £20.65 with Stripe's test card, with a 65p application fee on New festival's account. Order ME-F93T5E applied a code after payment had started: Stripe's first payment was replaced, and it charged £18.62 with a 62p fee. 3D Secure and declined cards are unproven in the buyer's flow.
- **Stripe's form also offers Pay by Bank, Klarna, Revolut Pay and Amazon Pay,** because `automatic_payment_methods` follows the organiser's account. Doc 03 only plans cards and wallets for M1. Decide which to allow.
- **Orders paid before ticketing existed have no tickets or email.** Their `order.paid` was published with nobody listening. This only affects local test orders such as ME-9KTU5U.
- **Anyone with an order's link can see its tickets,** and a stolen link can't be revoked yet, which Find My Tickets doesn't change, because its tokens are the same ones.
- **Find My Tickets misses orders under an old address.** After an organiser edits a buyer's email, only the new one finds the order. Attendees can't use it at all (decision 211).
- **Lookup requests put the address in the outbox** as plain text, because the handler has to email it. The row is deleted 7 days after it is published (decision 300), so the address doesn't stay for good.
- **`TICKET_SIGNING_SECRET` must never change.** Losing it voids every ticket. It needs careful backup at the release gate.
- **The QR code is plain, with no rotating anti-screenshot option** or wallet pass yet.
- **Order timelines stop at the newest 200 entries.** Only downloading an order's PDF over and over could reach that. Orders older than the timeline show one email however many went.
- **Riverside can read 1,239 sold, not the seeded 1,240,** until a `pnpm db:reset`, which put it back to 1,240 on 6 November. Order ME-EG5K8B was cancelled by hand as Admin with its place returned, and `pnpm db:seed` alone doesn't put it back: `seedOrders` writes orders straight to the tables to add up to the hand-set `pool.sold`, and skips an event that already has them. Browser tests read the figure rather than expecting 1,240.
- **The payment step's heading focus hasn't run in a browser test,** because Riverside's stand-in Stripe account never reaches it. The owner's test covers it on First Real Sale.
- **No screen reader pass has been done on checkout.** axe and a keyboard-only test pass. Doc 04's VoiceOver pass is in the owner's test, and Phase 8's audit.
- **Buyers can't change attendees after paying.** Only organisers can, from the drawer. Changing an email doesn't withdraw the ticket already sent, because decision 209 leaves every copy working, and the first scan wins.
- **Attendee emails aren't resent with Resend email,** which goes to the buyer only. Each ticket has its own send in the drawer.
- **The attendee form has no email typo check.** Buyers get `suggestEmail` on their own address, and a mistyped friend's address fails with no sign to the buyer.
- **Attendee names use the PDF's built-in font,** as buyer names do, so non-Latin names print as question marks.
- **Whole-order and per-ticket answers still belong to the buyer's line.** Two attendees on one line share its answers, so sizes for different people stay as two lines.
- **A cancelled event's orders count in Revenue until they're refunded,** because the money is still with the organiser. The bell says what's owed.
- **Donation tickets charge their minimum.** Buyers can't choose to give more yet.
- **The 30 days for deleting health-related answers is waiting on the solicitor** (doc 16). The job runs daily, and door staff have no way to see them yet, which check-in needs.
- **There is no bot check on checkout.** Open checkouts are limited to three per device and ten per address (decision 308), and requests to 20 a minute per address, but nothing proves a buyer is a person. Cloudflare Turnstile is the plan: it needs keys the owner doesn't have, it would need `https://challenges.cloudflare.com` added to the storefront's script and frame policy, and it sits on the path to a purchase, so it wants its own owner test. Until then a script with rotating addresses can still hoard capacity.
- **A device that blocks `localStorage` looks like a new device each time,** so the per-device hold limit does nothing for it. The address limit still applies. Private browsing and a cleared storage behave the same way, which is accepted.
- **`TRUSTED_PROXIES` decides the address limit as well as the rate limits now.** Unset behind a proxy, every buyer in the world shares one address and the tenth open checkout anywhere refuses everyone. Set it at the release gate (doc 10).
- **An event is listed only if its organiser asked and staff approved** (decision 307). An organiser who expects to be on the home page and left the switch off will not be, and nothing tells them. The switch is in the event editor's Sales rules tab.
- **Event edits take up to a minute to reach the public page,** and a page that's just been published can stay missing for about 10 seconds. Prices and ticket states are always live. See doc 14, decision 118.
- **The event page has no location map, lineup, FAQs, add to calendar, organiser page or event theming.** Measured against doc 11 with Lighthouse's mobile settings, LCP is 1.68s and CLS 0.02, inside budget, and its JavaScript is 308 KB gzipped, twice the 150 KB budget (doc 16). Covers are resized for each screen.
- **Public event reads have no rate limit,** because the Next server reads them for everyone. `Cache-Control` on availability does nothing until a CDN sits in front, and limits belong there at the release gate.
- **The first visit to an event renders on request.** Only a placeholder path is built ahead, so nothing is prerendered per event, and this hasn't been load tested.
- **Options are asked oldest first,** and can't be reordered yet. Attaching one to many tickets means editing each ticket, because there's no way to do it from the option.
- **`pnpm audit` reports 3 high js-yaml advisories,** through `@hey-api/openapi-ts`, a build-time tool. They were there before this work. Check for an upgrade.
- **Unlisted tickets have no link yet.** A code can be limited to an unlisted ticket, but nothing reveals that ticket to a buyer until the storefront exists.
- **Ticket types and pools can't be deleted yet.** Edits fix mistakes for now. Deleting needs rules for tickets that have sold, so it comes with orders.
- **With several shared pools, the overview's Sold figure shows the largest one only.** Coming up leaves out releases, which have no date.
- **The VAT a booking fee carries is still open** (doc 16). The organisation's rate is captured when a checkout is created and stored on the order and each item, and `packages/pricing` works out the portion inside the ticket price; a rate changed afterwards doesn't touch orders already taken, which a test in `checkout-payment.test.ts` proves. The booking fee is left out of that figure, because it is Mela's supply, not the organiser's.
- **VAT numbers are checked for format only,** and there's one rate per organisation, so a ticket and an add-on can't differ. Both are for the accountant (doc 16). The rates are hard-coded, so a change in the law needs a release.
- **New events always start by passing the fee on.** There's no organisation-wide default, and it can only be chosen per event.
- **Seeded VAT only applies until the VAT settings are first changed.** `pnpm db:seed` sees the audit entry and leaves the owner's choice alone.
- **Events can't be deleted, and multi-day scheduling doesn't exist.** Each event has exactly one occurrence.
- **Event managers and door staff are assigned on each event's Door page, not when they're invited.** Invite them in Team first. Someone with a pending invitation can't be assigned yet. Existing event managers see no events until an owner or admin adds them, which only matters for local test accounts: `pnpm db:seed` puts Eve on Riverside and Community Picnic.
- **The legal pages are unreviewed drafts.** `/terms`, `/organiser-terms`, `/privacy` and `/cookies` are written, linked from every footer and accepted at checkout (decision 303), and **no solicitor has seen a word of them.** They were written to describe what the code actually does, so they are honest, but they are not advice and they have not been checked against UK consumer law, the data processing terms an organiser is entitled to, or the liability caps they claim. Doc 16 lists the specific questions.
- **The legal pages name no company until `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS` are set.** A UK trading website must name the entity behind it, with a company number and registered office for a limited company. The pages and the footer show the details the moment those two settings exist, and show nothing until then. The trading entity is still undecided (doc 16).
- **Two things the terms commit to that the code should be checked against.** The ticket terms say a cancelled event is refunded in full "including our booking fee", which matches what the code does: a cancelled event's bulk refund sets `includeFees: true`. They also say our fee is not returned on a refund an organiser simply chooses to make, which matches the refund form's default. If either default changes, the terms have to change with it.
- **The marketing pages have no help docs and no case studies yet.**
- **The marketing claims are unreviewed.** The fee is doc 01's hypothesis, and every claim needs the owner's approval before anything is public (doc 16).
- **The hero's live Orders figure is an illustration.** Its names and codes are made up, and it says nothing about real sales.
- **Live updates only reach the dashboard.** The storefront's ticket list and the door app still poll or read on load. A sold-out ticket shows to buyers on their next reload.
- **A live signal is lost while Redis or the API restarts,** until the screen reconnects and reads again. Nothing else catches a single dropped message, by decision 227.
- **Forms, settings and the ticket board don't update live,** on purpose (decision 230). Reopen them to see someone else's change.
- **Guests change the Sold figure, and nothing else says how many of it are guests.** Sold comes from the pools, which count every place taken. The guest list shows its own "places given", but the overview doesn't split them out.
- **Guests aren't asked a ticket's options,** such as a size, and an option's own stock isn't taken (decision 243).
- **Guests can't be moved to another ticket or quantity.** Take them off and add them again.
- **A large guest upload hasn't been timed.** It's one transaction of up to 2,000 guests, then tickets are issued in the request. See doc 16.
- **Revoking a guest never emails them,** and nothing tells a guest their place was taken back.
- **Guest list changes reach the Guest list page live only through the `orders` and `checkin` topics,** so a second organiser's edit to a note shows on their next refresh, as other forms do.
- **`pnpm db:seed` under a running `pnpm dev` left the API without a port once,** because seeding rebuilds `apps/api/dist`. Touching `apps/api/dist/main-http.js` made `node --watch` start it again. If that doesn't work, restart `pnpm dev`.
- **Sessions can share this checkout.** Before committing, check `git status` and stage only your own files. Check `ListAgents` before restarting `pnpm dev`, because a restart affects every session. Building `apps/api` clears the `dist` a running `pnpm dev` uses, which stops the API until it's restarted.
- **A stale Turbopack cache can reload pages forever.** Installing a package while `pnpm dev` runs left it sending `HMR hash mismatch` about five times a second, and forms never hydrated. Stop `pnpm dev`, delete `apps/dashboard/.next`, and start it again.
- **A ticket status changed on screen stays changed.** `seedEvent` returns early for an event that already has its first category, so `seedCatalog` never runs again. That is deliberate, so a second seed can't overwrite an organiser's own choices, and `pnpm db:reset` is the way back. It's why Tote Bag read as on sale rather than paused from 31 October until the reset on 6 November. The same entry used to name Weekend + Camping too, wrongly: it is seeded `ACTIVE`, and the reset confirms it.
- **Attendee reports have no photos.** A photo of a lost bag would help matching, but public uploads from people with no account need their own abuse and storage rules. Describe the item in words for now.
- **Nothing deletes attendee reports yet.** They hold contact details and can hold health or safety information. How long to keep them is an open question for the solicitor (doc 16).
- **Only safety reports email the team.** Everything else waits in the Issues inbox and the bell, by decision 268. There's no per-person unread state, and the door app doesn't show reports.
- **A leaked report link is replaced by hand.** Raising `link_version` works, and nothing in the dashboard does it yet.
- **Issue references aren't in ⌘K search.** Search the Issues page instead.
- **Organisations can't be edited or deleted yet.**
- **Emails have only been seen in Mailpit and a browser.** Gmail, Outlook and Apple Mail render differently, and none has been tried. Web fonts load in Apple Mail and some others, and the rest use system fonts. Do a real-inbox pass with Resend at the release gate (doc 16).
- **Buyer emails have no reply-to.** Organisations have no support address yet, so replies go to the sending address. The footer names the organiser (doc 16).
- **The email footer has no company details,** because there's no company yet. UK business email needs its name, number and registered office (doc 16).
- **Only team emails switch organisation.** Links in team notices and the payouts email go through `/switch`, which makes their organisation active (decision 284). Account emails, such as two-step and welcome, are about the person and link straight in. The switch isn't in a browser test, because those share one admin session and switching it would move the other tests.
- **Named holders get no reminder,** only the buyer. Reminders also skip guests added without email.
- **A team notice can repeat** for the first recipients if a later send fails, because the outbox retries the whole handler (doc 16).
- **Email goes to Resend wherever `RESEND_API_KEY` is set, and to Mailpit otherwise** (doc 14, decisions 096 and 302). Production refuses to boot without the key. Delivery failures retry 5 times over about 2 minutes, then stop, and the organiser isn't told; the failure now reaches Sentry. **Resend has never sent a real email from this codebase:** the transport is covered by unit tests against a stubbed `fetch`, and the first real send is the owner's, after a domain is verified. Until a domain is verified Resend will only deliver to the owner's own account address, so a real buyer would get nothing.
- **An email can be sent twice if a later recipient's send fails,** because the outbox retries the whole handler and nothing carries an idempotency key. Resend accepts an `Idempotency-Key` header, and the outbox event id would be a stable one, but the registry hands a handler only the payload, not the event. Worth doing if a repeat is ever seen.
- **Invitations are limited to 20 a minute per person,** with nothing longer-term. A daily limit may be worth adding once real organisers use it.
- **Exports download in the request, not by expiring link.** Doc 09 asks for signed links that expire. That comes with Phase 4's reporting module, when exports get large enough to build in the background (decision 263).
- **The audit log covers team changes, event lifecycle and scheduling, promo codes, fee mode, VAT, order actions and exports only.** Ticket price changes and other event edits aren't recorded. Exports and impersonation join as they're built, and each must call `AuditLog.record` in its own transaction.
- **A `pnpm test:e2e:dev` run stays in the local audit log.** It's append-only, so entries such as "Archived E2E Audited…" sit in Riverside Events for good, and only `pnpm db:reset` clears them. `pnpm test:e2e` writes them to its own database instead. This is still why nothing on a production database may ever run these tests.
- **IP addresses depend on `TRUSTED_PROXIES`.** Unset, the API trusts no forwarded address, which is safe and right locally. Behind a host's proxy it must be set at the release gate (doc 10), or every audit entry and limit uses the proxy's address. Server-rendered pages call the API as the Next.js server, without the browser's address, which only matters once a server-rendered call is limited.
- **The audit log keeps personal data with no retention rule yet.** See doc 16.
- **Owners can't be changed, removed or transferred,** and nobody can leave an organisation by themselves (doc 14, decision 097).
- **Accepted and expired invitations aren't cleaned up.** They stay in the table, and only pending ones are listed.
- **The invite page doesn't fill in the email on sign-up,** so a new person types the invited address themselves. Using a different one reaches the "signed in as" message.
- **Better Auth's organization routes stay closed,** apart from `set-active`. Invitations use its table shape, but none of its code.
- **Module boundary rule 2 has no automated check.** See doc 16.


### The payment step cannot be reached at all, so the Pay button is unreviewable

**This is the blocker, and it is not about the button.** `pnpm db:seed` connects Riverside Events
to `acct_seeded_riverside` (`apps/api/src/seed/shared.ts`), which is not a Stripe account. Stripe
refuses a PaymentIntent on behalf of it, `checkout-payments.service.ts` catches that and throws
`PaymentsUnavailableError(NOT_CHARGED)`, and the buyer gets a 409:

```
{"code":"PAYMENTS_UNAVAILABLE","title":"This organiser can't take payments right now",
 "detail":"You haven't been charged. Try again shortly.","status":409}
```

Measured, not inferred: that body came off the wire on 7 November 2026 after filling the details
form on `/e/riverside-festival-2027`. So **no paid checkout in development can get past "Your
details"**, and nothing downstream of it — the Pay button, Stripe Elements, the express wallets,
the confirming screen, the real confirmation burst — has ever been seen by anyone. This is older
than the button work and affects every future change to that half of checkout.

**What covers the button meanwhile.** `apps/web/src/components/checkout/pay-button.spec.tsx`
renders it in real Chromium and asserts what it promises: one accessible name at a time, and a
width that cannot change between states. It writes the three states to `.vitest/pay-button/` for
a person to look at. The canvas assertions went with the field itself (doc 14, decision 355); of
the three defects that work found, the one that still matters is the "Loading" that leaked into
the accessible name from HeroUI's spinner, and that is still covered here.

**What is still unknown.** How the button reads in the page rather than on a test harness: against
the order summary beside it, under the hold timer, and with Stripe's own Elements above it.

**How to settle it.** The owner connects a Stripe **test mode** Connect account to the seeded
organisation and the seed points at it instead of `acct_seeded_riverside`. Doc 17 has how to get
one. `pnpm prove:payment-plan <acct_id>` already takes a real account id, so the project assumes
one exists for other work.

### Small widths: what the responsive pass did not fix

The drawers, the breadcrumbs, the event page's sideways slide and the toolbar filters were fixed
(doc 14, decisions 359 to 363). These were found in the same pass and deliberately left:

- **A long email shreds mid-word in a list.** Every table that shows one — Orders, Audience,
  Attendees, Guest list, Audit log, the platform tables — puts it under the name with
  `break-all`, so `sam.seacole.379@example.com` becomes three or four lines on a phone, and a
  cramped Buyer column even on a desktop. `break-all` is doing that on purpose: it makes the
  column's minimum width one character, which is the only reason the table fits a phone at all.
  Swapping it for `break-words` would size the column to the whole address and push every mobile
  table into sideways scrolling, which is worse. The honest fix is a card layout for a table below
  `sm`, which is its own piece of work.
- **Touch targets below 44px.** Doc 04 asks for 44px. The navbar's menu, notifications and account
  buttons are 36, 36 and 32; a table's row-action button is 36; the storefront's theme control is
  28 a segment. All clear WCAG 2.5.8's 24px minimum, so this is the project's own standard, not a
  conformance failure. Decision 360 widened the one that mattered most — an overlay's close
  button, now the only exit from a full-screen sheet. Doing it everywhere needs care: these
  controls sit 8px apart, so a blanket invisible hit area would overlap its neighbour and the
  wrong thing would be tapped.
- **A landscape phone has very little drawer left.** At 812 x 375 the order drawer's header and
  actions take about 150px of the 375px height, leaving 163px of scrolling body. It works, and no
  change was made, because `sm` applies at that width and a dashboard in phone landscape is rare.
- **Nothing automated checks any of this.** No test asserts a viewport width other than the two
  `test.use({ viewport: { width: 375 ... } })` blocks in `shell.spec.ts` and `storefront.spec.ts`,
  and neither looks at layout. Everything above was measured by hand in a browser.

## Waiting on the owner

These don't block local development. Each one is needed at the point shown.

| Needed | When |
|---|---|
| Decide whether the event page's 150 KB JavaScript budget stays, which this stack can't meet at 308 KB, or changes (doc 16) | Before launch |
| Check Vercel's image optimisation allowance, or choose a Cloudflare image loader (doc 16) | Release gate |
| Choose whether buyers may use Klarna, Revolut Pay, Amazon Pay and Pay by Bank, which Stripe's card form offers | Before release |
| Say whether Riverside's mixed-up board was your own test: Weekend Parking is under Camping, and Sunday Day Pass is under Parking. It's left as it is | Next time you're testing |
| Google OAuth client id and secret, in `.env` (doc 17) | Google sign-in, now |
| Join the Apple Developer Program (99 USD a year) and make the Services ID and key (doc 17) | Apple sign-in, at staging |
| Open the release gate, and create the GitHub repository | When the MVP is built end to end |
| Accounts: Vercel, Railway, Neon, Cloudflare, Sentry, Resend | Release gate |
| Create the Neon project on PostgreSQL 18, or say if only 17 is offered | Release gate |
| Licence decision (doc 14, decision 021) | Before the repo goes public |
| Which docs stay out of the public repo | Before the repo goes public |
| Brand identity and logo | Phase 0 |

