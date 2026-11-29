# 22. Party Palaces and Banquet Halls

Mela's second product line: software that runs a party palace's or banquet hall's bookings, and
gives the families who book it a guest list, a door and a sagun ledger. It sits on the same
platform as ticketing, which keeps running. This doc covers the strategy and the product design,
and answers whether to change existing code or add new code. The research behind it is the
owner's (`private/research/`, git-ignored). Doc 12's Phase P has the
build checklist and `STATUS.md` the build state. Decisions 660 to 669; P2's from 920.

## The idea

**A palace sells a hall, on a saait date, for a shift. That is Mela's engine with different
nouns.** Mela already sells dated capacity, takes money by wallet, issues receipts, scans QR codes
offline and speaks Nepali in Bikram Sambat. A palace needs the same engine for a different sale:
one hall, booked months ahead, paid in parts, for a family whose guests then arrive at the door.

Three things make it a business rather than a feature:

1. **The palace pays a flat monthly fee**, so there's no per-ticket fee for a rival to cut. The
   venue is the merchant, so Mela never holds a family's money (decision 663).
2. **The family pack is free** and carries Mela's name to every guest. A 300-guest wedding puts
   Mela in front of 300 people who will book their own functions (decision 666).
3. **Ticketing fills the palace's quiet dates.** Teej programmes, New Year, dohori nights and
   promoters' gigs sell on Mela from the same calendar (decision 667).

## What is true about palaces

From the research report, which has every source.

| Fact | What it means for the product |
|---|---|
| About 7,000 venues (federation claim, 2021); Kantipur counted more than 500 operating in the Valley in 2022; no current count | The field test counts the Valley's venues first |
| BS 2083 has **41 marriage saait dates**; BS 2082 had 39 and Mangsir 2081 had one. Mangsir 2083's run from 25 November to 12 December 2026 | Saait dates are the scarce stock. The calendar shows them, sells them first and keeps a waitlist on them |
| Palaces trade 100 to 150 days a year; three or four months pay for the year | Off-season money matters, which is where ticketing comes in |
| Valley menus are per plate with the hall included, over a 250-300 guest minimum: Lord Rs 1,950 and 2,450, Taaj Rs 2,375 to 2,875, Kusal Rs 1,600 to 2,000. Peak dates cost 20-40% more | A quote is plates × package + add-ons, with a guaranteed minimum and peak-date pricing |
| Hosts can't give firm headcounts; an estimated 30-40% of feast food is wasted | A live headcount from RSVPs and gate scans is a real fix, for the palace and the family |
| 3-20 permanent staff, plus 20-50 casual workers per function | Cashier accountability and a function sheet for the kitchen and floor |
| A palace costs Rs 2-12 crore to build, more than 70% of it bank loans, and about 95% stand on rented land | Owners watch cash weekly. The home screen is the forward book: advances held, balances due, saait dates still unsold, which is also what a bank asks to see |
| Taxes are quoted "extra"; courts ruled that hotels and restaurants can't add VAT or service charge on top. The E-commerce Act wants tax-inclusive prices | Quotes show one all-in price with VAT inside (decision 664) |
| partySewa runs booking widgets on some Valley palaces' sites ("book now, confirm later"); Webbook sells restaurant POS at Rs 1,000-2,000 a month; India's Banqetly charges about Rs 1,900 a hall a month. No Nepal-built palace product publishes a price | The gap is real but the price anchor is low. Mela's price has to be earned (decision 668) |
| Teej programmes are the off-season filler, typically 20-35 a palace (Ratopati, September 2026); groups of 40-100 women (unverified) | Group bookings where each member pays her share, through ticketing |
| Hotels already sell ticketed Holi and New Year nights on Khalti; palaces rarely list public events | A palace's own public nights are new money for it, and new events for Mela |
| 59.3 million QR payments a month (2026); wallet merchant payments capped at Rs 2 lakh a payment and Rs 10 lakh a month | Big weddings pay in several parts, by several people, in several ways. Record them all |
| The back office (deposit %, how bookings are written down, who keeps the sagun book) is undocumented anywhere. No palace website examined states a deposit, a balance date or cancellation terms | The December field test has to find out before Phase P2 is designed in detail |
| Payment-success screenshots doctored to look like a QR payment are the commonest wallet scam (2026) | A payment is receipted only once the cashier has seen it arrive in the palace's account |

## Who it serves

