# 09. Security, Privacy & Compliance

This doc is a plan, not legal advice. Items marked **Legal review** need a qualified UK solicitor before launch.

## Security baseline

Use **OWASP ASVS Level 2** as the checklist, and the **OWASP API Security Top 10** in design reviews.

## Threat model

| Threat | Example | Controls |
|---|---|---|
| Price tampering | Client sends a negative donation or edited total | Server-side pricing, strict schemas that reject unknown fields, min/max on all numbers |
| Forged payment confirmation | Fake webhook marks an order paid | Signature verification on raw body, fetch state from Stripe, verify connected account |
| Replay | Webhook or request repeated | Unique event ids and idempotency keys |
| Oversell | Race on last ticket | Conditional updates and CHECK constraints |
| Ticket forgery | Guessing or generating a QR | Ed25519 signatures, high-entropy credentials |
| Ticket count mismatch | Requesting more attendees than paid for | Tickets are derived from paid quantities on the server only |
| Cross-tenant access | Reading another organiser's orders | Tenant scoping and automated isolation tests |
| Broken authorization | Unguarded endpoint | Deny by default, with a test that fails if a route has no policy. A route names what it does, `@RequireAbility(action, subject)`, and one `GRANTS` table decides who may, so the API and the dashboard can't disagree (doc 14, decision 294) |
| Data exposure | Returning a password hash or other private fields | Explicit response schemas: only declared fields are serialised |
| Account takeover | A stolen inbox or phone, or guessed codes | No passwords to stuff (ADR 0015); codes limited per address and mobile, spent by five wrong tries; two-step per session for owners, admins, finance and Mela staff. Passkeys are (planned) |
| Inventory hoarding | Bots holding capacity | Hold limits, rate limits, bot detection, waiting room |
| Card testing | Bots trying stolen cards | Stripe Radar, rate limits, Turnstile on risky flows |
| Promo abuse | Guessing or reusing codes | Atomic usage counters, per-customer limits, rate limits |
| Email enumeration | Probing who has tickets | Identical responses, rate limits |
| Limit evasion | Making sessions to multiply an allowance | A public route is counted by address and a signed-in route by verified session (decision 418) |
| Fraudulent organiser | Fake event collects money | Stripe KYC, moderation before discovery listing, payout delay rules, report-a-listing flow |
| Prompt injection | Malicious text in AI input | AI has no write tools, output is reviewed, tools are read-only and tenant-scoped |
| Secret leakage | Key committed to git | Secret scanning in the local commit hook and CI, env-managed secrets, short rotation runbook |
| Supply chain | Malicious dependency | Lockfile, audit in CI, minimal dependencies |

## Application controls

**Authentication**

