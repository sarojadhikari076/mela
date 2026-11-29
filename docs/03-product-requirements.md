# 03. Product Requirements

**This doc states requirements, not what is built.** A row here is something the product should do by
the milestone named; doc 12's checklists and `docs/STATUS.md` say what exists. Payment plans,
reserved seating and the AI assistant are requirements with no code behind them yet.

Priority: **M** must have for launch, **S** should have, **L** later.\
Milestones are defined in doc 12: **M1** demo slice, **M2** private alpha, **MN** first Nepali event, **M3** public launch, **Post** after launch.

## Roles

| Role | Scope | Can do |
|---|---|---|
| Buyer | Their own orders | Buy, manage tickets, manage a payment plan |
| Attendee | Their own ticket | View, receive by transfer |
| Owner | Organization | Everything, including payouts and deleting the organization |
| Admin | Organization | Everything except billing ownership |
| Event manager | Assigned events | Create and edit events, view orders |
| Finance | Organization | Orders, refunds, reports, no event editing |
| Door staff | Assigned events | Scan and search attendees only; at a venue, read the function sheets without the family's number or money (decision 680) |
| Host | Their own functions | Everything on the function: plan, budget, vendors, requests, guests, money, the sagun ledger; adds and removes co-hosts (doc 24) |
| Co-host | Functions a host trusted them on | What the host's permissions allow: `PLAN`, `VENDORS`, `MONEY`, `GUESTS`, `GATE`, `GIFT_TABLE`, `GIFTS` |
| Vendor | Their organisation, when it offers services | Their page, packages, calendar, leads, offers, vendor bookings, receipts and replies to reviews, by the organisation's roles |
| Platform admin | Whole platform | Moderate, support, suspend, every action audited |

## Organiser: account and setup

| Feature | Pri | Milestone |
|---|---|---|
| Sign up with email, Google, Apple, or passkey | M | M1 |
| Anyone signs up or in, in every app, by a code emailed (with a button that signs in at a press) or texted, or Google or Apple; nobody has a password (ADR 0015, decision 1129) | M | A |
| Owners, admins, finance and Mela staff pass the authenticator app once per code session before protected work (decision 1130) | M | A |
| A family's functions, contacts and invitations are the storefront's `/me` and Mela's, never the dashboard's (decision 1128) | M | A |
| Contacts come from the phone's address book or are added by hand; Send invitations reaches each guest in the Mela app, by email or by text; a function's invitation can be shared publicly (decisions 1131, 1132) | M | A |
| Create organization, profile, logo, brand colour | M | M1 |
| Connect Stripe with guided onboarding and status | M | M1 |
| Invite team members with roles | M | M2 |
| Two-factor authentication for organisers | M | M3 |
| Several accounts signed in on one browser, switched from the account menu (decision 615) | S | Built |
| Guided setup checklist | M | M2 |
| Audit log of sensitive actions | M | M2 |
| Custom domains | L | Post |

## Organiser: events

| Feature | Pri | Milestone |
|---|---|---|
| Create event: details, dates, venue, timezone, cover and logo images | M | M1 |
| Rich description and FAQs | M | M2 |
| Multi-day events and multiple occurrences | M | M2 |
| Draft, scheduled publish, published, cancelled, archived | M | M2 |
| Preview before publishing | M | M2 |
| Duplicate an event for next year | M | M2 |
| Timetable or lineup section | S | M3 |
| Terms and refund policy per event | M | M2 |
| SEO metadata and share images | M | M2 |
| Embeddable ticket widget | S | Post |

## Organiser: tickets and capacity

| Feature | Pri | Milestone |
|---|---|---|
| Paid, free and donation ticket types | M | M1 |
| Shared inventory pools | M | M1 |
| Sales windows per ticket type | M | M2 |
| Early-bird releases that open as earlier ones sell out | M | M2 |
| Add-ons such as parking, camping and merchandise | M | M2 |
| Per-order minimum and maximum | M | M2 |
| Hidden tickets unlocked by code | S | M3 |
| Age-restricted ticket flag with buyer declaration | M | M2 |
| Options per order or per item: a choice, several choices or typed text, with an optional price and stock, and presets for sizes, access and dietary needs (replaces separate variants and questions) | M | M2 |
| Fee mode: absorb or pass on | M | M2 |
| VAT setting per organization | M | M2 |
| Waitlist on sold-out tickets | S | Post |
| Drag to reorder ticket types and categories | S | M2 |
| Ticket statuses: draft, active, paused, archived, with derived sales states | M | M2 |
| Entry windows for day passes | M | M2 |
| Starter category sets by event type | S | M2 |