| Who | Pays? | What they want |
|---|---|---|
| **The palace**: owner, manager, cashier, kitchen | Yes, monthly | See every advance held and what's due. Know who took each rupee. Answer "is Mangsir 25 free?" in seconds and never promise a saait date twice. Fewer phone calls. A function sheet the kitchen can follow |
| **The family**: the host and whoever they trust | No | One honest price. Proof of every payment. A guest list that becomes a headcount, then a plate count. A sagun ledger nobody can lose. Relatives abroad included |
| **The guests**, at home and abroad | No | An invitation that says where and when, a pass at the gate, a way to send a blessing from Doha or Tokyo |

## Problems and the features that solve them

**Lead with money and certainty, not double bookings.** The published record documents pains about
cash and guesswork: fixed costs against a few trading months, saait swings, headcounts nobody can
fix, and prices quoted "taxes extra". Double bookings, lost diaries, cashier shortfalls, lost
advances, plate-count fights and lost sagun envelopes appear in no Nepali source, only in vendors'
marketing. They are plausible (one hotel ran four or five functions on a single saait date), but
they are what the visits must confirm, and the pitch shouldn't promise to end a problem no owner
has said they have.

| Problem | Evidence | Feature | Phase |
|---|---|---|---|
| Rent and loans against 100-150 trading days, and a saait year that can swing from one Mangsir date to eight | Documented | The forward book: advances held, balances due and saait dates unsold. Saait dates marked, with their own minimums and prices | P1 |
| "How much will it be?" takes calls, and the price comes "taxes extra" | Documented | A quote from the price card with one all-in total, VAT inside, sent as a Nepali link the manager can paste into Viber, accepted by the family on their phone, or recorded by staff when they agree in person (decision 736) | P1 |
| A family's interest goes cold after "book now, confirm later" | Partly (partySewa's forms hold with no expiry) | Enquiries logged in a few taps from a call or chat; a tentative hold that lapses on its own; visit and tasting appointments; a waitlist told when a slot frees | P1 |
| Nobody knows what's due before the function | Documented as cash strain | A payment schedule, several payers, SMS reminders and "money due this week" | P1 |
| Every amount needs a receipt, and wallet scams use fake screenshots | Law (Consumer Protection Act) and documented scam | A numbered receipt for every amount, issued only once the cashier sees the money arrive, with takings by cashier | P1 |
| Floods, unrest or a family's change of plan move the date | Documented (Teej 2026 cancellations) | Date moves, guarantee cuts and part-refunds as everyday actions | P1 |
| The kitchen hears the menu from someone who heard it from the manager | To confirm | A function sheet: menu, plates, timings, set-up and notes, printed or on a phone | P1 |
| Two families promised the same saait date, or a diary entry lost | To confirm | A calendar where the database refuses a second booking of a hall part and shift | P1 |
| Nobody can fix the headcount; 30-40% of feast food is wasted | Documented | RSVPs give the estimate, counted arrivals give the number, and both sides settle the bill on it | P2 |
| Sagun envelopes lost or misread, and the family has no list | To confirm | A gift-table ledger, quick and offline, that belongs to the family and that the venue can't read | P2 |
| Relatives abroad (2.19 million Nepalis abroad by the 2021 census) watch from a phone | Documented habit, no product | A page from abroad: the family's stream link, blessings shown on the hall's screen, how to send sagun | P2 |
| Quiet weeks between saait months | Documented | The palace's own ticketed nights and promoters' events, on the same calendar | P3 |
| Families can't compare palaces without visiting five of them | Documented habit | A venue page: halls, packages from a per-plate price all-in, saait-date availability | P3 |
| Advances by QR land without a booking reference | To confirm | Payment links into the venue's own merchant account, matched to the booking | P4 |

**A gate pass at a Nepali function is about the count, not control.** Many functions are open-door
by custom, so passes suit large receptions, corporate events and public nights first. At a family
wedding the pass's value is that arrivals can be counted, not that anyone is turned away.

## Moments that sell it

What a palace owner should see in the first five minutes, and what a family tells their friends
about. Every phase has to make at least one of these real.

1. **"Is Mangsir 25 evening free?"** The manager opens the calendar on a phone, switches on saait
   days only and taps the 25th in the week strip: under it, in words, the evening shift is free in
   hall B and two families are waiting on hall A (decision 820).
2. **The family's booking page.** An SMS link, in Nepali, with a BS date, a receipt number and
   the balance due, sent during the meeting. No Nepali palace sends one today.
3. **The season's forward book.** Advances held, balances due and saait dates still unsold: the
   number a bank loan and a lean Poush depend on.
4. **"312 of 340 arrived."** The count on the host's and the manager's screens at 7:40 pm, which
   the kitchen plates to and the final bill is settled on.
5. **The sagun ledger at midnight.** The total, every household, cash and QR side by side, seen
   by the family alone, with what they gave each household at its own wedding last year.
