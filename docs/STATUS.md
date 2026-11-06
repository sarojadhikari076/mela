# Project Status

The live state of the build, loaded automatically into every AI session. Update it in every slice commit, and keep it short: details belong in the other docs and Git history.

## Now

- **Phase:** 1, Walking skeleton. Phase 0's checklist is done, and its owner test is still outstanding.
- **Next milestone:** M1's exit test has passed, and only wallets remain on its list. M2, Private alpha, is next.
- **Build order:** the owner chose backend and dashboard first, then the storefront, as end-to-end slices of API, backend and UI. Use HeroUI components wherever one exists. See doc 14, decisions 041 and 042.
- **Feature in progress:** None. The refactoring pass (decisions 286 to 288) is built and waits for the owner's test (see "Refactoring pass" below). The platform console at `/platform`, event addresses by slug and three fixes to attendee reports are built and wait for the owner's test (see "Platform console" below). Attendee issue reports are built and wait for the owner's test (see "Attendee issue reports" below). Phase 3's code is finished: what's left of it is the owner's usability test, Stripe live mode and legal drafts. Changing a password on Security, the checkout accessibility pass and audited exports with a Finance download are built and wait for the owner's test. Branded emails are built and wait for the owner's test: every email has the new design, and ten new kinds go out (see "Emails" below). Forgotten password reset is built, and the owner tested it and it works. Two-step verification, Google and Apple sign-in and automatic wallet domains are built and wait for the owner's test. Google needs the owner's OAuth client, and Apple needs HTTPS, so Apple is proven at staging. The reconciliation job is built and waits for the owner's test. Guest lists are built and wait for the owner's test. The marketing pages for organisers and live updates in the dashboard are built and wait for the owner's test. The door app was tested by the owner and works. Gates and door staff limits are built. Attendee details and the order timeline are built. Refunds, cancelling an order, bulk refunds for a cancelled event, buyer edits, resending the email and PDF tickets are built, and wait for the owner's test. Refunds and bulk refunds ran on real Stripe test mode. M1 is finished apart from Apple Pay and Google Pay, which wait for staging. Everything stays on this machine until the release gate in doc 12.
- **Code:** The monorepo, the NestJS API (HTTP and worker processes), both Next.js apps, all eight shared packages, local services, commit hooks, the API image, the CI workflows and dashboard auth and shell, organizations with role-based access, events, capacity pools, ticket types, option groups, images, pricing, inventory holds with expiry, the outbox, and Playwright tests, live updates over Server-Sent Events (`apps/api/src/core/live`, `apps/dashboard/src/components/live`), the door app (`apps/door`), the organiser marketing pages (`apps/web/src/app/organisers`, `apps/web/src/app/pricing`), guest lists (`apps/api/src/modules/guests`, `apps/dashboard/src/components/guests`), reconciliation with Stripe (`apps/api/src/modules/checkout/application/payment-reconciliation.service.ts`, `apps/api/src/modules/payments/application/account-reconciliation.service.ts`), two-step verification and Google and Apple sign-in (`apps/api/src/modules/identity`, `apps/dashboard/src/app/(account)/security`, `apps/dashboard/src/components/security`), and the email design system and every template (`packages/emails`), attendee issue reports (`apps/api/src/modules/issues`, `apps/web/src/components/issues`, `apps/dashboard/src/components/issues`), the platform console (`apps/api/src/modules/platform-admin`, `apps/dashboard/src/app/(platform)/platform`, `apps/dashboard/src/components/platform`), with team notices in `apps/api/src/modules/organizations/application/team-notices.handler.ts` and reminders in `apps/api/src/modules/ticketing/application/event-reminders.service.ts`.

## Next step

Don't create a GitHub repository, push or deploy.

**Every check passed at the end of this session.** `pnpm check` and `pnpm build` pass. `pnpm test:integration` ran 806 of 806. `pnpm test:e2e` builds and starts production builds itself, so stop `pnpm dev` before it: the dashboard's 159 browser tests passed on 3 workers in 3.4 minutes, and the door app's 6 passed. That run made 3,927 API calls, against 5,838 before the refactoring, and 3,480 of them from the dashboard's server, against 5,460.

**Next for Claude:** a ten-part audit of the whole codebase ran on 5 November 2026, and its findings and phased plan are in `docs/18-codebase-hardening-plan.md`. The owner settled four decisions for it: guardrails before the restructure, hybrid TanStack Query, adopt CASL, and the event page's JavaScript budget raised to 200 KB and enforced.

**Phase 0 of that plan, the ten defects, is done** and waits for the owner's test (see "Phase 0 defect fixes" below). `pnpm check` (314 unit tests), `pnpm test:integration` (806 of 806) and `pnpm build` all pass. **The browser suite has not been run on these changes**, because the API process was down at the time (see "Known problems"), so the two new browser tests in `live.spec.ts` and `storefront.spec.ts` have never executed. Run `pnpm test:e2e` with `pnpm dev` stopped before the owner tests.

**Phase 1's first slice is done:** nine lint rules and six TypeScript compiler flags are now errors in `packages/config`, so every workspace inherits them, plus per-workspace `eslint --max-warnings 0` on staged files and an API build that can no longer take down a running dev server. Doc 18 records what the rules found. `pnpm check` passes 40 of 40 tasks and `pnpm test:integration` 806 of 806.

**Phase 1's plugin slice is also done:** five ESLint plugins and commitlint. `import-x/extensions` now enforces the `.js` convention in both directions, so nobody has to ask about it again; `unicorn/filename-case` holds kebab-case while exempting Next.js route shapes; `packages/ui` and `packages/emails` get React and accessibility linting for the first time, through a new `eslint/react` preset; the Playwright plugin guards the browser tests; and a `commit-msg` hook enforces Conventional Commits, which all 99 commits already pass. The repository lints with zero errors and zero warnings across 21 tasks.

**Phase 1's boundary slice is done too:** dependency-cruiser now guards all four apps and the package graph, every rule an error at zero violations. Six files moved to get there, four in the dashboard and two in the storefront, all of them things sitting in one area's folder that several areas used. The storefront now cannot compute a buyer's price in the browser, the door app's local database has one encrypted way in and out, and no package can import against doc 05's direction. Doc 18 lists what moved and why.

**Next in Phase 1:** the native-JSX restriction, and the four tests-as-guardrails (route ability coverage, repository table ownership, response contracts, route states). Doc 18 lists each with its measured violation count.

**Phase 2, the restructure, is nine slices in, and all but one piece is done.** Each slice has its own commit and its own section in doc 18. In order: the dashboard's folders (one `src/shared/` cross-area layer, `lib/` split by runtime, nine boundary rules at zero); a name for all 422 inline argument shapes, with a lint rule and one import order; `#core/*` in place of 493 deep relative imports, and `@nestjs-cls/transactional` deleted; one `ProblemDto` and one `ApiProblems` in place of 24 wrappers and 133 decorators; one home for the duplicated `Problem` component, `money` helper and auth calls; `seed.ts` as 15 per-area files; the events repository split with its use cases moved up a layer; `guests.service.ts` and `platform-read.repository.ts` split, and the five dashboard drawers split into fifteen files; and orchestration moved out of `infrastructure/` in four modules.

**One piece of Phase 2 is left:** nine repository files still write an audit entry or an outbox event inside a conditional `UPDATE` that enforces a business invariant, so moving them means moving that transaction boundary. Doc 18 lists each with its reason and says to do one module per slice, with inventory, orders, checkout and ticketing last, because they are the paths a sale goes through.

**The browser suite has not been run against any of Phase 2.** `pnpm check` (44 of 44), `pnpm build` (16 of 16) and `pnpm test:integration` (806 of 806) pass at every slice, and `pnpm db:seed` was run for real after the seed split. `pnpm test:e2e` is still outstanding: it needs `pnpm dev` stopped, and another session was running the dev stack when this one finished. Run it before the owner tests anything.

The earlier refactoring pass is done, in four slices (decisions 286 to 288). Two things it found are left: the event page's JavaScript is 308 KB against doc 11's 150 KB budget, which needs the owner's decision (doc 16), and the event layout's readiness call reloads every ticket's stock on each event page. If the owner decides to work on the budget, start with loading the ticket picker after first paint. Otherwise continue with the owner's test feedback.

The owner tests "Refactoring pass" first, because it touches every app and changes the door app's look, then "Platform console", then "Attendee issue reports", then "Exports in the audit log", "Checkout accessibility" and "Changing a password"

After those, "Emails". Then "Forgotten passwords" and "Two-step verification and Google sign-in" below. Google's OAuth client is already in `.env`. Then "Reconciliation", "Guest lists", "Marketing pages" and "Live updates" below, and confirms the fee and every claim on `/pricing` before the site is ever public, then tests then "Refunds and the order drawer", then "Choices at checkout, promo codes and the order drawer", then the 12-point design list. Then, in this order:

1. **Phase 3's rest:** the five-person usability test, and Stripe live mode with terms and privacy drafts.

## Built and verified

Items move here once the owner has tested them.

- **The door app**, at http://localhost:3002, tested by the owner on 3 November 2026: scanning, offline scans and sync, gates, sign-out and installing.

## Built, waiting for the owner to test

**Phase 0 defect fixes.** Needs `pnpm dev` restarted. Nothing to seed. Ten defects from the audit in doc 18, each verified by `pnpm check`, `pnpm test:integration` and `pnpm build`, and none of them by a browser yet.

1. On an event page, add a ticket and choose Continue with the API stopped. The message reads "We couldn't reach the server. Try again in a moment." and no longer claims nothing was reserved, because it can't know that. Start the API, choose Continue again: you reach the checkout you already had, not a second one. This was the worst of the ten: a dropped reply used to take a second hold on the same capacity.
2. Take a free ticket on Moonlight Jazz Night. "You're going!" shows from the reply that places the order, so a slow or failed follow-up read can no longer put you back on the details form and then tell you that you haven't been charged.
3. Leave a checkout until the timer reaches zero. It asks the server whether the hold really went, rather than deciding from your device's clock. A phone running fast no longer shuts you out of a live hold.
4. Open a checkout link with the API stopped. It says the server couldn't be reached and offers Try again, instead of saying the link can't be opened here, which sent buyers back to the event to start again.
5. In the dashboard, open an event's Orders, then buy a free ticket in another window. The row arrives by itself. Every one of an event's own pages had been left out of live updates since event URLs moved to web addresses, so none of them updated. Check the event's overview, Attendees, Guest list and Door too.
6. Edit a guest, a buyer, a ticket holder, a promo code, a report or a scheduled publish in two tabs and save the second. Each now says someone else changed it, which three of the test scripts below already promised.
7. Open Finance as `finance@ticketpulse.com` with the API stopped. It shows the error page inside the shell, not "Your role can't see sales". Six reads used to report any server failure as a permission refusal.
8. With a screen reader on, trigger any form error on the storefront or the dashboard. It is announced as it appears.
9. Open Settings. Organisation shows "Web address" with just the address, not `ticketpulse.co.uk/o/<slug>`, which was a link that could not be opened because that page isn't built.
10. Nothing to see for the tenth: one migration no longer needs PostgreSQL 18, so a first deploy to Neon on 17 would not stop partway.

**Sign in as `admin@ticketpulse.com` with `Admin@123`.** It owns Riverside Events, with three seeded events. `manager@`, `finance@` and `door@ticketpulse.com` use the same password, to see each role. Run `pnpm db:seed` if they're missing. Browser tests run as admin and remove their `E2E` events at the end of each run, so the list stays as seeded.

**Refactoring pass.** Needs `pnpm install`, because two packages gained dependencies, then `pnpm dev` restarted. Nothing to seed. It should look and work as before, apart from the door app's buttons and the event page's images.

1. Sign in as admin and click around Home, Orders, Finance, Events and an event's pages. Everything loads as before, and the bell still lists Attendee reports with its count. Hovering an event card, or an event's pages in the sidebar, starts loading it.
2. Sign in as `finance@ticketpulse.com`: the bell has no Attendee reports line, as before.
3. Open the door app at http://localhost:3002 as `door@ticketpulse.com`. Events and gates are HeroUI buttons, and Scan, Search and Stats at the bottom are HeroUI tabs. Scan, search and stats work as before. Say if the tabs are too small at a gate.
4. On the storefront at phone width, open Riverside Festival 2027. The cover is sharp. Start a checkout: Show order summary opens and closes, with an arrow, and says Hide order summary when open.
5. In checkout, type `you@gmial.com` and leave the field. "Did you mean you@gmail.com?" is a small button that fixes it. Apply a promo code with Enter.
6. In the dashboard, open an attendee report: the email and phone are links. On one with a match, the match is a small button that opens it. Open an order: the buyer's email is a link.
7. As admin, open `/platform/system`. Background queues is a table like the others.
8. Every form that has a text field, such as Edit event, Add guest or the report form on the storefront, shows hints and errors as before.

**Platform console.** Needs `pnpm dev` restarted, which applies the migration, then `pnpm db:seed`. Admin becomes a platform admin. `support@ticketpulse.com` is platform support, with the same password. Two more organisers are seeded: Harbour Sound Co., with Harbour Lights Weekender, and Midnight Collective, suspended, with Warehouse Midnight Rave waiting for review.

