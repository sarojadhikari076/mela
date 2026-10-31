# Project Status

The live state of the build, loaded automatically into every AI session. Update it in every slice commit, and keep it short: details belong in the other docs and Git history.

## Now

- **Phase:** 0, Foundations. In progress.
- **Next milestone:** M1, Demo slice.
- **Feature in progress:** Phase 0 foundations. Only the design direction is left. Everything stays on this machine until the release gate in doc 12.
- **Code:** The monorepo, the NestJS API (HTTP and worker processes), both Next.js apps, all eight shared packages, local services, commit hooks, the API image and the CI workflows.

## Next step

Finish Phase 0 in `docs/12-roadmap-delivery-plan.md`, then start Phase 1. Don't create a GitHub repository, push or deploy.

1. The owner picks a design direction: A clean and light (Luma), B photo-led with event colour (Humanitix), or C dark stage (DICE, Shotgun, Tixr). B is the recommendation.
2. Apply it as a few tokens in `packages/ui/theme.css`, on top of HeroUI's defaults, and rewrite the Visual direction section of doc 04 to match.
3. The owner tests the local stack, using the steps below.
4. Start Phase 1, Identity and tenancy.

## Built and verified

Nothing yet. Items move here once the owner has tested them.

## Built, waiting for the owner to test

**The whole local stack.** Needs Docker running.

1. Run `pnpm install`, then `pnpm dev`.
2. Open http://localhost:3000 and http://localhost:3001. Each page shows a System status card reading "All systems running", with live data from the API. That's a web page showing an API health call, as in the Phase 0 exit test, but local only.
3. Open http://localhost:4000/docs for the API reference, and http://localhost:4000/health/ready for the raw health report.
4. Stop `pnpm dev`, then run `pnpm check` and `pnpm test:integration`. Both should pass.

These passed in this session, including in a browser, and from a clean clone. The API image also ran its HTTP, worker and migration roles against the local services.

## Known problems

- **The code exists only on this machine,** until the release gate. See doc 16 for the backup advice.
- **Neon is unproven until the release gate.** Prisma transactions, parallel queries and advisory locks pass behind local PgBouncer in transaction mode, which is the same mode as Neon's pooled endpoint, but Neon itself hasn't been tested.
- **CI has never run,** and won't until the release gate. The workflows pass `actionlint`. Until then, run `pnpm check`, `pnpm test:integration` and `pnpm build` before each owner test.
- **The API image is 990 MB.** It works, but about 295 MB of it is Next.js. `better-auth` lists `next` as an optional peer dependency, and pnpm links it from the web apps elsewhere in the workspace. `autoInstallPeers: false` and re-resolving the pruned workspace didn't remove it. Look at this again with the deployment work, without using overrides.
- **ESLint is held at 9, which npm marks as unsupported.** See doc 05 and doc 16.
- **One audit exception.** `multer` has a high-severity advisory that only an override could fix now. No API route reaches it. The exception is in `pnpm-workspace.yaml`, and doc 16 says when to remove it.
- **Not wired up yet, on purpose:** Sentry (installed, needs a DSN, comes at the release gate), rate limiting (needs Redis storage), a CSP on the Next.js apps (comes with Stripe in Phase 1), and Argon2id passwords from doc 09 (Better Auth still uses its default scrypt, so change this with the Phase 1 sign-up work).
- **Module boundary rule 2 has no automated check.** See doc 16.

## Waiting on the owner

These don't block local development. Each one is needed at the point shown.

| Needed | When |
|---|---|
| Pick a design direction | Next |
| Stripe account in test mode | Phase 1 payments |
| Open the release gate, and create the GitHub repository | When the MVP is built end to end |
| Accounts: Vercel, Railway, Neon, Cloudflare, Sentry, Resend | Release gate |
| Create the Neon project on PostgreSQL 18, or say if only 17 is offered | Release gate |
| Licence decision (doc 14, decision 021) | Before the repo goes public |
| Which docs stay out of the public repo | Before the repo goes public |
| Brand identity and logo | Phase 0 |

## Recent sessions

Newest first. Keep the last 10.

- Design direction: the owner moved all pushing and deployment to a release gate after the MVP, and asked to stay close to HeroUI's defaults. Compared real ticketing sites and offered three directions.
- Phase 0 scaffold: built the monorepo, API with worker, both web apps, all shared packages, local services with PgBouncer, hooks, API image and CI workflows. Proved Better Auth and BullMQ at runtime, and Prisma behind a transaction-mode pooler. Held ESLint at 9, dropped the Nest CLI, and moved to `@hey-api/openapi-ts`, because a strict install rejected the alternatives.
- Planning: researched the market, wrote docs 00-16, tested the version set, and set up automatic context for AI sessions. A fresh session passed a no-briefing test.
