# 16. Risks & Open Questions

Review at the end of every phase. When an assumption is settled, record the result here and write a
decision in doc 14 if it changes the design.

## Top risks

| Risk | Likelihood | Impact | Response |
|---|---|---|---|
| AI builds faster than the owner can verify | High | High | Finish verifying each feature before starting the next, and use doc 12's cut list |
| Broken code reaches `main` with no PR gate | Medium | High | Local hooks, AI review, owner testing before push, staging before production |
| The only copy of the code is on one machine until the release gate | Medium | Critical | Time Machine, plus a regular `git bundle` copy in private cloud storage |
| Money bug | Medium | Critical | Test-first, reconciliation, staged rollout, and the coverage floors in `apps/api/vitest.config.ts` |
| Stripe restricts the platform | Low | Critical | Review Stripe's restricted business rules early, and keep clean records |
| An owner loses their phone and their backup codes | Medium | High | Backup codes are shown once with copy and download. There is no support reset, so one needs building before real organisers, with identity checks, because it is the obvious way to take over an account |
| Fraudulent organiser | Medium | High | Stripe KYC, moderation, limits on new accounts |
| Legal misstep | Medium | High | Solicitor review before M3. The four legal pages are unreviewed drafts today |
| Payment plan default disputes | Medium | High | Clear terms before purchase, and reminders |
| Seating grows out of control | Medium | High | Generator-based builder only, with a fixed scope |
| Organisers don't switch | High | High | Talk to organisers early, and start with the design partner |
| Collecting Nepali buyers' money may need a Nepal Rastra Bank licence | Medium | Critical | A Nepali lawyer's written view before Phase N takes real money (decision 427). The payment-provider seam keeps an organiser's own merchant account possible if the answer is no |
| Wallet apps bundle tickets with cashback and exclusive deals, so Nepali organisers stay with them | High | High | Every wallet in one checkout, trust and door tools, with the wallets as partners. Start with club and gig organisers, not stadium events (the market research) |
| A local rival already sells at Mela's Nepal price: Kata Jaam? publishes 5% all-in, bank-app QR through Fonepay and a free door scanner, and Khalti publishes 20% (the market research, updated 14 November 2026) | High | Medium | Win on the bundle no rival offers together: every wallet and bank QR in one checkout, a QR that confirms payment itself, an offline scanner that ends the stub counter, live capacity, refunds that are paid, one-step date moves and tax reports by municipality. Treat Kata Jaam? as a listings partner too. Fonepay or NepalPay QR moves up doc 12's order |
| Revenue per ticket in Nepal is thin: about NPR 35 kept on an NPR 1,200 ticket | High | Medium | The diaspora at about NPR 148 a ticket, event services, the later layers, and costs at Nepali levels (doc 01) |
| A palace types a stranger's number on a booking, and the stranger opens the family's page with a code (decision 922) | Low | Medium | The venue's texts already go to that number. Correcting it shuts the stranger out on their next request; only approved venues' bookings make a number known; the visits ask how palaces take numbers down |
| A family's seven-day proof on a lost or shared phone opens their page and its money (decision 923) | Medium | Medium | Sign out on the page; whoever holds the phone holds its texts anyway. The sagun ledger asks for a code from the last day (decision 955) |
| A household's link, forwarded, lets whoever holds it change that household's count (decision 927) | Medium | Low | The family sees every answer and can remove and re-invite the household; answers close at the guarantee deadline; the visits ask how palaces count plates today |
| A household's pass, forwarded, lets whoever holds it in with its household's count (decision 932) | Medium | Low | The pass admits only those its household invites, once, and the door counts each; the family sees arrivals and can change who a household invites, which its pass follows, and removing a household revokes its pass unless it was used |
| Nepal's rules for online platforms are new and still moving: the E-commerce Act 2081, the ICT minimum standards and a draft directive | Medium | High | Register early, and build records kept five years, e-invoices for cash and a complaints desk into Phase N (the market research) |
| Unrest, curfews or a platform block cancel events or cut off promotion, as in September 2025 | Medium | Medium | Cancel, refund or reschedule a whole event in one action, and reach buyers by SMS and Mela's own pages rather than one social platform |
| Two native apps double what the owner must test, on top of three web apps (decision 966) | High | High | Phase M's order builds one app at a time, each exit on two real phones; the apps reuse `contracts`, `pricing`, `i18n`, the API client and `door-core` rather than re-implement them, and the web door freezes to fixes (972) |
| HeroUI Native and Uniwind are young: HeroUI Native was stable in March 2026, and Uniwind 1.12 leaked one platform's styles into the other (heroui-native#507, uniwind#668) | Medium | Medium | Pin both, upgrade one at a time with the apps' Maestro flows on both platforms, and confirm the leak's fix before choosing a Uniwind version |
| Hermes lacks parts of `Intl` (no `PluralRules`), so Nepali plurals, digits, dates or the BS calendar could print differently in the apps than on the web | High | Medium | The polyfill is forced, and M1's golden file proves `@mela/i18n`'s output on Hermes equals Node's on both platforms, again at every SDK upgrade. On iOS it first found 49 of 270 cases different (no `formatToParts` or compact notation, halves rounded to even, "at" between date and time, "GMT" for unnamed zones); `format.ts` no longer leans on them, and all 270 match (decision 994). Android runs it with its next build |
| An app store rejects or delays a build: a misread payment rule, the console's sign-in for the reviewer, account deletion, privacy labels | Medium | Medium | Nothing is sold through the stores' billing and the palace plan never appears (976); deletion is in M1; reviewers get demo accounts; testing tracks carry testers while review waits |
| Moving the apps from the owner's personal accounts to the company: Sign in with Apple needs Apple's user migration, and Apple Pay, push keys and the Play listing move too (979) | Medium | Medium | Transfer before the apps have many users, following Apple's migration steps, and keep the bundle ids, which never change |
| A staff phone's lock screen shows a family's name with a new enquiry, and Expo's service sees it (1001) | Medium | Low | A push never carries a number, amount or code; the switch is in Settings; if palaces object in the December visits, the push says "New enquiry at the venue" without the name |
| Google's closed test (12 testers for 14 days) and a D-U-N-S number's wait push back each app's first public release | High | Low | Start the closed test as soon as R1's build exists; testers use the testing track meanwhile |
| A bad over-the-air update breaks the door at an event | Low | High | Only `pnpm release` sends one, after the gate; updates apply at the next cold start, never mid-scan; the fingerprint runtime keeps one off a build it doesn't fit; the web door is the fallback |
| Low-end Android phones in Nepal are too slow for the apps or their camera | Medium | High | The reference Android is chosen in M0, and doc 23's budgets are measured on it at every exit; the camera library is chosen by measurement (971) |
| Buyer accounts widen what can be attacked: account takeover, and SMS pumping through texted sign-in codes (973) | Medium | High | Texted codes go through `CodeAllowance` and `SMS_COUNTRIES` only; sign-in limits as for staff; an account reaches only contacts it proved, so a takeover of one reaches no one else's orders; B1 is built test-first; a code never signs in a team's account, staff or anyone with two-step (1034). Better Auth's phone plugin keeps a live texted code readable in `verification` for its ten minutes, unlike the hashed email codes, so a database copy taken then could sign in that buyer, who holds no team or money |
| The apps' React must equal React Native's renderer's (19.3.0 in SDK 58) while the web moves on (968) | High | Low | A `mobile` catalog and Metro resolving React from the app alone, with a test that fails on a second copy |
| Mela Business crashes reach no one until its release builds | Medium | Medium | `@sentry/react-native` 8.28.1 aborts a React Native 0.88 debug build, so it isn't installed (decision 994, doc 20). Check it again on a release build before any phone outside the owner's runs the app |
| A social account is lost with its only admin, or its name is taken first | Medium | Medium | A Meta business portfolio with two admins, two-step and recovery codes in the password manager, one handle with a fixed fallback order, and the audience kept on a WhatsApp channel and a Viber community too (the marketing plan, decision 653) |
| Party palaces don't pay for software, because a notebook and a Fonepay QR feel enough (doc 22) | High | High | Phase P0's prepay test and drop rules: five of 30 palaces prepaying to go on, fewer than three to stop (decision 669) |
| The price anchor is low: restaurant POS at Rs 1,000-2,000 a month, Indian banquet software at about Rs 1,900 a hall | High | Medium | Sell what nothing else does (the saait calendar, receipts by cashier, the free family pack), test the price in the visits, and ask for a year up front (decision 668) |
| A palace's money arrives in three or four saait months, so it cancels in the quiet ones | Medium | Medium | Yearly prepayment, and public nights that earn money on quiet dates (Phase P3) |
| IRD treats a booking receipt as a bill, or wants approved software for any receipt | Medium | High | The chartered accountant's answer before a real palace gives receipts; each receipt carries the venue's own bill number (decision 664) |
| The tax invoices Mela already issues on ticket orders (decision 468) need IRD-enlisted software, if the electronic billing rule reported in 2018 still stands | Unknown | High | The chartered accountant's first meeting asks for both product lines (doc 22); until then doc 20's missing CBMS reporting and credit notes are not the only gap |
| The sagun ledger leaks, or is taken for a payment service | Low | High | Only the family and its delegates read it, it records and never collects, and the lawyer reviews it before Phase P2 (decision 666). Sealed at rest, on no venue route, and a code from the last day to read (decisions 950, 954, 955) |
| A gift table's phone is lost at the function with gifts not yet sent | Medium | Medium | The gifts are sealed under a key the phone's browser won't give up (decision 952), and the next writer starts again on their own phone; the family reads what was sent. The visits ask who keeps the book and on what |
| A household matched by name puts the wrong earlier gift beside a family's guest (decision 956) | Medium | Low | Matches are by the name as written, never guessed, and the page says so; the visits say whether families want to link households by hand |
| A forwarded page-from-abroad link reaches strangers, who post abuse or spam as blessings (decision 961) | Medium | Low | Nothing shows until the host lets it through, an address sends five in ten minutes and a page takes 500, Turnstile once it has keys, and closing the page shuts the link |
| A family's QR on its public page is swapped for someone else's by whoever holds the host's phone | Low | Medium | Only the host's proved number changes it, and the page says the money goes to the family directly; relatives check with the family as they do today |
| partySewa, an Indian banquet product or a wallet reaches Nepal's palaces first | Medium | Medium | The visits find out how far partySewa reaches; the family pack and ticketing are what a booking widget lacks |
| Sparrow SMS may accept its token only from listed IP addresses (its refusal `1001` is "Invalid IP Address"), and Railway's entry plan has no fixed outbound address | Unknown | High | Ask Sparrow when opening the account whether the token can be used without an address list. If not, Railway's static outbound IPs need a paid plan; price it before slice 8 is pushed (decision 448) |
| Someone spends Mela's money by asking for SMS codes, the fraud called SMS pumping | Medium | High | Mobiles in seven listed countries only, read on the server with libphonenumber's mobile rules, so no premium or landline number and no Caribbean `+1`; 3 codes a checkout, 5 an hour a number, the per-address limit, and a daily ceiling with an alert; Find my tickets and My data text only a number proved on an order; Twilio's geo permissions limited to the same countries (doc 07, "Tickets by phone", decision 454) |
| Search splits Nepali words wherever the database's character classes say a letter ends. A local Postgres (`en_US.utf8`) keeps Devanagari words whole; a deployed database on another collation or ctype might not | Low | Medium | Check `SELECT to_tsvector('simple', 'काठमाडौं')` on Neon before C2 is pushed: it must be one word. If not, the search column needs an ICU-aware configuration (decision 522) |
| A buyer's SMS fee doesn't cover what their texts cost Mela | Medium | Low | One fee per order, higher abroad, set above a code or two and a tickets text in each currency; a Nepali text is two SMS and is the dearest case. Recheck `MESSAGE_FEES` against both gateways' quotes and Mela's monthly gateway bills (decision 453) |
| An organiser sells at the door to dodge Mela's fee, or a seller pockets cash | Medium | Medium | The box office charges the same fee as online, recorded as owed (decision 456), so the door is no cheaper; every sale names its seller and how it was paid, and the takings report says what each should hand over. Collecting the owed fee waits on payouts (slice 10) |
| On a slow mobile connection the dashboard reloads itself mid-save, so an organiser's change is lost without a word | Unknown | Medium | Seen only with RSC responses delayed on purpose (doc 20, "Unproven"). Reproduce it on a throttled real connection, find which overlapping `router.refresh()` makes Next fall back to a hard navigation, and fix it before Nepal's networks are the main audience |
| Solo operator unavailable on an event day | Medium | High | Runbooks, alerts, self-service, event-day cover plan |
| Rate limits count everyone as one client if the API cannot see the real IP behind the host's proxy | High at the release gate | High | `TRUSTED_PROXIES` decides it for Express and Better Auth together (decision 279), and with nothing set no forwarded address is believed. Set it for the host's proxy chain at the release gate, and prove on staging that two phones get separate sign-in limits |
| An account can lose its capabilities after publishing, so a live event could take money it cannot pay out | Medium | High | Publishing checks once; checkout checks the stored status again when a paid checkout is created and before each payment. Kept fresh by webhooks and an hourly refresh |
| The on-sale target is unproven beyond a laptop's dev build, where buyers waited 3 to 5 seconds at about 195 holds a second | Medium | High | Run k6 on the host against a production build, then against staging, before the first on-sale |
| Emails land in spam once real mail goes out, so buyers miss their tickets | Medium | High | Set up SPF, DKIM and DMARC with Resend at the release gate, send from a subdomain such as `mail.`, and check every email in Gmail, Outlook and Apple Mail against a real inbox before launch |
| The event page misses doc 11's 2.0s LCP budget, at 3.87s to 4.72s on a simulated mid-range phone | High | Medium | The cause is request contention, not JavaScript weight: a 5 KB cover image spends two seconds in flight against 27 script requests and 112 KB of fonts on one origin. Doc 20 has the trace. The levers are request count, font bytes and the image's priority, not the shared framework |
| A phone with no signal for hours lets a refunded or already-used ticket in at its own door | Medium | Medium | Sync flags it, but nobody is stopped. Gates per ticket group and a 12-hour offline window limit it. Watch the conflict count at the first real event |
| Dark public pages are harder to read in sunlight, and the door scanner and festival buyers are outdoors | Medium | Medium | Test on a real phone outdoors. The scanner can use HeroUI's light theme if it needs to |
| CI, hosting and Neon stay unproven until the release gate, so problems surface late | Medium | Medium | Local PgBouncer and clean-clone checks cover most of it. Allow for fixes at the gate, and run the full checks before every owner test |
| A missed webhook is only logged when reconciliation finds it, and nobody is alerted until Sentry is wired up | Medium | Medium | The buyer still gets their order within about 15 minutes. Wire the error log to an alert, and watch how often it fires on staging |
| A guest list upload of 2,000 rows writes every guest in one transaction and issues tickets in the request | Medium | Medium | Measured only with a handful of rows. Time a full-size file before a real festival uses it, and move issuing to the worker if it is slow |
| Guests take places from the same pools as sales, so a large guest list can sell an event out early | Medium | Medium | Intended (decision 236). Organisers who want a separate allocation make a guest ticket with its own limit. Ask the design partner how they allocate comps |
| The marketing pages state doc 01's fee hypotheses as prices, and name Khalti and eSewa before the merchant agreements exist | Medium | Medium | The owner confirms every fee (5% in Nepal, 1.5% plus a fixed part elsewhere, the 1% plan fee) and every claim on the organiser pages before they are shared publicly, and the solicitor reviews them with the terms. If an agreement is late, the wallets' names come off the pages until it is signed. Unbuilt features already say Coming soon |
| Library churn | Medium | Medium | Tested version set, committed lockfile, deliberate upgrades, Context7 |
| A rule that no tool enforces decays | Medium | Medium | This is what doc 18's guardrails exist for. Module table ownership, route response contracts and page states are now tests; add a guardrail with any new prose rule |
| Discovery has no supply | High | Medium | Lead with organiser-branded pages |
| Stripe may not open an Australian account for Mela's UK platform as asked (`dashboard: 'full'`, Stripe carrying losses) | Medium | Medium | Proven only against a stand-in (decision 433). Create an organisation in Australian dollars and connect it in Stripe's test mode before a Sydney organiser signs up |
| eSewa keeps a posted, unpaid payment open for longer than a hold, and has no refund call | Medium | Medium | Decision 437: while eSewa says `PENDING` (at least 19 minutes on its test server) the buyer can't pay that checkout another way, and money owed back is sent by hand on `SUPPORT_EMAIL`'s word. Find out from eSewa how long `PENDING` lasts, whether Cancel on its page ends it at once, and whether a refund API exists for merchants, before rupee sales grow |
| Khalti's sandbox may not behave as its docs say, and live may differ again | Medium | Medium | Built from Khalti's docs and proven only against a stand-in (decision 436). Pay through the sandbox with a test key before a Kathmandu organiser sells, and again on live with a small real payment |
| AI costs or poor output | Low | Medium | Spending caps, evaluation set, human review |
| Apple sign-in stops working when its client secret passes 180 days | Low | Medium | Every deploy restarts the API, which makes a new one. Add an alert at the release gate if the API has been up 150 days |
| `multer` 2.4.0 has a high-severity denial-of-service advisory (GHSA-q7qp-rjg7-q26m) | Low | Medium | NestJS 11 pins it exactly, the fix needs 2.5.0, and Nest 12 is blocked by `nestjs-zod`. No API route reaches it, since the API has no multipart routes. Listed in `auditConfig` so CI stays strict for everything else. Do not add an upload route through Nest before the fix lands |
| Live streams hold a connection each, and pub/sub does not spread across a Redis Cluster | Low | Medium | One stream per browser, 10 per user, one Redis subscriber per API process, a few bytes per signal. Moving to a cluster means sharded pub/sub (`SSUBSCRIBE`). The host's proxy must not buffer `text/event-stream`, and its idle timeout must be over 25 seconds — check both at the release gate |
| R2 may treat a signed `Content-Length` differently from SeaweedFS | Medium | Low | Test at the release gate. The API refuses anything over the limit before reading it, so the worst case is a stored file that gets deleted |
| Stripe's React Native SDK resolves its iOS SDK through CocoaPods only while `disableSPM` lasts, which Stripe calls deprecated | Medium | Low | Decision 1036. When a Stripe version drops it, build Mela's pods as dynamic frameworks (`expo-build-properties`) and check every native module still links, or stay on the last version that allows it |
| ESLint 9 no longer gets support | Medium | Low | Lint runs locally and in CI only, so nothing ships to users. Move to 10 when the `eslint-config-next` plugins accept it |
| `js-yaml` 4.2.0 inside `@hey-api/openapi-ts` has three high CPU advisories (GHSA-52cp-r559-cp3m, GHSA-5p4m-2wfm-xmqj, GHSA-2883-xcg3-v3hh), and `glob` 13 with `minimatch` 10, through Lighthouse CI, Sentry's Node SDK and testcontainers, two moderate ones (GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249) | Low | Low | No fixed version exists upstream yet. The generator only reads the OpenAPI file this repository writes, and the glob users match fixed patterns, never one from a request. Listed in `auditConfig`, so `pnpm check` fails on any other advisory. Remove each when its parent moves to a fixed version |
| `@hey-api/openapi-ts` is still 0.x, so upgrades can break generated code | Medium | Low | Pinned exactly, and the generated output sits behind `packages/api-client`, so a change stays in one package |
| Per-customer promo limits count email addresses, so one person with two addresses gets two uses | High | Low | Accepted. Doc 03 asks for a customer limit, not identity checks, and total uses cap the loss |
| The seed holds a weak shared test password, and the repository goes public | Low | Low | The seed refuses to run except in development against a local database. A gitleaks scan of the whole history found no secrets, and CI scans the full history on every push |
| Anyone can check whether an email has an account | Low | Low | Sign-up now answers the same either way (decision 761). Someone who already has an account and signs up again sees the code screen but gets no code; the screen links to sign-in |
| Removed and replaced images count towards an event's 200 for up to 30 days | Low | Low | The sweep removes unfinished uploads after a day and unused images after 30 (decision 283). Set a one-day expiry rule on the R2 uploads bucket at the release gate as a second guard |
| Duplicating an event moves ticket dates by an exact number of milliseconds, so a date across a clock change lands an hour out | Low | Low | Accepted. It is an hour, on a date organisers review after copying. Fix by moving wall-clock time in the event's timezone if anyone notices |
| An owner with 2FA, or one who must set it up, cannot use the door app until they do | Low | Low | The door app asks for the code after the password. An owner who has not set it up sees no events there, and the dashboard sends them to Security |
| A missed live signal leaves a screen out of date without saying so | Low | Low | Accepted. Signals are sent after commit and never fail the change, a Redis reconnect makes every screen read again, and the header says when updates are not live |
| A live signal invalidates every cached read its topic can affect, across every event | Low | Low | Accepted. The generated query key carries no event id, so it cannot be filtered on, and a read is cheap next to the `router.refresh()` on the same beat. Revisit if an organiser running two events at once sees the dashboard working harder than it should |
| A notice to several team members is sent again to the first ones if a later send fails | Low | Low | Rare, and a repeated notice is harmless. Fan out to one job per person if it is ever seen |
| The published OpenAPI document can misdescribe a type without anything noticing | Low | High | `z.string().nullable()` reached every generated client as `string[]` for 28 fields, four of them on a buyer's checkout, because nestjs-zod's OpenAPI 3.0 downgrade translates only one of Zod's two spellings. Fixed by `orNull` and checked by `nullable-spelling.spec.ts`, which walks every exported schema — but that only sees the Zod side. Doc 08's promised OpenAPI diff contract test, which does not exist, is what would catch the next gap of a different shape |