1. Sign in as admin, open the account menu and choose Platform console. A red Platform admin label sits in the header.
2. Overview: what buyers paid, our fees and orders over 30 days against the 30 before, organisations selling, a sales chart with Revenue, Our fees and Orders, what needs attention, top organisations and platform counts.
3. Organisations: search `harbour`, filter Suspended. Open Midnight Collective: the suspension and its reason, figures, events, team, support notes and history. Add a note.
4. On Harbour Sound Co., choose Suspend. Try a short reason: it asks for 10 characters. Suspend it. Open http://localhost:3000/e/harbour-lights-weekender within a minute or so: it's not found, and buying is refused at once. Sign in as hana@harbour-sound.example with the same password: a red banner says it's suspended, and creating an event is refused. Reinstate it.
5. Events: the Events link shows how many wait for review. Filter In review and Published. From a row's "⋯", choose List on TicketPulse: it appears on http://localhost:3000. Choose Take down, with a reason: its page goes, and its organiser sees the reason on the event. Restore it.
6. People: filter TicketPulse staff. Open Sam Support. Change Platform access to None and back. Open your own page: you can't change your own access or disable yourself.
7. Open a person who signs in with a password, and choose Sign out everywhere, then Disable account with a reason. Signing in as them says the account is disabled. Enable it. On someone with two-step on, Reset two-step asks how you checked who they are.
8. Orders: search a code, an email or a Stripe payment id, across every organisation.
9. Platform log: every change above, with who, when and why. Filter by kind.
10. System: API, worker, outbox, failed jobs, database and Redis, configuration with no secrets, every queue with its timer, and recent failures. Retry puts a queue's failed jobs back.
11. Sign in as `support@ticketpulse.com`: everything reads, notes and Sign out everywhere work, and there's no Suspend, Take down or Disable. As `finance@`, `/platform` is Not found and the account menu doesn't offer it.

**Event addresses.** Dashboard pages now use the event's web address: http://localhost:3001/events/riverside-festival-2027. An old link by id, such as one in an email, moves to the address and keeps the page, such as `/orders`. The sidebar, ⌘K, the bell, Home and Finance all link by address.

**Attendee report fixes.**

1. Open Issues in the dashboard sidebar. Paging sits at the bottom of the table again, at any window height.
2. Open http://localhost:3000/e/riverside-festival-2027/help. The event name, heading and introduction have room between them, and the event name links back.
3. "What's it about?" is now a list to choose from. Each choice shows a line explaining it, and the chosen one's line shows under the field. Safety concern still turns the 999 note red.

**Attendee issue reports.** Needs `pnpm dev` restarted, which applies the migration, then `pnpm db:seed`. Riverside Festival 2027 gets four reports: a lost camera waiting for a reply, the camera handed in, a blocked ramp being worked by Eve Manager, and a resolved safety report. Emails land in Mailpit at http://localhost:8025.

1. Open http://localhost:3000/e/riverside-festival-2027 in a private window. Under the event, choose Report a problem. Choose Send report with nothing filled in: each field says what's missing.
2. Choose Lost something. "What did you lose?" appears. Choose Safety concern instead: the 999 note turns red. Go back to Lost something, fill in a summary, your name and your own email, and send it. It shows a reference like IR-7KQ2M9.
3. Mailpit has "We've passed your report to Riverside Events", with Follow your report. Open it: your report, Open, and No replies yet.
4. In the dashboard as admin, the bell lists Attendee reports, with how many are waiting. Open Issues in the sidebar. Urgent ones sit first, and yours reads Waiting for a reply. Filter by event, status and kind, and search your reference.
5. Choose your report. The drawer shows your contact details, the item and where. Add a Note for the team, then a Reply to you. It moves to In progress. Choose Resolve.
6. Mailpit has a reply and a resolved email. Your report page shows the reply and Resolved, and not the note. Reply from it: in the dashboard it reads Open and Waiting for a reply, live.
7. Choose Close on it. Your report page says it can't take replies. Reopen it from the drawer.
8. Open IR-SEEDA2, the lost camera. Under "Matches a found item", choose IR-SEEDB3. The camera handed in now reads matched too. Choose Not matched to undo.
9. On Riverside's own Issues page, choose Log an item. Log a found phone. It reads Logged by the team, and only takes notes.
10. Under Assigned to, give a report to Dee Door. Finn Finance isn't offered.
11. Sign in as `door@ticketpulse.com`. Issues lists Riverside's and Moonlight's reports and no others. As `finance@`, Issues says the role can't see reports.
12. Report a Safety concern from the storefront. Admin, Eve Manager and the owner get "Urgent report at Riverside Festival 2027". Finance doesn't.
13. Buy a free ticket for Moonlight Jazz Night and open your tickets. At the bottom, "Lost something, or a problem? Report it" opens the form, saying it's sent with your order. In the drawer, Order links to it.
14. Check the copy on the form, the emails and the drawer, and say what to change.

**Exports in the audit log, and Finance's download.** Needs `pnpm dev` restarted.

1. Open Finance. Beside By event, choose Download. The file lists each event with orders, items, what buyers paid, what you receive and our fee, adding up to the figures above.
2. Download Orders, an event's Attendees and Moonlight's Guest list.
3. Open Audit log and filter by Orders. Each download reads like "Downloaded 12 orders for Riverside Festival 2027", with who and when. No buyer's name or email is in the entry.
4. Sign in as `finance@ticketpulse.com`: Finance's download works. As `door@`, Finance says the role can't see sales.

**Checkout accessibility.** Needs `pnpm dev` restarted, so both apps load the theme fix.

1. Switch the Mac to dark mode and open http://localhost:3000. Grey text, such as dates, the footer and header links, is clearly lighter than before. The dashboard's dark mode gets the same fix.
2. Open Moonlight Jazz Night with only the keyboard: Tab to + beside Free Pre-show Talk, press Enter, Tab to Continue and press Enter. On a phone, the − and + buttons are a comfortable size.
3. On your details, press Enter on Get tickets with nothing filled in. The cursor jumps to First name.
4. Turn on VoiceOver with Cmd F5. The steps read "Step 2 of 3: Your details", on a phone too. Wait until under 2 minutes are left on the timer: it says "Almost out of time", and VoiceOver says so once.
5. On First Real Sale, pay with 4242 4242 4242 4242. When the payment step opens, the cursor is on its heading, Payment.

**Changing a password.** Needs `pnpm dev` restarted. Use an account you make for this, not admin. Emails land in Mailpit at http://localhost:8025.

1. Make an account with a password. Sign in to it in a second browser too.
2. Open the account menu, then Security. Password has Change. Choose it.
3. Type two different new passwords: it says they don't match. Type your current password as the new one: it asks for one you're not using. Type a wrong current password: it says so.
4. Type the right ones and choose Change password. It says other devices are signed out. Reload: you're still in. Reload the second browser: it's at sign-in.
5. Mailpit has "Your TicketPulse password was changed". The old password fails, and the new one works.
6. Sign in with Google on an account with no password, and open Security. Password offers Email me a link. Choose it, open the email, and set one. You can now sign in with either.

**Emails.** Needs `pnpm dev` restarted, which applies the migration and starts the reminder job. Emails land in Mailpit at http://localhost:8025, and each carries a tag naming it, so Mailpit's tag filter finds them.

1. Run `pnpm emails:preview --send`. Mailpit gets one of each of the 22 emails, tagged `preview`. Open `packages/emails/preview/index.html` in a browser to flick through the same set as files.
2. Open Order confirmation. A near-black header with the logo, the order code and a red line. The cover, then the event's name in wide capitals, the date and venue. One red button, When and Where with calendar and directions, a ticket stub per ticket with its door code, the receipt, Good to know and the footer. Preview QR codes are the TicketPulse icon.
3. Open Welcome, Two-step verification is off, Payouts and Publish failed. They're calm: a small label, a plain heading, the facts in a box, one button, and an amber or dark red panel where something needs checking.
4. In Mailpit, use the HTML Check and Link Check tabs on a few, and narrow the window to phone width: nothing scrolls sideways. Switch the Mac to dark mode and reopen one in Mail or Mailpit: the card turns dark, and QR codes stay on white.
5. Make an account with your own address. "Welcome to TicketPulse" arrives, with three steps.
6. As that account, turn two-step verification on, then off, on Security. Each sends an email. Connect Google later than sign-up, then disconnect it: each sends one too. Signing up with Google sends only the welcome.
7. As admin, change a team member's role in Team, then remove someone. Each gets an email saying who did it. Saving the same role sends nothing.
8. Schedule a publish on an event that isn't ready, as in "Scheduled publish" step 6. When it fails, the owner, admins and event managers get "didn't go on sale", listing what's left, with a link to the event.
9. Refund a ticket you named for someone else, on a real test order, as in "Attendee details". The holder gets "Your ticket … no longer works", with no amount. The buyer gets the refund email as before.
10. Reminders go 2 to 30 hours before an event, to orders paid over 12 hours ago. To see one, set a test event's start to tomorrow and an order's paid time to two days ago in `pnpm db:studio`, then wait up to 15 minutes. The order's timeline shows "Reminder emailed before the event".
11. Check the copy of every email, and say what to change.

**Forgotten passwords.** Needs `pnpm dev` restarted, so the worker sends the new emails. Emails land in Mailpit at http://localhost:8025. Use an account you make for this, not admin: a new password needs 12 characters, so `Admin@123` couldn't be set back.

1. Create an account with a password, then sign out.
2. On sign-in, choose Forgot password? and enter that email. It says to check your email, and says the same for an address with no account, which gets nothing.
3. In Mailpit, "Reset your TicketPulse password" has a button. Open it. The address bar loses everything after the `#`.
4. Type two different passwords: it says they don't match. Type a short one: it asks for 12 characters. Type a good one twice and save. You're on sign-in, told your password changed.
5. The old password fails, and the new one works. Mailpit also has "Your TicketPulse password was changed".
6. Open the reset link again: it says the link has expired or been used, with Send me a new link.
7. Sign in on two browsers, reset from one, then reload the other: it's signed out.
8. Ask for a link four times within a minute: the fourth says too many attempts.
9. Open http://localhost:3001/reset-password with nothing after it: it explains, and offers a new link.

**Two-step verification and Google sign-in.** Needs `pnpm dev` restarted, which applies the migration. Install an authenticator app on your phone, such as Google Authenticator. For Google, follow "Sign in with Google" in doc 17 first. Without it, the Google button is hidden and everything else works.

1. Sign in as admin, open the account menu, and choose Security. Two-step verification reads Off.
2. Choose Set up and enter your password. A QR code and a key appear. Scan it with your app, and type the 6 digits. Ten backup codes appear: Copy and Download work. Choose I've saved them. It reads On.
3. Sign out and sign in. After the password, it asks for the code. Type a wrong one: it says so. Type the right one: you're in.
4. Sign out, sign in, and choose Lost your phone? Use a backup code. One of yours works. The same one again fails.
5. Tick Don't ask again on this device, and sign in again after signing out: no code is asked.
6. Open http://localhost:3002, the door app, and sign in as admin. It asks for the code too.
7. On Security, choose Turn off and enter your password. **Do this before running the browser tests,** which sign in as admin with a password alone.
8. To see the rule for owners, admins and finance, set `TWO_FACTOR_REQUIRED=on` in `.env` and restart `pnpm dev`. Signing in as admin lands on Security, says your role at Riverside Events needs it, and nothing else opens. As `manager@`, nothing changes. Set it back to `off`.
9. With Google set up, open http://localhost:3001/sign-in in a private window. Continue with Google signs you in as a new person, on "Create your organisation". Sign-up has Sign up with Google.
10. Sign in as admin, open Security, and choose Connect beside Google with a Google account whose email isn't `admin@ticketpulse.com`. It comes back refused, because the emails don't match. Seeded accounts can't connect, because their addresses aren't real.
11. Make an account with a password on your own Gmail address, sign out, and choose Continue with Google. It says the account already uses a password. Sign in with the password, then Connect Google on Security: it reads Connected, and Continue with Google now works. Disconnect removes it.

Apple sign-in and Apple Pay and Google Pay need HTTPS, so they're tested at staging, with doc 17's steps.

**Reconciliation.** Needs `pnpm dev` restarted, so the worker starts the two new jobs. Don't run `pnpm stripe:listen` for this, because the point is a payment whose webhook never arrives. Nothing to seed.

1. Open http://localhost:3000/e/first-real-sale and buy a General Admission with card 4242 4242 4242 4242. The moment Stripe's form says it's paying, close the tab, before "You're going!" appears.
2. In the dashboard, open Orders for New festival. There's no order yet, and Stripe's dashboard shows the payment succeeded.
3. Wait up to 15 minutes: 5 minutes' grace, then the next 10-minute run. The order appears by itself, live, and the email arrives in Mailpit with the tickets. The `pnpm dev` output has "Reconciliation found a paid checkout the webhook missed".
4. Start another checkout, reach the payment step, then choose Change tickets. An hour later, Stripe's dashboard shows that payment as Canceled.
5. Sign in as `finance@ticketpulse.com` and open Settings. Payouts shows Stripe's current status within the hour, without an owner opening Settings. If it changed, Audit log shows it, by TicketPulse.

**Guest lists.** Needs `pnpm dev` restarted, which applies the migration, then `pnpm db:seed`. Moonlight Jazz Night gets five guests, two by hand and three from `moonlight-press.csv`, so its Main room reads 47 sold, not 40. Riverside has none, so its figures don't move. Emails land in Mailpit at http://localhost:8025.

1. Open Moonlight Jazz Night and choose Guest list in the sidebar. Five guests, with tickets, Arrived, where each came from, and "7 places given".
2. Choose Add guest. Leave the email empty and turn on Email the tickets: it asks for an email. Add yourself with an email, 2 tickets and the switch on. You're at the top, and Mailpit has "You’re on the guest list for Moonlight Jazz Night", with two QR codes and no receipt or refund policy.
3. Add the same email again: it says they're already on the list. Try a first name starting with `=`: it says why not.
4. Open the event's overview. Sold went up by 2. Open Orders and Finance: the guest isn't there, and Revenue hasn't moved.
5. Choose Upload CSV, then Download template, and open it. Change a row to a ticket that doesn't exist, add a row that starts with `=`, and repeat Tom Fenwick. Upload it. Each row says Ready, Skipped or Problem, with the reason, and how many places each ticket needs.
6. Choose Add. Only the ready rows appear, marked with the file's name. Upload the same file again: nothing is ready, because everyone is already listed.
7. Make a ticket with a quantity of 2 and upload three people for it. It says there isn't room, and adds nobody.
8. Choose a guest's "⋯", then Edit. Change the name. In another tab, edit the same guest: the second save is told someone changed it.
9. Choose "⋯", then Take off the list. It asks first. The row reads Revoked, "places given" drops, and Sold on the overview goes back.
10. Open the door app at http://localhost:3002 as `door@ticketpulse.com` and choose Moonlight. Search a guest: they're there, and their QR code from the email lets them in. Back on Guest list, Arrived reads 1 of 2, and Take off the list is off for them.
11. Open Attendees. Guests carry a Guest label. Choosing one opens the order drawer, headed Guest, with no Refund or Cancel order.
12. Choose Download on Guest list. A note starting with + reads with an apostrophe in front, so a spreadsheet won't run it.
13. Open Audit log and filter by Orders. Each guest you added, changed, took off and imported is there.
14. Sign in as `finance@ticketpulse.com`: the list is there, with no Add guest, Upload CSV or "⋯". As `door@`, it says the role can't see it.