- **(Doc 23's mobile apps, decisions 981 and 985.)** The apps sign in through Better Auth's Expo plugin, the same session as a browser's, with the apps' schemes as trusted origins. They keep the session and their database's key in the Keychain or Keystore for this device only, encrypt their data with SQLCipher, don't pin certificates, block screenshots of codes and the sagun ledger, and wipe a person's data at sign-out or when the API refuses their session. Mela Business offers an app lock.

- Sessions in `HttpOnly`, `Secure`, `SameSite=Lax` cookies on the parent domain.
- Up to 8 accounts can be signed in on one browser, each its own session, switched from the dashboard's account menu (decision 615). Each is a full sign-in, rate limit and two-step code included; switching needs that browser's own signed copy of the session, so a token from anywhere else is refused. Signing out ends every account on the browser, and "Sign out of this account" ends one. The switcher's list hands the page each account's session token, as Better Auth's own session call already does: an XSS bug would expose all of them, not one, which is a reason doc 09's other controls matter more, not less.
- Passwords hashed with Argon2id at 19 MiB, 2 passes and 1 lane, OWASP's minimum, and at least 12 characters long. Passkeys and email links are encouraged.
- Sign-in is limited to 10 attempts a minute per address and sign-up to 5, counted in Redis. If Redis is down, sign-in fails rather than running without a limit.
- A sign-in code is six digits, lasts 10 minutes, is spent by five wrong tries, is stored hashed, and travels the outbox encrypted with `BETTER_AUTH_SECRET` (decision 761). The emailed code's routes send only `type: "sign-in"`; verifying an address, resetting anything or changing an address answer 404, as do the phone-number plugin's password routes. A texted code goes only to a mobile in a country Mela texts, within `CodeAllowance`'s hourly and daily limits. Asking for a code answers the same whether or not the address has an account, and a code makes the account when it hasn't (ADR 0015). Google and Apple sign-ups count as confirmed.
- Better Auth's tokens for 2FA challenges and trusted devices are stored hashed.
- Account › Security lists where the person is signed in (decision 843): browser, system and day last active, the current device marked. `GET /v1/me/sessions` reads only the caller's own sessions and returns an id for each, never its token, so nothing in the page is a key that outlives revoking it. `DELETE /v1/me/sessions/:id` ends one of their other sessions through Better Auth's own `revokeSession`, after finding it by id and user: someone else's id is 404 `SESSION_NOT_FOUND`, the same as none, and the current one is 409 `CURRENT_SESSION`, since Sign out ends it. "Sign out everywhere else" is Better Auth's `revoke-other-sessions`, scoped to the caller by Better Auth.
- Nobody has a password (ADR 0015): Better Auth's email and password are off, every credential account was deleted, and there is nothing to reset, change or set. Everyone signs in or up by a six-digit code to an address or a mobile, which proves that inbox or phone, or with Google or Apple. Codes are limited per address and per mobile; a sign-in email may be asked for five times an hour and twenty a day per address where rate limits are on (they are in production). The email's button carries the address and code after the `#`, so they never reach a server log.
- Invitation links are signed, single use, last 7 days, and are never stored, queued or sent to a server in a URL: the token sits in the fragment, then in `sessionStorage`, and travels in a request body. Accepting needs a signed-in account with the invited address.
- Nobody can be invited as an owner, or made one. Only owners can grant admin, owners can't be changed or removed, and admins can't manage admins. `canGrantRole` and `canManageMember` live in `packages/contracts`, so the dashboard and API can't disagree.
- 2FA required for Owner, Admin and Finance roles before they refund, change where money is paid or change the team (decision 596), and for Mela staff on the console (decision 270): reading and building an event ask for nothing. It is an authenticator app (TOTP) with 10 single-use backup codes, both stored encrypted with `BETTER_AUTH_SECRET`; ten wrong codes lock the account for 15 minutes. **It belongs to the session** (ADR 0015): a code proves only an inbox or a phone, so a session made by a code passes the app once before protected work, and is stamped (`session.two_step_at`) by `identity`'s `twoStepSessions` plugin after Better Auth checks the code; a Google or Apple session passes as it is, because the provider checks who it is (decision 249). A code's session that hasn't passed can't read the app's secret, make backup codes, turn the app off or set it up again (403 `TWO_STEP_NEEDED`), so a stolen inbox can't remove the second step. `TWO_FACTOR_REQUIRED` is on unless a machine sets it `off`, and local ones do.
- Account changes are emailed to the person, so someone whose account was taken over finds out: two-step verification turned on or off, and Google or Apple connected or removed. Better Auth's database hooks queue each one after its write commits (doc 14, decision 257).
- Google and Apple join the account that already has the address they vouch for (ADR 0015). An account whose address nobody had proved loses every other session as it is joined, and an emailed code that proves such an account's address does the same (Better Auth's own rule), so whoever made it without the inbox keeps nothing. Sign-in redirects only go to the allow-listed origins, and tests prove it, because Better Auth skips that check under `NODE_ENV=test` unless told not to.
- Short door-staff sessions, revocable per device.
- No long-lived JWT access tokens.

**HTTP**