## Organiser: promotions

| Feature | Pri | Milestone |
|---|---|---|
| Percentage and fixed discount codes | M | M2 |
| Limits by ticket type, total uses, per customer, date range | M | M2 |
| Bulk code generation | S | M2 |
| Tracking links for campaigns | S | M3 |
| Automatic group discounts | L | Post |

## Organiser: orders and attendees

| Feature | Pri | Milestone |
|---|---|---|
| Search and filter orders and attendees | M | M2 |
| Order timeline showing every state change | M | M2 |
| Full and partial refunds | M | M2 |
| Cancel an order, with inventory released | M | M2 |
| Resend tickets | M | M2 |
| Edit attendee details | M | M2 |
| Guest lists by manual entry and CSV upload | M | M3 |
| Box office sale for cash or card on the door | M | M3 |
| Bulk message attendees of an event | S | M3 |
| Export to CSV | M | M2 |
| Issues inbox: triage attendee reports, reply, add internal notes, assign, link lost and found items, and log items handed in | M | M2 |

## Organiser: payment plans

| Feature | Pri | Milestone |
|---|---|---|
| Enable plans per event or ticket type | M | M3 |
| Configure deposit, instalment count, final payment date | M | M3 |
| Minimum order value | M | M3 |
| Choose when tickets are issued | M | M3 |
| Failed-payment policy with retries and grace period | M | M3 |
| Plan overview: on track, overdue, defaulted | M | M3 |
| Forecast of expected income | S | M3 |
| Cancel a plan manually, with refund rules | M | M3 |
| Direct Debit as a plan payment method | L | Post |

## Organiser: reserved seating

| Feature | Pri | Milestone |
|---|---|---|
| Seating plan builder with sections, rows and seats | M | M3 |
| Reusable venue plans | M | M3 |
| Price zones mapped to ticket types | M | M3 |
| Block seats for holds and accessibility | M | M3 |
| Seat assignment for guests | S | M3 |
| Mix of seated and general admission in one event | S | M3 |
| Free-form shapes and curved rows | L | Post |

## Organiser: door

| Feature | Pri | Milestone |
|---|---|---|
| Installable web scanner, using the device camera | M | M2 |
| Offline-tolerant scanning with later sync | M | M3 |
| Manual attendee search | M | M2 |
| Door staff invite with event-limited access | M | M2 |
| Gates with different entry rules | S | M3 |
| Live attendance dashboard | S | M3 |
| Native iOS and Android scanner | S | Post |

## Organiser: reporting

| Feature | Pri | Milestone |
|---|---|---|
| Live dashboard: sales, revenue, capacity | M | M2 |
| Sales by ticket type, day, code and channel | M | M3 |
| Financial report that reconciles to Stripe | M | M3 |
| Saved exports | S | Post |

## Organiser: AI assistant

| Feature | Pri | Milestone |
|---|---|---|
| Draft an event page from a short brief or a pasted flyer text | M | M3 |
| Suggest ticket structure for an event type | S | M3 |
| Ask questions about sales in plain English | M | M3 |
| Draft attendee announcements | S | Post |

AI output is always a suggestion that a person reviews. It never publishes, refunds or messages anyone on its own.

## Buyer: discovery

| Feature | Pri | Milestone |
|---|---|---|
| Organiser-branded event page | M | M1 |
| Organiser profile page listing events | M | M2 |
| Homepage with featured and upcoming events | M | M3 |
| Browse by city, category and date | M | M3 |
| Search | M | M3 |
| Structured data and sitemaps for search engines | M | M3 |
| Organiser opt-in plus moderation before listing | M | M3 |
| Follow an organiser | L | Post |

## Buyer: checkout