**Marketing pages.** Needs `pnpm install`, because the storefront now uses `packages/pricing`, then `pnpm dev` restarted.

1. Open http://localhost:3000. The header has For organisers and Pricing, and a band under the events offers Sell tickets with TicketPulse.
2. Open http://localhost:3000/organisers. The figures have borders and no drop shadows, at the owner's request. A dark hero with Sell out. Keep every fan., a live Orders figure whose rows arrive one by one, four facts, five numbered sections that alternate sides, everything included, your audience and a closing call. Start selling, free opens the dashboard's sign-up.
3. Open Pricing. Three cards, with Payment plans marked Coming soon. In the calculator, type 20 and 1000: buyers pay £20.65, you receive £20.00, our fee is 65p, 3.25%. Choose Taken from your price: £20.00 and £19.35. Type 400: the fee stops at £5.00. Type 0: free. Type `abc`: it says what to fix.
4. Open each question. They open and close with no JavaScript, and Tab and Enter reach them.
5. Open How the door app works, at /organisers/check-in. The green phone, four steps, the details and questions.
6. Switch to Light with the header's control. Every page reads well. Narrow to phone width: no sideways scrolling, and the hero figures stack.
7. Turn on reduced motion in the system settings. The rows and the live dot stop moving.
8. Open /sitemap.xml: the three pages are listed. View a page's source for its title, description and, on Pricing and the door page, FAQ data.

**Live updates.** Needs `pnpm dev` restarted, so the API loads the new route. Nothing to seed.

1. Sign in as admin and open Orders. The header shows a green dot and Live. Hover it to read what it means.
2. In another window, buy a free Pre-show Talk on http://localhost:3000/e/moonlight-jazz-night. Within a few seconds the order is at the top of Orders, with no reload. Home, Finance and the event's pages do the same.
3. Start a checkout on any event and stop at your details. The event's overview shows the place On hold within a few seconds, and it goes back when you choose Change tickets.
4. Open an order's drawer, then resend its email from another tab. The drawer's timeline shows it, and later "Tickets emailed", by itself.
5. Open an event's Door page and scan a ticket in the door app. Arrivals moves by itself.
6. Open the dashboard in five tabs. It keeps working, because only one tab holds the connection. Close that tab: another takes over.
7. Open Edit event, or Settings, in one tab and make a sale in another. The form doesn't move, so nothing you're typing is lost or saved over someone else's change.
8. Stop the API. The dot turns amber and reads Reconnecting or Not live. Start it again: it goes back to Live and the page catches up.
9. Sign in as `door@ticketpulse.com`. A sale doesn't reach them, and a scan at their event does.

**Gates and door staff.** Needs `pnpm dev` restarted, which applies the migration, then `pnpm db:seed`. Riverside Festival 2027 gets a Main gate and a VIP entrance for VIP tickets, and `door@ticketpulse.com` is put on Riverside at the Main gate and on Moonlight at any gate.

1. Open Riverside Festival 2027 and choose Door. Arrivals shows how many are in, and by gate.
2. Add a gate, with some tickets or none. Edit it, then close it: it asks first, and scanners stop offering it.
3. Under Event team, Add someone lists the team's door staff and event managers. Add door staff with no gates: they can use any gate. Change their gates, then take them off.
4. Sign in as `door@ticketpulse.com`. Events lists only Riverside and Moonlight. Open any other event's address: it isn't found. ⌘K and the sidebar picker show the same two.
5. As `finance@ticketpulse.com`, Door says the role can't see it. As `manager@`, everything works.
6. Audit log, filtered by Events, lists each gate and staff change.

**Event managers see only their events.** Needs `pnpm dev` restarted, then `pnpm db:seed`, which puts Eve Manager on Riverside Festival 2027 and Community Picnic, and not Moonlight Jazz Night.

1. Sign in as `manager@ticketpulse.com`. Events lists Riverside and Community Picnic only. Open http://localhost:3001/events/moonlight-jazz-night: it isn't found.
2. Home, Orders, Audience and Finance count only those two events. Finance's Buyers paid matches Riverside's figure on its card.
3. Create an event as Eve. It opens and stays on her list. Duplicate Riverside: the copy is hers too.
4. Sign in as admin and open Moonlight's Door page. Under Event team, choose Add someone, pick Eve Manager, and there's no Gates field. Add her. As Eve, Moonlight now shows.
5. As Eve, open Riverside's Door page. She can add door staff, and isn't offered other managers or a button to take Eve off.
6. As admin, take Eve off Moonlight. On her next page load it's gone.

**Email links open the right organisation.** Needs `pnpm dev` restarted. Admin is on Riverside Events and New festival.

1. With Riverside active, open http://localhost:3001/switch?org=<New festival's id>&to=%2Fsettings%3Ftab%3Dpayouts. You land on New festival's Payouts tab, with New festival in the sidebar. Team emails link this way.
2. Change `to` to `https%3A%2F%2Fexample.com`. You land on Home, never on another site.
3. Sign out, then open any dashboard address, such as http://localhost:3001/finance. After signing in, you're on Finance, not Home.

**Refunding a used ticket.** On a real test order, scan a ticket in the door app, then try Refund on everything in the dashboard: it refuses. Turn on Refund used tickets too. Cancel order has the same switch. A refund by amount needs neither. As `finance@ticketpulse.com`, the door app has no events to scan.

**Find My Tickets.** Needs `pnpm dev` restarted, which applies the migration.

1. Open http://localhost:3000 and choose My tickets in the header. Enter an email you've bought with.
2. It says a code is on its way if that address has bought tickets. Mailpit at http://localhost:8025 has the code, in the subject and the email.
3. Enter a wrong code: it says so. Enter the right one, in lower case if you like. Your orders across every organiser are listed, and choosing one opens its tickets.
4. Use the same code again: it fails. Five wrong guesses stop a code, even the right one.
5. Enter an address that has never bought. The page reads the same, and no email arrives.
6. Ask twice within a minute: one email arrives.
7. Open an order link with its end cut off. The page offers Find my tickets.

**Attendee details.** Needs `pnpm dev` restarted, which applies the migration, and `pnpm db:seed` to name three seeded tickets. Emails land in Mailpit at http://localhost:8025.

1. Open http://localhost:3000/e/moonlight-jazz-night and take one Free Pre-show Talk. On your details, a button says This ticket is for someone else. With two tickets, "Who are the tickets for?" is already open, with one block for each.
2. Tick Email this ticket to them with no email, and continue: it asks for their email.
3. Name one ticket and give it an address, ticked. Leave the other blank. Finish. Your own email arrives with both tickets, and the named one reads "For" that person.
4. A second email goes to their address. It has only their ticket, its QR code, a calendar file and a PDF of that ticket. It has no price, no order link and nobody else's ticket.
5. Fill in a name and email without ticking, or tick it with your own address. No extra email goes.
6. Open your tickets. Each stub shows who it's for, and so does Download PDF.
7. Open Orders and choose the order. Under Tickets, each shows its holder and "emailed". The timeline shows the email and the address.
8. Choose the pencil on a ticket. Change the name and email, and choose Save and email ticket. A new email arrives, and the timeline shows the change and the request. Save alone sends nothing. Editing in two tabs tells the second that someone changed it.
9. Open an event's Attendees. Search a named person: the row shows them, with Booked by the buyer. Riverside Festival 2027 has Grace Hopper seeded. Download has a Name and a Buyer column.
10. Refund a named ticket. Its pencil goes, and it can't be sent.

**Order timeline.** Needs `pnpm dev` restarted, which applies the migration. Existing orders get a timeline from what's already recorded.

1. Open Orders and choose an order. Timeline is the last section of the drawer, newest first, with who did each thing and when.
2. Choose Resend email. "Asked to send the tickets again" appears under your name. Reopen the order a few seconds later: "Tickets emailed" has joined it, with the address.
3. Edit the buyer's email and resend. The change lists which fields changed, never their values, and the new email shows the new address.
4. Choose Download tickets. It's on the timeline.
5. On a real test order, refund part. "Refund started" shows you, and the refund and its email show TicketPulse, with the order's new status.
6. Cancel a free order. The cancellation and its email both appear, and it says whether places went back on sale.
7. Sign in as `finance@ticketpulse.com`: the timeline is there, though the Audit log page isn't.

**Refunds and the order drawer.** Needs `pnpm dev` restarted, which applies the migration, and `pnpm stripe:listen` running again, because it now forwards refund events. Seeded Riverside orders have no Stripe payment, so refunds only work on real test orders. Use New festival, and pay on http://localhost:3000/e/first-real-sale with card 4242 4242 4242 4242.

1. Open Orders and choose an order. Refund, Download tickets, Resend email, Edit buyer and Cancel order sit at the top of the drawer.
2. Choose Refund. "Everything left" shows the whole amount. Turn off Refund the booking fee: the amount drops by the fee.
3. Choose "Choose items", tick one ticket, then Refund. It asks first. The order reads Partly refunded, that ticket reads void, and a Refunds section shows who did it. Stripe's dashboard shows the same refund.
4. Choose "An amount" and try more than is left: it says so. Refund £1: tickets stay valid.
5. Open Mailpit at http://localhost:8025. Each refund has an email. Refund the rest: the order reads Refunded, and those buttons go.
6. Turn on Sell these places again on a refund. The event's Sold figure drops. With it off, it stays.
7. On a promo order, refund part: the code's uses stay. Refund the rest: one comes back.
8. Choose Download tickets. It's one A4 page per valid ticket, with the QR code, door code, event, name and refund policy. Scan one with a phone. Void tickets aren't in it.
9. The buyer's ticket page has Download PDF, and the first email has the file attached.
10. Choose Resend email. A new one arrives in Mailpit, with only tickets that still work.
11. Choose Edit buyer and change the name and email. It saves, and a resend goes to the new address. Edit in two tabs: the second is told someone changed it.
12. Open a fully paid order and choose Cancel order, on a free ticket from Moonlight Jazz Night or any Riverside order. Tickets go void and an email goes out. No money moves.
13. Open Audit log and filter by Orders. Each of these is listed, with who did it.
14. Sign in as `finance@ticketpulse.com`: everything works. As `manager@`, there's no Refund or Cancel order, and the API refuses them.
15. Check Home, Finance and a ticket's drawer. Refunded money and tickets are gone from the totals.

**Refunding a cancelled event.** Needs `pnpm dev` restarted, which applies the migration. On New festival, create an event with a paid ticket, buy two orders on it, then cancel it. Don't cancel Riverside Festival 2027, because seeded orders aren't paid through Stripe.

1. The cancel dialog says no money moves yet. Afterwards the event's page says how many orders are owed, and how much. Within a few seconds the owner, admins and finance get "… is cancelled: £… to refund" in Mailpit, and the bell lists it first, as "Cancelled: £… owed on 2 orders", until everyone is refunded.
2. Sign in as `manager@ticketpulse.com` on a Riverside event you've cancelled: there's no panel, and it says who to ask.
3. Choose Refund everyone. It asks first, with the total.
4. Progress shows, and you can leave the page. Within a few seconds it says how much went back, and Revenue and Sold update.
5. Each buyer gets an email in Mailpit that says the event was cancelled.
6. Choose Download report. It lists every order, what was paid and refunded, and any problem.
7. Free orders on the event become Cancelled, and their buyers are told.
8. A failure is hard to make by hand. If your test balance runs out, the failed orders are listed with Stripe's reason and Try the failed ones again.

**Choices at checkout, promo codes and the order drawer.** Needs `pnpm dev` restarted, which applies three migrations. Run `pnpm db:seed` to add seeded answers and the sample promo batch.