## Assumptions to validate

| Assumption | How to test | By |
|---|---|---|
| Festivals will pay for native payment plans | Interview 10 organisers | M1 |
| Direct charges fit payment plans on connected accounts | **Proven** with `pnpm prove:payment-plan`: a saved card on the connected account was charged off-session, with our fee, through failure, recovery and a bank's challenge. The mechanism works; the feature is not built | Done |
| The proposed fee is acceptable | Pricing conversations | M2 |
| Reserved seating is worth including at launch | Ask each organiser interviewed | M2, with an option to defer |
| A web scanner is good enough outdoors | Test at the first real event | M2 |
| 1,000 concurrent buyers is a meaningful target | Compare with the design partner's busiest on-sale | Phase 4 |
| Nepali organisers will leave the wallets and Facebook for every wallet in one checkout, refunds and door tools | Interview 30 organisers, then doc 12's MN exit test | Phase N |
| A 5% all-in fee is acceptable in Nepal | Pricing conversations in the same interviews | Phase N |
| Diaspora organisers will leave Eventbrite, Moshtix and bank transfers | 10 interviews, then three organisers selling | Phase N |
| Valley palaces will pay a flat monthly fee for bookings, payments and receipts | 30 visits; five prepaying (doc 22) | Phase P0 |
| Families want the guest list, passes and sagun ledger, and palaces want it for them | Show it to 10 families and every palace visited, then P2's exit test | Phase P2 |
| Palace staff will use an app for bookings, payments and the door, rather than the dashboard in a browser | R1's exit test: a real palace runs its day on Mela Business | Phase M |
| Buyers will install Mela rather than use the storefront from a link | Installs and the share of orders placed in the app, after R2 | Phase M |

