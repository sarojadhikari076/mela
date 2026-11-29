# 0009. Releases are manual and gated until Mela earns money

**Status:** Superseded by [0016](0016-public-repository-and-ci.md) · Log: 614, 800

## Context

CI minutes on a private repository ran out mid-month, and a push that deployed automatically
shipped a frontend ahead of its API. Before revenue, paying for CI isn't justified, but nothing
should reach production untested.

## Decision

A push to `main` runs nothing and deploys nothing. `pnpm gate` runs the full local gate (`check`,
`coverage`, `build`, the browser suite) and stamps the commit. `pnpm release` deploys the pushed
commit from GitHub, refuses one without the stamp, deploys the API first (its pre-deploy step runs
migrations), then the worker and the three apps together, and finally asks each site for a page.

## Consequences

- The gate is one command, so it gets run.
- Turning CI back on is a decision for when there is revenue, and the gate is what it would run.