1. Open any sales chart, the theme control or the Events view toggle. The selected pill slides between segments.
2. On the storefront's checkout, in a drawer's Active switch and on any tick box, the label sits beside its control on one line.
3. In a promo code, type a Starts date. A small cross appears inside the field, beside the calendar. Choose it: the date clears, and the calendar doesn't open.
4. The organisation selector matches the event picker, with search and New organisation in its list. The navbar's Search reads as a field, and so does the search inside ⌘K. In light and dark, every field inside a popover has a visible fill.
5. Open http://localhost:3000/e/riverside-festival-2027 and add a Weekend Pass. "Add to your order" appears under the tickets. Take the pass off, and it goes.
6. Add two Festival T-Shirts. Each gets its own size. Choose Continue without one: both are marked, and the bar says what's missing. Pick Small and XXL. The summary shows two lines, with XXL at £27.00.
7. Add Weekend Parking and type a registration. It appears in the summary.
8. The details step asks "How did you hear about us?" once. It's optional, and can be set back to No answer.
9. In Community Picnic or any event, make a required whole-order question. The details step won't go on without it.
10. In the summary, choose Add a promo code. Try `nope`: it says the code isn't valid. Try `friends10`: £12.00 comes off a £120 ticket, the fee drops with it, and you can remove it. Try it on the payment step too: the form reloads with the new total.
11. Set a code's Uses per customer to 1, use it on one order, then use it with the same email on another. Saving your details keeps them, and removes the code with a message.
12. Open Orders and choose a row. A drawer shows the buyer, items with their answers, the payment, any promo code, whole-order answers and tickets. Reload: it stays open, and the address has `?order=`. Press Esc: the list is as you left it.
13. Open an order with Access and dietary needs as admin, then as `finance@ticketpulse.com`. Finance doesn't see that section, and the API refuses them.
14. Links from Home's Latest orders and a ticket's latest orders open the same drawer.
15. Open Riverside Festival 2027, then Promotions. Choose Generate codes. Give it a name, a prefix like `crew`, and 30 as How many, with 20 as the percentage. Uses of each code starts at 1. Try 5000 first: it says 2,000 at a time.
16. It says 30 codes are ready. Download them, and open the file. Choose Done. The list shows them, with the batch under each code.
17. Filter by batch. Download now gives only that batch. Use This batch to pause and resume every code. Audit log shows one entry for each.
18. Duplicate the event. The batch doesn't come with it, and the hand-made codes do.
19. On Orders, an event's Orders and Attendees, Download saves what the filters match, as a spreadsheet. Health-related answers are never in it.
20. Open an event's Attendees. Search a name, an email, an order code or a door code. Choosing a row opens that order's drawer.
21. Press ⌘K and type a buyer's name. Their orders appear, and choosing one opens the drawer. Events past the first 25 are found the same way.

**The 12-point design list.** Needs `pnpm dev` restarted, so the new routes, the sales route and the removed sidebar slot load.

1. Open any form or toolbar. Fields, selects, search and buttons side by side are one height, and fields have no border, as the Netflix theme shows them. Check Light too. At phone width they stay level.
2. Open Home. All events and All orders are small and quiet beside their headings. Links inside sentences take the size of the sentence.
3. Open Orders. The table fills the page, rows scroll under a fixed header, and paging sits at the bottom of the table's surface. Audience, Team, Audit log, Promotions and Events' table view do the same.
4. In the sidebar, the Event section has a picker with the event's pages under it. Go to Finance or Orders: they stay. Reload: they stay. Search the picker and choose another event: you stay on the same kind of page. Collapse the sidebar with Cmd or Ctrl B: the picker becomes a thumbnail.
5. Open an event and choose Settings, or Edit event. Details, Date and place, Sales rules and Images are tabs, with one Save. Clear the name, go to Sales rules and save: it opens Details and shows the problem. The overview no longer has images. Each step of a draft's checklist opens the right tab.
6. Open Settings. General, Payouts, VAT and System are tabs, and reloading keeps the tab.
7. Open Manage tickets. Each column's add button sits after the "⋯" at the top right. An empty column has its icon and message in the middle. With the pointer over a ticket, scroll sideways: the board moves.
8. Choose a ticket. A drawer shows sold, orders, revenue, what's left, 30 days of sales, its price and set-up, and the latest orders. Edit ticket goes on to the editor. As `door@`, there are no sales figures.
9. In the editor, "Also counts towards", "Offered with" and "What buyers are asked" are searchable fields. "Order limits, age and entry times" and its arrow are on one line. In a promo code, "Applies to" is the same field.
10. Every button with a verb, every menu item and every tab has an icon.
11. On the storefront, choose tickets, Continue, then go back. The button is ready, and Continue starts a new checkout.
12. Open http://localhost:3000/robots.txt and /sitemap.xml. Both sites show the new favicon. View an event page's source for its Event data and share image tags.

**Storefront, checkout and ticket email.** Needs `pnpm dev` restarted, which applies the migration. The dashboard's remaining refactors are listed under Next step.

1. Open http://localhost:3000. It lists what's on sale. Use the header's control to switch System, Light and Dark, then reload.
2. Open an event. There's one column, and tickets run edge to edge. Choose tickets: a bar shows the count and the all-in total.
3. Continue. Three steps show, with a hold timer and a summary that stays in view. On a phone the summary folds up, with the total showing.
4. Type a bad phone number, a bad UK postcode, then `you@gmial.com`. Each says what to fix, and the email offers a correction.
5. Pay on First Real Sale with card 4242 4242 4242 4242. Stripe's form follows the theme and is filled in from your details.
6. Open your tickets. Each is a stub with a QR code, with calendar, directions and print.
7. Open Mailpit at http://localhost:8025. The email has the event, each QR code inside the message, the receipt, refund policy and a calendar file. In the dashboard, the order shows the phone and address.

**Lists, charts and pages for when things go wrong.** Needs `pnpm dev` restarted, which applies the migration and moves seeded orders to about now.

1. Open Home. It leads with a sentence about this week's sales, then three figures with sparklines, a sales chart, what's coming up, what needs attention and the latest orders. Door staff see no sales.
2. On the chart, switch between 7, 30 and 90 days and All time, and between Revenue, Orders and Sold. Hover for a day's figure. Reload: the range stays, because it's in the address.
3. Open Events. Choosing a card opens the event, with no drawer. Its "⋯" menu has Edit details, Manage tickets and View orders.
4. Search events, filter by status, then switch to the table and sort by a column. Each view has its own address. Search for something missing, and it says so with a way back.
5. Open Orders in the sidebar. It covers every event. Change page, rows per page and sort, filter by event and status, and use Clear filters. Copy the address into a new tab: it opens the same view.
6. Open Audience. Each email address is one row, with its orders and what they've spent.
7. Open Finance. It has what buyers paid, what you receive and our fees, a chart, and a table by event.
8. Open an event. The overview adds Revenue, Sales, Top sellers and a Sold column in Tickets. Capacity bars appear with the page, not a moment later.
9. Team, Audit log and an event's Promotions have the same search, filters and paging.
10. Type in forms on a page, on a card and in a drawer, in dark and light. Every field looks the same and has a visible edge.
11. Go to `/events/nonsense` for the 400 page, and `/nonsense` for the 404. Stop the API and reload for the 500 page, inside the shell. Each load shows a skeleton shaped like its page.

**Orders in the dashboard.** Needs `pnpm dev` restarted, which adds seeded orders.

1. Open Riverside Festival 2027. A new Revenue figure shows what buyers paid, with the order count and what you receive.
2. Choose Orders. Each order shows its code, buyer, items, total, status and date, newest first, 25 to a page.
3. Search for `grace`, a whole email, or an order code in lower case. Each search has its own address.
4. Open an order. It shows the buyer, what they paid, TicketPulse's fee, what you receive, the items and each ticket's short code. It never shows a QR code.
5. Buy a ticket on the storefront, then find it in Orders.
6. Open Finance. It adds up every event in the organisation.
7. Sign in as `finance@ticketpulse.com` and `manager@`: both can read orders. `door@` is told their role can't, and the overview has no Revenue figure.

**Checkout and tickets.** Needs `pnpm dev` restarted, so the migrations load. No sign-in needed. Riverside's Stripe account is a stand-in, so paying there stops with "You haven't been charged". Real card payments need an organisation that reached Active: New festival has First Real Sale at http://localhost:3000/e/first-real-sale. Use card 4242 4242 4242 4242, any future date and any security code.

1. Open http://localhost:3000/e/riverside-festival-2027. Tickets on sale have − and + beside them. Sold-out ones don't. Add two Weekend Passes and choose Continue.
2. The total is £244.30, with a booking fee line, and a timer shows 15 minutes.
3. Choose Continue to payment with nothing filled in, then a bad email. Each field says what to fix.
4. Reload. The hold stays and your details are still there. Open the same address in a private window: it says it can't be opened there.
5. Choose Change tickets, and the hold is released. In the dashboard, the event's On hold figure goes back.
6. Add VIP Weekend. It asks you to confirm you're 18 or over.
7. To see a hold end, leave a checkout for 15 minutes. It says the tickets were released.
8. Open Moonlight Jazz Night and take a Free Pre-show Talk. After your details, Get tickets goes straight to "You're going!" with an order code. View your tickets shows a QR code and a short code.
9. Open Mailpit at http://localhost:8025. The email has your order and a View your tickets button. The link works in a private window. Take the part after `#` off, and it says it can't open the order.

**Stripe payouts.** Needs `pnpm dev` restarted, so the migration and new routes load. Riverside Events is seeded as connected, with a stand-in account, so seeded events still publish.

1. Open Settings as admin. Payouts reads Active, with nothing to do.
2. Sign in as `finance@ticketpulse.com`. It reads Active, and says only the owner can change it. `manager@` and `door@` have no Payouts card.
3. Back as admin, choose New organisation, and open Settings. Payouts reads Not connected.
4. In that organisation, create an event with a paid ticket. The checklist requires "Connect Stripe to get paid", and it links to Settings. With only a free ticket, publishing isn't held back.
5. Choose Connect Stripe in step 3. Stripe's onboarding opens. Finish it with test data, and you return to Settings. If it says In review, open Settings again a little later: each visit asks Stripe.
6. Audit log, filtered by Settings, shows the connection and each status change.

**Public event page.** Needs `pnpm dev` running. No sign-in needed, so use a private window.

1. Open http://localhost:3000/e/riverside-festival-2027. Below the artwork, the name, date, place and "By Riverside Events", with "From £122.15, all fees included". Tickets sit in a panel that stays in view on a wide window.
2. Early Bird says Sold out, and Final Release says Next release. Add-ons and parking aren't listed. Nothing says how many are left.
3. In the dashboard, open the event's Web address link: it opens this page. Moonlight Jazz Night's address works once it's published.
4. Open http://localhost:3000/e/community-picnic. It's a draft, so it says the page can't be found.
5. Change a published event's fee to "Taken from your price". Prices change on the next reload. Change its summary: that takes up to a minute to show.
6. Publish a new event, then cancel it. Its page stays, says it's cancelled, and shows no tickets.
7. At phone width, a bar at the bottom shows the price, and Get tickets jumps to the list. It can't buy anything yet: the panel says checkout opens soon.
8. Paste the address into a link preview tool, or view the page source. It has a title, description and the cover image.

**Live preview.** Needs `pnpm dev` restarted, so the new route loads.

1. Open Riverside Festival 2027 and choose Preview. The form is on the left, and buyers' page on the right, dark as the storefront is.
2. Change the name, summary, start date and refund policy. The page follows as you type. Reload without saving: nothing was kept.
3. Change "TicketPulse fee". Every price on the page changes, and "From" still says all fees are included.
4. Save, and check the overview shows the change.
5. Tickets with no public listing don't appear: add-ons, unlisted tickets and archived ones. Sold-out ones say so.
6. At phone width, switch between Edit and Preview. What you typed stays.
7. Sign in as `finance@ticketpulse.com`. The page shows alone, with no form.

**Scheduled publish.** Needs `pnpm dev` restarted, so the worker picks up the new job and the migration applies.

1. Open Community Picnic, which is a draft. If its checklist isn't finished, the "⋯" menu has no Schedule publish. Finish it.
2. From "⋯", choose Schedule publish. Try a date in the past: it refuses, and so does a time after the event ends.
3. Choose a time two minutes from now. The chip says Scheduled, a notice says when, and the button reads Publish now. Events shows Scheduled too.
4. Choose Change time, then Cancel schedule. It goes back to a plain draft.
5. Schedule it again and wait. Within a minute of the time it goes live, on reload. Audit log shows you scheduled it, and TicketPulse published it, marked Automatic.
6. On a new event, schedule a publish, then pause its only ticket. When the time comes, it stays a draft. The bell and the overview say it didn't publish. Dismiss clears it.
7. Duplicate a scheduled event. The copy isn't scheduled.
8. Sign in as `finance@ticketpulse.com`. There's no schedule to change.

**Fee modes and VAT.** Needs `pnpm dev` restarted, so the migration and new routes load. Buyers can't pay yet, so these change what's quoted, not real orders.

1. Open Settings. Riverside Events is VAT registered as GB123456789 at 20%, and the note says a £24.00 ticket contains £4.00 of VAT.
2. Change the number to `12345` and save: it asks for a number like GB123456789. Type `gb 123 4567 89` and save: it's stored as GB123456789.
3. Choose Reduced, 5%, and watch the example change to £1.14. Save it.
4. Turn off "We're VAT registered" and save, then turn it back on with 20%. Open Audit log and filter by Settings. Each change reads as a sentence, and saving without a change adds nothing.
5. Open Riverside Festival 2027 and choose Edit event. "TicketPulse fee" says buyers pay £20.65 and you receive £20.00. Choose "Taken from your price": it changes to £20.00 and £19.35.
6. Save. Event details shows the choice, and Manage tickets shows every ticket's new "buyers pay" and "you receive". The ticket's own price hasn't moved.
7. Audit log, filtered by Events, shows the change. Put it back to "Added to the buyer's price".
8. Duplicate an event set to "Taken from your price". The copy keeps it.
9. Sign in as `finance@ticketpulse.com`. Settings says what's set, and only owners and admins can change it. `manager@` and `door@` have no VAT card.

**Promo codes.** Needs `pnpm dev` restarted, so the migration and new tab load. Buyers can't enter codes until checkout exists.

1. Open Riverside Festival 2027, then Promotions. FRIENDS10 shows 14 of 200 used, and LOCALS5 has none.
2. Choose Add promo code. Type `summer25`, 150 as the percentage and try to save: it says a discount can't be more than 100%. Use 12.5, set Total uses to 50, and tick one ticket. It's saved as SUMMER25, 12.5% off.
3. Add `summer25` again: it says the event already has it.
4. Edit it, and turn Active off. It reads Paused. Then delete it, and it's gone.
5. Open FRIENDS10's "⋯" menu. Delete is off, and Edit says its name and discount are locked, but its limits can still change.
6. Add a code ending yesterday, and one starting next month. They read Ended and Scheduled.
7. Open Audit log and filter by Promotions. Your changes are there.
8. Duplicate Riverside. Its copy has both codes, with nothing used.
9. Sign in as `door@ticketpulse.com`. Promotions says the role can't see codes. `finance@` can read them, and can't change them.

