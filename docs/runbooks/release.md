# Releasing to production

**You are here if:** a finished, owner-tested change is pushed to `main` and should go live. Until
Mela earns money and has real customers, a push deploys nothing and runs no CI (decision 614), so
this is the only way code reaches `melatickets.com`.

## Before you release

1. **`pnpm gate` passes on this commit** (decision 800). It runs `pnpm check`, `pnpm coverage`,
   `pnpm build` and `pnpm test:e2e`, refuses a dirty tree or a `pnpm dev` running from the same
   checkout (one from another checkout is left running, decision 915), and stamps the commit;
   `pnpm release` refuses a commit without the stamp unless given `--skip-gate`. The stamp lives
   in the shared git directory, so a gate run in a worktree of the commit counts.
   **It doesn't repeat itself** (decision 1102): a step that passed on the same inputs is skipped,
   so after a failure run `pnpm gate` again once it is fixed, and a docs-only commit gates in
   seconds. `pnpm gate --fresh` runs every step. A browser test that passed only on its retry is
   flaky, not failed: the gate names it at the end and in `mela-gate/flaky.log`, for fixing.
   For a change you want checked on a clean machine as well, `gh workflow run ci.yml --ref main`
   runs CI by hand, at about 55 of the month's 2,000 private-repository minutes. To keep
   `pnpm dev` up, run the gate in a worktree of the commit instead, with `.env` and `.env.e2e`
   copied in, `pnpm install --frozen-lockfile`, and `next typegen` for each app first (doc 11,
   "Traps").
2. **It is pushed, and the tree is clean.** `pnpm release` deploys the commit GitHub has, built by
   Railway and Vercel from GitHub, not the files on this machine. It refuses a dirty tree, another
   branch, or a HEAD that GitHub lacks.
3. **A migration in it is backward compatible**, so the old code runs against the new schema while
   the release rolls out (decision 600). `pnpm check:migrations` is part of `pnpm check`.
4. **The old deployment gets time to stop.** Railway gives a replaced deployment
   `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` between SIGTERM and SIGKILL, and **its default is 0**, so
   without it the graceful shutdown of decisions 460 and 461 never runs: requests in flight, a
   payment confirmation among them, are cut, and the worker's running jobs are killed and run again
   about 30 seconds later. Set on 14 November 2026 to 30 on `api` and 60 on `worker`; if a
   service is ever recreated, check it again with `pnpm ops railway variables --service api --json`,
   looking for that one name.

## Release

```bash
pnpm release all
```

| Target | What it deploys |
|---|---|
| `all` | `api`, then `worker`, `web`, `dashboard` and `door` together |
| `backend` | `api`, then `worker`, on Railway |
| `frontends` | `web`, `dashboard` and `door` together, on Vercel |
| `api`, `worker`, `web`, `dashboard`, `door` | Just those: `api` first if it is named, the rest together |

The API goes first and must reach `SUCCESS` before anything else starts: its pre-deploy step runs
`prisma migrate deploy`, and a frontend that is newer than the API broke the whole signed-in
dashboard on 12 November 2026 (doc 20). The worker and the three apps then start together, since
each needs only the API's schema; on Vercel's Hobby plan the apps still build one at a time. Each
line it prints is a state change. A failed API stops the release; a failure among the rest lets the
others finish, then names every one that failed, with the command that shows why.

**An app fails in `pnpm install` with `ERR_PNPM_HOIST_PATTERN_DIFF`** when the workspace's hoist
settings changed since its last build: Vercel restored the old `node_modules`. Release that app
again with `--no-build-cache` (decision 1075); the build after it uses the cache again.

**Release only what changed.** A docs-only commit needs nothing. A change under `apps/api` or
`packages/` needs `backend`, and `frontends` too if an app reads what changed. A change only under
`apps/web`, `apps/dashboard` or `apps/door` needs that app.

## After

1. `https://melatickets.com`, `https://app.melatickets.com` and `https://door.melatickets.com`
   load, and `pnpm ops railway logs --service api` shows no errors since the deploy.
2. `pnpm ops sentry issue list mela-ks/` shows nothing new. Don't trust the `version` on
   `/health/ready` yet: it is `RELEASE`, a fixed value on Railway (doc 20). The commit Railway
   deployed is in `pnpm ops railway deployment list --service api`'s details, and the release's own
   last line names it.
3. For a change to checkout, buy a test ticket (Stripe is in test mode).

## Rolling back

`runbooks/bad-deployment.md` has the whole procedure. The commands:

- **API or worker:** `pnpm ops railway deployment list --service api`, take the last `SUCCESS`
  before the bad one, then
  `pnpm ops railway api 'mutation { deploymentRollback(id: "<deployment id>") }'`. Do the worker
  the same way.
- **An app:** `pnpm ops vercel ls --cwd apps/web`, then
  `pnpm ops vercel rollback <previous deployment url> --cwd apps/web`.

## Turning automatic deploys back on

When there is money for CI and customers to protect, decision 614 is reversed in three places:

1. `.github/workflows/ci.yml`: put `on: push: branches: [main]` back, with the `paths-ignore` for
   `docs/**` and `**/*.md` it had.
2. The three `vercel.json`: remove `"git": { "deploymentEnabled": false }`, and restore
   `"ignoreCommand": "npx turbo-ignore"` (decision 611).
3. Railway: give `api` and `worker` a deployment trigger again, branch `main` on the GitHub
   repository `sarojadhikari076/mela`, ideally with Wait for CI on, through the service's settings
   or the API's `deploymentTriggerCreate`. On 13 November 2026 each had one with Wait for CI off,
   which is why the frontends could run ahead of the API.
