# 00. Start Here

TicketPulse is a self-serve ticketing platform for festivals and independent events. Organisers set up an event, connect Stripe and start selling in minutes. Buyers get a fast checkout with honest, all-in prices. Festivals get something the cheap tools rarely do well: real payment plans.

**The `docs/` folder in this repository is the single source of truth for people and AI.** Check the relevant doc before planning or working on any feature, and update it in the same commits as the change. There is no other copy of these docs.

Every doc is written so that a person or a Claude session can start from it with no other context.

**Status:** Building Phase 1, backend and dashboard first. The build follows doc 12, in the order set by doc 14, decision 042.

## Read in this order

| # | Doc | Answers |
|---|---|---|
| 01 | Product Vision & Strategy | Why this exists, who it serves, how it makes money |
| 02 | Market Research | Competitors, gaps, and what we borrow from them |
| 03 | Product Requirements | Every feature, by priority and milestone |
| 04 | UX & Design System | How it should look and feel |
| 05 | System Architecture | Tested version set, repo layout, modules, boundaries |
| 06 | Domain Model & Database | Core entities, schema rules, state machines |
| 07 | Critical Flows | Inventory, checkout, payments, refunds, seating, check-in |
| 08 | API Design | REST conventions, contracts, webhooks |
| 09 | Security, Privacy & Compliance | Threat model, controls, UK legal duties |
| 10 | Infrastructure & Operations | Hosting, CI/CD, observability, costs |
| 11 | Engineering Standards | Code rules, testing, definition of done |
| 12 | Roadmap & Delivery Plan | Phases in build order, with exit tests and checklists |
| 13 | AI-Assisted Workflow | How to build this with Claude |
| 14 | Decision Log | Architecture decisions and why they were made |
| 15 | Portfolio & Career Plan | Turning the build into senior-level evidence |
| 16 | Risks & Open Questions | What could go wrong, what is still undecided |
| 17 | Credentials Setup | How to get Google, Apple and Stripe keys, where they go, and how to test them |
| 18 | Codebase Hardening Plan | The pre-launch quality pass: what the audit found, the guardrails, and the phased plan |
| 19 | Owner Test Guide | How to test every built feature, step by step |
| 20 | Known Problems and Open Requests | Everything broken, unfinished, or waiting on the owner |

`runbooks/` holds what to do when something is wrong, from the first deployment to a leaked secret.

`STATUS.md` holds the live state of the build in under 80 lines, because every AI session loads it:
what phase it's in and what comes next. Docs 19 and 20 hold the detail it points at.

## Decisions at a glance

| Area | Decision |
|---|---|
| Product | Self-serve multi-organiser SaaS, UK-first |
| First release includes | Core ticketing, payment plans, reserved seating, public discovery, AI assistant |
| Check-in | Installable web scanner (PWA) at launch, native Expo app afterwards |
| Monorepo | pnpm + Turborepo |
| Frontend | Next.js 16, React 19, HeroUI 3, Tailwind 4 |
| Backend | NestJS 11 modular monolith, plus a worker process from the same codebase |
| Database | PostgreSQL with Prisma 7 |
| Queue and cache | Redis with BullMQ |
| Auth | Better Auth, session cookies, organisations and roles |
| Payments | Stripe Connect, Accounts v2, direct charges with an application fee |
| Hosting | Managed containers plus Vercel, about £30-60 a month to start |
| Language | TypeScript 6 |
| Versions | Newest stable set that works together, with no workarounds. See doc 05 |
| Delivery | AI builds, the owner tests and inspects. Phases in sequence, with no dates |
| Source control | One `main` branch, no PRs. Everything stays local until the release gate in doc 12 |
| Documentation | Markdown in `docs/`, in this repository |
| Repository | Public, under the owner's personal GitHub account |

## Non-negotiable engineering rules

1. **Money is an integer in minor units, with a currency.** Never a float.
2. **The server calculates every price.** The client only displays it.
3. **Inventory can never be oversold.** A database constraint is the final guard.
4. **Every webhook and payment action is idempotent.** Replaying one changes nothing.
5. **Every tenant query is scoped to an organisation**, and tests prove it.
6. **Every endpoint is denied by default** and must declare who may call it.
7. **Headline prices include all mandatory fees.**
8. **Input is validated at every boundary** with a shared schema.
9. **Versions must fit together.** No overrides, forced installs or pre-release versions.
10. **The docs come first.** Read them before working, and update them with the change.
11. **`docs/STATUS.md` changes in every slice commit,** so a new session never needs extra explanation.

## Glossary

| Term | Meaning |
|---|---|
| Organization | A tenant. The business or person selling tickets |
| Member | A user who belongs to an organization, with a role |
| Event | The thing being sold, such as a festival |
| Occurrence | One dated run of an event. Most events have one |
| Category | A group of ticket types, such as VIP or Parking. A heading for buyers and a board column for organisers |
| Ticket type | A sellable item, such as "Weekend Pass". Add-ons, merchandise and parking are ticket types too |
| Add-on | A ticket type that can only be bought alongside another ticket |
| Release | A ticket that goes on sale once an earlier one sells out or ends |
| Option group | Something asked when a ticket is bought, such as T-shirt size or access requirements. It belongs to the event, and many tickets can share it. Screens call it an "option" |
| Choice | One answer in an option group. It can add to the price and have its own stock |
| Inventory pool | Shared capacity that one or more ticket types draw from |
| Hold | A short-lived reservation of capacity during checkout |
| Checkout | A buyer's in-progress purchase, before it becomes an order |
| Order | A completed purchase by one buyer |
| Ticket | One issued admission for one attendee, with a signed QR code. `IssuedTicket` in code |
| Payment plan | An order paid through a deposit and scheduled instalments |
| Scan | One attempt to admit a ticket at the door |
| Platform fee | TicketPulse's revenue on each sale |
