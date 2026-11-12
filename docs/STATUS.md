# Project Status

The live state of the build, loaded into every AI session. **Keep it under 80 lines.**

| Looking for | Read |
|---|---|
| How to test a built feature, step by step | `docs/19-owner-test-guide.md` |
| Everything broken, unfinished or waiting on the owner | `docs/20-known-problems.md` |
| What to build next, with exit tests | `docs/12-roadmap-delivery-plan.md` |
| The guardrails, and what the audit found | `docs/18-codebase-hardening-plan.md` |
| What to do when something is wrong, and why | `docs/runbooks/`, `docs/14-decision-log.md` |

## Now

**Phase N, Nepal and Nepalis abroad, is being built** a slice at a time (426-445). **Committed:**
a currency per event (430), totals per currency (431), fees and NPR's lakh and crore (432), an
organisation's currency (433), a provider seam (434), every screen in its currency (435), Khalti
(436), eSewa (437), BS dates (439), buying in Nepali (440) with its emails and PDF (441), the
dashboard's language with its frame, sign-in and Home (442, 443), messages per area (`bf4ab9c`),
every page, the door app and every email in Nepali (443, 444). **Pushed, and deployed on 12 Nov.**
**Slice 8, tickets by phone, is committed, not pushed** (447-455): the buyer pays a fee per order
to have tickets texted, on any event, to a mobile in 7 countries (Sparrow for Nepal, Twilio for the
rest, Mailpit locally); Find my tickets and My data by a proved number. Doc 19 items 17 to 24.

- **Database (413).** Composite tenant keys, CHECKs on three text vocabularies, two indexes.
  Two migrations, deployed with 420. Packages (414): `'GBP'` and London spelled once.
- **Door app (415).** Its service worker was caching the API: attendee names in plain cache, and
  the 12-hour offline limit never arriving. Excluded by path. A failed scan no longer freezes it.
- **Abuse and money (417, 418).** Payment won't start on an event that stopped selling; public
  routes are rate-limited by address, not session; a Stripe reconnect gets a new account;
  OAuth tokens are encrypted. **Sign in with Google once after the next deploy** (doc 20).
- **API (416).** One refund can no longer stall the sweeper; calendar links no longer carry the
  order token; error logs print the error; an event manager's bell no longer 404s.
- **Money and jobs (419).** A paid checkout that can't become an order is refunded, never kept;
  a promo code and a payment start can't both land; jobs catch up within a run.
- **Hot paths (420).** Statements: ticket list 27→13, checkout 43→26, door sync 17→3 a scan.
- **Frontend (423, 424).** Icon buttons have tooltips, focus follows a replaced view, errors are
  announced, every response has the headers, the door opens offline from its first visit.

**What the whole-repository pass left unfixed is in doc 20.**

## Next step

**Build the box office** (Phase N slice 11: cash and QR sales at the door, outlets and agents,
printable tickets), designed first in doc 07. **Owner tests slice 8** (doc 19, items 17 to 24) and
opens Sparrow and Twilio accounts (doc 17). **CI is out of free minutes** (446). Railway: `main`.

**Push when the owner asks**; on the deploy, sign in with Google once and check doc 19's items 13
to 23. Still open: the slow-connection reload, an AU Stripe account in test mode (doc 16), **the
oversell gate** (2FA off on a deployed organiser, then `BUYERS=100 CAPACITY=1 pnpm load:oversell`),
Outlook and Apple Mail, LCP. **Going public waits on the name** (doc 16).

## The deployment

**The whole stack is live and working** on GitHub (`sarojadhikari076/mela`, private) and Railway:
Neon on PostgreSQL 18.6, 42 migrations, `api`, `worker` and `redis` SUCCESS, three frontends
through each app's own `/v1` proxy, R2. **Mela is on `melatickets.com`** (388; `.co.uk` waits for
launch): eleven Cloudflare records **all DNS only**, four hosts on HTTPS, the old `*.vercel.app`
URLs 403. Mail, Stripe and Google sign-in work on it, and so does the whole buyer loop -- paid
checkout, ticket email, scan at the door, mail in Gmail not spam. Stripe completes
**synchronously** via `/checkouts/:id/payment/confirm`; `API_URL` is the **dashboard** origin, or
Google goes cross-site (389, 390). **`api.melatickets.com` is parked** at `VALIDATING_OWNERSHIP`;
**don't re-test the DNS**. Railway is on the entry plan and **its API refuses writes** -- set
secrets by hand (doc 20).

## Local data and test data

- `pnpm db:seed`: 6 organisations (Dhun Live sells in rupees, has an order whose buyer paid for
  SMS, and has `admin@` as an admin; Saptarangi sells in dollars), 5 role accounts, 3 Riverside events, each full, partial or
  empty so every screen is seen in each state (19). **The deployed database is separate.**
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `support@mela.com`, all `Admin@123`.
  **`pnpm db:reset` restores the seed, taking anything made by hand with it.**

## Recent sessions

Newest first. Keep the last three. `git log` is the full record.

- Slice 8: designed (447-450), 8a built (451, 452), then reworked: buyer pays, 7 countries, 8b (453-455).
- Phase N slices 1 to 6, 9a, 9b, 9c: currencies, wallets, BS, Nepali, emails. 430-444.
