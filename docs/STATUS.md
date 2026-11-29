# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `private/docs/19-owner-test-guide.md` (git-ignored) |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**The phones' second pass is built** (24 Nov, 1082, `138ff7f7`): Material 3's type sizes, row
menus and swipes, list and pill counts, blurred short sheets, labels that focus; its API is live
(`d29739fc`). **Walked on Android** (1083): Material's scrim, menu icons, no-match words. **The
owner's iPhone has Release builds of both apps** at `711b2751` against the live demo (personal
team, 24 Nov, until 1 Dec), and **their Redmi the Android APKs** (`private/builds/2026-11-24-android-1083/`).

**Phase M, the mobile apps** (20 Nov; 966-981, ADRs 0011, 0012, doc 23): **Mela Business** (palace,
door, box office, organiser, console), then **Mela** (buyers, families, guests), on HeroUI Native.

**Built and live:** P2 (914-965), ticketing, Phase N (426-461), the site, P1 (660-730), the demo.
**What the owner decided on 18 Nov:**

- **Launch scope:** palace software in Nepal; UK and diaspora ticketing through Stripe. Khalti,
  eSewa and rupee payouts read "Coming soon" until the company, merchants and lawyer exist.
- **Production stays the demo** (`DEMO_MODE`) until the 4 Dec palace visits, then is emptied.
- **Approved:** quotes agreed in person (736), SMS waiting for staff approval (738), self-serve
  account deletion, Mela as processor for palace families' data (801), and a private repository.

## Next step

**Phase M, M1 to M5, is built** (doc 12), on the iOS simulator only: the shell (982-994), the
palace's day (995-1002), the door (1003-1007), the box office (1008), the organiser (1009-1016,
gated `ed98ea81` at 1012; R1 waits on M0's store accounts), the phone's design system (1015).
**M6 is built** (23 Nov): the account (1017), the team (1018), general and plan (1019), venue
setup (1020), branding, profile and activity (1021), sign-up (1022), payments, tax and the rupee
check (1025-1027), the start page (1028), event setup (1023) with attendees and issues (1024).
**M7, the console, is built** (1029-1032): every `/platform` page but "View as organiser". **B1 is built** (1033, 1034, 1046, 1047): accounts by code or password, in Mela and on the
storefront (`/sign-in`, `/account`). **Mela** (1035-1051, `apps/mobile`, Metro on 8082): Discover,
Search, events, checkout to Stripe's sheet, Tickets offline, links, Account; B5 (1042-1045) the
family pack; B6 (1048-1051) problems, complaints, your data and deletion, legal pages and six
pushes. B5's and B6's exit tests passed on the simulator. The storefront's account downloads and
deletes too (1052). Android (1053). One mark, no-cover posters (1054). **The audit's fixes**
(1055-1079). The gate's first run found a lock wait answered as a 500 under load, now a 503 busy
(1072); its second found a reporter's first name surviving erasure (1073); the third passed.
**Functions first** (doc 24, ADR 0013 as amended by 1105): K0's vendor waitlist built (1104), its page redesigned (1106), **gated `162b7926`**. **K1.1 is built** (1107, 1108; decided overnight for the owner's review): `places` (753 local levels, 6,743 wards), `/v1/occasions` on its own scope (`core/occasion-scope`), ceremonies by kind, the saait finder, a start code for Nepali mobiles, and the storefront's `/functions`. **K1.2's co-hosts** (1109), **K1.5's plan** (1110) and **K1.6's vendors and money** (1111) are built; **K1.3's database half is built** (1112): every palace booking with family data is mirrored as a function with the booking's id, kept by triggers. **K1's review is fixed** (1113): six faults found before any release, each with a test. **Mela shows a family's own functions** (1114), **starts one** (1115) **and keeps its plan** (1117, tested, not yet seen on the simulator), K1.7's first steps; **the plan's morning push** (1116). **Gated through `17ffa325` (1114)**; `9c2fb5b4` passed all but the palace demo, a test picking today's passed shift (fixed `3d31e799`, doc 20); `fc1b4719` then failed only on phone tests meeting across files (fixed `0484f070`, doc 20); **gated `0484f070`** in 19 min, two unrelated dashboard browser tests passing only on retry (doc 20). **K1.3 is built, with the owner (25 Nov):** the family page asks the function's live members who a number is, a lapsed hold's function hidden on every way in (1118); gifts, pages from abroad and blessings are the function's tables, no tenant client reaching them (1119); the `/v1/occasions/:id` routes come with K1.7's hub. **K1.4 under way:** the guest list and the function's event are the function's rows (1120); a function at home keeps guests and gives passes in Mela's functions organisation, on the web and in Mela (1121). **The owner's rule from 25 Nov:** each feature whole (API, web, apps), verified and committed, then the next; gate, push and release once at the end, so commits after `9d2b52a9` are local and ungated. Nothing of K1 is released. **Owner's call, 25 Nov:** the family's screens move into the dashboard as a personal workspace, Mine, and one account (email, phone, Google, Apple) serves everyone (decision 1122, ADR 0014 approved, doc 12's Phase A, A1-A6). **A1 is built** (1123): the dashboard signs anyone in or up by a code to a mobile or an address; an account with no organisation lands in Mine (`/mine`, Home and the account's pages), listed first in the workspace switcher. **A2 is built** (1124): `/v1/occasions` and the family pack's routes take an account's session, reaching functions through its proved mobiles. **A3 is built** (1125): Mine's functions (`/mine/functions`, a list by state, starting one, each function's tabs, a palace booking's Booking tab); the storefront's `/functions` and `/f` redirect there. **A4 is built** (1126): an account's contacts with its own tags, picked to invite to a function, kept from a function's guests, each with its history. **A5 is built** (1127): Mela reads every function on the account's session (no family code on the phone; signed out, it asks to sign in), the gift table writes as the account, and every guest list invites from the account's contacts or keeps its households as contacts; walked on the iOS simulator in Nepali, home and palace functions both. **ADR 0015 is built (25 Nov, decisions 1128-1136, the owner's call after testing A5):** takers (Mela, the storefront's `/me`: Home, Functions, Invitations, Contacts, Tickets, Account) and providers (Mela Business, the dashboard, which welcomes anyone with no business at `/welcome`) split; **nobody has a password**, every app signs in or up by a code (the email's button signs in at a press), two-step per session for owners, admins, finance and staff (the guard and the authenticator routes fixed by the suite, 1134); contacts keep an address and Mela brings them in from the phone; **Send invitations** reaches a guest by app push, email or a palace's text, counting only who Mela can reach (1133); the public invitation `/invite/<code>` and `/app`; one shared code sign-in for both apps and one share row on the web (1135); names saved on the takers' side, `PATCH /v1/account` (1136). **Committed 29 Nov** after the browser specs found two more bugs, both from Next.js keeping a left route's state: a spent sign-in code sent again, and `/me` sending a family who had just signed in back to sign in (1137). **CI is back on (ADR 0016, 1138):** every push and pull request runs the gate's steps; the Release workflow deploys a commit CI has passed. **Next:** the repository goes public, then a release of ADR 0015, then iPhone Release builds.
**The owner checked the live emails (1086) in Gmail on the iPhone and the forms (1103), 24 Nov.** **The gate repeats nothing** (1102): a step passed on the same inputs is skipped, Turborepo runs at half the cores, a browser failure retries once and is named as flaky. **Every form waits for hydration** (1103). Gated `a0f097bc` in 10 min, its API suites skipped as unchanged, 293 browser tests with none flaky; the frontends are live with it.