- Allow-listed CORS origins, with credentials only for the dashboard and the door app. Buyers sign in on the storefront (decision 1046, replacing 733): each app's proxy names itself in `x-mela-via`, and the API reads the storefront's session, under its own `mela-shop.*` cookie names, only on the buyer's account routes and only on a call the storefront sent on. Any other call from the storefront's page, such as a script there calling the dashboard's `/v1`, has its sign-in cookies dropped before anything reads them, and Better Auth trusts the storefront's origin only on its own calls. An XSS on the storefront reaches no more than the signed-in buyer's own account.
- Helmet headers and HSTS on the API. Every Next.js app sends a CSP from `@mela/ui/content-security-policy`: nonce-based on the dashboard, and on the storefront and door app, whose pages are cached, inline scripts are allowed while everything else stays locked down. Stripe's required domains are allow-listed on the storefront (doc 14, decision 280), and its `form-action` adds eSewa's two form hosts, test and live, because eSewa takes a payment only as a posted form (decision 437). `connect-src` names no API, because every app proxies `/v1` through its own origin. Every response, static files and prefetches included, also carries `nosniff`, a referrer policy and a `Permissions-Policy` that denies the camera, microphone and location, except the door app's camera (decision 424).
- CSRF protection for cookie-authenticated mutations, via Origin checks. A native app sends no `Origin`, so its change passes only when it names a Mela app in `x-mela-app`, a custom header a browser can't send from another site without a preflight CORS refuses; another site's `Origin` is refused whatever else the request carries (decision 985).
- Global rate limit per route, by person on signed-in routes and by address on public ones, with tighter limits on auth, lookup, promo, checkout and invitations (doc 14, decisions 189 and 735).
- Body size limits.
- API docs are not publicly exposed in production until the public API launches.

**Data**

- TLS everywhere, with encryption at rest from the hosting providers.
- Sensitive fields hashed or encrypted: OAuth tokens encrypted (decision 418), health answers and lookup codes kept apart or hashed. API keys, when the public API exists, will be hashed (planned).
- Mela staff work in the platform console with a platform role, `ADMIN` or `SUPPORT`, need 2FA wherever owners do, and every change they make is in an append-only platform log with a reason. Nobody can change their own access, and job failures are shown with keys removed (decisions 270 and 276). Staff can view an organisation's own dashboard only through a 30-minute grant they start with a reason: it reads as an admin of that organisation, refuses every change with `READ_ONLY_VIEW` (a test walks every mutating route), shows a banner throughout, and its start, end and the pages opened are in the platform log (decision 499).
- Audit logs for refunds, role changes, exports, impersonation and payout changes. Team changes, event lifecycle actions, refunds, cancelled orders, buyer edits, resent emails, organiser ticket downloads and every CSV of orders, attendees, guests or sales are recorded today, each with its row count and never its rows (doc 14, decision 263). The rest join as they're built, by adding to `AUDIT_ACTIONS`.
- Exports are generated when asked for and streamed to the signed-in member who may read them, each recorded in the audit log. **(Planned, with saved reports in Phase 8)**: files kept for a day and downloaded through signed, expiring links.
- Least-privilege database roles, with separate migration and runtime users.

**Files**

- Uploads through signed URLs, type and size limits, images re-encoded. Originals stay in a private bucket until they're processed, then are deleted, so location data in a photo never becomes public. Only the public bucket can be read anonymously.
- Sanitise rich text server-side.

**Payments**

- Card data never reaches our servers. Stripe Elements keeps the platform on the simplest PCI path, expected to be SAQ A. Confirm with Stripe.

## Security process

| When | Activity |
|---|---|
| Every commit | Lint rules and secret scan through local hooks |
| Every push to `main` | Dependency audit and CodeQL in CI |
| Every feature touching money, auth or tenancy | Threat notes in the docs, and `/security-review` before pushing |
| Regularly | Dependency update review, following the version policy in doc 05 |
| Before M3 | OWASP ZAP scan and a manual pass using this table |
| Before M3 | External penetration test if budget allows |
| Any time | `SECURITY.md` explains how to report a vulnerability |