**Audit log.** Needs `pnpm dev` restarted, so the migration and new page load.

1. Open Audit log in the sidebar. It's seeded with three entries, as plain sentences with who and when.
2. Change someone's role in Team, withdraw an invitation, and publish or duplicate an event. Each appears at the top.
3. Filter by Team and Events. A filtered view has its own address.
4. Sign in as `finance@ticketpulse.com`. It says only owners and admins can see it.

**Duplicate event.** Needs `pnpm dev` restarted, so the new route loads.

1. Open Riverside Festival 2027, then "⋯", then Duplicate event. It suggests Riverside Festival 2028, a year later, in the event's timezone.
2. Keep or change them, and choose Duplicate event. You land on the new draft, with Sold at 0, capacity at 5,000 and its artwork showing.
3. In Manage tickets, every ticket, category, release and add-on is there. Tickets archived on the original aren't. Sales dates moved a year.
4. Options shows the same options, and stock choices show nothing sold.
5. Open the original. It still shows 1,240 sold.
6. Duplicate an archived or cancelled event. The menu still offers it, and the copy is a draft.
7. Try a start date in the past. It says to choose a future one.
8. Sign in as `finance@ticketpulse.com`. There's no "⋯" menu.

**Team invites.** Needs `pnpm dev` restarted, so the migration and worker load. Emails land in Mailpit at http://localhost:8025, and take up to about 5 seconds.

1. Open Team as admin. It lists everyone, with new.steward@example.com under Pending invitations.
2. Choose Invite someone, enter any address, and pick a role. Try the same address again: it says they've been invited. Try `finance@ticketpulse.com`: it says they're already on the team.
3. Open Mailpit, then the email, then Accept invitation, in a private window. The address bar loses the long code.
4. Choose Create an account, with the invited address. Join the organisation, and you land in its dashboard with that role's access.
5. Back in Team, the person is listed. From their "⋯" menu, change their role, then remove them. In the private window, access goes on the next page load.
6. Invite another address, then choose Resend. The first email's link now says it can't be found. Choose Withdraw, and the newest link says the invitation has closed.
7. Open an invitation while signed in as someone else. It says who you are, and offers Sign out, not Join.
8. Sign in as `manager@ticketpulse.com`: Team is closed, as before. There's no admin to test as in the seed, but an owner can make Eve an admin, and she then can't invite admins or manage them.

**Event lifecycle.** Needs `pnpm dev` restarted, so the new migration and routes load, and it fills in the seeded events' new fields.

1. Open Community Picnic. It's a draft with "Get ready to publish" at the top, 3 of 4 required steps done, and Publish greyed out.
2. Choose Edit beside "Choose a refund policy", pick one and save. The step ticks itself and Publish lights up. Try "My own policy" with nothing typed: it asks you to describe it.
3. Choose Publish. The checklist goes, the chip says Published, and tickets read "On sale".
4. From the "⋯" menu, choose Move back to draft. It asks first.
5. Create a new event and archive it from the menu. It says it's archived, and leaves Events until you filter by Archived.
6. Publish a new event, then choose Cancel event. The button stays off until you type the event's exact name. Afterwards there's a notice, no Edit event, and tickets read "Ended".
7. Open Riverside Festival 2027 and its menu. It has sold tickets, so only Cancel event is there. Don't cancel it, unless you want to rebuild your seed data.
8. Edit an event: type, summary, minimum age and refund policy are in the drawer, and show under Event details.
9. Sign in as `finance@ticketpulse.com`. There's no checklist, no Publish and no menu.

**Event overview.** Open Riverside Festival 2027.

1. The header shows the cover beside the name. Below it, four figures: Revenue, Sold 1,240 of 5,000 with a bar, Left to sell 3,742, and the days until it starts.
2. Needs your attention lists this event's two sold-out tickets. Review opens the board. Moonlight Jazz Night shows it only if something needs attention.
3. Capacity shows Site capacity and Camping as separate bars, with sold, on hold and left. Ticket line-up counts tickets by status, and Coming up lists dated sales changes and the event's start.
4. Tickets is one table by category, with what buyers pay, what you receive, and what's left. Parking is empty, so it's not shown.
5. Create a new event. It offers "Add tickets" in place of the charts.
6. At phone width, the figures sit two by two, and each ticket shows its status and what's left under its name.
7. Sign in as `finance@ticketpulse.com`. The overview works, with no Edit event or Images.

**Images.** Needs Docker running and `pnpm dev` restarted, which starts the new storage service. Riverside Festival 2027 has generated artwork, Moonlight Jazz Night has a cover, and Community Picnic has none.

1. Open Events. Riverside and Moonlight show their artwork, and Community Picnic keeps its colour block.
2. Open Community Picnic. Under Images, choose or drag a photo as the cover. It appears on the page, and in Events after a reload.
3. Add a logo, then choose Replace, then Remove.
4. Try a PDF, then a text file renamed to `.png`. Each is refused with a reason. Try a file over 10 MB.
5. In Manage tickets, add an image to a ticket in its drawer and save. The card shows a small version of it, and Duplicate keeps it.
6. Take a phone photo with location turned on, and upload it. Download it from the page: it's WebP, the right way up, with no location data.
7. Sign in as `door@ticketpulse.com`. There's no Images card.

**Options.** Needs `pnpm dev` restarted, so the new migration and routes load. Riverside Festival 2027 is seeded with five options, and Moonlight Jazz Night has none.

1. Open Riverside Festival 2027 and choose Options. Each option shows how it's answered, its choices with any extra cost and stock left, and which tickets ask it. The two health-related ones are marked "Health data".
2. Edit T-shirt size. Each choice shows how many are sold or held. Remove Small and save. It's refused, with the reason above the Save button, because 30 are sold.
3. Open Moonlight Jazz Night's Options and choose T-shirt size. The editor opens filled in. Set a stock on XS and an extra cost of 0.20 on XXL, then save. It asks for nothing or at least 50p. Change it to 2 and save.
4. Edit it, and give every choice an extra cost. It says a required option needs a choice with no extra cost.
5. Change an option to "Buyers type an answer", or "Once for the whole order". The choices, or their price and stock, go away.
6. In Manage tickets, edit a ticket and tick options under "What buyers are asked". The card shows how many it has, and Options shows the ticket.
7. Remove an option from its menu. It asks first, says how many tickets it comes off, and those tickets lose it.
8. Sign in as `door@ticketpulse.com`. Options can be read, with no way to change them.

**UI polish and theme.** The whole app uses HeroUI's Netflix theme. Needs `pnpm dev` restarted. If pages reload over and over, see the Turbopack entry under Known problems.

1. Open the account menu. Your name and email are two rows, with your role as a small label. Choose System, Light and Dark, then reload. Your choice stays.
2. Open the bell and check the spacing.
3. On a wide window, open an event from Events. The drawer is against the right edge. Do the same with Edit, and with Add ticket on the board.
4. At phone width, the same drawer shows Edit and Tickets side by side above Open event. The menu button's drawer also opens from the right.
5. Open Manage tickets. Tickets have a line between them, the count sits beside each category, and hovering shows the grip and menu at the end of the row without moving anything. Titles line up with prices.
6. Hover or tap the info icon beside Tickets to read how fees work. It replaces the note under the board.
7. Open http://localhost:3000. The storefront is near-black, with its own type.

**Events page.** Open Events.

1. Switch between cards and table, then reload. Your choice stays.
2. Create an event from the drawer. You land on its new overview page.
3. On an event's overview, see its ticket summary, and use Edit event at the top right.
4. In two tabs, edit the same event and save both. The second says someone else changed it, and nothing is overwritten.

**Command palette.** Press ⌘K (Ctrl K on Windows). Search events by name or city, jump to pages, or collapse the sidebar. Inside an event, its pages come first.

**App layout.** Needs `pnpm dev` restarted, so the new routes load.

1. Collapse the sidebar with the navbar button or Cmd or Ctrl B, hover an icon, then reload. It stays collapsed.
2. Open an event. It nests under Events in the sidebar, and the navbar shows the trail.
3. Open the bell to see what needs attention, then choose an item.
4. Open the account menu at the top right.

**Ticket board.** Needs `pnpm dev` restarted, so the new migration and routes load. Riverside Festival 2027 is seeded with six categories and 16 items. The ticket manager has its own full-height page, where only the columns scroll, each with a fixed title and "Add ticket" button.

1. Open Riverside Festival 2027 and choose Manage tickets. Early Bird is sold out, Weekend Pass is on sale because it was released after it, and Final Release is waiting.
2. Drag a card within a column, drag one to another column, and drag a column by its grip. Reload: everything stays.
3. Focus a grip and press the arrow keys. On a phone, use the card's "Move to" menu.
4. Add a ticket from a column. Set a quantity, a sales window, "Release after" and "Only sold with another ticket". Before saving, the drawer shows "Buyers pay £20.65. You receive £20.00" for £20.
5. From a card's menu, pause, duplicate and archive. Archived tickets only show under the Archived filter.
6. Create a new event and open Tickets. It offers Festival, Gig and Conference starter categories.
7. Shared pools moved to the Capacity tab.

**Organizations.** Needs `pnpm dev` restarted, so the new migration and routes load.

1. Create a new account. You're taken to "Create your organisation" and can't reach the dashboard until you do. The web address fills in from the name.
2. Open Team to see yourself as Owner, and Settings for the organisation's details. Settings is read-only for now.
3. From the switcher at the top of the sidebar, choose "New organisation", then switch between the two. Your choice survives a reload.
4. Try a web address that's already taken. The field explains the problem.

**Dashboard shell.** Needs `pnpm dev` running, and a restart if it was already running.

1. Sign in. The sidebar shows Home, Events, Orders, Audience, Finance, Team, Audit log and Settings, and marks where you are.
2. Press ⌘K (Ctrl K on Windows), type "fin" and press Enter. You land on Finance.
3. Narrow the window. The sidebar becomes a menu button that opens a drawer, which closes when you pick a page.
4. Check light and dark by changing the system setting. Sections show empty states, because there's no data yet.

**Dashboard auth, by email and password.** Needs `pnpm dev` running.

1. Open http://localhost:3001. You're sent to the sign-in page, with artwork on the left and the form on the right. Narrow the window to see the form alone.
2. Choose "Create an account" and submit it empty, then with a password under 12 characters. Each field shows what to fix.
3. Create an account. You land on the dashboard, welcomed by first name, and a reload keeps you signed in.
4. Open the avatar menu at the top right and choose "Sign out". You're back at sign-in, and http://localhost:3001 no longer lets you in.
5. Sign in with a wrong password, then the right one. Try a wrong password more than 10 times in a minute to see the limit message.
6. Stop the API while signed in and reload. You get "We couldn't reach the server", not the sign-in page.

These passed in a browser, including at phone width and with the API unreachable, and `pnpm test:e2e` now covers them.

**The whole local stack.** Needs Docker running.

1. Run `pnpm install`, then `pnpm dev`.
2. Open http://localhost:3000 and http://localhost:3001. The storefront uses the dark Stage theme from doc 04, and the dashboard stays default HeroUI, following the system's light or dark setting. Each page shows a System status card reading "All systems running", with live data from the API. That's a web page showing an API health call, as in the Phase 0 exit test, but local only.
3. Open http://localhost:4000/docs for the API reference, and http://localhost:4000/health/ready for the raw health report.
4. Stop `pnpm dev`, then run `pnpm check` and `pnpm test:integration`. Both should pass.

These passed in this session, including in a browser, and from a clean clone. The API image also ran its HTTP, worker and migration roles against the local services.

## Known problems

- **`pnpm check` failed once with "[vitest-pool]: Worker forks emitted error",** on 5 November 2026, and passed unchanged on an immediate re-run. `turbo.json` runs 20 tasks at a time and eight are Vitest projects that fork their own workers, so a loaded machine can run out. A second apparent sighting the same day was something else entirely, a real lint error that killed its sibling tasks, and three consecutive runs after that passed 44 of 44. So it is rare rather than routine: if it returns, cap Vitest's workers or turbo's concurrency, with a measurement rather than a guess.
- **`pnpm check`, `pnpm build` and `pnpm test:integration` kill a running `pnpm dev`.** `apps/api`'s build starts with `rm -rf dist`, so the `node --watch dist/main-http.js` the dev stack runs loses its entry point and stops listening. It happened on 5 November 2026: the API served nothing on port 4000 while every Next.js app stayed up, so pages rendered their "couldn't reach the server" states and the browser suite's sign-in failed. Touching `apps/api/dist/main-http.js` did **not** bring it back that time, and the wedged process had to be stopped by hand. **Stop `pnpm dev` before running any of those three commands.** A build that writes into a new directory and swaps it, or a dev script that doesn't share `dist` with the build, would remove the hazard for good.
- **The two new browser tests have never run.** `live.spec.ts`'s event-page test and `storefront.spec.ts`'s lost-reply test were written with the Phase 0 fixes and could not execute, because the API was down as above. Run `pnpm test:e2e` with `pnpm dev` stopped.
- **The integration suite proves migrations on PostgreSQL 18 only.** `apps/api/test/support/global-setup.ts` uses `postgres:18.6-alpine`, which is why a backfill that called `uuidv7()`, an 18-only function, passed every run while it would have stopped a first deploy on 17. `pnpm check:migrations` now reads the migration SQL and fails on anything newer than 17, but that is a check on vocabulary, not behaviour. Replaying the chain against the floor version is the real proof, and it needs the owner's answer on which PostgreSQL Neon gives them.

