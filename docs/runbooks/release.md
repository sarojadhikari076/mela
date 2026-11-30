# Releasing to production

**You are here if:** a finished, tested change is pushed to `main` and should go live. A push runs
CI and deploys nothing (ADR 0016), so a release is always a decision.

## Before you release

1. **CI has passed this commit**, or `pnpm gate` has (ADR 0016, decision 800). `CI passed` is the
   summary check on the commit in GitHub; `pnpm release` and the Release workflow ask GitHub for
   it, and accept a local gate stamp in its place. `pnpm gate` runs `pnpm check`, `pnpm coverage`,
   `pnpm test:one-connection`, `pnpm build` and `pnpm test:e2e`, refuses a dirty tree or a
   `pnpm dev` running from the same checkout, and stamps the commit in the shared git directory, so
   a gate run in a worktree counts. It skips a step that passed on the same inputs (decision 1102),
   and names a browser test that passed only on its retry as flaky. `--skip-gate` releases an
   unproven commit, for an emergency only.
2. **It is pushed, and the tree is clean.** `pnpm release` deploys the commit GitHub has, not the
   files on this machine. It refuses a dirty tree, another branch, or a HEAD that GitHub lacks.
3. **CI has published its API image.** CI's build job pushes `ghcr.io/sarojadhikari076/mela-api`,
   tagged with the commit, and the API and the worker run that image by its digest, so Railway
   builds nothing (decision 1145); Vercel builds the three apps from the commit. A release of
   `api` or `worker` reads the digest first and refuses, before anything deploys, when CI never
   published one. `--skip-gate` can't help there: run CI on `main` again (**Actions → CI → Run
   workflow**). The image must stay **public**, since Railway's plan pulls without credentials; a
   release that says GHCR "showed no" image to a reader without credentials means it was made
   private, under the package's settings on GitHub.
4. **A migration in it is backward compatible**, so the old code runs against the new schema while
   the release rolls out (decision 600). `pnpm check:migrations` is part of `pnpm check`.
5. **The old deployment gets time to stop.** Railway gives a replaced deployment
   `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` between SIGTERM and SIGKILL, and **its default is 0**, so
   without it the graceful shutdown of decisions 460 and 461 never runs: requests in flight, a
   payment confirmation among them, are cut, and the worker's running jobs are killed and run again
   about 30 seconds later. Set on 14 November 2026 to 30 on `api` and 60 on `worker`; if a
   service is ever recreated, check it again with `pnpm ops railway variables --service api --json`,
   looking for that one name.

## Release

From GitHub: **Actions → Release → Run workflow**, pick the target, and approve it if the
`production` environment asks. From a terminal:

```bash
gh workflow run release.yml -f target=all
```

The break-glass path, from a Mac with `.env.deploy`, does the same:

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
2. `pnpm ops sentry issue list mela-ks/` shows nothing new. `/health/ready`'s `version` is the
   commit the image was built from, once the fixed `RELEASE` variable is gone from Railway (doc 20);
   until then, the release's own output names the commit and the image's digest.
3. For a change to checkout, buy a test ticket (Stripe is in test mode).

## Rolling back

`runbooks/bad-deployment.md` has the whole procedure. The commands:

- **API or worker:** `pnpm ops railway deployment list --service api`, take the last `SUCCESS`
  before the bad one, then
  `pnpm ops railway api 'mutation { deploymentRollback(id: "<deployment id>") }'`. Do the worker
  the same way.
- **An app:** `pnpm ops vercel ls --cwd apps/web`, then
  `pnpm ops vercel rollback <previous deployment url> --cwd apps/web`.

## The production environment

The Release workflow runs in GitHub's `production` environment, which holds `RAILWAY_TOKEN` and
`VERCEL_TOKEN` (doc 17 says where each comes from) and can require a reviewer before a job starts.
To set or rotate a token:

```bash
gh secret set RAILWAY_TOKEN --env production
gh secret set VERCEL_TOKEN --env production
```

Deploys on push stay off in three places, so a frontend can't go out ahead of its API: each
`vercel.json` has `"git": { "deploymentEnabled": false }`, Railway's `api` and `worker` have no
deployment trigger, and `ci.yml` deploys nothing.
