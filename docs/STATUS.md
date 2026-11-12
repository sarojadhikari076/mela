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
to have tickets texted, in 7 countries (Sparrow for Nepal, Twilio for the rest, Mailpit locally);
Find my tickets and My data by a proved number. **Slice 11, the box office, is committed, not
pushed** (456-459): door staff and a new Seller role sell in the door app, priced exactly as
online with Mela's fee owed; several tickets set aside per seller in one save; tickets on screen,
printed, by SMS or email; takings by seller. Then the owner's review: Paid by as cards, Scan and
Sell as a bottom bar, ⌘K reaching settings and the account menu. Doc 19 items 17 to 28.
**Shutdown is fixed, committed, not pushed** (460, 461): with a dashboard tab open, the old API
exits within a second of a rebuild instead of staying down, and a request or job under way when
either process stops keeps its database and Redis until it finishes. Doc 19, Live updates 13.

**The whole-repository pass (413-424) is deployed:** tenant keys and CHECKs, the door app's
cache, abuse limits and encrypted OAuth tokens, refunds that can't stall, fewer statements on hot
paths, accessible errors. **Sign in with Google once after the next deploy** (doc 20).
**What the whole-repository pass left unfixed is in doc 20.**

## Next step

**Owner tests slices 8 and 11** (doc 19, items 17 to 28) and opens Sparrow and Twilio accounts
(doc 17). Then **slice 10, payouts in NPR**, which also collects the box office's owed fee (doc 20).
**CI is out of free minutes** (446). Railway: `main`.

**Push when the owner asks**; on the deploy, sign in with Google once and check doc 19's items 13
to 28. Still open: the slow-connection reload, an AU Stripe account in test mode (doc 16), **the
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

- `pnpm db:seed`: 6 organisations (Dhun Live sells in rupees, has an SMS order, box office sales
  and `admin@` as an admin; Saptarangi sells in dollars), 3 Riverside events, each full, partial
  or empty so every screen is seen in each state (19). **The deployed database is separate.**
- `admin@mela.com`, `manager@`, `finance@`, `door@`, `seller@` (box office, Dhun Live),
  `support@mela.com`, all `Admin@123`. **`pnpm db:reset` restores the seed, and drops the rest.**

## Recent sessions

Newest first. Keep the last three. `git log` is the full record.

- Shutdown: the hung dev restart (460), then the database and Redis closing last (461).
- Slice 11, the box office (456-459), then the owner's review: cards, bottom bar, ⌘K.
- Slice 8: designed (447-450), 8a built (451, 452), then reworked: buyer pays, 7 countries, 8b (453-455).