6. **Blessings from abroad on the hall's screen.** A grandson's message from Tokyo shown between
   the photos while the family watches.
7. **A Tuesday that earns money.** A dohori night in the palace's quiet month, sold out on Mela.

An AI that answers enquiries, the West's headline feature of 2025-26, impresses less here than a
link that answers availability and price in Nepali, which a manager pastes into Viber.

## What we won't build

| Not building | Why |
|---|---|
| An invitation card designer | Bihekocard and others are free and good at it. Mela's invitation is a link to a guest page that knows the headcount |
| A venue marketplace that takes a commission | Peerspace went bankrupt and Splacer closed; Nepal's directories are free. Venues pay for software; a listing comes free with it. Phase K's marketplace (doc 24) takes no commission either: families' venue requests arrive as enquiries, free to the palace (decision 1088) |
| VAT bills from Mela, for now | Only IRD-enlisted software may issue electronic bills, approved for each business. Enlistment reportedly needs the source code and a server in Nepal (a 2018 report and a practitioner; IRD's own text couldn't be read). Receipts now, with the venue's own bill number on them (decision 664) |
| Collecting sagun or advances into Mela's account | That is a payment service provider's licence, and from abroad, remittance (decision 663) |
| Livestream hosting | A YouTube or Facebook link does it free |
| A photo album, before P4 | Storage, moderation and cost before anyone has paid; QR album apps can come later |
| An AI enquiry assistant before the booking book works | Useful (Tripleseat, Perfect Venue and Event Temple shipped one in 2025-26), but it sits on top of the calendar and price card |
| Staff payroll | Other products do it (NepalHRM, RigoHR). A day-wage sheet for casual workers is enough (P4) |

## The rules the design follows

1. **The venue is the merchant** (decision 663). A family's money goes to the venue's own bank
   QR, wallet or account. Mela records payments, issues receipts and, from P4, creates payment
   links into the venue's own merchant account. It never holds or splits the money.
2. **Receipts, not VAT bills** (decision 664). A receipt for every amount received, numbered per
   venue and Nepali fiscal year, never deleted (voided with a reason), with BS and AD dates and a
   field for the venue's own VAT bill number. **A receipt is issued only once the cashier has seen
   the money arrive**, never on a screenshot. VAT falls due at the earliest of bill, service or
   payment, so an advance is probably taxable when received; the accountant confirms, and no real
   palace gives Mela receipts until they do.
3. **All-in prices.** A quote shows one total with VAT inside, never "taxes extra", and no
   service charge line unless the accountant and lawyer say a palace may charge one.