| Feature | Pri | Milestone |
|---|---|---|
| Ticket selection with all-in pricing | M | M1 |
| Guest checkout | M | M1 |
| Countdown with server-side hold | M | M1 |
| Card, Apple Pay and Google Pay | M | M1 |
| Pay by bank | S | M3 |
| Attendee details and custom questions | M | M2 |
| Promo code entry | M | M2 |
| Pick seats on a map | M | M3 |
| Choose a payment plan with a clear schedule before paying | M | M3 |
| Donation at checkout | S | M3 |
| Accessible, keyboard and screen-reader friendly | M | M2 |
| Virtual waiting room for high-demand sales | S | M3 |

## Buyer: after purchase

| Feature | Pri | Milestone |
|---|---|---|
| Confirmation email with tickets | M | M1 |
| Web ticket view with QR code | M | M1 |
| PDF ticket | M | M2 |
| Find my tickets by email code, with no account needed | M | M2 |
| Optional account showing all orders | S | M3 |
| Manage plan: view schedule, change card, pay early | M | M3 |
| Reminders before each instalment | M | M3 |
| Add to Apple Wallet and Google Wallet | S | Post |
| Transfer a ticket to a friend | S | Post |
| Add to calendar | M | M2 |
| Report a lost item, a found item or a problem at the event, and follow the organiser's replies by private link | M | M2 |

## Nepal and the diaspora

Decisions 426 to 429. The must-haves are doc 12's Phase N; doc 01 has the layers behind the later rows.

| Feature | Pri | Milestone |
|---|---|---|
| Khalti, eSewa, Fonepay or NepalPay QR and ConnectIPS at checkout, behind the same holds and orders | M | MN |
| Platform console and reports total each currency separately | M | MN |
| Prices, totals, reports and payouts in NPR, written with lakh and crore grouping | M | MN |
| Checkout with a phone number and a one-time code; tickets by SMS, WhatsApp or Viber as the organiser chooses and pays for, and share links to WhatsApp and Viber (decisions 447 to 449) | M | MN |
| Nepali on buyer pages and in the dashboard | M | MN |
| Bikram Sambat dates beside AD dates | M | MN |
| Organiser identity checks and NPR bank payouts, with payouts held for new organisers | M | MN |
| Box office: cash and QR sales in the door app, allocations for outlets and agents, printable QR tickets | M | MN |
| PAN and VAT electronic invoices, cash sales included, and an entertainment-tax report | M | MN |
| A refund policy, a complaints desk, and failed payments refunded within seven days | M | MN |
| Prices and payouts in AUD, USD, JPY, CAD and other Stripe currencies | M | MN |
| City pages for Kathmandu, Pokhara and diaspora cities | S | M3 |
| Follow an artist, venue or organiser, with SMS or push alerts | S | M3 |
| Artist pages listing every date, at home and abroad | S | M3 |
| Promoter links that track each promoter's sales and commission | S | M3 |
| Group and couple tickets, and club table bookings | S | M3 |
| A community rate for registered samaj and charities | S | M3 |
| Draft an event from a poster image, in Nepali or English | S | M3 |
| Invitations, RSVPs and QR guest entry for private functions | L | Post |
| Photographer galleries where guests find their own photos with a selfie, with consent | L | Post |
| Artist and vendor profiles, booking requests, quotes and payment links | L | Post |
| Livestream tickets for fans abroad | L | Post |

## Venue: party palaces and banquet halls

Decisions 660 to 669. Doc 22 has the design and doc 12's Phase P the order. M is needed for MP, the
first paying palace.

| Feature | Pri | Milestone |
|---|---|---|
| An organisation says whether it sells tickets, runs a venue, or both, and its menus follow | M | MP |
| Halls, including halls that combine from parts; shifts; a price card with per-plate packages and menus, hall rent, add-ons and peak-date prices; booking terms | M | MP |
| A calendar in BS months, phone first, with saait dates marked, that never lets a hall part be booked twice for one shift | M | MP |
| Enquiries, tentative holds that lapse on their own, and a waitlist on a taken slot | M | MP |
| A quote with one all-in price, VAT inside, sent as a Nepali link and accepted by the family with an SMS code | M | MP |
| A payment schedule, payments recorded by method and by who took them, a numbered receipt for every amount, takings by cashier, money due and SMS reminders | M | MP |
| Date moves, guarantee changes and cancellations by the booking's terms | M | MP |
| A function sheet for the kitchen and floor, and a venue home with today's functions and this week's money due | M | MP |
| The family's page: booking, payments, receipts and what's due, reached by phone proof | S | MP |
| Households, RSVPs, household passes scanned offline, and a live headcount | S | Post-MP |
| A sagun ledger the family keeps, at the gift table and offline, which the venue can't read | S | Post-MP |
| A page for relatives abroad: livestream link, blessings on the hall's screen, how to send sagun | S | Post-MP |
| Public nights and group bookings sold from the hall calendar through ticketing | S | Post-MP |
| The venue's page on the storefront, with saait-date availability and enquiries | S | Post-MP |
| Payment links into the venue's own merchant account; a VAT bill route; kitchen lists; casual staff; vendors; an enquiry assistant | L | Post |