## The deployment

**Deployed** (24 Nov): `api` and `worker` at `048d4bd0` (1086's emails, released past a gate that failed only on two flaky tests, since fixed), the apps at `b53202af` (1103's forms), which
read the new API unchanged. Railway (`api`, `worker`, `redis`), Neon on PostgreSQL 18.6, three Vercel frontends
each proxying `/v1`, R2. **Mela is on
`melatickets.com`** (388): eleven Cloudflare records, all DNS only. Stripe completes synchronously
via `/checkouts/:id/payment/confirm`; `API_URL` is the dashboard origin (389, 390). **`api.` serves
the API** for the phones and the web apps' `/v1` (24 Nov, 1076). `pnpm ops` runs every service's CLI (613).
**The live database holds the demo seed** with P2 (wiped and reseeded 20 Nov after the release, by
the owner's call; Neon branch `before-demo-seed-2026-11-20`, R2 copy in `private/backups/`): staff
are `@melatickets.com`, signing in by code once ADR 0015 is released. No SMS goes out live until Sparrow (doc 20).

## Local data and test data

- `pnpm db:seed`: 7 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars; Utsav Party Palace is a venue only), 3
  Riverside events, each full, partial or empty so every screen is seen in each state.
- Families: the Shresthas (`9841000001`; delegates, households, ledger, page from abroad), Karkis
  (`9851000002`), Bhattarais (`9801000003`), and the Pokharels (`9841000004`, an account with 12
  contacts, three functions at home; the bratabandha's public code `pokharel-01`, and `seller@` invited
  to it). Codes land in Mailpit as `977<number>@sms.localhost`.
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live), `support@mela.com`: no passwords, a code in Mailpit. **`pnpm db:reset` restores the seed, and drops the rest.**
- After a schema change: `pnpm db:deploy`, `pnpm --filter @mela/db generate`, and `pnpm openapi`.

## Recent sessions (newest first, last three; `git log` has the rest)

- **Phase A and ADR 0015** (25 Nov, lead): A1-A5 (1123-1127) built Mine in the dashboard; the owner tested it and split takers from providers, dropped passwords and asked for invitations that travel (1128-1132). Four agents built it; the integration suite then found the policy guard blind to two-step and the authenticator open to a code's session (1134), fixed with tests, and walking `/me` found Send invitations overcounting (1133).
- **K1 overnight** (24-25 Nov, lead, the owner asleep): K1.1, K1.2, K1.5, K1.6 and K1.3's database half (1107-1112), a review that found six faults before release (1113), and in Mela a family's own functions, starting one, its plan and its morning push (1114-1117), each checked on the simulator in Nepali; every slice gated. Decisions for the owner to read: 1107-1116, and doc 16's K2 `offers` question.
- **The gate, made to stop wasting time** (24 Nov, lead): four 17-minute runs for one release, from load and two flaky tests; steps now skip on unchanged inputs, retry once and name flakes (1102), and all 60 forms are `@mela/ui`'s `Form`, disabled until hydrated, lint-enforced (1103).
