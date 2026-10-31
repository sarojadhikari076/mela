# Project Status

The live state of the build, loaded automatically into every AI session. Update it in every slice commit, and keep it short: details belong in the other docs and Git history.

## Now

- **Phase:** 0, Foundations. In progress.
- **Next milestone:** M1, Demo slice.
- **Feature in progress:** Phase 0 foundations.
- **Code:** Monorepo tooling, shared packages and the NestJS API (HTTP and worker processes). The web apps are next.

## Next step

Continue Phase 0 in `docs/12-roadmap-delivery-plan.md`:

1. Scaffold `web`, `dashboard` and the remaining shared packages.
2. Work through the rest of the Phase 0 checklist in order.

## Built and verified

Nothing yet.

## Built, waiting for the owner to test

Nothing yet.

## Known problems

None in code yet.

**Unproven:** the tested versions in doc 05 passed a clean install, a strict compile and a production build. Prisma with Neon, Better Auth and BullMQ haven't been run yet. Phase 0 proves them.

## Waiting on the owner

These don't block local development. Each one is needed at the point shown.

| Needed | When |
|---|---|
| GitHub repository | First push |
| Accounts: Vercel, Railway, Neon, Cloudflare, Sentry, Resend | Deploying to staging in Phase 0 |
| Stripe account in test mode | Phase 1 payments |
| Licence decision (doc 14, decision 021) | Before the repo goes public |
| Which docs stay out of the public repo | Before the repo goes public |
| Pick one of the three visual directions | Phase 0 |
| Brand identity and logo | Phase 0 |

## Recent sessions

Newest first. Keep the last 10.

- Planning: researched the market, wrote docs 00-16, tested the version set, and set up automatic context for AI sessions. A fresh session passed a no-briefing test.