- **The platform console has no "view as organiser".** Doc 03's read-only, audited view is still to come. Staff see an organisation's figures, team and events, not its dashboard.
- **Suspended organisers and taken-down events aren't emailed.** They see a banner or a notice in the dashboard, with the reason. Who to contact is an open question (doc 16).
- **A suspended or taken-down event's page can take up to a minute to go,** because event pages are cached (decision 118). The API refuses it straight away, so nobody can start a checkout.
- **The review queue includes suspended organisations' events,** so staff can decide on them before reinstating.
- **Platform totals add every order as pounds,** because only GBP is sold (SUPPORTED_CURRENCIES). A second currency needs totals per currency.
- **Urgent attendee reports on the overview link to Organisations,** because the console has no issues page across organisations yet.
- **The code exists only on this machine,** until the release gate. See doc 16 for the backup advice.
- **Neon is unproven until the release gate.** Prisma transactions, parallel queries and advisory locks pass behind local PgBouncer in transaction mode, which is the same mode as Neon's pooled endpoint, but Neon itself hasn't been tested.
- **CI has never run,** and won't until the release gate. The workflows pass `actionlint`. Until then, run `pnpm check`, `pnpm test:integration`, `pnpm test:e2e` and `pnpm build` before each owner test.
- **The API image is 990 MB.** It works, but about 295 MB of it is Next.js. `better-auth` lists `next` as an optional peer dependency, and pnpm links it from the web apps elsewhere in the workspace. `autoInstallPeers: false` and re-resolving the pruned workspace didn't remove it. Look at this again with the deployment work, without using overrides.
- **ESLint is held at 9, which npm marks as unsupported.** See doc 05 and doc 16.
- **One audit exception.** `multer` has a high-severity advisory that only an override could fix now. No API route reaches it. The exception is in `pnpm-workspace.yaml`, and doc 16 says when to remove it.
- **Not wired up yet, on purpose:** Sentry (installed, needs a DSN, comes at the release gate), the parent-domain session cookie (`crossSubDomainCookies`, needed once the dashboard and API are on separate subdomains at the release gate). HSTS on the Next.js apps comes from the host at the release gate.
- **The storefront and door app allow inline scripts.** Their pages are cached, so they can't carry a nonce (decision 280). Their policy still limits where scripts, frames and connections come from, and stops framing. Next's hash-based SRI is experimental, so it's not used yet.
- **Auth isn't finished.** Still to come: passkeys (doc 03, M1), email verification, and a breached-password check (doc 09, not added because it calls an outside service on sign-up).
- **Google sign-in worked for the owner locally,** on 3 November 2026. Tests prove the redirect, its state and PKCE, and that it only returns to our own sites.
- **The door app has no Forgot password? link.** Door staff reset theirs from the dashboard's sign-in page.
- **Reset emails only reach Mailpit,** like every email, until Resend at the release gate. Asking 3 times a minute per address is the only limit, so many addresses could still send many emails to one person.
- **Apple sign-in has never run at all.** Apple only returns to HTTPS on a registered domain, so it's proven at staging, and needs the Apple Developer Program. Its client secret is made at boot and lasts 180 days, so the API must restart within that (doc 16).
- **Nobody can reset someone's 2FA.** An owner who loses their phone and backup codes is locked out. A support reset with identity checks is needed before real organisers (doc 16).
- **2FA isn't asked for Google or Apple sign-ins,** by decision 249, and Security says to turn it on in that account instead. A Google-only account adds a password from Security, by emailed link.
- **Linking Google or Apple needs matching emails,** and seeded accounts can't link, because their addresses aren't real. Google and Apple never join an existing account by themselves (decision 248).
- **2FA and connected accounts aren't in the audit log.** Turning 2FA on or off and connecting a provider belong to the person, not an organisation, and the audit log is per organisation. The person is emailed each time instead.
- **An owner made to set up 2FA sees no events in the door app** until they do it in the dashboard, because the door app reads the refusal as having no events.
- **Accounts made before Argon2id can't sign in.** Any local test account created with the old scrypt setup returns an error. Create a new one. No real accounts exist.
- **New routes can 404 under a running `pnpm dev`.** Next's dev server missed folders created before their files. Restart `pnpm dev`, or move the folder out and back. Production builds aren't affected.
- **Browser tests can still fail on a busy machine.** Each failure in parallel runs has been load: a page or step outrunning its time limit, never the same test twice. Limits are now 10 seconds a step and 60 a test, which made the last ones pass. Another project's Docker containers running at the same time slow it noticeably.
- **Each dashboard render still costs a few API calls.** A full page load asks for who you are, the bell and the event list, plus the page's own data, and an event's pages add the event and its readiness. `router.refresh()`, after a save or a live update, pays the same again. Measured on production builds with a fixed journey, decision 286 took it from 106 calls to 58, and a whole browser test run from 5,838 to 3,927. What's left worth doing: readiness reloads every ticket's stock on each event page, and the overview and ticket board ask for categories, tickets and pools separately.
- **E2E tests leave one thing behind.** Each `pnpm test:e2e` run adds one `e2e-*@example.com` user with two organisations, which never appear in the admin's account. Test events are removed at the end of each run. Passing `--no-deps` skips that clean-up.
- **The load target is unproven.** k6 through Docker proves 100 buyers for 1 ticket gives 1 sale. Docker Desktop's bridge drops connections above about that, so a plain script on the host ran 500 and 1,000 buyers instead: exact holds, no failures, about 195 holds a second, with most buyers waiting 3 to 5 seconds. That's the dev build on a laptop, against doc 03's 200 holds a second, 1,000 concurrent buyers and 300ms p95. A proper run needs k6 on the host against a production build.
- **Real payment webhooks work, and real account webhooks are only half proven.** With `pnpm stripe:listen`, a test payment with no browser open reached an order, tickets and an email. Real `v2.core.account` events arrive with valid signatures, but all so far were ignored, because they came during account creation, before the app had saved the account. An account changing status after that has only run with signed test events. Settings still refreshes the status for an owner.
- **Webhooks only reach this machine while `pnpm stripe:listen` runs.** `pnpm dev` doesn't start it. Without it, a buyer who closes the tab gets their order from reconciliation, 5 to 15 minutes later.
- **Finance and admins can see a payout status up to an hour old,** if no webhook arrives, until the hourly refresh or an owner opening Settings.
- **Sortable tables log a hydration warning in development.** React Aria renders `aria-sort="none"` on the server and leaves it off in the browser, so Next's dev badge can show "1 Issue" on list pages. Nothing changes on screen, and it's in the library's output, not ours.
- **The sidebar's event picker lists the newest 100 events by start date,** and the event filters and Finance's names read the same list. An event past that still works by its address, and the picker reads "Choose an event". It needs server search once an organiser gets near that many.
- **Rate limits are off locally,** through `RATE_LIMITS=off` in `.env`, because tests all come from one address. New clones get it from `.env.example`. Deployed environments are on by default.
- **Bulk codes can't be deleted together.** A batch can be paused, and unused codes deleted one at a time.
- **Going back from checkout leaves the earlier hold in place.** Continue starts a new one, and the first lapses after 15 minutes, so a buyer who goes back on the last ticket can be told it's gone until then.
- **The favicons and share image use the provisional mark.** Replace them once the brand identity is decided, which is on the owner's list. An event's share image is its cover, and one with no cover falls back to the site's.
- **A restricted account's events stay listed.** Checkout refuses anything with a price as soon as the buyer chooses Continue, before any hold, and again before payment. Free tickets still go through. The event page itself doesn't yet say paid tickets are unavailable.
- **Reconnecting Stripe with a checkout mid-payment.** Checkouts don't store their Stripe account, so if an organiser reconnects with a new account while a buyer is paying on the old one, cancelling or reconciling that payment asks the new account and fails. It needs a closed account and a reconnect inside one checkout's 25 minutes.
- **A missed webhook is only logged.** Reconciliation logs each one it finds as an error, and nothing alerts anyone until Sentry comes at the release gate (doc 16).
- **The seeded stand-in account warns every hour.** With a Stripe key set, the hourly refresh can't find `acct_seeded_riverside` at Stripe, and logs a warning for it. It changes nothing.
- **There's no nightly financial reconciliation.** Doc 07's comparison of totals with Stripe's balance transactions comes with Phase 4's financial reports. Refunds already settle through their own sweep each minute.
- **Settings has no link to the Stripe Dashboard,** and only an owner can connect (doc 14, decision 122).
- **A cancelled event's refunds wait for someone to press Refund everyone** (decision 203). The owner, admins and finance are emailed once, and the bell shows what's owed until it's paid back (decision 281). There's no reminder email after that.
- **Cancelling an order keeps the money and takes it out of every total,** because cancelled orders aren't counted. An organiser who keeps a cancelled order's money sees less in Revenue than Stripe does.
- **Partly refunded orders can't be cancelled,** as doc 06's states say. Refund the rest instead.
- **A refund Stripe fails after succeeding leaves its tickets void,** and the order reads Paid or Partly refunded. Only the audit log and the drawer's Refunds section show it, and the buyer isn't told. This should be very rare.
- **Revenue by ticket doesn't reflect refunds by amount,** which touch no single line, though the order and event totals do.
- **The door app has never run on a real phone or real camera.** Browser tests feed real QR frames to the real reader through a simulated camera, and use Chrome's offline switch. HTTPS is needed for a phone, and doc 16's outdoor test and its iOS question are still to do.
- **Offline scanning lets a used or refunded ticket in at that door.** Sync flags it, but nobody is stopped. It stops after 12 hours without signal.
- **The door app's encryption guards copied files, not an unlocked phone.** Anyone holding a signed-in phone can read that event's names and door codes on screen.
- **Undo needs signal,** and a buyer's name changed in the dashboard reaches phones only when their manifest is next fetched in full, which happens after signing in again or after 12 hours offline.
- **The service worker only runs in a production build.** `pnpm dev` doesn't register it, so reloading with no signal only works after `pnpm build` and `next start`. That ran once, by hand, in this session.
- **Door staff are assigned per event, with no invite flow for it.** Invite them in Team, then add them on the event's Door page.
- **There's no live attendance page beyond the Door page's figures,** and no report of conflicts across devices beyond the count and each order's timeline.
- **Door staff see no health-related answers,** so nothing tells them someone needs a wheelchair space. See doc 16.
- **There are no attendance reports or gates.** Only the count at the top of the scanner. Both are Phase 4.
- **A scanned ticket's PDF and QR still show as usable,** because a ticket page doesn't read scans.
- **Editing a buyer's email doesn't withdraw links already sent,** and doesn't update the hash behind a promo code's per-customer limit.
- **PDF tickets use a built-in font,** so names outside Latin characters print as question marks. A TTF needs bundling before non-Latin audiences. The cover is fetched on each render, and left out if it takes over 3 seconds.
- **Refund and disconnect events need configuring at Stripe** at the release gate: `refund.*` and `account.application.deauthorized` on the Connect endpoint, and `v2.core.account.closed` on the accounts event destination.
- **A bulk refund has no pause, and starts whatever the Stripe balance.** If it runs out, the rest fail, and the retry picks them up. Refunds go one at a time, so a very large event takes a while. It hasn't run above a handful of orders.
- **Bulk refund emails and tickets can't be held back.** Each buyer is emailed as their refund finishes.
- **Seeded orders can't be refunded,** because they have no Stripe payment. They can be cancelled.
- **Tickets, options and pools can still be edited on a cancelled or archived event.** Only the event's own details are locked. Nothing can be sold, so it's harmless, but those screens still offer their controls.
- **Archiving and cancelling can't be undone,** even by a mistake. Each asks first, and cancelling needs the event's name. See doc 14, decision 092.
- **Scheduled publishes can be up to a minute late,** and only run while a worker is up. After downtime, overdue events publish on the next run, or fail if the event has ended. Job failures are logged, and there's no dead-letter alert yet (doc 07).
- **A scheduled time has no warning in the event's checklist or the ticket pages.** Pausing the last ticket shows on the notice, not at the moment of pausing.
- **The preview uses the dashboard's type,** not the storefront's, and doesn't count required options in its prices, so a ticket with a paid required choice reads higher on the live page. It shows no options, add-ons or checkout. Unsaved images aren't in it, because images save as they're chosen. There's no phone-sized frame on a wide screen, and no link to share. See doc 14, decision 115.
- **The preview's prices are an estimate from the browser,** because the fee choice may not be saved. `packages/pricing` is the same code the API uses.
- **Publishing can race a ticket change.** Readiness is checked just before the write, so pausing the last ticket at the same moment could publish an event with nothing on sale. Nothing breaks, and the organiser sees it on the overview.
- **Copying an event can leave image files behind.** If the database step fails after files were copied, they go unused. A source image missing from storage makes the copy fail, which only happens locally after deleting the `storage-data` volume.
- **Ticket dates move by an exact gap, not by wall-clock time.** A date on the other side of a clock change from the event moves by an hour. Check dates after copying across a large gap. See doc 16.
- **Prices copy as they are.** Nothing suggests next year's prices.
- **Unused images stay for 30 days.** The daily media sweep removes unfinished uploads after a day, and images nothing shows after 30 days, so a replaced cover stays in sent emails for a month (decision 283). Until then they count towards an event's 200. The uploads bucket also needs a one-day expiry rule at the release gate (doc 10).
- **Image storage is unproven on R2, and the API image hasn't been rebuilt with `sharp`.** Both wait for the release gate. See docs 10 and 16.
- **Organisation logos (doc 03) aren't built.** The event page shows the event's own logo.
- **Local data needs a matching volume.** Deleting the `storage-data` Docker volume alone leaves seeded events pointing at missing images.
- **Wallet buttons are built, and have never appeared.** They need HTTPS and a phone or browser with a wallet. The API now registers the storefront's domain on each connected account during its refresh, skipping localhost, and that has only run against a stand-in for Stripe. If Stripe wants Apple's domain file, doc 17 says where it goes.
- **Only plain card payments have run on real Stripe.** Order TP-9KTU5U paid £20.65 with Stripe's test card, with a 65p application fee on New festival's account. Order TP-F93T5E applied a code after payment had started: Stripe's first payment was replaced, and it charged £18.62 with a 62p fee. 3D Secure and declined cards are unproven in the buyer's flow.
- **Stripe's form also offers Pay by Bank, Klarna, Revolut Pay and Amazon Pay,** because `automatic_payment_methods` follows the organiser's account. Doc 03 only plans cards and wallets for M1. Decide which to allow.
- **Orders paid before ticketing existed have no tickets or email.** Their `order.paid` was published with nobody listening. This only affects local test orders such as TP-9KTU5U.
- **Anyone with an order's link can see its tickets,** and a stolen link can't be revoked yet, which Find My Tickets doesn't change, because its tokens are the same ones.
- **Find My Tickets misses orders under an old address.** After an organiser edits a buyer's email, only the new one finds the order. Attendees can't use it at all (decision 211).
- **Lookup requests put the address in the outbox** as plain text, where it stays like other outbox rows until those are cleaned up.
- **`TICKET_SIGNING_SECRET` must never change.** Losing it voids every ticket. It needs careful backup at the release gate.
- **The QR code is plain, with no rotating anti-screenshot option** or wallet pass yet.
- **Order timelines stop at the newest 200 entries.** Only downloading an order's PDF over and over could reach that. Orders older than the timeline show one email however many went.
- **Riverside reads 1,239 sold, not the seeded 1,240.** Order TP-EG5K8B was cancelled by hand as Admin with its place returned, and `pnpm db:seed` doesn't reset it: `seedOrders` writes orders straight to the tables to add up to the hand-set `pool.sold`, and skips an event that already has them. Browser tests read the figure rather than expecting 1,240.
- **The payment step's heading focus hasn't run in a browser test,** because Riverside's stand-in Stripe account never reaches it. The owner's test covers it on First Real Sale.
- **No screen reader pass has been done on checkout.** axe and a keyboard-only test pass. Doc 04's VoiceOver pass is in the owner's test, and Phase 8's audit.
- **Buyers can't change attendees after paying.** Only organisers can, from the drawer. Changing an email doesn't withdraw the ticket already sent, because decision 209 leaves every copy working, and the first scan wins.
- **Attendee emails aren't resent with Resend email,** which goes to the buyer only. Each ticket has its own send in the drawer.
- **The attendee form has no email typo check.** Buyers get `suggestEmail` on their own address, and a mistyped friend's address fails with no sign to the buyer.
- **Attendee names use the PDF's built-in font,** as buyer names do, so non-Latin names print as question marks.
- **Whole-order and per-ticket answers still belong to the buyer's line.** Two attendees on one line share its answers, so sizes for different people stay as two lines.
- **A cancelled event's orders count in Revenue until they're refunded,** because the money is still with the organiser. The bell says what's owed.
- **Donation tickets charge their minimum.** Buyers can't choose to give more yet.
- **The 30 days for deleting health-related answers is waiting on the solicitor** (doc 16). The job runs daily, and door staff have no way to see them yet, which check-in needs.
- **Holds are limited by address only,** at 20 checkouts a minute, so many addresses could still hold capacity. `TRUSTED_PROXIES` must be set for the host at the release gate (doc 10), or every buyer shares one count. Doc 09's bot checks come later.
- **Event edits take up to a minute to reach the public page,** and a page that's just been published can stay missing for about 10 seconds. Prices and ticket states are always live. See doc 14, decision 118.
- **The event page has no location map, lineup, FAQs, add to calendar, organiser page or event theming.** Measured against doc 11 with Lighthouse's mobile settings, LCP is 1.68s and CLS 0.02, inside budget, and its JavaScript is 308 KB gzipped, twice the 150 KB budget (doc 16). Covers are resized for each screen.
- **Public event reads have no rate limit,** because the Next server reads them for everyone. `Cache-Control` on availability does nothing until a CDN sits in front, and limits belong there at the release gate.
- **The first visit to an event renders on request.** Only a placeholder path is built ahead, so nothing is prerendered per event, and this hasn't been load tested.
- **Options are asked oldest first,** and can't be reordered yet. Attaching one to many tickets means editing each ticket, because there's no way to do it from the option.
- **`pnpm audit` reports 3 high js-yaml advisories,** through `@hey-api/openapi-ts`, a build-time tool. They were there before this work. Check for an upgrade.
- **Unlisted tickets have no link yet.** A code can be limited to an unlisted ticket, but nothing reveals that ticket to a buyer until the storefront exists.
- **Ticket types and pools can't be deleted yet.** Edits fix mistakes for now. Deleting needs rules for tickets that have sold, so it comes with orders.
- **With several shared pools, the overview's Sold figure shows the largest one only.** Coming up leaves out releases, which have no date.
- **Nothing uses the VAT setting yet.** `packages/pricing` calculates VAT from a rate, and the setting is read at `OrganizationsService.vatSettings`, but orders don't exist. Checkout must pass that rate in and store it on each order. The rate the platform fee itself carries is still open in doc 16.
- **VAT numbers are checked for format only,** and there's one rate per organisation, so a ticket and an add-on can't differ. Both are for the accountant (doc 16). The rates are hard-coded, so a change in the law needs a release.
- **New events always start by passing the fee on.** There's no organisation-wide default, and it can only be chosen per event.
- **Seeded VAT only applies until the VAT settings are first changed.** `pnpm db:seed` sees the audit entry and leaves the owner's choice alone.
- **Events can't be deleted, and multi-day scheduling doesn't exist.** Each event has exactly one occurrence.
- **Event managers and door staff are assigned on each event's Door page, not when they're invited.** Invite them in Team first. Someone with a pending invitation can't be assigned yet. Existing event managers see no events until an owner or admin adds them, which only matters for local test accounts: `pnpm db:seed` puts Eve on Riverside and Community Picnic.
- **The marketing pages have no help docs, no case studies and no legal pages yet.** Terms, privacy and cookies come with the release gate's legal work, and the footer gains them then.
- **The marketing claims are unreviewed.** The fee is doc 01's hypothesis, and every claim needs the owner's approval before anything is public (doc 16).
- **The hero's live Orders figure is an illustration.** Its names and codes are made up, and it says nothing about real sales.
- **Live updates only reach the dashboard.** The storefront's ticket list and the door app still poll or read on load. A sold-out ticket shows to buyers on their next reload.
- **A live signal is lost while Redis or the API restarts,** until the screen reconnects and reads again. Nothing else catches a single dropped message, by decision 227.
- **Forms, settings and the ticket board don't update live,** on purpose (decision 230). Reopen them to see someone else's change.
- **Guests change the Sold figure, and nothing else says how many of it are guests.** Sold comes from the pools, which count every place taken. The guest list shows its own "places given", but the overview doesn't split them out.
- **Guests aren't asked a ticket's options,** such as a size, and an option's own stock isn't taken (decision 243).
- **Guests can't be moved to another ticket or quantity.** Take them off and add them again.
- **A large guest upload hasn't been timed.** It's one transaction of up to 2,000 guests, then tickets are issued in the request. See doc 16.
- **Revoking a guest never emails them,** and nothing tells a guest their place was taken back.
- **Guest list changes reach the Guest list page live only through the `orders` and `checkin` topics,** so a second organiser's edit to a note shows on their next refresh, as other forms do.
- **`pnpm db:seed` under a running `pnpm dev` left the API without a port once,** because seeding rebuilds `apps/api/dist`. Touching `apps/api/dist/main-http.js` made `node --watch` start it again. If that doesn't work, restart `pnpm dev`.
- **Sessions can share this checkout.** Before committing, check `git status` and stage only your own files. Check `ListAgents` before restarting `pnpm dev`, because a restart affects every session. Building `apps/api` clears the `dist` a running `pnpm dev` uses, which stops the API until it's restarted.
- **A stale Turbopack cache can reload pages forever.** Installing a package while `pnpm dev` runs left it sending `HMR hash mismatch` about five times a second, and forms never hydrated. Stop `pnpm dev`, delete `apps/dashboard/.next`, and start it again.
- **Two seeded tickets may show as on sale, not paused.** Weekend + Camping and Tote Bag were set to `ACTIVE` at 22:05 on 31 October, during a test run. **The cause is now known:** `seedEvent` returns early for an event that already has its first category, so `seedCatalog` never runs again and a ticket status changed on screen stays changed for good. That early return is deliberate, so a second seed can't overwrite an organiser's own choices. Set them back by hand, or delete the event and re-seed.
- **Attendee reports have no photos.** A photo of a lost bag would help matching, but public uploads from people with no account need their own abuse and storage rules. Describe the item in words for now.
- **Nothing deletes attendee reports yet.** They hold contact details and can hold health or safety information. How long to keep them is an open question for the solicitor (doc 16).
- **Only safety reports email the team.** Everything else waits in the Issues inbox and the bell, by decision 268. There's no per-person unread state, and the door app doesn't show reports.
- **A leaked report link is replaced by hand.** Raising `link_version` works, and nothing in the dashboard does it yet.
- **Issue references aren't in ⌘K search.** Search the Issues page instead.
- **Organisations can't be edited or deleted yet.**
- **Emails have only been seen in Mailpit and a browser.** Gmail, Outlook and Apple Mail render differently, and none has been tried. Web fonts load in Apple Mail and some others, and the rest use system fonts. Do a real-inbox pass with Resend at the release gate (doc 16).
- **Buyer emails have no reply-to.** Organisations have no support address yet, so replies go to the sending address. The footer names the organiser (doc 16).
- **The email footer has no company details,** because there's no company yet. UK business email needs its name, number and registered office (doc 16).
- **Only team emails switch organisation.** Links in team notices and the payouts email go through `/switch`, which makes their organisation active (decision 284). Account emails, such as two-step and welcome, are about the person and link straight in. The switch isn't in a browser test, because those share one admin session and switching it would move the other tests.
- **Named holders get no reminder,** only the buyer. Reminders also skip guests added without email.
- **A team notice can repeat** for the first recipients if a later send fails, because the outbox retries the whole handler (doc 16).
- **Email only reaches Mailpit.** `EmailSender` posts to its API, and Resend replaces that at the release gate (doc 14, decision 096). Delivery failures retry 5 times over about 2 minutes, then stop, and the organiser isn't told. Resend is their way out.
- **Invitations are limited to 20 a minute per person,** with nothing longer-term. A daily limit may be worth adding once real organisers use it.
- **Exports download in the request, not by expiring link.** Doc 09 asks for signed links that expire. That comes with Phase 4's reporting module, when exports get large enough to build in the background (decision 263).
- **The audit log covers team changes, event lifecycle and scheduling, promo codes, fee mode, VAT, order actions and exports only.** Ticket price changes and other event edits aren't recorded. Exports and impersonation join as they're built, and each must call `AuditLog.record` in its own transaction.
- **Test runs stay in the local audit log.** It's append-only, so `pnpm test:e2e` leaves entries such as "Archived E2E Audited…" in Riverside Events for good. Only `prisma migrate reset` clears them. This is why nothing on a production database may ever run these tests.
- **IP addresses depend on `TRUSTED_PROXIES`.** Unset, the API trusts no forwarded address, which is safe and right locally. Behind a host's proxy it must be set at the release gate (doc 10), or every audit entry and limit uses the proxy's address. Server-rendered pages call the API as the Next.js server, without the browser's address, which only matters once a server-rendered call is limited.
- **The audit log keeps personal data with no retention rule yet.** See doc 16.
- **Owners can't be changed, removed or transferred,** and nobody can leave an organisation by themselves (doc 14, decision 097).
- **Accepted and expired invitations aren't cleaned up.** They stay in the table, and only pending ones are listed.
- **The invite page doesn't fill in the email on sign-up,** so a new person types the invited address themselves. Using a different one reaches the "signed in as" message.
- **Each `pnpm test:e2e` run adds a few `invited-*@example.com` users,** like its `e2e-*` user. Their memberships and invitations are removed.
- **Better Auth's organization routes stay closed,** apart from `set-active`. Invitations use its table shape, but none of its code.
- **Module boundary rule 2 has no automated check.** See doc 16.