## UK privacy (UK GDPR and DPA 2018)

**Roles**

- The organiser is the controller for attendee data.
- Find My Tickets answers the same for any address, in the same time, because the email is sent by a worker. A code has 6 characters from 31, works once, lasts 15 minutes and allows 5 guesses. One email a minute goes to an address, and only if it has orders.
- The door app keeps an event's names, door codes and order codes on the phone, sealed with a non-extractable AES-GCM key in IndexedDB, and deletes them at sign-out, a day after the event, or when someone is taken off the event. That protects against copying the browser's files, not against someone holding the unlocked phone while signed in. Only public signing keys reach the phone, so a lost one can check tickets and never make them.
- A buyer can give a ticket holder's name and email. That person's email holds only their own tickets, says who gave the address, and has no link to the order.
- Mela is the processor for that data, and controller for its own organiser accounts and platform operations.

**Requirements**

| Requirement | Action |
|---|---|
| ICO registration | Register and pay the data protection fee **Legal review** |
| Privacy notice | Separate notices for buyers and organisers |
| Data processing agreement | Part of organiser terms |
| Subprocessor list | Publish Stripe, hosting, email, Sentry and so on. With push in the apps (doc 23, decisions 977 and 1001), Expo's push service, which receives each phone's push token and a push's title, text, and the account, organisation and screen it opens: a family's name for a new enquiry, an event's for Mela's (decision 1050), never a code, an amount, a number or an address. From slice 8, Sparrow SMS in Nepal, which receives a buyer's number and the text of their code or ticket SMS (decision 448). The ticket SMS carries a link that opens the order, as the email does, over a channel that isn't encrypted; the number is proved first, so it reaches only its owner |
| Phone codes | Six digits, ten minutes, five attempts, hashed and bound to their checkout or purpose, with limits per checkout, number and address and a daily ceiling across Mela; only mobiles in the countries Mela texts, read on the server with libphonenumber's mobile rules, so no landline, premium or unlisted number can run up a bill (decision 454). No log line carries a number (decision 370). Doc 07, "Tickets by phone" |
| Box office | A Seller (an outlet or agent) can do one thing: sell what was set aside for them, at events they are on, in the door app. They can't scan, read orders, reports or the team (decision 457), and a sale's money never passes through Mela. Each sale names who made it, so the takings report is per person. A sale is idempotent by the device's key, so a retried request can't charge a buyer twice. A number a seller types for an SMS was not proved by its owner, so it never opens orders by phone (decision 458) |
| Records of processing | Keep a simple register |
| DPIA | Complete one, particularly for dietary or accessibility questions |
| Special category data | Warn organisers when collecting health-related answers, and restrict access. An option group's `is_sensitive` flag marks them, and the access and dietary presets set it. Only owners, admins and event managers can read the answers, through a route of their own (doc 14, decision 181). Finance can read an order and not these. They never appear on tickets or emails, door staff will see only what they need at the gate, they're left out of exports unless asked for, and they're deleted 30 days after the event ends (doc 14, decision 082). A daily job removes them, and closed checkouts after 30 days |
| Attendee reports | An issue holds a reporter's contact details and what they wrote, which can be health or safety information. Only the organiser's owners, admins, event managers and the event's door staff read them, and finance can't. The form says who will read it, and that it isn't watched around the clock. Reports are refused for drafts and for events over 30 days past. Retention is an open question (doc 16) |
| The vendor waitlist | A vendor's name, business, mobile, services, place and a link to their work (the API also takes an email and a note, which the page no longer asks for), kept for the owner to call them back before vendors can join (decision 1104). Only staff read it. A typed number is no key to anyone's record elsewhere (decision 805), but a waitlist row exists only for its number, so the number's owner, once proved, gets it in their export and erasure deletes it whole. Retention waits on the solicitor, with the rest of K0 (doc 24) |
| A family's functions | The host's proved mobile, and what the family wrote: the kind, a title, the day, the local level and ward of a home, a guest estimate, a budget and its ceremonies (K1.1, ADR 0013). Mela is the controller, as no venue is involved. Only the function's members read it, by their proof of a number or a Mela account that proved it (decision 1124); no organisation's route reaches it, and a venue member's session is an account whose mobiles aren't the family's. Co-hosts' names and mobiles, the plan, and the vendors the family added with their mobiles and what was agreed and paid, are the family's record too (K1.2, K1.5, K1.6). In the number's export, with its plan and vendors, and erased with it: the functions it hosts go whole, with everything on them (decision 1107); a co-host's place on others' functions goes with their number, removed places included, and their tasks go back to nobody. A co-host's export names the functions they help with by kind, title, state and day, never the host's contents (decision 1113). A palace booking's mirror makes no number reachable by Mela's texts: only the bookings `FamilyReach` approves do (decision 738). Retention waits on the solicitor with the rest (doc 16) |
| An account's contacts | The households an account keeps to invite: a name, how many it usually invites, an optional mobile and address, and the account's own tags (ADR 0014, decision 1126; ADR 0015). Mela is the controller; the account's own data, read only by its own id. **From the phone's address book** (decision 1131): Mela asks the phone's permission, names why, shows the book on the phone, and sends only the people the person picks; nothing else leaves the phone. A function's household copies the name, count, mobile and address and names the contact it came from, which only that account reads: a co-host's contacts are never the host's. In the account's own copy of its data, and deleted with the account; a household invited from one keeps its copy, its link to the contact cleared. Retention waits on the solicitor with the rest (doc 16) |
| Invitations sent by Mela | A household's own link, sent at the family's press (decision 1131): to a Mela account that has proved the household's mobile or address, as a push and in its Invitations; else by email; else by text where the function's organisation texts. Person to person, at the family's request, each naming the family and the function, with Mela's app beside it; never a list Mela keeps for its own marketing. Whether the app line makes it marketing under PECR for a UK address is the solicitor's question (doc 16). A function's public invitation shows only its name, day and place (decision 1132) |
| Complaints to Mela | A complaint holds a buyer's name, email, optional phone and order code, and what they wrote. Only Mela's staff read it, in the console, and every assignment, reply and resolution is in the platform log. The form names the grievance officer when one is set (decision 501). Retention waits on the solicitor, like attendee reports (doc 16) |
| Rights requests | **Both are built and self-service**, at `/my-data` on the storefront: the buyer proves their contact with one code, then chooses to download a copy or erase, and erasing asks for a second code of its own (decision 869). A buyer has no account, so the email, or a mobile proved at checkout, is proved the same way finding tickets is (decision 455). **With an account** (decision 973, ADR 0012), which reaches orders through the contacts it proved in the last year (decision 1059: a reissued number stops reaching the next holder's orders), the buyer downloads the same copy for every one of them, and the reports made from the account, and deletes the account, in Mela and through `/v1/account/*` (decision 1048), and on the storefront's account (decision 1052): deleting asks a code of its own, `deletion`, sent to what the account signs in with. An order is reached by the address it was placed with, which staff edits never change, so nobody can point a buyer's order at their own address and ask for it (decision 806), and each half spends a code of its own — `tickets`, `privacy` and `erasure` are separate purposes, hashed separately, so no code can be spent as another (decisions 315, 319) |
| Organiser account deletion | **Self-service** from Account (decision 767): `DELETE /v1/me` with the account's own address typed back. Refused, naming each one, while the person is the only owner of an organisation with a published event still to come, a booking held or confirmed ahead, or a payout requested, approved or sent. Otherwise every team they were on records `ACCOUNT_DELETED`, their memberships and event assignments go, and the `user` row is kept for the records that point at it but holds nothing personal: "Deleted account", an undeliverable `deleted-<id>@deleted.invalid` address, no sign-in methods, sessions, two-step secrets or preferences, and disabled so it can't sign in. The old address is free to sign up again |
| Erasure | Personal fields are pseudonymised and the financial record is kept, as decision 319 sets out. The name, address, phone, checkout answers and the name on each ticket go, from `order`, `order_item`, `order_answer`, `ticket`, `order_event`, `checkout`, `checkout_item`, `issue`, `issue_message` and `user`; the order keeps its code, totals, fees and payment. `erasure.test.ts` erases a buyer and then reads every row of those ten tables to prove the address and the name are in none of them. A sign-in account goes too, unless it belongs to an organiser's team. Deleting an account erases what each contact it proved reaches and the reports made from it, in one transaction, and leaves alone another account that signs in with an address it proved; an account on a team or with a platform role is refused (decision 1048). **By a mobile**, only what that number was proved on with a code goes, the email beside it included, and each spelling of the number is scrubbed from free text (`+447400123456`, `07400 123456`); a number merely typed on an order is never a key to it (decision 455). A reporter's name is scrubbed whole and by each word of two letters or more (decision 1073) |
| Palace families' page | A family opens their booking's page with a code texted to the number the venue took down, or, for a delegate, the number the host added (decision 922). The code is Find my tickets' (six digits, fifteen minutes, five tries, the number's caps) and goes only to a number on a booking at a venue staff approved to text, so the page can't text strangers. The proof is a signed token for the number, seven days in local storage, sent in a header and never logged; every request decides access afresh, so a removed delegate is out at once (923). The page shows the venue's receipts but never who took the money or why a payment was voided. Delegates' names and numbers are the family's: no venue route returns them and none is in the venue's audit log (924, rule 4), proved by `family-page.test.ts`. Erasure doesn't reach delegate rows yet (doc 20) |
| A household's pass | Named "Household" and a readable code, never the household, so the door's manifest, the event's guest list and the venue's audit log carry no guest's name (decision 932); shown only on the household's own signed link. The venue reads arrivals as a count |
| A family's guests | Households' names and mobiles are the family's (rule 4): the host and delegates with `GUESTS` read them, and the venue reads only the counts, proved by `family-guests.test.ts` over every venue response. A household answers on its own signed link with no code (decision 927), so a forwarded link lets its holder change that household's count, which the family sees. A text to a household goes on the venue's plan behind its approval and caps (928), and carries only the family's name and the link. Erasure doesn't reach households yet (doc 20) |
| Palace families | The venue is the controller of its families' data and Mela its processor (decision 801). A family reaches their bookings through the same `/my-data`, by a number they proved when accepting a quote: the download lists each booking with the venue, the day and what was paid, and erasure takes the family's name, number and notes off the booking and its schedule. Payments and receipts stay whole, as the venue's money and tax record, which the database lets only be confirmed or voided. A number staff only typed reaches nothing; such a family asks their venue |
| Palace families' sagun ledger | The gifts a family records at its functions, and what it gave at others' (doc 22, P2d; decisions 950 to 957), are the family's alone: no venue role, route, screen, manifest, email or audit entry carries one, proved by `gifts.test.ts`, which reads every venue response and the outbox for a distinctive gift. Giver, amount, method and note are sealed at rest under the gift keys derived from `PAYOUT_SEAL_KEYS` (954), bound to their row. The gift table writes on any live proof and keeps unsent gifts sealed in its own IndexedDB vault on the writer's phone, never in a venue's app or session, and signing out deletes the vault and its key (952). The ledger, its download and its erasure ask for a proof made in the last day (955). The host downloads the ledger as a spreadsheet and deletes the family's whole book from the page; My data's download includes the gifts of the bookings it covers and the number's own book, and its erasure deletes them (957). The venue isn't the ledger's controller; Mela keeps it for the family, which the lawyer confirms (doc 22's question 4) |
| Palace families' page from abroad | Public to whoever has its link, which carries a random 128-bit key, never the booking's id, and is never indexed (decision 959). It shows the family's name, the occasion, the day, the venue and the start, the family's stream link (YouTube or Facebook over https only, 960), how to send sagun in the family's words and QR, and the blessings the host let through; never money, guests, numbers or the hall, proved by `abroad.test.ts`. The host alone opens, closes and manages it. A blessing asks only a name and a message, is held for the host, and is limited to five an address in ten minutes and 500 a page, behind Turnstile once it has keys (961). The QR image is re-encoded as event images are, so no metadata survives (963). My data's erasure takes the page, its blessings and the image with the family's bookings (965); a guest can't erase their own blessing, so the host hides it |
| Retention | Define per data type, and run a scheduled purge. A daily job removes health-related answers 30 days after the event, closed checkouts after 30 days, and published outbox events after 7 (doc 14, decision 300). The audit log and attendee reports have no rule yet, both waiting on the solicitor (doc 16) |
| International transfers | Record the transfer mechanism per vendor |
| Breach response | 72-hour ICO process in the runbook |
| Children | Under-age attendees need care. Buyers must be adults **Legal review** |

Do not send attendee personal data to the AI provider. The assistant works with aggregates only.

## Consumer law

| Rule | Product requirement |
|---|---|
| DMCC Act 2024: drip pricing | Every headline price includes all mandatory fees. Optional extras are clearly optional |
| DMCC Act: fake reviews and urgency | Countdown timers and "few left" labels must always be true |
| Consumer Contracts Regulations 2013 | Date-specific leisure bookings are generally exempt from the 14-day cancellation right. `/terms` clause 4 states it, citing regulation 28(1)(h), and the checkout repeats it in one line above the Pay button **Legal review** |
| Consumer Rights Act 2015 | Clear terms. Resale needs face value and restriction details |
| Planned resale cap | Transfers launch at no more than face value, ahead of any new law |
| Refund expectations | Show each organiser's refund policy before purchase |
| Payment plans | Confirm exemption from consumer credit rules for interest-free plans. Show the total clearly **Legal review** |
| Charity donations | Charitable fundraising rules may apply. Limit v1 to the organiser's own donation option, and check the rest **Legal review** |

## Marketing and cookies

- Strictly necessary cookies only by default. The storefront currently sets **no cookies at all**:
  the only browser storage on a buyer's path is the checkout token in session storage and the theme
  preference, and on a palace family's page the proof of their number, for seven days (decision
  923), which `/cookies` lists. That is why there is no consent banner, and `/cookies` says so plainly.
