# Security policy

Mela sells tickets and handles money, so I take reports seriously and I would rather hear about a
problem than not.

## Reporting a vulnerability

**Email security@melatickets.com.** The repository is private for now, so GitHub's private
reporting can't reach it from outside. The live site says the same in
[`/.well-known/security.txt`](https://melatickets.com/.well-known/security.txt) (RFC 9116), which
has to be renewed before the date in its `Expires` line. Once the repository is public, its
**Security** tab's **Report a vulnerability** works too.

Please don't open a public issue for a security problem, and please don't post it anywhere public
until it's fixed.

What helps most: the version or commit, what an attacker can do, and the smallest sequence of steps
that shows it. A proof of concept is welcome but not required.

I'm one person, so I can't promise a response time. I'll acknowledge a report when I see it, tell
you what I think it is, and tell you when it's fixed. If you'd like credit, say so and I'll name you
in the fix's commit; if you'd rather not be named, that's fine too.

## Scope

In scope is the code in this repository: the API, the three web apps, the shared packages, and the
infrastructure definitions.

**The deployment at `melatickets.com` is in scope for reports and out of scope for testing.** It is
one environment holding real organisers' data, so please reproduce a problem on your own copy,
which `pnpm dev` starts in one command with seeded data, and report what you found there.

Out of scope, and please don't do it:

- Anything against third-party services this code talks to — Stripe, Resend, Cloudflare, Neon,
  Railway, Vercel. Report those to them.
- Denial of service, load testing, or anything that degrades a service for other people.
- Reports that are only the output of a scanner, with no explanation of impact.

## What I already know about

Things that look like findings but are deliberate, with the reasoning written down:

- **`.env.example` and `.env.e2e` are committed and contain credentials.** They are local
  development values — `mela`/`mela` against a Docker Postgres on a non-standard port — and the
  seed refuses to run against anything but a local database. No real secret has ever been
  committed; CI scans the full history with Gitleaks on every push.
- **The seed uses one shared weak password** for its test accounts. Same reason.
- **`'unsafe-inline'` in the Content Security Policy's `script-src`.** Event pages and the door
  app's offline shell are cached, so they can't carry a fresh nonce per response. Everything else
  in the policy still applies. See decision 280 in [the decision log](docs/14-decision-log.md).
- **One dependency advisory is accepted with a removal trigger**, listed in `auditConfig` in
  `pnpm-workspace.yaml` with the reason and the condition for removing the exception.

[`docs/20-known-problems.md`](docs/20-known-problems.md) is the full register of what's unfinished
or deliberately left, and [`docs/09-security-privacy-compliance.md`](docs/09-security-privacy-compliance.md)
is the threat model and the controls.
