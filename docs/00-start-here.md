# 00. Start Here

Mela is three products on one platform:

- **Functions** (doc 24, Phase K, planned; decision 1087, the main product from 24 Nov 2026): a free
  planner a Nepali family runs its wedding, bratabandha, pasni or puja on, and a marketplace where
  local vendors get the family's requests, send offers, run their bookings and earn reviews.
  Vendors pay a subscription; families never pay; Mela holds none of the money.
- **Ticketing** for festivals and independent events. Organisers set up an event, connect Stripe
  and sell in minutes; buyers get a fast checkout with honest, all-in prices and a ticket that scans
  at the door with no signal.
- **Bookings for Nepal's party palaces and banquet halls** (doc 22): halls and prices, the saait
  calendar, holds and quotes the family accepts, payments and receipts by cashier, and the forward
  book. Families pay the palace directly; Mela holds none of the money.

**Launch scope** (18 Nov 2026): palace booking software in Nepal, and ticketing for UK and
Nepali-diaspora events through Stripe. Khalti, eSewa and rupee payouts are built behind the
provider seam and read "Coming soon" until the Nepal company, merchant agreements and a lawyer's
view exist (decision 427). The functions marketplace opens in the Kathmandu Valley first (decision 1090).
Payment plans and reserved seating are paused (decision 1094), and the AI helpers are Phase K's
last step (doc 12). **Native apps come before public launch** (doc 23): Mela Business first, aimed at the
first paying palace, then Mela for buyers and families.

**The `docs/` folder is the single source of truth for people and AI.** Read the doc for the area
you change before you change it, and update it in the same commit. `STATUS.md` holds the live state
in under 80 lines and is loaded into every session.

## The docs

| # | Doc | Answers |
|---|---|---|
| 01 | Product Vision & Strategy | Why this exists, who it serves, how it makes money |
| 03 | Product Requirements | Every feature, by priority and milestone |
| 04 | UX & Design System | How it looks and reads, and the components it is built from |
| 05 | System Architecture | Tested versions, repo layout, modules and their boundaries |
| 06 | Domain Model & Database | Entities, schema rules, state machines |
| 07 | Critical Flows | Inventory, checkout, payments, refunds, check-in, jobs |
| 08 | API Design | REST conventions, contracts, webhooks |
| 09 | Security, Privacy & Compliance | Threat model, controls, legal duties |
| 10 | Infrastructure & Operations | Hosting, releases, observability, costs |
| 11 | Engineering Standards | Code rules, testing, definition of done |
| 12 | Roadmap & Delivery Plan | Phases in build order, with exit tests and checklists |
| 14 | Decision Log | Every decision, with what it was chosen over and why |
| 16 | Risks & Open Questions | What could go wrong, what is still undecided |
| 17 | Credentials Setup | How to get each provider's keys, where they go, how to test them |
| 18 | Codebase Hardening | The guardrails that enforce the standards |
| 20 | Known Problems | Everything broken or unfinished, and what has to happen outside the code |
| 22 | Party Palaces | The second product line |
| 23 | Mobile Apps | Mela and Mela Business: what each holds, the stack, offline, push, releases |
| 24 | Functions and the Marketplace | The family's planner, vendors, requests and offers, reviews, and what changes in the code |
| adr/ | Architecture decision records | The load-bearing decisions, with context and consequences |
| runbooks/ | Runbooks | What to do when something is wrong, from a bad deploy to a leaked secret |

The owner's test guide, marketing plan and market research live in `private/docs/`, which is
git-ignored and exists only on the owner's machine.

## Decisions at a glance