## Open questions

**Launch blockers** are marked **🔴**. Nothing goes public with one of those open.

| Question | Owner | Needed by |
|---|---|---|
| **Inside a palace's nearest cancellation rule, what do palaces keep?** A venue's terms say "cancelled N days before, or more, keep X%". For a cancellation closer in than the nearest rule, Mela keeps that rule's share (decision 705). Palaces may keep everything, or charge the whole function. Ask at the December visits | Owner (P0 visits) | Before a real palace cancels on Mela |
| 🔴 Trademark clearance for "Mela" in classes 35, 41 and 42 across the UK, EU and Nepal. Desk research cannot settle it, and the word being an ordinary noun for a gathering is exactly why: a term that describes the goods is a weak mark. There are 1,435 UK Companies House matches and a dissolved MELA EVENTS LTD | Solicitor or trademark attorney | Before the name is used publicly |
| 🔴 Trading entity: limited company or sole trader. The legal pages name no company until it exists | Saroj, with an accountant | Before M2 |
| Do palace front desks use tablets or laptops; which receipt and ticket printers do palaces and box offices use; which phones do staff carry; is one door phone shared? Doc 23's design assumes phones, the system print dialog and no shared door phone | Owner (P0 visits) | Before Phase M's M2 exit |
| Which company publishes Mela and Mela Business publicly, and when do the apps move to it from the owner's personal accounts (decision 979)? | Saroj, with an accountant | Before R1's public release |
| 🔴 May Mela collect Nepali buyers' payments and pay organisers out, or does that need a Nepal Rastra Bank licence? Decision 427 assumes it may. Also: must Nepali buyers' personal data be hosted in Nepal under the ICT minimum standards? | Nepali lawyer | Before Phase N takes real money |
| 🔴 Which companies does Mela need? The working idea is to keep a UK company for Stripe and the diaspora, and add a Nepal Pvt Ltd for local wallets. What happens to the UK company's tax residency and VAT once its director lives in Nepal, and will Stripe accept a representative who lives abroad? The 2083/84 budget's reported 50% exemption on IT export income may make the Nepal company the engineering arm | Saroj, with a UK and a Nepali accountant | The UK accountant before the owner moves; the Nepali one in Phase N's ground work |
| How is a function's bill settled on the night: on the plates the guarantee promised, on the arrivals the gate counted (decision 933), or on whichever is higher? P2c counts arrivals; the rule is one function once known | Saroj, at the December palace visits | Before P2's exit test |
| Should a venue's door staff open every function's passes without being assigned, as a venue has no event pages to assign them on (doc 20)? | Saroj, at the December palace visits | Before a palace uses passes |
| What should a buyer pay for SMS? Sparrow's and Twilio's prices, and later WhatsApp's and Viber's, set `MESSAGE_FEES` at home and abroad in each currency (decision 453); the fee should cover an order's codes and its tickets text | Saroj, with the gateways' quotes | Before SMS is offered on the live site |
| Which countries join SMS next? The Gulf, Malaysia, Japan, Korea and India hold many Nepalis abroad; each needs Twilio's price, its sender rules and, for India, DLT registration (decision 454) | Saroj | When diaspora buyers ask |
| Does Nepal's Individual Privacy Act 2075 ask anything more of a buyer's phone number or of texting it, such as consent wording at checkout? | Nepali lawyer, with decision 427's questions | Before Phase N takes real money |
| Who files entertainment tax on tickets, and at what rate, in each municipality? Kathmandu reportedly charges 5% on cinema tickets and 3% at some venues; concerts are unclear | Nepali accountant | Phase N's exit test |
| 🔴 Are the refund policy options and the wording "You must refund everyone if you cancel" right for UK consumer law, including the "No refunds" option? | Solicitor | Before M3 |
| 🔴 Must a buyer get the booking fee back on a refund, and when does an order cancelled without a refund breach their rights? The dashboard leaves both to the organiser (decisions 197 and 198) | Solicitor | Before M2 |
| 🔴 Does collecting health-related answers need more controls, and is 30 days after the event the right retention period? See decision 082 | Solicitor | Before M3 |
| 🔴 How long should the audit log keep names, email addresses and IP addresses, and how does an append-only log meet an erasure request? It may need a retention job running as a privileged role. Erasure deliberately does not touch it: a trigger refuses every change after insert, and it records what *staff* did, so a buyer appears only as a `target_label` | Solicitor | Before M3 |
| 🔴 How long should complaints to Mela be kept once resolved, and who is the named grievance officer? Nepal's rules expect one to be named; the legal pages show nobody until `LEGAL_GRIEVANCE_OFFICER_NAME` is set | Owner, with the solicitor | Before taking rupees |
| 🔴 How long should attendee reports be kept after an event? They hold contact details and can hold health or safety information. Until this is decided, nothing deletes them | Owner, with the solicitor | Before real events |
| 🔴 Buyers give us someone else's name and email. Does the privacy notice cover it, and is one ticket email within legitimate interests? The email says who gave the address | Solicitor | Before M3 |
| 🔴 Is pseudonymising rather than deleting enough for erasure, and is keeping the order's money the right balance? Decision 319 built it that way, and `erasure.test.ts` proves it reaches all ten tables | Solicitor | Before M3 |
| 🔴 A staff note on somebody *else's* report can name an erased buyer, and erasure does not reach it: it only reads reports that address raised. Is that a gap worth closing, and how, given the note is also the organiser's own record? | Solicitor | Before M3 |
| 🔴 Who at Mela holds platform roles, and how is identity checked before a 2FA reset? The console asks for the reason, and nothing checks it | Owner | Before real organisers |
| 🔴 Insurance | Broker | Before M3 |
| 🔴 ICO registration | Saroj | Before M3 |
| VAT registration and the treatment of platform fees. Also: is one rate per organisation enough when a ticket and its add-ons may be rated differently, and should VAT numbers be checked with HMRC? See decisions 108 and 109 | Accountant | Before M2 |
| Is a Stripe Tax setup needed? | Saroj | Before M2 |
| Do payment plans require a credit licence in our specific form? | Solicitor | Before Phase 5 goes live |
| Should a `DataGrid` become a list of cards below `sm`, rather than a table that scrolls sideways? A phone sees three columns and a secondary line that `break-all` shreds mid-word, which doc 20 explains cannot be fixed inside a table. A card per row would also settle the 44px touch target on row actions. It touches every list in the dashboard, so it is a slice, not a tweak | Owner | Before real organisers |
| Where the brand's six hex constants live. `packages/contracts/src/branding.ts` holds the ten organiser colours as OKLCH and hex, and `packages/emails` reads it, because contracts was already a dependency and carries no React. The six *preset* constants are still duplicated in `packages/emails/src/components/theme.ts` and the storefront's Stripe appearance, and the same place would take them. Neither medium can read `packages/ui/theme.css`. Decision 349 kept red, so nothing about the duplication changed and this is blocked by nothing | Saroj + Claude | With the brand work |
| Vercel charges for image optimisation beyond the plan's allowance, and every event cover goes through it. Is Pro's allowance enough, or should the storefront use a Cloudflare image loader in front of R2? | Owner | Release gate |
| What must the email footer say about the company? UK business email needs the company's name, number and registered office once the company exists | Solicitor | Release gate |
| Which reply-to address should buyer emails carry? Organisations have no support email, so replies go to Mela's sending address | Saroj | Release gate |
| How long is the platform log kept, and may support notes hold personal data? Both outlive the organisation they describe | Solicitor | Release gate |
| Which docs stay out of the public repo, such as pricing and partner details? | Saroj | Before the repo goes public |
| Should suspending an organisation or taking down an event email its owner, and say who to contact? Today they only see it in the dashboard. The code is written and waits on a support address | Owner | Before real organisers |
| Attendee emails let a buyer send a fixed email with their chosen name to any address, up to their ticket count. Rate limits on checkouts and a 100-character name are the only limits, so watch for abuse on free events | Owner | Before release |
| What door staff may see of a health-related answer, such as a wheelchair space, at the gate. They see none today | Solicitor | Before M3 |
| iOS Safari's camera and storage in an installed web app are less reliable than Chrome's, and Safari can clear a site's storage after seven days unused | Owner | Before the first real event |
| Which real event is the alpha? | Saroj | Phase 2 |
| When does the design partner's 2028 on-sale begin? | Saroj, with the organiser | Before M3 |
| Should the organiser terms quote Mela's fee from the settings? The pricing page reads the fee staff set (decision 490), but the English and Nepali organiser terms print the code's GBP fee. A contract that changes when a setting does is unusual; a dated fee schedule the terms refer to is likelier | Saroj, with the lawyer decision 427 waits on | Before a fee setting is changed in production |

