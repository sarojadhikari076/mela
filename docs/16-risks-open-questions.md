# 16. Risks & Open Questions

## Top risks

| Risk | Likelihood | Impact | Response |
|---|---|---|---|
| AI builds faster than the owner can verify | High | High | Finish verifying each feature before starting the next, and use the cut list in doc 12 |
| Broken code reaches `main` with no PR gate | Medium | High | Local hooks, AI review, owner testing before push, and staging before production |
| The event page's JavaScript is twice doc 11's 150 KB budget, at 308 KB gzipped, so it can load slowly on poor signal. React and Next.js are about 115 KB, and HeroUI and React Aria about 115 | High | Medium | LCP is still 1.68s on a slow phone, because the page renders on the server and the JavaScript isn't needed to see it. Options: load the ticket picker after first paint, use fewer HeroUI pieces on the buyer's pages, or raise the budget to what the chosen stack allows. The owner decides before launch |
| The only copy of the code is on one machine until the release gate | Medium | Critical | Back up the machine with Time Machine, and keep a regular `git bundle` copy of the repository in private cloud storage |
| An owner loses their phone and their backup codes, and can't sign in | Medium | High | Backup codes are shown once with copy and download. There's no support reset yet, so one needs building before real organisers, with identity checks, because it's the obvious way to take over an account |
| Apple sign-in stops working when its client secret passes 180 days | Low | Medium | Every deploy restarts the API, which makes a new one. Add an alert at the release gate if the API has been up 150 days |
| An owner with 2FA, or one who must set it up, can't use the door app until they do. Door staff are never asked | Low | Low | The door app asks for the code after the password. An owner who hasn't set it up sees no events there, and the dashboard sends them to Security |
| Seating grows out of control | Medium | High | Generator-based builder only, with a fixed scope |
| Money bug | Medium | Critical | Test-first, reconciliation, staged rollout |
| Payment plan default disputes | Medium | High | Clear terms before purchase, and reminders |
| Fraudulent organiser | Medium | High | Stripe KYC, moderation, limits on new accounts |
| Legal misstep | Medium | High | Solicitor review before M3 |
| Organisers don't switch | High | High | Talk to organisers early, and start with the design partner |
| Discovery has no supply | High | Medium | Lead with organiser-branded pages |
| The seed file holds a weak shared test password, and the repository goes public later | Low | Low | The seed refuses to run except in development against a local database. Checked before the first push: a gitleaks scan of the whole history found no secrets, and CI scans the full history on every push |
| Rate limits count everyone as one client if the API can't see the real IP behind the host's proxy | High at the release gate | High | `TRUSTED_PROXIES` decides it for Express and Better Auth together (decision 279), and with nothing set no forwarded address is believed. Set it for the host's proxy chain at the release gate, and prove on staging that two phones get separate sign-in limits |
| Anyone can check whether an email has an account, because sign-up says it's taken | Medium | Low | Accepted until email verification exists, when sign-up can answer the same way in both cases. Rate limited in the meantime |
| Solo operator unavailable on an event day | Medium | High | Runbooks, alerts, self-service, event-day cover plan |
| Library churn | Medium | Medium | Tested version set, committed lockfile, deliberate upgrades, Context7 |
| CI, hosting and Neon stay unproven until the release gate, so problems surface late | Medium | Medium | Local PgBouncer and clean-clone checks cover most of it. Allow for fixes at the gate, and run the full checks before every owner test |
| Dark public pages are harder to read in sunlight, and the door scanner and festival buyers are outdoors | Medium | Medium | Test on a real phone outdoors in Phase 3. The scanner can use HeroUI's light theme if it needs to |
| Stripe restricts the platform | Low | Critical | Review Stripe's restricted business rules early, and keep clean records |
| AI costs or poor output | Low | Medium | Spending caps, evaluation set, human review |
| `multer` 2.4.0 has a high-severity denial-of-service advisory (GHSA-q7qp-rjg7-q26m). NestJS 11 pins it exactly, the fix needs 2.5.0, and Nest 12 is blocked by `nestjs-zod` | Low | Medium | Only multipart routes reach it, and the API has none. It's listed in `auditConfig` so CI stays strict for everything else. Remove the exception when Nest ships the fix. Don't add an upload route through Nest before then: uploads go directly to R2, and image upload follows this |
| ESLint 9 no longer gets support | Medium | Low | Lint runs locally and in CI only, so nothing ships to users. Move to 10 when the `eslint-config-next` plugins accept it |
| `@hey-api/openapi-ts` is still 0.x, so upgrades can break generated code | Medium | Low | Pinned exactly. The generated output sits behind `packages/api-client`, so a change stays in one package |
| R2 may treat a signed `Content-Length` differently from SeaweedFS, so a wrong size might not be refused | Medium | Low | Test it at the release gate. The API refuses anything over the limit before reading it, so the worst case is a stored file that gets deleted |
| Removed and replaced images count towards an event's 200 for up to 30 days, until the daily sweep removes them | Low | Low | The sweep removes unfinished uploads after a day and unused images after 30 (decision 283). Set a one-day expiry rule on the R2 uploads bucket at the release gate as a second guard |
| A rule that no tool enforces decays | Medium | Medium | Rule 2 in doc 05, that repositories touch only their own tables, has no automated check yet. Add one when two modules have repositories |
| Duplicating an event moves ticket dates by an exact number of milliseconds, so a sales date on the other side of a clock change from the event lands an hour out | Low | Low | Accepted. It's only an hour, on a date organisers review after copying. Fix by moving wall-clock time in the event's timezone if anyone notices |
| Per-customer promo limits count email addresses, so one person with two addresses gets two uses | High | Low | Accepted. Doc 03 asks for a customer limit, not identity checks, and total uses cap the loss |
| An account can lose its capabilities after publishing, so a live event could take money it can't pay out | Medium | High | Publishing checks once. Checkout checks the stored status again when a paid checkout is created and before each payment, so options that add a price are covered. The status is kept fresh by webhooks and an hourly refresh |
| The on-sale target is unproven beyond a laptop's dev build, where buyers waited 3 to 5 seconds at about 195 holds a second | Medium | High | Run k6 on the host against a production build, then against staging, before the first on-sale |
| A guest list upload of 2,000 rows writes every guest in one transaction, with a few statements each, and issues tickets in the request after it | Medium | Medium | Measured only with a handful of rows. Time a full-size file before a real festival uses it, and move issuing to the worker if it's slow |
| Guests take places from the same pools as sales, so a large guest list can sell an event out early, or be refused near a sell-out | Medium | Medium | Intended (decision 236). Organisers who want a separate allocation make a guest ticket with its own limit. Ask the design partner how they allocate comps |
| A phone with no signal for hours lets a refunded or already-used ticket in at its own door. Sync flags it, but nobody is stopped. Gates per ticket group and short offline windows limit it | Medium | Medium | Watch the conflict count at the first real event |
| Live streams hold a connection each, and pub/sub doesn't spread across a Redis Cluster | Low | Medium | One stream per browser, 10 per user, and one Redis subscriber per API process. Each signal is a few bytes. Plain pub/sub suits one Redis, and moving to a cluster means sharded pub/sub (`SSUBSCRIBE`). The host's proxy must not buffer `text/event-stream`, and its idle timeout must be over 25 seconds. Check both at the release gate |
| A missed live signal leaves a screen out of date without saying so | Low | Low | Accepted. Signals are sent after commit and never fail the change, a Redis reconnect makes every screen read again, and the header says when updates aren't live |
| A missed webhook is only logged when reconciliation finds it, and nobody is alerted until Sentry is wired up at the release gate | Medium | Medium | The buyer still gets their order within about 15 minutes. Wire the error log to an alert with Sentry, and watch how often it fires on staging |
| The marketing pages state the fee hypothesis from doc 01 as a price, and promise payment plans | Medium | Medium | Payment plans say Coming soon. The owner confirms the fee, the 1% plan fee and every claim on `/pricing` before the site is public, and the solicitor reviews them with the terms |
| Emails land in spam once real mail goes out, so buyers miss their tickets | Medium | High | Set up SPF, DKIM and DMARC for the sending domain with Resend at the release gate, send from a subdomain such as `mail.`, and check every email in Gmail, Outlook and Apple Mail with `pnpm emails:preview --send` against a real inbox before launch |
| A notice to several team members is sent again to the first ones if a later send fails, because the outbox retries the whole handler | Low | Low | Rare, and a repeated notice is harmless. Fan out to one job per person if it's ever seen |
| The published OpenAPI document can misdescribe a type without anything noticing. `z.string().nullable()` reached every generated client as `string[]` for 28 fields, four of them on a buyer's checkout, because nestjs-zod's OpenAPI 3.0 downgrade translates only one of Zod's two spellings for a nullable value | Low | High | Fixed by `orNull` and checked by `nullable-spelling.spec.ts`, which walks every exported schema. That spec only sees the Zod side: doc 08's promised OpenAPI diff contract test, which doesn't exist yet, is what would catch the next conversion gap of a different shape |
| A live signal now invalidates every cached read its topic can affect, across every event, not only the open one. A page open during another event's on-sale reads again more often than it needs to | Low | Low | Accepted. The generated query key carries no event id, so it can't be filtered on, and a read is cheap next to the `router.refresh()` that runs on the same beat. Revisit if an organiser running two events at once sees the dashboard working harder than it should |

