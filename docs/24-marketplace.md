# 24. Functions and the Marketplace

Mela's main product from 24 November 2026 (decision 1087): a free planner a Nepali family runs its
function on, and a marketplace where the vendors who serve functions get requests, send offers, run
their bookings and earn reviews. Palace software (doc 22) and ticketing keep running beside it. This
doc covers the strategy and the product design, and says what changes in the code and what is new.
Doc 12's Phase K has the build checklist, `STATUS.md` the build state, and ADR 0013 the one deep
change. Decisions 1087 to 1101. The research behind it is in `private/docs/02-market-research.md`
(functions and vendors, 24 November 2026) and the plan the owner reviewed
(`claude.ai/artifact/Af1kQpYCoMnwphF82wtpby`, private).

**Only the vendor waitlist is built** (K0, decision 1104): the storefront's `/vendors` page and the
console's list, below. Each other section becomes true as its Phase K slice lands, and doc 06 gets
the model then, as it did for doc 22.

## The vendor waitlist (K0, built)

Vendors join a list from `/vendors` (`/ne/vendors` is the address shared at visits and in vendors'
groups; `?from=visit` marks one signed up beside the owner). The page promises only what decision
1088 holds to: no commission, no charge per lead, families paying vendors directly, and the rest
"coming", with no date. The form asks for the services (doc 24's categories, as `VENDOR_CATEGORIES`
in `@mela/contracts`, which K2 builds on), where they are based (a Valley district or a town
elsewhere), a name, a mobile Mela can call and later text, and a link to their work. One row a
number: sending again updates it. Staff read the list at `/platform/vendors`, newest first, with
each service's count everywhere and in the Valley, which is the density MK waits on (decision 1090).
A vendor's own export and erasure reach their row (doc 09).

## Starting a function (K1.1, built)

A family proves its mobile with a code (`/v1/occasions/codes` for a number no booking knows, the
family page's own code otherwise) and starts a function: the kind, a title, the day (with the
kind's saait days to pick from, or none yet), where (at home by local level and ward, at a venue,
or not decided), a guest estimate and a budget. The kind's ceremonies come with it, dated from the
day and moved with it, and the family adds, changes or removes its own. The number that started
it is the host, a member row holding every permission; K1.2 adds co-hosts. Nepal's 753 local
levels and their wards are reference data (`places`), and a function reaches its members only, on
its own scope (ADR 0013, decision 1107). The seed's Pokharel family (`9841000004`) has a home
bratabandha in Budhanilkantha, a wedding with no day yet, and a cancelled puja. On the
storefront's `/me` since decision 1128 (the dashboard's Mine before, 1125; `/functions` and `/f`
are doors into it), `/me/functions` lists an account's functions, `/me/functions/new` starts one
(the day from the kind's saait days, the municipality searched by name, the budget in lakh), and
`/me/functions/<id>` is its console, its ceremonies each edited in a sheet. The host adds up to ten
co-hosts by name and mobile, each with the permissions the host chooses, and sends them the
function's link; a co-host proves their own number and sees only what they were given (K1.2,
decision 1109). The plan is the kind's checklist timed from the day, and the family's own
tasks, each given to someone who ticks it off (K1.5, decision 1110). Every vendor of the function is in one
list with what was agreed and each payment recorded, against a budget by service (K1.6,
decision 1111). A palace booking held for a family is the family's function too, with the
booking's own id, its host the booking's number and its delegates as co-hosts (K1.3, decision
1112).

## The idea

**A Nepali function is a small project run by a family**: a dozen vendors, a few hundred guests,
lakhs of rupees in advances, held together by phone calls, Viber groups and a cousin's
recommendation. Mela becomes the place where that project lives, and where the vendors who serve it
run their business.

Three things make it a business rather than a directory:

1. **The planner is useful alone.** A family plans its function, guests and sagun on Mela with no
   vendor on Mela at all, and every vendor it adds by hand is invited to claim its page (decision
   1093). Supply grows out of demand.
