# 0016. The repository is public, CI runs on every push, and a release needs CI's pass

**Status:** Accepted · Supersedes [0009](0009-manual-releases.md) · Log: 1138, 1139

## Context

ADR 0009 turned CI off because a private repository's 2,000 free Actions minutes ran out in the
middle of a month, and a full run costs about 55. A local `pnpm gate` stood in for it and stamped
what could be released. That kept production safe, but it left the proof on one Mac: nobody else
could see that a commit had passed, and the gate competed with `pnpm dev`, the simulators and
other sessions for the same machine.

The repository is now public (decision 1139). Standard GitHub-hosted runners cost nothing for a
public repository, and they have 4 cores and 16 GB, double a private repository's.

## Decision

- **CI runs on every push to `main` and on every pull request**, with the same steps as
  `pnpm gate`: `check`, `coverage`, `test:one-connection`, `build` and the API image, the browser
  suite in three shards, the performance budgets, and Gitleaks over the whole history. One
  summary job, **`CI passed`**, succeeds only when every other job did. CodeQL runs on pushes, pull
  requests and weekly.
- **A release needs proof.** `scripts/release.mjs` accepts a commit that `CI passed` has passed or
  that `pnpm gate` stamped, and refuses anything else unless told `--skip-gate`.
- **Releases run in GitHub Actions.** The **Release** workflow is dispatched by hand with a
  target (`all`, `backend`, `frontends` or one service) and deploys `main`'s head through the same
  script, in the `production` environment. That environment holds the only copies of the Railway
  and Vercel tokens outside `.env.deploy`, and it can require an approval. `pnpm release` from a
  Mac stays as the break-glass path.
- **A push still deploys nothing.** Vercel's Git deployments and Railway's triggers stay off, so a
  frontend can never go out ahead of its API (doc 20, 12 November 2026). Deploying stays a
  decision, made for a finished, tested flow.
- **The API image is built once.** CI publishes the image it tested for each commit on `main`, and
  a release deploys that image by its digest; only the frontends build at release (decision 1145).

## Consequences

- Each commit on `main` shows its verdict on GitHub, to anyone, which is the point of a public
  repository that is also a portfolio.
- `pnpm gate` remains the way to prove a commit before pushing, and its stamp still counts.
- Pull requests from forks run CI with read-only permissions and no secrets; nothing in CI needs a
  secret, since every job runs against local containers and provider fakes.
- The workflows' actions are pinned to commit SHAs, and Dependabot proposes their updates weekly.
  npm versions still move by hand, as a tested set (doc 05).