## Waiting on the owner

These don't block local development. Each one is needed at the point shown.

| Needed | When |
|---|---|
| Decide whether the event page's 150 KB JavaScript budget stays, which this stack can't meet at 308 KB, or changes (doc 16) | Before launch |
| Check Vercel's image optimisation allowance, or choose a Cloudflare image loader (doc 16) | Release gate |
| Choose whether buyers may use Klarna, Revolut Pay, Amazon Pay and Pay by Bank, which Stripe's card form offers | Before release |
| Say whether Riverside's mixed-up board was your own test: Weekend Parking is under Camping, and Sunday Day Pass is under Parking. It's left as it is | Next time you're testing |
| Google OAuth client id and secret, in `.env` (doc 17) | Google sign-in, now |
| Join the Apple Developer Program (99 USD a year) and make the Services ID and key (doc 17) | Apple sign-in, at staging |
| Open the release gate, and create the GitHub repository | When the MVP is built end to end |
| Accounts: Vercel, Railway, Neon, Cloudflare, Sentry, Resend | Release gate |
| Create the Neon project on PostgreSQL 18, or say if only 17 is offered | Release gate |
| Licence decision (doc 14, decision 021) | Before the repo goes public |
| Which docs stay out of the public repo | Before the repo goes public |
| Brand identity and logo | Phase 0 |

## Recent sessions

Newest first. Keep the last 10.