- Analytics and advertising pixels run only after consent, under PECR. Adding anything that is not
  strictly necessary means building the banner first.
- Marketing opt-in is off by default, recorded per organization, and easy to withdraw.
- Transactional email carries no marketing content.

## Accessibility

Target **WCAG 2.2 AA** on all buyer journeys. Publish an accessibility statement. Each seat map needs a non-visual alternative, and timers need enough warning, with an option to extend.

## Legal documents needed before launch

Four are now written and published on the storefront, **unreviewed**, as drafts for the solicitor:
`/terms` (buyers), `/organiser-terms` (which carries the data processing terms and the acceptable
use clause), `/privacy` and `/cookies`. They are linked from the footer of every page, from the
checkout at the moment a buyer commits, and from the sitemap. The trading entity's own details come
from `LEGAL_ENTITY_NAME` and `LEGAL_ENTITY_DETAILS`, and until those are set the pages name no
company, which UK law requires of a trading website (doc 20).

Still missing: separate refund-policy guidance for organisers. Both buyer rights are built and
self-service, at `/my-data`. Stripe's Connected Account Agreement is accepted during Stripe's own
onboarding. **Legal review** applies to all of it.

Also consider public liability and professional indemnity or cyber insurance once real money is flowing, and form a limited company before taking fees.