## Assumptions to validate

| Assumption | How to test | By |
|---|---|---|
| Festivals will pay for native payment plans | Interview 10 organisers | M1 |
| Direct charges fit payment plans on connected accounts | Proven in Phase 1 with `pnpm prove:payment-plan`: a saved card on the connected account was charged off-session, with our fee, through failure, recovery and a bank's challenge | Done |
| The proposed fee is acceptable | Pricing conversations | M2 |
| Reserved seating is worth including at launch | Ask each organiser interviewed | M2, with an option to defer |
| A web scanner is good enough outdoors | Test at the first real event | M2 |
| 1,000 concurrent buyers is a meaningful target | Compare with design partner's busiest on-sale | Phase 4 |

## Open questions

| Question | Owner | Needed by |
|---|---|---|
| Vercel charges for image optimisation beyond the plan's allowance, and every event cover goes through it. Is Pro's allowance enough, or should the storefront use a Cloudflare image loader in front of R2? | Owner | Release gate |
| Should the event page's JavaScript budget stay at 150 KB, which this stack can't meet, or change? | Owner | Before launch |
| How long should attendee reports be kept after an event? They hold contact details and can hold health or safety information. Until decided, nothing deletes them | Owner, with the solicitor | Before real events |
| Final licence for the public repo | Saroj | Phase 0 |
| Does Prisma behave on Neon's real pooled endpoint? It passes behind PgBouncer in transaction mode locally | Claude + Saroj | Release gate |
| Trading entity: limited company or sole trader | Saroj, with an accountant | Before M2 |
| VAT registration and the treatment of platform fees. Also: is one rate per organisation enough when a ticket and its add-ons may be rated differently, and should VAT numbers be checked with HMRC? See decisions 108 and 109 | Accountant | Before M2 |
| Is a Stripe Tax setup needed? | Saroj | Before M2 |
| Which real event is the alpha? | Saroj | Phase 2 |
| When does the design partner's 2028 on-sale begin? | Saroj, with the organiser | Before M3 |
| **Answered by building it** (decisions 347 to 349). The product is Mela, the mark is the canopy in `packages/ui/src/logo.tsx`, marigold is the dark-surface brand colour and red stays the action colour. What is still a placeholder is the Unsplash concert photo on the dashboard's sign-in | Saroj | Phase 0 |
| Where the brand's six hex constants live. The organiser palette settled this for itself: `packages/contracts/src/branding.ts` holds the ten colours as OKLCH and hex, and `packages/emails` reads it, because contracts was already a dependency and carries no React. The six *preset* constants are still duplicated in `packages/emails/src/components/theme.ts` and the storefront's Stripe appearance, and the same place would take them. Neither medium can read `packages/ui/theme.css`, and they share the accent, its foreground, the danger red and three greys; doc 18, Phase 2, slice 5 has the measurements. **The brand change has now happened and the accent did not move** (decision 349 kept red), so the duplication is exactly as it was and this is no longer blocked by anything | Saroj + Claude | With the brand work |
| Do payment plans require a credit licence in our specific form? | Solicitor | Before Phase 5 goes live |
| Does collecting health-related answers need more controls, and is 30 days after the event the right retention period? See decision 082 | Solicitor | Before M3 |
| Are the refund policy options and the wording "You must refund everyone if you cancel" right for UK consumer law, including the "No refunds" option? | Solicitor | Before M3 |
| iOS Safari's camera and storage in an installed web app are less reliable than Chrome's, and Safari can clear a site's storage after seven days unused | Owner | Before the first real event |
| What door staff may see of a health-related answer, such as a wheelchair space, at the gate. They see none today | Solicitor | Before M3 |
| Buyers give us someone else's name and email. Does the privacy notice cover it, and is one ticket email within legitimate interests? The email says who gave the address | Solicitor | Before M3 |
| Attendee emails let a buyer send a fixed email with their chosen name in it to any address, up to their ticket count. Rate limits on checkouts and a 100-character name are the only limits, so watch for abuse on free events | Owner | Before release |
| **Answered by building it** (decision 319). Erasure reaches `order_event.data`, `order_item.attendees` and `ticket`, and seven more tables, and `erasure.test.ts` proves it by reading every row of all ten. What is left for the solicitor is whether pseudonymising rather than deleting is enough, and whether keeping the order's money is the right balance | Solicitor | Before M3 |
| How long should the audit log keep names, email addresses and IP addresses, and how does an append-only log meet an erasure request? It may need a retention job that runs as a privileged role. Erasure deliberately does not touch it: a trigger refuses every change after insert, and it records what *staff* did, so a buyer appears in it only as a `target_label` | Solicitor | Before M3 |
| A staff note on somebody *else's* report can name an erased buyer, and erasure does not reach it: it only reads reports that address raised. Is that a gap worth closing, and how, given the note is also the organiser's own record? | Solicitor | Before M3 |
| Must a buyer get the booking fee back on a refund, and when does an order cancelled without a refund breach their rights? The dashboard leaves both to the organiser (decisions 197 and 198) | Solicitor | Before M2 |
| Insurance | Broker | Before M3 |
| Which docs stay out of the public repo, such as pricing and partner details? | Saroj | Before the repo goes public |
| Which reply-to address should buyer emails carry? Organisations have no support email yet, so replies go to Mela's sending address | Saroj | Release gate |
| What must the email footer say about the company? UK business email needs the company's name, number and registered office once the company exists | Solicitor | Release gate |
| Should suspending an organisation or taking down an event email its owner, and say who to contact? Today they only see it in the dashboard | Owner | Before real organisers |
| How long is the platform log kept, and may support notes hold personal data? Both outlive the organisation they describe | Solicitor | Release gate |
| Who at Mela holds platform roles, and how is identity checked before a 2FA reset? The console asks for the reason, and nothing checks it | Owner | Before real organisers |
| Which domain is Mela's? Every single-word `.com` and `.co.uk` is taken, and the three best-designed platforms in this market all run on non-`.com` domains (`dice.fm`, `lu.ma`, `shotgun.live`). Nothing in the code needs it — `WEB_URL` is an environment variable — but doc 17 and `runbooks/first-deployment.md` should name one | Saroj | Release gate |
| Trademark clearance for "Mela" in classes 35, 41 and 42 across the UK, EU and Nepal. Desk research cannot settle it, and the word being an ordinary noun for a gathering is exactly why: a term that describes the goods is a weak mark. There are 1,435 UK Companies House matches and a dissolved MELA EVENTS LTD | Solicitor or trademark attorney | Before the name is used publicly |
| Should a `DataGrid` become a list of cards below `sm`, rather than a table that scrolls sideways? Today a phone sees three columns and a secondary line that `break-all` shreds mid-word, and doc 20 explains why the shredding cannot be fixed inside a table. A card per row would also settle the 44px touch target on row actions. It touches every list in the dashboard, so it is a slice, not a tweak | Owner | Before real organisers |
| **Nepal is a payments problem wearing a branding problem.** Stripe does not operate in Nepal, so Connect cannot settle there at all; the market runs on eSewa, Khalti and ConnectIPS. Expanding means a second payment provider behind the same checkout and payout model, not a translation pass. Nothing in the architecture assumes Stripe is the only provider, but nothing proves it either | Saroj + Claude | Before any Nepal work |