- Phase 2, slices 8 and 9. `guests.service.ts` became four files, with `GuestWriter` holding the 92 lines that adding one guest and importing a thousand both need. `platform-read.repository.ts` became four, split by subject, and each platform controller now injects only the repository it reads; checking it line by line against the original caught a regression that had crept in while splitting the user select, the membership count behind "organisations" on a person's page. The five dashboard drawers became fifteen files, none over 300 lines: each was a shell plus parts that only appear inside it, and the two form drawers' schemas moved out with the money parsing, so neither drawer does arithmetic on what someone typed. Orchestration moved out of `infrastructure/` in four modules — `events`, `checkin`'s gates, `organizations`' event staff, and `catalog`'s event copier, which turned out to be a use case wearing a repository's name. Nine repository files still hold orchestration, and doc 18 now records the measurement and the reason for each: the audit or outbox write sits inside a conditional `UPDATE` that enforces an invariant, so they want one slice per module with the money and inventory ones last.
- Phase 2 of the hardening plan, seven slices, all committed and all passing `pnpm check` and `pnpm test:integration`. The dashboard's `components/{charts,data,live,shell}` and its 22 loose single-file components became one `src/shared/` layer, ten of them moved into the area that turned out to own them, and `lib/` split into `server/`, `browser/`, `labels/` and pure helpers, which took the boundary config from six rules naming two shapes of shared code to nine rules at zero. All 422 inline argument shapes are named, measured with the TypeScript parser: 400 by codemod and 22 by hand, with a `no-restricted-syntax` selector holding the line and no exemption for tests. Naming them exposed four real duplicates, now one declaration each, including Next's error-boundary contract written out in five files and the event route shape in 13. `import-x/order` came with that slice because the folder move had rewritten 500 relative paths, and it found a `type IssueRow` sitting inside an import block. `#core/*` replaced 493 deep relative imports; the subtle part is that four readers must agree on it, and dependency-cruiser silently reported all 439 edges as unresolved until it was given the `source` condition. `@nestjs-cls/transactional` is gone, and the PgBouncer test that was its only caller now proves the `prisma.$transaction` style the API actually writes. One `ProblemDto` and one `ApiProblems('unauthorized', …)` replaced 24 schema wrappers and 133 decorators, taking the OpenAPI file from 157 schemas to 134 with the same 134 paths and 585 responses. `Problem` moved to `packages/ui` from two apps that had it under two names, `inCurrency` in `packages/pricing` replaced six hand-written `money` closures that doc 11 already forbade, and the auth-call helpers moved to `packages/contracts`; the palette turned out not to be a duplicate at all, which doc 18 now records with the measurement. `seed.ts` went from 1,881 lines to a 112-line entry point plus 15 per-area files, which settled two causes `STATUS.md` had down as not found. The events repository became five files with its four noticed writes moved into `application/event-transitions.service.ts`, and `orders.service.ts` and `checkouts.service.ts` split by subject.
- Refactoring pass, done. Slice 1, fewer API calls from the dashboard (decision 286): a fixed journey on production builds, counted from the API's request log, went from 106 calls to 58. Full load of Home 17 to 6, an event overview 12 to 10, a refresh on Orders 11 to 4. The baseline e2e run's 5,460 calls from the dashboard's server were a third `/v1/me` and `/v1/organizations`. `GET /v1/me` now carries memberships, from a `MeController` moved into `organizations`. The attention reply carries `issues`, null for finance, so the bell is one call; its schema moved to `contracts/src/attention.ts`, because catalog importing issues made a cycle through checkout. `getEventDirectory` is one cached list of the newest 100 events for the sidebar, the Orders and Issues filters, Finance's names and Home's coming up. Long lists of event links, and the sidebar's event pages, use `HoverPrefetchLink`: each event link's prefetch renders its header, three API calls, and every `router.refresh()` prefetched all visible links again. Measuring also showed the storefront's country field was already HeroUI. Slice 2, duplicated code (decision 287): one `FormTextField` in `packages/ui` replaced the dashboard's, the checkout's `Field` and `IssueField`, which had drifted on required, hint type and rows. Role, platform role and order status labels moved to contracts, and team emails read role names from there. `isUuid` replaced about 20 inline `z.uuid().safeParse` checks, one catalog `requireUuid` replaced three, `isUniqueViolation` replaced nine copies of Prisma's P2002 check, and `startsLikeFormula` is the one spreadsheet rule for downloads and guest uploads. The dashboard's four `Fact`s and two `FormSection`s became one each, `useBrowserValue` replaced four `useSyncExternalStore` tricks, `getApiClient` moved into the client package, and `fullName`, `splitName` and the marketing pages' `gbp` have one home each. Order statuses moved to `contracts/src/order-status.ts`, so the ticket lookup's status is typed. Slice 3, HeroUI in place of native elements: the door app's back buttons and event and gate choices are HeroUI buttons, and its bottom bar is HeroUI `Tabs`, so the browser test clicks tabs. Both `global-error.tsx` files share `GlobalErrorDocument` in `packages/ui`. The checkout's promo and payment forms use `Form`, the phone order summary is a `Disclosure`, the email suggestion and an issue's match are ghost buttons, `mailto:`, `tel:` and plain text links are HeroUI `Link`, and the System page's queues are a HeroUI table. Five native elements stay, each commented, and doc 05 lists them. Slice 4, images and the event page (decision 288): covers, logos, listing cards and the checkout thumbnail go through `next/image`, with storage as the only allowed source and local addresses allowed only when storage is on localhost. `EventPage` takes an `Image` component, so the dashboard's preview keeps plain images, and its blurred backdrop asks for a 64-pixel copy. Measured on production builds with Lighthouse's mobile settings, Riverside's event page went from LCP 1.93 to 2.01s down to 1.68s, with the cover now the LCP element instead of the blurred copy, and first-load JavaScript from 345 KB to 308 KB gzipped, because one constant had pulled 47 KB of Zod and every schema in. `packages/contracts` is now marked free of side effects, with buyer-page limits in a Zod-free `limits.ts`. A synthetic 2,400 pixel photo stored at 1,185 KB is served at 24 KB to a phone and 269 KB to a wide screen, and real photos shrink less than that grain did. Testing found a real bug: the home page's list of events was baked in at build time, so a build with no API said nothing was on sale until a visit a minute later. It now renders on request, like the sitemap.
- Pre-launch hardening, in progress: checkout now refuses a paid basket on an account that can't take payments when the checkout is created, before any hold, sharing one check with the payment step. The payment step already checked, so doc 16's risk was half done. An organiser who closes their Stripe account or removes TicketPulse now reads Disconnected, with an audit entry and an email to the owner and finance, and Settings connects a new account (decision 277). Account events now also read the account from `related_object`, as Accounts v2 sends it, not only `context`. The payouts email's copy moved from nested conditions to one table per status. `pnpm platform:grant <email> ADMIN` gives an existing account a platform role, which is how a fresh deployment gets its first admin, logged as Command line with who ran it (decision 278). Client addresses come from one place: `TRUSTED_PROXIES` sets Express's `trust proxy`, and the API writes the result into a header that Better Auth alone reads, so a client can no longer pass a fake X-Forwarded-For to dodge the sign-in limit when no proxy is set (decision 279). Every Next.js app now sends a Content Security Policy built by one function in `packages/ui`: a nonce per request on the dashboard through `proxy.ts`, and a fixed policy on the cached storefront and door app (decision 280). Checked in the browser: dashboard pages, images, live updates and Stripe's payment form load with no violations, and an injected inline handler is blocked. A cancelled event with paid orders now emails the owner, admins and finance what's owed, and stays at the top of the bell until it's refunded, from a refunds-module handler on `event.cancelled` (decision 281). The team notices handler picks each email in one switch, and Home's attention links now go to the event for whole-event items, where they all went to the ticket board before. Event managers now see only the events they're assigned to, like door staff (decision 282): the guard scopes both roles through `EVENT_SCOPED_ROLES`, raw sales queries now apply the scope too, where before a manager's Home and Finance counted every event, and creating or duplicating an event assigns its creator in the same transaction. Owners and admins assign managers from the event's Door page, now Event team. The OpenAPI file is written with sorted paths, so it changes only when the API does. A daily `media-sweep` job in the worker removes unfinished uploads after a day and images no event or ticket shows after 30 days, re-checking each in the delete so one chosen meanwhile stays (decision 283). Team emails link through `/switch?org=…&to=…`, a route handler that makes that organisation active and redirects, so someone on two teams lands in the right one (decision 284). Any signed-out visit to a dashboard page now returns there after sign-in, two-step or Google, through `next`, which `safeReturnPath` in contracts limits to paths inside the dashboard. A gitleaks scan of all 87 commits found nothing. Tests: the integration suite takes about 80 seconds and passed 804 of 804, after `auth.test.ts` stopped sharing the loopback address's sign-in limit with the client-address test. The browser suite took 23 minutes, 10 of them one page that hung on the dev server. `pnpm test:e2e` now runs production builds it starts itself, 3 files at a time, in about 4½ minutes, with `pnpm test:e2e:dev` keeping the old way; Better Auth's limits follow `RATE_LIMITS`, every page load waits for a `data-hydrated` marker and streamed sections, and the dashboard's server now allows the API 10 seconds, not 3 (decision 285). The runs found two real bugs: a reply typed while a note was still sending was wiped when the note's response arrived, because a live update shows the note first, and the sitemap was fixed at build time with no events in it.
- Platform console, event slugs and report fixes: a `platform-admin` module and `/platform` in the dashboard (decisions 270 to 276). Staff have a platform role, ADMIN or SUPPORT, on their user, and anyone else gets 404. An overview of sales, fees and attention, with organisations, events, people and orders searched across the platform, support notes, suspension, takedown, listing review, disabling accounts, signing people out, resetting 2FA, granting platform roles, an append-only platform log, and a system page with health, configuration, queues and redacted failures. Suspension blocks writes in the policy guard except `@AllowWhileSuspended()` routes, and public reads leave out suspended organisations and taken-down events. Better Auth refuses a disabled account's sessions. Dashboard event addresses are slugs, with old id links redirected and `new` reserved. Issues paging, the report page's spacing and its kind selector are fixed. 17 integration tests, guard unit tests and 7 browser tests cover it, and a browser test caught the command palette still reading ids.
- Attendee issue reports: a new `issues` module (decisions 264 to 269). Anyone can report lost property, a found item, safety, accessibility, entry or facilities problems from a published event's page, up to 30 days after it ends, rate limited with a hidden trap field. From the buyer's tickets page the report carries the order token and is linked to the order. The reporter follows it at `/issues/:reference#token`, an HMAC of the id and a link version, and replies there. Organisers get an Issues inbox across the organisation and per event, with a drawer for status, priority, assignee, internal notes, replies and matching lost to found, and can log items handed in. Door staff see their events' reports, and finance none. Safety reports are urgent and email the people who run events through `team.notice`. The reporter is emailed on receipt, on each reply, and when resolved or closed. Live updates, the bell, seeded reports, 16 integration tests, a worker boot test, 7 browser tests and axe checks cover it. The browser tests found two real bugs before the owner could: a client-formatted time that mismatched on hydration, and the worker failing to start.
- Exports: `AuditLog.recordExport` writes `DATA_EXPORTED` with the kind, scope and row count for the orders, attendees, guest list and new Finance downloads (decision 263). `GET /sales/events/export` gives each event's takings, fee and what the organiser receives, and Finance has its Download. Phase 3's checklist item is ticked. Audience stays without a download until marketing consent exists.
- Checkout accessibility: `buyer-accessibility.spec.ts` runs axe for WCAG 2.2 AA on the listing, event page, checkout with errors, confirmation, tickets, Find My Tickets and Not found, in dark and light, plus a keyboard-only free checkout. It found that the contrast fixes in `packages/ui/theme.css` overrode `.dark`, because a later `:root` weighs the same, so every dark page had #666 grey text at 3.5:1. They now sit under `:root:not(.dark)`. The hold timer says when time is short in words, and tells screen readers once. Step names stay readable to them on phones, quantity buttons are 44px, and the payment step focuses its heading (decision 262).
- Changing a password: Security has a Password panel. Better Auth's `/change-password` gets our rules in its before hook: the shared schema, a new password that differs, and other sessions always signed out (decision 261). It's limited like sign-in, and its account update queues the same "password changed" email as a reset. A Google or Apple account adds a password through the emailed reset link. The two Riverside browser tests now read the sold figure, so a hand-cancelled seed order no longer fails them. `@axe-core/playwright` 4.14.0 is added for the accessibility pass.
- Branded emails: a design system in `packages/emails/src/components`, with the Stage header and red rule, an artwork hero with Archivo for buyers' event emails, a calm layout for account and team emails, ticket stubs and a footer with links and a no-marketing line. Every existing email moved onto it, and ten kinds are new: the welcome, which was never sent before, two-step on and off, Google or Apple connected and removed, role changed, removed from a team, a failed scheduled publish to the people who manage events, payout status to owners and finance, a reminder the day before, a late-payment refund and a refunded ticket's holder. Team notices go through a `team.notice` topic owned by organisations. `pnpm emails:preview` renders every email from fixtures, which also drive 51 template tests. Integration tests cover each new trigger, and a real sign-up's welcome reached Mailpit through the worker.
- Forgotten passwords: Better Auth's reset, with the email sent by a new identity worker module from the outbox. The link is our own, `/reset-password#token`, so the token never reaches a server. Verification tokens are now stored hashed, the outbox carries the reset token encrypted, links last 30 minutes and work once, a reset signs out every session, and a second email says the password changed. The dashboard has Forgot password? on sign-in, a forgot page that answers the same for every address, and a reset page outside the signed-in redirect, so a link still works in a signed-in browser. The owner confirmed Google sign-in works.
- Two-step verification, Google and Apple sign-in, and wallet domains: Better Auth's two-factor plugin with an authenticator app and encrypted backup codes, required for owners, admins and finance who use a password, by `TWO_FACTOR_REQUIRED` (off locally). The guard refuses their routes with `TWO_FACTOR_REQUIRED`, and the dashboard sends them to a new Security page, which sets up 2FA with a QR code and connects Google or Apple. Sign-in asks for the code, or a backup code, and the door app does too. Google and Apple switch on when their credentials are set, never join an existing account, and Apple's secret is signed with Node's crypto. The account refresh registers the storefront's domain on each connected account for Apple Pay and Google Pay. Tests showed Better Auth skips its redirect checks under `NODE_ENV=test`, so they're now on. Doc 17 explains every key.