| Area | Decision |
|---|---|
| Shape | One NestJS modular monolith (API and worker), three Next.js apps, two Expo apps, shared packages, in a pnpm and Turborepo monorepo (ADR 0001, doc 23) |
| Frontend | Next.js 16, React 19, HeroUI 3, Tailwind 4; Nepali and English throughout |
| Backend | NestJS 11, PostgreSQL 18 with Prisma 7, Redis with BullMQ, a transactional outbox (ADR 0004) |
| Auth | Better Auth: session cookies, organisations, roles, two-step verification; CASL abilities shared by the API and the dashboard (ADR 0008) |
| Payments | Stripe Connect direct charges with an application fee; Khalti and eSewa behind the same provider seam (ADR 0007) |
| Check-in | An installable web scanner that works offline (ADR 0006) |
| Hosting | Railway (API, worker, Redis), Neon (PostgreSQL), Vercel (the three apps), Cloudflare (DNS, R2) |
| Delivery | Phases with exit tests, no dates. One engineer; every slice is reviewed and tested before it is released |
| Source control | One `main` branch. CI runs on every push and pull request; a release needs its pass and is dispatched by hand (ADR 0016) |
| Repository | Public, published fresh with a rewritten history (decision 1139); the owner's private material stays in the git-ignored `private/` (decision 737) |
| Mobile | Two Expo apps on HeroUI Native, Mela for buyers and families and Mela Business for staff, sharing the web's contracts; Mela Business first (ADR 0011, doc 23, planned) |
| Buyers | Accounts on the web and in the app, reaching orders through the contacts they prove; guest checkout stays (ADR 0012, planned) |
| Accounts | One account per person, signing in or up the same passwordless way in every app (a code by email or text, Google, Apple), two-step per session for the roles that need it; people who take (buyers, families, guests) use Mela and the storefront's `/me`, providers use Mela Business and the dashboard (ADR 0015), replacing ADR 0014's Mine; contacts and invitations travel by app, email or text |
| Functions | A family's function is its own root, scoped to its members; vendors are organisations that offer services; requests capped at six offers; reviews only from bookings; vendors subscribe and Mela never holds money (doc 24, ADR 0013, planned) |

## Non-negotiable engineering rules

1. **Money is an integer in minor units, with a currency.** Never a float (ADR 0005).
2. **The server calculates every price.** The client only displays it.
3. **Inventory can never be oversold.** A database constraint is the final guard (ADR 0002).
4. **Every webhook and payment action is idempotent.** Replaying one changes nothing.
5. **Every tenant query is scoped to an organisation**, and tests prove it (ADR 0003).
6. **Every endpoint is denied by default** and must declare who may call it.
7. **Headline prices include all mandatory fees.**
8. **Input is validated at every boundary** with a shared schema.
9. **Versions must fit together.** No overrides, forced installs or pre-release versions.
10. **The docs come first**, and `docs/STATUS.md` changes in every slice commit.

## Glossary

| Term | Meaning |
|---|---|
| Organization | A tenant: the business or person selling tickets or running a venue |
| Member | A user who belongs to an organization, with a role |
| Event | The thing being sold, such as a festival |
| Category | A group of ticket types, such as VIP or Parking |
| Ticket type | A sellable item, such as "Weekend Pass". Add-ons, merchandise and parking are ticket types too |
| Add-on | A ticket type that can only be bought alongside another ticket |
| Release | A ticket that goes on sale once an earlier one sells out or ends |
| Option group | Something asked when a ticket is bought, such as T-shirt size. Screens call it an "option" |
| Inventory pool | Shared capacity that one or more ticket types draw from |
| Hold | A short-lived reservation of capacity during checkout, or of a hall for a family |
| Checkout | A buyer's in-progress purchase, before it becomes an order |
| Order | A completed purchase by one buyer |
| Ticket | One issued admission, with a signed QR code. `IssuedTicket` in code |
| Scan | One attempt to admit a ticket at the door |
| Booking | A family's function at a venue: enquiry, held, confirmed, completed or cancelled |
| Quote | A booking's price from the venue's card, which the family accepts |
| Saait | An auspicious date in the Nepali calendar, when halls are most in demand |
| Function | A family's (or an organisation's) occasion: a wedding, bratabandha, pasni, puja or office party. `Occasion` in code, कार्यक्रम in Nepali (doc 24) |
| Vendor | An organisation that offers services for functions, such as a photographer or a caterer |
| Request | A family's brief for one category of service, posted to matching vendors or sent to chosen ones |
| Offer | A vendor's all-in answer to a request, which the family accepts into a vendor booking |
| Platform fee | Mela's revenue on each ticket sale |