2. **Vendors pay a subscription; families never pay** (decision 1088). Mela holds no money, takes
   no commission and sells no leads, so a deal closed by phone costs Mela nothing and no vendor
   pays for a lead that goes nowhere.
3. **Palaces and guests bring the families.** Every palace on Mela invites the families it books
   (doc 22), and every function shows Mela to hundreds of guests, each a future host.

## What is true about functions and vendors

From the research of 24 November 2026; `private/docs/02-market-research.md` has every source.
Public sources on Nepali functions are thin and often old, which is why K0 exists.

| Fact | What it means for the product |
|---|---|
| Demand piles onto saait dates: weddings need Jupiter and Venus rising, Mangsir and Baishakh are the peaks, one year's Mangsir had one date, and one studio counts 60 to 70 Kathmandu weddings on a single saait day | "Free on your saait" is the first filter, and a vendor's calendar is its stock |
| Gold, the hall and food take most of a wedding's money; middle-class families buy 5 or 6 tola at about Rs 2.2 lakh a tola (August 2025) | The slices a marketplace reaches (photo, makeup, decor, music, pandit) are worth lakhs per wedding, not crores. Palaces carry the food |
| Photographers say clients "don't understand the criteria of pricing", newcomers undercut, and "all day" means different things; good teams charge about Rs 25,000 to 50,000 a day | Structured briefs and packages with a price from, so offers come back comparable |
| Clients vanish after the job and cheques bounce | A payment schedule and receipts help the vendor as much as the family |
| Business runs on references; planners have charged Rs 60,000 only to connect a family with vendors | Beat "ask my cousin" with verified reviews and comparable prices, and let the family's own relatives' bookings count |
| No Nepali function marketplace was found. WedMeGood lists Kathmandu vendors in Indian rupees; Sajilo Sewa is a home-services app; Hamro Patro owns the saait lookup | The gap is real, and the nearest rivals are foreign or generic |
| 14.8 million Facebook users, 11 million on Messenger, Viber and TikTok; 75.6 million QR payments in one month | Share to Viber and WhatsApp, link-first pages, and payment by any bank app's QR into the vendor's own account |
| Court marriages nearly doubled in a year in Bhaktapur as cultural weddings grew costly | Price-sensitive families: transparent totals matter more than luxury |
| Pay-per-lead marketplaces draw the most vendor anger and regulators' orders (HomeAdvisor's $7.2 million FTC order; The Knot's "fake leads" allegations) | No per-lead charge (decision 1088) |
| Bark sends a request to "up to 5" pros; Zola lets vendors decline free | A cap on offers, and declining that costs nothing (decision 1089) |
| In price-sensitive markets few vendors pay: 1.24% of Justdial's listings are paid; IndiaMART's cheapest tier churns most | Plan revenue on a small paying share; palaces and ticketing earn first |
| Holding a deposit and releasing it later plausibly needs a Nepal Rastra Bank PSP licence (Rs 50 million capital, foreign ownership capped at 15%); Khalti's escrow is person to person, up to Rs 25,000 | Mela never holds a family's money (decision 1088) |
| The E-commerce Act 2081 probably covers a quote platform even when payment happens elsewhere | Register, sign an agreement with every vendor, collect PAN or VAT details, show final prices and terms, decide grievances in 15 days, favour no seller, label anything paid |
| Reviews carry libel risk (Electronic Transactions Act s.47, Penal Code s.306 and 307), with truth and good-faith opinion as defences and no safe harbour | Reviews only from real bookings, factual prompts, a reply, and a hold while a dispute is decided |
| The Caste-based Discrimination Act 2068 punishes discrimination in services, and aiding it | No caste or community filters, anywhere |
| The Finance Act 2083 puts a 1% advance tax on platform payouts to sellers | Never paying vendors keeps Mela out of it |

## Who it serves