### Recently closed

- **The platform console totalled every sale as GBP**, so a second currency would have reported
  wrong figures. Each event is one currency (decision 430), and every total across events adds
  each currency apart, one at a time on a chart and one amount per currency on a row (431).
- **Nepal is a payments problem wearing a branding problem.** Stripe does not operate in Nepal, so
  Connect cannot settle there. Decisions 426 to 428 settle the direction: doc 12's Phase N puts a
  payment-provider seam behind the same checkout and payouts, adds Khalti, eSewa, QR and
  ConnectIPS, and starts with currency-correct totals. Whether Mela may hold the money is the open
  question above.
- **The licence** is AGPL-3.0, in `LICENSE` at the repository root (decision 021).
- **A rate limit could be slipped entirely** by varying the session cookie, because the tracker
  read it without verifying it. It now verifies the cookie's own HMAC (decision 364), and
  `rate-limit-tracker.test.ts` holds both halves: an invented cookie buys nothing, and two real
  accounts at one address are still counted apart. This was found by audit, not in the wild.
- **An event manager could reach another event's tickets.** Organiser order and ticket reads now go
  through the tenant client, which carries the event scope as well as the organisation
  (decision 368), proved by `event-managers.test.ts`.
- **Production could boot with its own controls off**, because `.env.example` ships `RATE_LIMITS`
  and `TWO_FACTOR_REQUIRED` as `off` for local work. It now refuses (decision 367). This does not
  replace setting `TRUSTED_PROXIES` at the gate — the risk above is still open, because a limit
  that counts correctly still needs to know who the client is.
- **The brand** is Mela, with the canopy mark in `packages/ui/src/logo.tsx`, marigold as the
  dark-surface identity colour and red kept as the action colour (decisions 347 to 349). The one
  placeholder left is the Unsplash concert photo on the dashboard's sign-in page (doc 20).
- **The event page's JavaScript budget** was the wrong question (decision 338). Its own first-load
  JavaScript is 18.1 KB; the other 293 KB is a baseline every storefront page shares, and a route
  rendering one `<main>` measures 301.4 KB. Two budgets replaced the unreachable 200 KB one: a
  300 KB shared baseline and 25 KB for a page's own weight.
- **Which live tables move into the query cache** (decision 339): the event's Orders list and
  nothing else, keeping its first paint through `initialData`.
- **How planned endpoints and modules are marked** in docs 05 and 08: a `(planned)` marker naming
  the phase of doc 12 that builds it.