## Reviewing this page

Review risks at the end of every phase. When an assumption is settled, record the result here and write an ADR if it changes the design.

## Decided in this session, and what is left for the owner

Doc 18 was taken end to end on 6 and 7 November 2026. Two of the three questions it raised were
**answered by measuring** on the second day, and the one that is left is below.

- **The event page's JavaScript budget was the wrong question**, and is closed (decision 338).
  Its own first-load JavaScript is 18.1 KB; the other 293 KB is a baseline every storefront page
  shares, which no page can change — a route rendering one `<main>` measures 301.4 KB, and
  stripping the header, footer and `ThemeProvider` out of the shared layout made `/terms` *bigger*.
  So 200 KB sat 100 KB below an empty page of this stack and nothing on the event page could have
  reached it. Two budgets now: a 300 KB shared baseline and 25 KB for the page's own weight.
- **Which live tables move into the query cache** is closed too (decision 339): the event's Orders
  list and nothing else, and it keeps its first paint. Server-side hydration was not introduced —
  `prefetchQuery` would have keyed the rows where the browser never looks, because the generated
  key carries `baseUrl` and the server's `API_URL` is an internal address. `initialData` on the
  client's own query needed neither.
- **The event page's LCP is 4.72s against a 2.0s budget**, and the element is the cover image.
  **This is the one still open**, and it is now the only form the weight question takes: on a
  1.6Mbps phone the image is behind ~300 KB of framework that no page owns. Closing it means
  changing decision 003 (the App Router) or 041 (React Aria everywhere), or serving the cover
  image so it does not queue behind script. The last of those is the only one that is not a
  product decision, and nobody has measured it yet.
- **How planned endpoints and modules are marked** was answered here rather than asked: a
  `(planned)` marker naming the phase of doc 12 that builds it, in docs 05 and 08.
- **The app icon stays marigold, though the interface is red** (decision 358). The owner was asked
  directly and chose to keep it. The split decision 349 set up holds: marigold is the identity and
  red is the action colour, and an icon is identity, not an action.