| Who | Pays? | What they want |
|---|---|---|
| **The host family**: the parents, the couple, whoever runs the Viber group | No | To know what it will all cost, choose vendors they can trust, keep every advance and receipt, and not be the only one who knows the plan |
| **Co-hosts**, at home and abroad | No | To see the options, approve, pay their share, run the guests or the sagun table, watch from Sydney |
| **Guests** | No | Every invitation in one place, the pass at the gate, and a record of what they gave |
| **Vendors**: solo makeup artists to studios of 16, pandits, baja groups, caterers, tent houses | A subscription, from K5 | Requests that fit, offers sent in a minute, a calendar that never double-books a crew, clients who pay on time, and a page with real reviews |
| **Palaces** | Doc 22's plan | Venue requests as enquiries in the booking book, and families who arrive already planning |
| **Organisers and promoters** | Ticketing's fee | A hall, a sound crew and an opening act, then the tickets sold |
| **Corporate and college hosts** | No | The same planner for an AGM, an office party or a farewell, with the team as co-hosts |

## Problems and the features that solve them

| Problem | Evidence | Feature | Phase |
|---|---|---|---|
| The plan lives in one person's head and a Viber group | Documented habit | The family's function with its ceremonies, a plan of tasks assigned to family members, and co-hosts with permissions | K1 |
| Nobody knows the total until it's spent | Documented (debt, cost-driven court marriages) | A budget by category: planned, offered, booked, paid | K1 |
| Advances to a dozen vendors, half without receipts | To confirm | Every vendor's payments and receipts in one place, by hand for vendors not on Mela | K1, K3 |
| Families can't compare vendors without calling five of them | Documented | A directory with packages, prices from, portfolios and "free on your date" | K2 |
| Prices opaque, hours undefined, offers not comparable | Documented by vendors | Briefs shaped by category, all-in offers, a side-by-side comparison | K3 |
| Vendors idle off-season and buried on saait days | Documented | Leads that fit the vendor's free crews, all function kinds, events | K2, K3, K7 |
| Unpaid vendors, bounced cheques | Documented | A schedule both sides agreed, receipts, reminders | K3 |
| Fake or bought reviews, or none at all | Documented abroad; to confirm here | Reviews only from bookings, a vendor's reply, disputes on a 15-day clock | K4 |
| Twenty calls on the day to find who's where | To confirm | One run sheet; each vendor sees its own part | K3 |
| Late albums and films | Plausible; to confirm | Delivery dates tracked and nudged; the review waits for delivery | K3, K4 |

## Moments that sell it

1. **"Three offers by tonight."** A family posts a photographer request after dinner and wakes to
   three offers with all-in totals, side by side.
2. **"Free on Mangsir 25."** Vendors filtered by the saait the family chose, before anyone calls.
3. **"Every rupee in one place."** Rs 18 lakh planned, Rs 11.2 lakh booked, Rs 4.5 lakh paid,
   with a receipt for each, across nine vendors.
4. **"The son in Sydney approved it."** A co-host abroad marks his pick on the comparison.
5. **"The run sheet."** Each vendor gets its time, place and contact for its part of the day.
6. **For a vendor: "My calendar filled itself."** Leads only for dates its crews are free.
7. **For a guest: "All my invitations, and what I gave last time."**

## The rules the design follows

1. **The family owns its function** (decision 1100, ADR 0013). Vendors and venues see only what the
   family shares: a request's brief while they're asked, then their own part of the day once booked.
2. **Useful alone.** Every tool works with nobody else on Mela.
3. **A few good offers beat many.** Structured briefs, all-in totals, six offers at most (1089).
4. **Money stays between family and vendor** (1088). Mela records it and issues receipts. It never
   holds, splits or forwards it.