4. **The family's data is the family's.** The guest list and sagun ledger belong to the host, who
   gives access to whoever they choose. Venue staff see the headcount, never the gifts. Consent and
   purpose limits follow the Privacy Act 2075 (doc 09 gets the detail in P2's slice).
5. **Nepali first, phone first.** Palace managers work on phones. Every palace screen works at
   375 pixels before it works at 1,280, in Nepali before English, with BS dates by default.
6. **Free messages by default.** Share links open WhatsApp or Viber with the text written,
   at no cost. SMS is for codes and reminders, counted against the venue's plan.
7. **Wedding guests are never marketed to.** A guest's number is the host's to use for the
   function, and nobody else's. Only ticket buyers who choose to follow a venue hear from it.
8. **The palace is the business the family deals with.** Mela is software. The palace agreement
   keeps liability for the hall, the food and the night with the palace, the lesson of Peerspace's
   bankruptcy over an injury at a listed space.

## Change the code or add to it

**Add a new product area to the same platform, and generalise six seams in place. Don't fork the
repository, don't start a new app, and don't bend ticketing to look like bookings** (decision 662).

The modular monolith was built for exactly this: tenancy, roles, the outbox, audit, money rules
and the door are shared, and each module owns its tables. A booking is not a ticket. It's one
resource for a time range, negotiated, paid in parts, and changed after it's agreed. Modelling it
as an event with a pool of one would put a wedding's quote through a checkout built for a
15-minute ticket hold, and every later palace feature would fight that.

### Reuse as it is

- Organisations, members, invitations, the platform console, view-as-organiser, audit and the
  outbox.
- Phone proof (decisions 447-455) for the family's access, the way buyers find their tickets.
- `SmsSender` (Sparrow), `EmailSender`, React Email's layout, the PDF renderer.
- Bikram Sambat (`packages/i18n`), Rs with lakh and crore, Nepali message files in every app.
- Private, unlisted events (decision 307), guest orders, issued tickets, the door app's signed QR
  codes, offline vault, manifests and gates, for the family's guests in P2.
- Ticketing as it is, for the palace's public nights and Teej groups in P3.
- PAN and VAT on the organisation, `OrganizationPolicy`, feature switches and limits.

### Generalise, each as its own test-first slice

| Seam | Today | Change | When |
|---|---|---|---|
| What an organisation does | Every organisation sells tickets | `Organization` says what it offers: tickets, a venue, or both. The dashboard's menus and the setup flow follow it | P1a, built (670) |
| Roles and grants | Six roles over ticketing subjects | Keep the six roles; add venue subjects (Hall, Booking, Receipt) to `GRANTS`. `event_manager` books, `finance` takes payments, `door_staff` runs the gate and reads the function sheet (`FunctionSheet`, decision 680). Labels can read differently for venues. A new role (kitchen) only when a venue asks | P1a, built (671); `FunctionSheet` in P1h (680) |
| Document numbering | `InvoiceSequence` numbers tax invoices and invoices per organisation and fiscal year | A series per sequence, so receipts number on their own without touching invoices | P1, built (720) |
| Messages | `Message` belongs to an event; the buyer pays for SMS | A message belongs to an event or a booking; a venue's SMS counts against its plan | P1, built (721) |
| One pass for a household | One ticket admits one person, once (`one_admission_per_ticket`) | A pass that admits up to N people, scanned once with "how many?": `ticket.admits` and `scan.people`, the index unchanged ("The family pack" below) | P2c |
| Payments into the venue's own account | `PaymentToStart` needs a checkout; `PaymentAccount` is Stripe only | A payment can be started for a booking's instalment, and a venue can connect its own Khalti, eSewa or Fonepay merchant | P4 |

### New

| Module | Owns | Phase |
|---|---|---|
| `venues` | Halls and the parts they combine from, shifts, the price card (hall rent, per-plate packages and their menus, add-ons, peak-date pricing), booking terms | P1b, built (672-674) |
| `bookings` | Enquiries, tentative holds and waitlists, the booking and its quote, the payment schedule, payments recorded, receipts, cancellations and date changes, the function sheet | P1; the calendar, enquiries, holds and waitlist built in P1d (690-698), the quote in P1e (699-703), the forward book and the function sheet in P1h (679, 680) |
| Saait dates | Platform reference data per BS year (marriage, bratabandha, pasni), entered by staff from the published patro, owned by `platform-settings` | P1c, built (676) |
| `hosts` | The family's access and delegates, households, invitations and RSVPs, the link to the function's private event (decision 921) | P2a to P2c |
| `gifts` | The sagun ledger, outside the venue's reach, carried across a family's functions | P2d, built (950-957) |
| `abroad` | The page from abroad: its link, stream, how to send sagun, blessings and the hall's screen | P2e, built (958-965) |

### Don't touch

Ticket checkout, holds and pools, `packages/pricing`'s ticket fees, refunds, the ledger and
payouts. The palace's money is the palace's own book: a booking payment is never a `LedgerEntry`,
because the ledger records money Mela holds for an organiser, and Mela holds none of a palace's.
Mela's own subscription fee is invoiced separately.

### The model, as planned (doc 06 gets it as each slice lands)

```
Hall            organisation, name, seated and floating capacity, parts (a combined hall lists its parts)
Shift           organisation, name (Morning, Evening, Whole day), local start and end times
SaaitDate       kind (marriage, bratabandha, pasni), AD date, BS year, month and day; one row a
                day and kind; platform reference data (built, P1c)
Booking         organisation, hall, date, shift, family (name, verified phone), occasion,
                status ENQUIRY → HELD → CONFIRMED → COMPLETED, or CANCELLED; held until;
                guaranteed plates; terms snapshot; quote snapshot; total, paid, due (minor units, NPR)
HallBlock       one row per physical hall part and time range a booking (or, in P3, a ticketed
                event) occupies; EXCLUDE USING gist (hall part =, during &&) while active.
                The database, not the code, refuses a double booking
WaitlistEntry   hall, date, shift, family; told when the slot frees
BookingLine     hall rent, package × plates, add-on, discount; priced by a pure function,
                `priceQuote` in `venues/domain` (built, decision 677)
Instalment      booking, due date, amount
BookingPayment  booking, amount, method (cash, QR, bank, cheque, wallet), received by,
                reference, venue's bill number, receipt; voided with a reason, never deleted
Receipt         organisation, series number per Nepali fiscal year, BS and AD dates
BookingDelegate organisation, booking, name, mobile, permissions, added, removed (P2a, `hosts`)
Household       organisation, booking, name, people invited, mobile, invited how and when, the
                RSVP's count and when (P2b, `hosts`)
FunctionEvent   a confirmed booking's private event, one a booking (P2c, `hosts`); a ticket's
                `admits` and a scan's `people` (P2c, `ticketing` and `checkin`)
Gift            organisation, booking, the phone's key, who wrote it, sealed (giver, amount,
                cash, QR or in kind, note), currency, written at, struck (P2d, `gifts`, built)
GivenGift       the host's number, sealed (household, amount, how, note), currency, the day
                (P2d, `gifts`, built: what the family gave at other households' functions)
AbroadPage      organisation, booking, a random key, open, stream link, sagun note, QR image
                (P2e, `abroad`, built)
Blessing        organisation, page, name, message, waiting, shown or hidden (P2e, `abroad`, built)
```

## Phases

The build order and exit tests are in doc 12's Phase P. In short:

| Phase | Name | What a palace gets | Exit test, in short |
|---|---|---|---|
| P0 | Field test | Nothing to build: the owner's December visits, with P1 as the demo | Of 30 palaces visited, 15 name a costly money or booking incident and five prepay; the Valley holds 600 or more |
| P1 | The booking book | Halls and prices, the saait calendar, holds and waitlists, quotes the family accepts, payments and receipts by cashier, reminders, the function sheet, the forward book | A paying palace runs every booking and payment for one run of saait dates on Mela and retires its diary; no test can make a double booking |
| P2 | The family pack | The family's page, guests and RSVPs, household passes at the gate, the live headcount, the sagun ledger, the page from abroad | Three real functions settle their bill on the counted arrivals without dispute, within 5% of plates served |
| P3 | Quiet dates | Public nights and Teej groups sold from the hall calendar, the venue's page, promoters' events | A palace sells a public night through Mela |
| P4 | Online money and the back office | Payment links into the venue's own account, the VAT-bill route, kitchen lists, casual staff, vendors, the enquiry assistant | Paying venues ask for each item before it's built |

**P1 is built to demo standard first**, because the owner shows it at every December visit, and
a calendar that works on the owner's phone is a stronger pitch than a slide. **P2 is built now
too, ahead of the visits** (the owner's call on 20 November, decision 920, which supersedes 669's
wait for P2): to demo standard, on seeded data, with each thing the visits may change in one
place. P3 onwards still waits for what the visits find, above all whether palaces want public
nights.

## The family pack (P2), as designed

The pack is the family's, not the venue's (rule 4, decision 666). It is free, names Mela, and
works on a phone in Nepali with no account. Doc 12's Phase P has the slices and their exit tests.

### What the visits may change, and where each lives

| Unknown until the visits | Where it lives, so changing it is one edit |
|---|---|
| Deposit practice: what share, when the balance falls due | `booking_terms` and `instalmentSchedule` (P1, decisions 700 and 722), unchanged |
| When the final plate count is due | `guaranteeDeadline` in `hosts/domain`, from the terms the family agreed (decision 706's rule) |
| How plates are counted on the night | Arrivals are counted at the gate (P2c, `checkin`'s `Arrivals`); the rule that settles the bill on them and the guarantee waits for the visits, and will be one function in `hosts/domain` (decision 933, doc 16) |
| How the sagun book is kept, and by whom | P2d's two permissions, `GIFT_TABLE` and `GIFTS` (decision 951), and `ledger.ts`'s rules in `gifts/domain` |

### The `hosts` module

A module of its own beside `bookings` (decision 921). It owns the family's tables:
`booking_delegate` (P2a), `household` (P2b) and the link to the function's private event (P2c).
It reads a booking only through `FamilyBookings`, a read port `bookings` exports in a module with
no routes, as `VenueReads` is for `venues` (decision 690): who the host is, the function's facts,
and its money, receipts and what's due. It writes nothing of `bookings`'. Its routes are the
family's, public and under `/v1/family`, authorised by the family's own proof, never by a venue
member's role. What the venue reads from it (P2b's headcount, P2c's arrivals) are counts.

### Who the family is

- **The host** is whoever holds the mobile on the booking: the number the venue took down, which
  its receipts and reminders already go to. The venue changes it; the host can't. The host sees
  everything, and alone adds and removes delegates.
- **A delegate** is someone the host trusts: a son abroad, the bride's uncle, whoever keeps the
  sagun book. The host adds them from the family's page by name and mobile, up to ten a booking,
  and chooses what they may do. Each proves their own number. A delegate can't add delegates, so
  every way in traces back to the host's choice.
- **Permissions** are a set on the delegate's row, so a later slice adds one without reshaping
  anything. Every delegate sees the function itself (where, when, its state, the headcount).
  `MONEY` adds payments, receipts and what's due (P2a); `GUESTS` invites households and reads
  RSVPs (P2b); P2d adds its own for the gift table and the ledger.
- **Removed, not deleted.** A removed delegate keeps their row, with when, as the family's own
  history, and loses access on their next request.

### How the family gets in (P2a, built: decisions 922 to 925)

1. The venue shares the family's page from the booking, as WhatsApp or Viber text written in
   Nepali, from the manager's own phone, at no cost (rule 6). The link is
   `/ne/f/<booking>`, which opens nothing by itself, and opens the booking's function in the
   storefront's `/me`, signed in by a code to the family's mobile (decisions 1124, 1128), or in Mela.
2. The page asks for a mobile and texts a six-digit code, the way Find my tickets does
   (decisions 455, 803 and 814): one live code a number, a minute between codes, five tries, the
   number's hourly and daily caps and Mela's daily ceiling, with the same answer whether or not
   the number is known. A number is known only as the host or a live delegate of a booking that is
   held, confirmed, completed or cancelled, at a venue staff have approved to text (decision 738),
   so nobody can use the page to text a stranger.
3. The code proves the number, and the browser keeps a signed proof of it for seven days. Every
   request reads afresh which bookings that number reaches and as whom, so a delegate the host
   removes, or a host number the venue corrects, is out at once. Nothing is stored on the server.
4. The page shows the function: the venue, hall, shift and BS date, its state, and, with `MONEY`,
   the all-in total, what is paid with each receipt, and what falls due when. The host also sees
   the delegates, and adds or removes them.

### Households and RSVPs (P2b, built: decisions 926 to 929)

- A **household** is one invitation: a name, how many it invites, and optionally a mobile. The
  host, or a delegate with `GUESTS`, adds households one at a time or from a pasted list.
- **Inviting** sends the household its own link, `/ne/i/<household>#<key>`, signed as a quote's
  link is (decision 701). By share link from the family's own phone it costs nothing; by SMS it is
  the venue's text, counted against its plan through `BookingMessages`, behind its SMS approval
  and limits (decisions 721 and 738), once per household.
- **An RSVP** is a count, from none up to the number invited, given on the household's link with
  no code: an invitation is not a secret worth a text. It can change until the guarantee deadline.
- **The expected headcount** is the sum of the counts. The family's page shows it beside the
  households yet to answer and how many they invite, and the **guarantee deadline**: the terms'
  `guaranteeDays` before the function, from the terms the family agreed (decision 706).

### The household pass (P2c)

- A confirmed booking's function gets a **private, unlisted event** (decision 307) in the venue's
  organisation, made through `events`' port: one occurrence at the hall's shift, one admission
  ticket, "Household pass". Each household that says yes gets a guest order (decision 235) with
  one pass, so the door app's signed QR codes, offline vault, manifests and gates work unchanged.
- **One pass admits up to N people, scanned once with "how many?"** A ticket gains `admits`,
  1 for every ticket that isn't a pass, and a scan gains `people`, 1 to `admits`, held by the
  database. `one_admission_per_ticket` is unchanged, so a pass still has one admission an
  occurrence, two doors racing it get one admission and one refusal, an offline merge flags the
  loser as it does a ticket's, and every check-in test passes as it is. Late arrivals from a
  household already in are added to its admission, online, up to N.
- **The manifest names no household** for a function's pass, only the pass and its N: door staff
  count, they don't learn the guest list.
- **Arrivals** are the sum of `people` over live admissions, shown on the venue's booking page and
  the family's page as "312 of 340 arrived", against the expected headcount.

As built (decisions 930 to 936): the function's event is made the first time a pass is due, and
takes none of the venue's live or total events. A pass is issued when a household says some are
coming to a confirmed booking, and those that answered while it was held get theirs when it is
confirmed. **The function follows its booking**: the worker moves the event with the booking's day,
hall or shift, and a cancelled booking's passes not yet used are revoked and its event taken off
the door's list (decision 934). The household sees its pass, a QR and a door code, on its own
link, and opening it makes one still due. The door app asks "how many?" from its manifest before sending, and a
pass already in offers "Let more in" for late arrivals, online. The venue's booking page reads
arrivals every twenty seconds while open. At a venue-only organisation only owners and admins
can scan a function's passes today: door staff see only events they're assigned to, and a venue
has no event pages to assign them on (doc 20).

### The sagun ledger (P2d, built: decisions 950 to 957)

Moment 5: the total at midnight, every household, cash and QR side by side, seen by the family
alone, with what they gave each household before. Mela records gifts and never collects them
(decision 663); a gift is the family's, never the venue's (rule 4).

- **Who.** The host gives a delegate `GIFT_TABLE` to write at the table, `GIFTS` to read the
  ledger, or both (decision 951). A hired writer with the table alone sees only what their own
  phone wrote, with no total. The host holds both, and alone keeps the family's book.
- **The gift table** is a mode of the family's page, `/ne/f/<booking>/table`, on the writer's own
  phone and proof, never the door app (decision 952). Each envelope is a household's name, the
  amount in whole rupees (typed in either script), cash, QR or in kind, and a note. It is kept
  sealed on the phone first and sent at once, or when the signal returns; the table opens with no
  signal for twelve hours from Mela's last answer. Signing out deletes everything written there.
- **The book.** A gift is written once, under the phone's key; a mistake is struck out, and a
  correction is a strike and a new entry, so the ledger shows both (decision 953).
- **The ledger**, `/ne/f/<booking>/gifts`, for the host and `GIFTS`: the total, cash and QR, the
  households, gifts in kind and what was struck; every entry with who wrote it and when; a search;
  and a download as a spreadsheet in the page's language. It asks for a code from the last day
  (decision 955).
- **Carried to the next function.** The host's book is every function their number hosts, at any
  venue, plus what the family noted it gave at other households' functions. Beside each household
  tonight: "gave Rs 5,001 at your bratabandha, 12 Magh 2082" and "you gave Rs 10,001, 2 Falgun
  2082", matched by the name as written (decision 956).
- **At rest and on request.** Giver, amount, method and note are sealed under the key ring's own
  gift keys (decision 954). The host deletes the whole book from the ledger; My data's download and
  erasure reach it too (decision 957).

### The page from abroad (P2e, built: decisions 958 to 965)

Moment 6: a grandson's message from Tokyo on the hall's screen while the family watches. Relatives
abroad (2.19 million Nepalis, 2021 census) watch from a phone.

- **The host's** (decision 958), from the family's page: open or close it, paste the stream's link,
  write how to send sagun and add the family's own QR, share the link into WhatsApp or Viber, open
  the hall's screen, and show or hide each blessing.
- **Public to whoever has its link**, `/ne/a/<key>` with a random key (decision 959), showing the
  least: the family, the occasion, the day in BS and AD, the venue and the start in Nepal's clock
  and the reader's own (964). Never money, guests, numbers or the hall. Closed or cancelled, it is
  gone. Nepali by default, with English a tap away.
- **The stream** is a YouTube or Facebook link over https that opens in its own app (decision 960).
  Mela hosts and embeds no video.
- **Sagun** is the family's own words and QR (decision 963), and the page says plainly that Mela
  doesn't collect or forward money and has no part in the payment (663, 666).
- **Blessings** are a name and a few lines, held for the host (decision 961), with an address's
  limit, a page's limit and the storefront's bot check once it has keys.
- **The hall's screen**, `/ne/a/<key>/screen`, cycles the blessings the host let through, full
  screen on the TV (decision 962).

### What the venue can and can't see (rule 4)

| The venue sees | The venue never sees |
|---|---|
| That the family's page exists, and the link to share it | Who the delegates are, or their numbers |
| Households invited, RSVPs in, the expected headcount (P2b) | A household's name, number or answer |
| Arrivals counted at the gate (P2c) | The guest list, on any screen or manifest |
| | The page from abroad, its link, blessings and the family's bank details (P2e) |
| Its own bookings, money and receipts, as in P1 | Any gift, total or ledger (P2d) |

The family's actions are never in the venue's audit log, which its admins read. No venue role has
a route into `hosts`' tables but counts, and a test reads every venue response for a booking with
delegates and households and finds none of their names or numbers. The gifts, the page from abroad
and its blessings, and the guest list, are the function's own tables, which the venue's tenant
client refuses outright; the venue's headcount counts its own booking's guests in the function's
scope and returns only the counts (decisions 1119 and 1120).

## Price

Proposed, for the owner to set after the visits (decision 668).

- **A flat fee per venue per month, with no payment fee.** The venue's own merchant takes the
  money, and Nepal's QR rules don't let a payment fee reach the family anyway.
- **Anchors:** Webbook's POS is Rs 1,000 to 2,000 a month and Banqetly about Rs 1,900 a hall.
  Rs 4,000 is two to four times that, which the saait calendar, receipts by cashier, the family
  pack and Nepali have to justify.
- **A first plan to test:** Rs 3,500 a month for a venue with up to two halls, Rs 1,000 for each
  more, and a founding price of Rs 30,000 a year, paid up front, for the first 20 venues.
- **Unlimited staff accounts.** A palace runs on 20-50 casual workers a function, and per-seat
  prices are the commonest complaint against Western venue tools.
- **The family pack is included**, never sold to the family, because it is the marketing.
- **Public nights pay Mela's ticketing fee** like any organiser, so a quiet date costs the
  palace nothing until it sells. On a promoter's night at the palace, a share of Mela's fee
  rebated to the palace is worth testing: it makes the palace Mela's salesperson to promoters.
- **Never a percentage of what a palace records.** An owner wary of VAT already has one reason to
  under-record cash advances. A fee that grew with every rupee recorded would give him a second,
  and recording everything is what the product sells.

At Rs 3,500 a venue, NPR 5 lakh a month needs about 140 venues, fewer as halls and public nights
add to each account. A year at that price is about 6-7% of one 300-guest function, so the obstacle
is trust and habit, not the money.

## What the field test has to find out

The questions the desk research couldn't answer, for the December visits (P0), the chartered
accountant and the lawyer. Doc 20 tracks them as the owner's.

**Palace owners and managers.** Mangsir 2083's last saait dates fall on 2 to 12 December, so
owners are busiest in the owner's first week in Kathmandu and freest in Poush, which has none.
1. How is a booking written down today (diary, Excel, partySewa, wall calendar), by whom, and has
   a saait date ever been promised twice?
2. What advance do you take, as what share, by which methods, what receipt do you give, and when
   is the balance paid?
3. What happens when a family cancels or moves the date, and how were COVID-era advances settled?
4. How are plates counted on the night, how is the final bill settled, and has it been disputed?
5. Are you VAT-registered, do you bill the full value, and from what system?
6. Who keeps the sagun book: the family, a relative, a hired writer, your staff? Ask recent host
   families too.
7. Do you run Teej, New Year or dohori nights yourselves, rent the hall to promoters (flat fee,
   per-plate minimum or door split), or neither?
8. What does partySewa or your POS cost, and what does it lack? Will you prepay the founding plan?
9. Is the hall's internet good enough for a family to stream from?

**The chartered accountant**
1. Is a booking advance a taxable supply when received, must its receipt be a VAT bill, and how
   are cancellations and part-refunds documented?
2. Can Mela's non-tax receipts sit beside the palace's own bill book, cross-referenced by bill
   number?
3. What does IRD enlistment take today for a cloud product serving many businesses: source code,
   a server in Nepal, cost, approval per venue? **Do the tax invoices Mela already issues on
   tickets (decision 468) need it too?**
4. Must a palace register for VAT whatever its turnover? Do palaces count as restaurants for the
   reported NPR 5 crore e-billing line, and when does the NPR 10 crore CBMS line start?
5. Which municipal taxes fall on palaces and their public nights, and how does the 1.5%
   withholding fall on Mela's own subscription invoices?

**The lawyer**
1. May software create payment requests into many venues' own merchant accounts without a PSP
   licence, and may Mela hold each venue's merchant credentials?
2. Does the 2023 service-charge ruling bind palaces?
3. Is a booking accepted by an SMS code, with an advance paid, binding? Is forfeiting an advance
   under the stated terms enforceable under the Consumer Protection and E-commerce Acts?
4. What consent and retention does the Privacy Act ask for guests' numbers a host uploads, and
   are gift records specially protected?
5. Is Mela an e-commerce intermediary for bookings? Does hosting data abroad conflict with the
   billing rule or the e-commerce directive? How does the palace agreement keep liability with the
   palace?

**Fonepay, Khalti and eSewa**
1. Can a software vendor create dynamic QR codes or payment requests on each merchant's own
   account? Is there a sub-merchant product, and what limits apply?
2. Can Khalti's card payments through Stripe take a payment from a resident abroad to a business?

## What Phase K changes here

Doc 24 makes families' functions Mela's main product (decision 1087). For palaces:

- **The family pack moves onto the family's own function** (decision 1100, ADR 0013). Delegates
  become the function's members, and households, passes, gifts and the page from abroad are
  re-keyed from the booking to the function, in K1. What the family sees and does is unchanged, and
  the venue's separation from it becomes a different scope rather than a rule in each route.
- **A booking links to the family's function**, or makes one the family opens by proving its
  number, as the family page opens today.
- **Families' venue requests** arrive in the booking book as enquiries in K3, and the palace's
  quote is its offer in the family's comparison.
- **P3's public nights** are built in K7, and **P4's payment links** for every vendor in K5.

## What this changes for ticketing

Palaces force the cleaner money model: the venue as merchant, Mela as software. That sidesteps
the licensing question still open over decision 427's collect-and-pay-out design for tickets, and
if palaces prove it, the same seam can serve organisers who have their own merchant accounts. The
IRD rule that keeps VAT bills out of P1 may also reach the tax invoices Mela already issues on
ticket orders (decision 468), which makes the accountant's first meeting urgent for both product
lines (doc 16).