## Families and vendors: the marketplace

Doc 24 and doc 12's Phase K (decisions 1087 to 1101). **MK** is the Valley's public opening.

| Feature | Pri | Milestone |
|---|---|---|
| A function the family owns, with ceremonies, at home or at a venue, and co-hosts with permissions (ADR 0013) | M | MK |
| A plan of tasks from the function's kind, timed from the day and assigned to members | M | MK |
| A budget by category: planned, offered, booked, paid | M | MK |
| Vendors added by hand with payments, and one claim text with the host's consent | M | MK |
| Guests, passes, arrivals, the sagun ledger and the page from abroad, on the family's function | M | MK |
| Vendor pages: categories, places served, packages with a price from, portfolio, verification level | M | MK |
| A vendor's crews and calendar, with double bookings refused by the database | M | MK |
| A directory by category and place, filtered by "free on" a date | M | MK |
| Requests posted to matching vendors (six offers at most) or asked of up to five | M | MK |
| Briefs shaped by category, and all-in offers with deposit and cancellation terms | M | MK |
| A side-by-side comparison with co-hosts' picks; accepting into a vendor booking | M | MK |
| Chat between a family and a vendor, with the family's number hidden until it chooses | M | MK |
| Payments and numbered receipts on every vendor booking; delivery dates | M | MK |
| The run sheet, each vendor seeing its own part | S | MK |
| Reviews only from bookings, a vendor's reply, disputes decided in 15 days | M | MK |
| The seller agreement, PAN or VAT details, and a grievance form, for the E-commerce Act | M | MK |
| Vendor Pro: unlimited offers, team members, insights | M | Post |
| Payment links into the vendor's own merchant account | S | Post |
| A guest's invitations in one place, and what they gave | S | Post |
| Organisers' requests for halls, artists and crews; artists claiming their pages | S | Post |
| AI: a brief from a Nepali sentence, offers compared in plain words | L | Post |

## Platform admin

| Feature | Pri | Milestone |
|---|---|---|
| Organization and event search | M | M2 |
| Approve events for discovery | M | M3 |
| Suspend an organization | M | M3 |
| View as organiser, read-only and audited | S | M3 |
| Platform revenue and health metrics | M | M3 |
| Import orders and attendees from CSV for migrating organisers | S | Post |

## Quality requirements

| Area | Target |
|---|---|
| Event page | LCP under 2.0s on mobile at p75, CLS under 0.1 |
| Checkout API | p95 under 300ms, excluding Stripe's own time |
| Availability | 99.9% monthly for buying and scanning |
| Capacity correctness | Zero oversells, proven by concurrency tests |
| On-sale load | 1,000 concurrent buyers and 200 holds per second on one pool, proven by published k6 runs |
| Scan response | Under 300ms online, under 100ms offline |
| Accessibility | WCAG 2.2 AA on all buyer journeys |
| Data recovery | Point-in-time restore, RPO 5 minutes, RTO 1 hour |

## Acceptance criteria for the core journey

1. An organiser with a new account can publish a paid event in under 15 minutes.
2. A buyer on a phone can pay with Apple Pay in under 90 seconds.
3. When the last ticket has 100 simultaneous buyers, exactly one succeeds.
4. Replaying any Stripe webhook leaves orders, inventory and emails unchanged.
5. A failed instalment retries on schedule, notifies the buyer, and follows the organiser's policy.
6. Online, a ticket is admitted only once across all devices. Offline devices cannot coordinate, so any duplicate entry is detected and flagged when they sync.
7. A member of one organization cannot read or change another's data through any endpoint.