5. **Reviews come only from real bookings**, and Mela never writes, seeds, edits or rewards one.
6. **Rank is earned, never bought.** Anything paid for is labelled, and never enters a request's
   matching (the E-commerce Act's rule against favouring a seller).
7. **No caste or community filters.** A pandit's tradition is written in the service description,
   never a search field.
8. **Vendors are small businesses.** No per-lead charges, no lock-in, cancel any month.
9. **Nepali first, phone first, shareable to Viber**, with BS dates, lakh and crore, and search in
   Devanagari and romanised Nepali.
10. **Guests are never marketed to** (doc 22's rule 7). A guest hears from Mela only after signing
    in themselves.

## What we won't build

| Not building | Why |
|---|---|
| Escrow, deposits held by Mela, payouts to vendors | A PSP licence, and the 1% payout tax (decision 1088) |
| Commission on bookings, or credits per lead | Vendors' anger elsewhere, regulators' orders, and leakage that a subscription doesn't care about |
| Caste, community or religion filters | The Caste-based Discrimination Act 2068 |
| A social feed | The planner, the directory and the guest's invitations are the reasons to return |
| An invitation card designer | Doc 22's reason: the invitation is a link that knows the headcount |
| A chat home screen | AI helps inside flows, after the core works (decision 1096) |
| Hosted video | A YouTube or Facebook link, as the page from abroad does |
| Paid placement inside matching | Rule 6. A labelled "Featured" slot on category pages may come later |

## The family's function

An **occasion** in code (`Occasion`), a **function** on English screens and **कार्यक्रम** in
Nepali (decision 1100): `Function` collides with JavaScript's own, and "celebration" doesn't fit a
shraddha.

- **Starting one** takes a minute: the kind (wedding, engagement, bratabandha, pasni, birthday,
  puja, kaj-kriya or shraddha, corporate, college, other); a date, picked from the saait list or
  any day; where (at home, by local level and ward; at a venue; not decided); an optional guest
  estimate and total budget.
- **Ceremonies.** The kind suggests its ceremonies (a wedding's tilak, mehendi, janti, the wedding
  and the reception), each with its own day, time and place, all editable. Requests, the run sheet
  and guests' invitations can name ceremonies.
- **Members.** The host is the mobile that started it, or the booking's mobile when a palace made
  it. Co-hosts are doc 22's delegates, generalised: up to ten, each proving their own number, with
  permissions `PLAN`, `VENDORS`, `MONEY`, `GUESTS`, `GATE` (count arrivals without the guest
  list), `GIFT_TABLE` and `GIFTS`. The host is a member too, holding every permission (decision
  1105). Only the host adds and removes them. A corporate or college function's host may be an organisation, whose members
  with a role are its co-hosts.
- **The plan.** A checklist from the kind's template, each task timed from the day ("book the
  photographer three to six months before") and assigned to a member, with reminders.
- **The budget.** Lines by category: planned, offered, booked, paid. Totals in lakh and crore.
- **Vendors.** Every vendor of the function in one list, booked on Mela or added by hand. A
  hand-added vendor is a name, a mobile, a category, the agreed amount and payments recorded by the
  family. With the host's consent, Mela texts the vendor once, in the family's name, inviting it to
  claim its page with this booking waiting to be confirmed (decision 1093).
- **Guests, passes, arrivals, the sagun ledger and the page from abroad** are doc 22's P2, moved
  onto the occasion unchanged in what they do. A function at home runs its gate from a co-host's
  phone (`function-gate` in Mela).
- **The run sheet.** Every ceremony's time and place, which vendor is due where, the contact and a
  map pin. Each vendor sees its own rows.
- **After.** Delivery dates tracked ("album due in 45 days"), a review once the work is delivered,
  and the sagun book carried to the family's next function, as now.

## Vendors

A vendor is an organisation that offers services (decision 1095): `Organization.offers` gains
`SERVICES` beside tickets and a venue, and the menus follow, as decision 670 set up. A solo makeup
artist is an organisation of one; an assistant is a member. A palace that also decorates offers
both.

### Categories and briefs

Reference data, like saait dates. Each category's brief is a shared schema in `@mela/contracts`,
validated by the API and drawn by every app, so offers come back comparable.

| Category | What the brief asks |
|---|---|
| Photo and video | Ceremonies and hours, photographers and videographers, drone, edited photos, album pages, film lengths, delivery by |
| Makeup and mehendi | The bride, how many others, a trial, at home or at the salon, mehendi for how many hands |
| Dress and tailor | Make, alter or rent; lehenga, sari, daura-suruwal; fittings; ready by |
| Decor and tent | Mandap, stage, gate, flowers real or artificial; at home: tent size, chairs, lights, generator |
| Catering | Plates, vegetarian or not, live counters, sweets, staff and utensils, at home or at a venue |
| Baja and music | Panche baja (members, hours, the janti walk), band, DJ, sound, emcee |
| Pandit | The ritual, the day and time, language, who brings the samagri, and the family's own notes |
| Venue | Guests, shift, hall or garden, the per-plate package wanted. It becomes an enquiry in the palace's booking book (doc 22) |

### The vendor's page

The categories it serves, the local levels it covers, languages, packages (a name, what's
included, a unit such as per day, per event, per plate or per person, and a price from, in minor
units), a portfolio, its verification level and its reviews. It has its own link for an Instagram
bio or a Viber status, and appears in the directory by category and place.

### Crews and the calendar

A vendor's capacity is its **crews**: one for a solo artist, three for a studio that can cover
three weddings at once. A booked job blocks a crew for its hours, and `CrewBlock` carries
`EXCLUDE USING gist (crew =, during &&)`, so the database refuses a second booking as `HallBlock`
does for halls (ADR 0002). A vendor blocks days by hand too. "Free on Mangsir 25" means a crew has
no block then.

### Verification

| Level | What it takes | What it allows |
|---|---|---|
| Phone proved | A code to the mobile | A profile in draft |
| Listed | The seller agreement accepted, a complete profile | Appearing in the directory and receiving leads |
| ID checked | Citizenship or National ID seen by Mela's staff, the number not kept | The badge |
| Registered business | PAN or VAT number shown | The badge, and whatever the lawyer says the E-commerce Act needs |
| Booked and rated | Bookings and reviews on Mela | The rest of the trust a page shows |

### Mela Business's vendor mode

Five tabs for an organisation that offers services: **Today** (new leads, offers waiting, jobs
this week, money due, deliveries due), **Leads**, **Calendar**, **Jobs** and **Me** (the page,
the plan, reviews, the team). Palace and organiser tabs stay; an organisation that offers several
things sees them together.

## Requests and offers

- **Two ways in** (decision 1089). A family **posts** a request to matching vendors, or **asks** up
  to five vendors it chose. Each request is one category, names its ceremonies, and carries the
  brief and a budget range.
- **Consent.** Posting asks the host's consent to share the brief with matching vendors, saying
  what is shared, with whom and for how long (Privacy Act 2075 s.12).
- **Matching** runs in the worker from the outbox. A vendor matches when it serves the category and
  the place, has a free crew for the ceremonies, has answered a lead in the last 30 days, and is
  within its plan's offers. The first wave invites eight; a second wave goes out only if fewer than
  three offers arrive within 12 hours. The request closes at six offers, and at the family's word.
- **Ranking** within a wave: fit first, then quality (verified ratings with a prior, so one
  five-star review can't top the list, and response rate), with new vendors rotated in so they get
  a fair start. A paid plan never changes rank.
- **Privacy.** The family's number stays hidden until it accepts an offer or chooses to share it.
  Conversation stays in Mela's chat, which both sides can report.
- **Offers.** A vendor starts from a package, adjusts the lines, sets the deposit, its due dates
  and the cancellation terms, and sends one all-in total. A revision keeps its history. One live
  offer per vendor per request, and the offer cap, are held by the database.
- **Declining** costs the vendor nothing and asks why (date taken, too far, budget), which teaches
  matching.
- **The comparison.** Offers side by side: the total, what each includes, team, delivery, deposit,
  cancellation terms, rating and response time. Co-hosts mark their pick; the host accepts.
- **Accepting** makes a vendor booking and blocks the crew in one transaction; the database refuses
  a clash, and the offer can't be accepted. The other vendors are told politely, automatically.

## Vendor bookings, payments and receipts

A **vendor booking** holds the accepted offer frozen, its schedule, the run-sheet rows and the
delivery dates. Its states: confirmed, done (the day has passed), delivered, closed, or cancelled.
Payments and receipts are doc 22's (decisions 663 and 664), generalised from a palace booking to
any booking a payment is due on, as decision 720 generalised document series: either side records
a payment and the other confirms it, a receipt is numbered in the vendor's own series per Nepali
fiscal year, and a receipt is never issued on a screenshot. A palace booking stays a palace
booking, linked to the family's occasion.

## Reviews and disputes

- **Who.** The host or a co-host with `VENDORS`, on a vendor booking made on Mela, once the day has
  passed. A vendor's past job that the client confirmed with a code is a review too, labelled
  "client-confirmed", never "booked on Mela".
- **What.** Overall, and punctuality, quality, value and communication; a few lines; photos. The
  prompts ask what happened, which keeps reviews factual.
- **When.** After delivery, open for 60 days.
- **Reply.** One public reply from the vendor.
- **Disputes.** A vendor disputes a factual claim; the review is held while both sides give
  evidence, and Mela decides within 15 days, the E-commerce Act's grievance clock. The decision and
  who made it are kept.
- **Never.** Mela writes, seeds, edits or rewards no review, and a vendor reviews nobody about
  itself (Act s.14 and s.16). A review references a vendor booking or a confirmed past job by a
  database constraint, not a convention.

## Guests

Every guest goes to many more functions than they host, so the guest's side keeps Mela on the
phone between functions:

- **Invitations in one place**: every function a proven number is invited to, with the BS date,
  the ceremonies they're invited to, the place, the RSVP and the household's pass.
- **What I gave**: the given-gifts book (`GivenGift`), offered to every guest for their own record,
  sealed as the family's ledger is.
- **"Planning your own?"** One tap from an invitation starts a function.

## Events, organisers and palaces

- **Organisers** post requests for an event (a hall, an artist, sound and light, a stage, security,
  an emcee) with their organisation as host and the event linked, then sell it on Mela (K7).
- **Artists'** pages in discovery become claimable vendor pages in music; dates at home and abroad
  stay listed.
- **Palaces** receive venue requests as enquiries in the booking book, and the palace's quote
  appears in the family's comparison. A booking made at the desk links to the family's occasion,
  or makes one the family claims by proving the number. Public nights are doc 22's P3, folded into
  K7.
- **Ticketing** continues for Nepal and Nepali events abroad (decision 1094).

## Money and price

| Money | How |
|---|---|
| Family to vendor | Cash, any bank app's QR, wallet or transfer, into the vendor's own account. From K5, a payment link opens the vendor's own Fonepay or Khalti merchant and the receipt issues itself (doc 22's P4 seam) |
| Mela records | The schedule, each payment, the receipt, what's due |
| Vendor to Mela | Only Mela's own subscription, invoiced by Mela with VAT once over the threshold |
| Never | Escrow, commission, payouts to vendors, per-lead credits |

**Prices to test in K0** (decision 1088 sets the model; the owner sets the numbers):

| Plan | Price | Includes |
|---|---|---|
| Families and guests | Free | Everything, always |
| Vendor Starter | Free | The page, three packages, 12 portfolio photos, five offers a month, calendar, jobs, receipts, reviews |
| Vendor Pro | Rs 500, 1,000 or 1,500 a month, a season pass for any three months, and a founding year paid up front for the first 100 | Unlimited offers, 100 photos, team members, insights, payment links into the vendor's own account |
| Palaces | Doc 22's plan | Plus the venue's page and venue requests |
| Organisers | Ticketing's fee | As now |

As estimates: 3,000 listed Valley vendors with 8% on Pro at Rs 1,000 is Rs 2.4 lakh a month; 8,000
across five cities with 10% at Rs 1,200 is Rs 9.6 lakh. Justdial's 1.24% paid share is the warning
that this grows slowly.

## Change the code or add to it

**Add modules beside the old, generalise a few seams in place, and change who owns a function**
(ADR 0013). Ticketing's checkout, holds, pools, pricing, refunds, ledger and payouts are not touched.

### Reuse as it is

Organisations, members, roles and grants; the audit log and the outbox; phone proof and buyer
accounts (ADR 0012); saait dates; `SmsSender`, `EmailSender` and Expo push; media on R2; discovery's
sitemaps and structured data; complaints and the issues inbox for the grievance desk; the console's
queues; Bikram Sambat, lakh and crore; the door's signed QR codes, offline vault and manifests.

### Generalise, each as its own test-first slice

| Seam | Today | Change | When |
|---|---|---|---|
| Who owns the family's data | A venue's `Booking` (decision 921) | The family's `Occasion`, scoped to its members (ADR 0013); `BookingDelegate` becomes `OccasionMember` | K1 |
| What an organisation offers | Tickets, a venue, or both | Plus services | K2 |
| Payments and receipts | A palace booking's | Any booking a payment is due on | K3 |
| Discovery's venues and artists | Pages that list events | Linked to claimable vendor pages | K2, K7 |
| Complaints | Buyers' complaints to Mela | Plus the marketplace's grievances, with the 15-day clock | K3 |

### New

| Module | Owns | Phase |
|---|---|---|
| `occasions` | Occasions, ceremonies, members and permissions, the plan, the budget, hand-added vendors; absorbs `hosts` | K1 |
| `places` | Nepal's provinces, districts, 753 local levels and their wards, as reference data | K1 |
| `vendors` | Vendor pages, categories, areas, packages, portfolios, crews and their blocks, verification, stats | K2 |
| `requests` | Requests, their recipients, offers and revisions, matching | K3 |
| `engagements` | Vendor bookings, their schedules and delivery dates | K3 |
| `conversations` | Chat between a family and a vendor | K3 |
| `reviews` | Reviews, replies and disputes | K4 |
| `subscriptions` | Mela's plans, quotas and its own invoices to vendors | K5 |

### Don't touch

Ticket checkout, holds and pools, `packages/pricing`'s ticket fees, refunds, the ledger and
payouts. A vendor's money is never a `LedgerEntry`, for doc 22's reason: the ledger records money
Mela holds, and Mela holds none of a vendor's.

## The model, as planned

Doc 06 gets each table as its slice lands.

```
Occasion        kind, title, status PLANNING → DONE, or CANCELLED; place (local level, ward) or
                none; guest estimate; budget; host's phone; the organisation hosting, for a
                corporate or college function
Ceremony        occasion, kind, name, local date and time range, place
OccasionMember  occasion, name, phone, permissions, added, removed (from BookingDelegate)
PlanTask        occasion, title, due relative to the day, assigned member, done at
BudgetLine      occasion, category, planned amount (minor units, NPR)
OccasionVendor  occasion, category, name, phone, agreed amount; the vendor booking or the claimed
                organisation once there is one
Household, FunctionEvent, Gift, AbroadPage, Blessing
                re-keyed from (booking, organisation) to the occasion (ADR 0013)
Province, District, LocalLevel, Ward
                reference data
VendorProfile   organisation, slug, about in Nepali and English, languages, price from
ServiceCategory the tree of categories, with each brief's schema name
VendorArea      organisation × local level or district
ServicePackage  organisation, category, name, includes, unit, price (minor units, currency)
PortfolioItem   organisation, media, category, caption, the occasion credited with consent
Crew            organisation, name
CrewBlock       crew, tstzrange, the vendor booking or a manual block; EXCLUDE USING gist while
                active
VendorVerification
                organisation, level, checked by, when
ServiceRequest  occasion, category, ceremonies, brief (jsonb checked by its schema), budget range,
                mode POSTED or ASKED, offer cap, status OPEN → BOOKED, CLOSED or EXPIRED
RequestRecipient request, organisation, how it was reached, wave, seen at, declined with a reason
Offer           request, organisation, lines, all-in total, deposit and due dates, terms, valid
                until, status SENT → ACCEPTED, DECLINED, WITHDRAWN or EXPIRED; one live a vendor
OfferRevision   offer, what changed, when
VendorBooking   occasion, organisation, the offer frozen, status CONFIRMED → DONE → DELIVERED →
                CLOSED, or CANCELLED; crew blocks; delivery dates
Conversation    occasion × organisation, the request or booking it is about
ChatMessage     conversation, author, body, attachments, sent, read, reported
Review          vendor booking or confirmed past job, author, ratings, text, media, status, published
ReviewReply, ReviewDispute
Plan, Subscription, quota counters
```

## Phases

Doc 12's Phase K has the checklists and exit tests. In short:

| Phase | Name | Exit test, in short |
|---|---|---|
| K0 | Field test | 12 of 20 vendors would list, 5 would prepay a founding year; 7 of 10 families would have posted a request; the lawyer answers the PAN and E-commerce questions |
| K1 | The family's own function | A home bratabandha with no venue: four hand-added vendors with payments, 50 households, arrivals counted, the sagun book closed; every palace booking still works |
| K2 | Vendors on Mela | 100 Valley vendors live, 20 or more in each group, 30 from families' invitations |
| K3 | Requests and offers | 80% of posted requests in launch categories get three offers within 24 hours; 30 vendor bookings |
| K4 | Reviews and disputes | 40% of completed bookings reviewed; every dispute decided within 15 days |
| | **Open in the Valley (MK)** | K1 to K4 passed, and 25 verified vendors in each launch category |
| K5 | Vendor Pro and Mela's billing | 50 paying vendors; a deposit paid through a link into a vendor's own account |
| K6 | Guests and everyday use | 30% of guests who open an invitation sign in |
| K7 | The events marketplace | A promoter books a hall and a sound crew on Mela and sells the night on Mela |
| K8 | AI helpers and new cities | 70% of briefs drafted from one Nepali sentence need one edit at most; a second city passes K3's test |

## What the field test has to find out

**Vendors** (about 20, across the four groups)

1. Where did your last ten clients come from?
2. How do you price, and what do clients misunderstand?
3. What advance do you take, how, and what happens when a client cancels or doesn't pay?
4. How many bookings in a saait month, and in a quiet one? What do you do off-season?
5. Have you paid for boosts, ads or directories? How much a month, and was it worth it?
6. Would you answer a family's request with an offer from your phone within a few hours?
7. Do you have a PAN, a bank QR, a registered business?
8. Would you pay Rs 500, 1,000 or 1,500 a month for unlimited offers, a calendar and receipts?
   Would you prepay a founding year?

**Families** (about 10, married or hosting in the last year)

1. How did you find each vendor for your last function?
2. What went wrong with any vendor: price surprises, a no-show, a late album?
3. Who decided what, and who paid? Was anyone abroad involved?
4. How did you keep track of advances and receipts? Was anything lost?
5. Would you post a request and compare three offers? What would stop you?
6. Would your relatives use a shared plan on their phones?

**The lawyer**

1. Is a quote platform with payment elsewhere an intermediary under the E-commerce Act, and does the
   Directive's "mandatory payment gateway" apply to it?
2. Can a vendor with no PAN or registration be listed under s.16?
3. What protects a platform from liability for a review, and what takedown process should it run?
4. May Mela create payment requests into each vendor's own merchant account without a licence?
5. The consent wording for sharing a family's brief with vendors, and for guests' numbers.
6. Does the 1% advance tax ever reach a platform that pays no vendor?
7. Any guthi or temple rule on listing pandits, and is a tradition field in a profile safe?

**The accountant**: VAT on Mela's subscription once over the threshold, and whether Mela's own
invoices to vendors need IRD-enlisted software (doc 22's question 3).

## Metrics

**North star:** functions with at least one vendor booked through Mela each month.

| Area | Measure | Target |
|---|---|---|
| Liquidity | Posted requests with three or more offers within 24 hours | 80% in launch categories |
| Liquidity | Median time to first offer, in season | Under 4 hours |
| Liquidity | Requests that end in a booking | 30 to 40% |
| Supply | Vendors who answered a lead in the last 30 days, by category and place | 25 per launch category |
| Supply | Hand-added vendors who claim their page | 30% |
| Trust | Completed bookings reviewed | 40% |
| Trust | Grievances decided within 15 days | All |
| Growth | Guests who sign in from an invitation | 30% |
| Revenue | Paying vendors, monthly revenue, churn by season | 50 at K5's exit |
| Guarantees | Crews or halls booked twice; offers over a cap | None, held by the database |

Product events go through the outbox into a table the console charts; a hosted analytics tool only
if that falls short.
