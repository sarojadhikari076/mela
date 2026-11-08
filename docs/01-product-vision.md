# 01. Product Vision & Strategy

## Vision

The ticketing platform independent organisers actually enjoy using, and the fairest way for fans to buy.

## Positioning

**For** festival and independent event organisers in the UK\
**who** need more than a basic ticket shop but can't justify enterprise ticketing,\
**Mela** is a self-serve platform\
**that** handles the hard parts of festival sales — add-ons, capacity limits and door operations today, payment plans at doc 12's Phase 5 —\
**unlike** high-fee marketplaces that own the customer, or low-fee tools that stop at the basics.

## Goals

| Goal | How we will know |
|---|---|
| Organisers can self-serve | Sign-up to first published event in under 15 minutes, without help |
| Buyers finish checkout | Mobile checkout in under 90 seconds, with completion tracked from launch |
| It is reliable under pressure | Zero oversells, and on-sale load targets met in published test results |
| It earns real usage | 10 organisers and £50k of ticket sales after launch |
| It proves senior capability | Public repo, case study and test results that hold up in interviews |

The usage numbers are targets to steer by. They are not forecasts.

## Users

| Persona | Needs | Pain today |
|---|---|---|
| **Festival organiser** | Payment plans, add-ons, camping and parking capacity, volunteer and guest tickets | Stitches together several tools, or pays high fees |
| **Independent promoter** | Quick setup, promo codes, a branded page, sales data | Marketplaces own the customer relationship |
| **Community or charity organiser** | Free or low-cost events, simple check-in, donations | Most tools feel heavy and expensive |
| **Buyer** | Trust, clear prices, Apple Pay, easy ticket access | Surprise fees, and tickets lost in email |
| **Door staff** | A fast scanner that works with poor signal | Unreliable festival-site connectivity |

## Wedge and expansion

1. **Wedge:** multi-day festivals of 500 to 10,000 people. They need payment plans and shared capacity, and they sell for many months.
2. **Expand:** the same tools serve conferences, club nights, workshops and seated venues.
3. **Later:** recurring events, memberships, multi-currency and EU expansion.

## Differentiators

This is the strategy, not the build state. Of the seven below, **3, 4 and 5 are built**; 1 is doc
12's Phase 5, 6 is after launch, and 2 and 7 are properties of what exists. Doc 00's table and
`STATUS.md` say what is in the code.

1. **Payment plans built in.** Deposits, schedules, retries and clear buyer self-service, all configured by the organiser.
2. **All-in pricing by default.** Compliance becomes a selling point.
3. **Capacity that matches reality.** Shared pools let one site limit cover many ticket types.
4. **Organisers own their audience.** Export everything, with no lock-in.
5. **Door tools that survive bad signal.** Offline-tolerant scanning.
6. **Fan-friendly resale.** Face-value transfers and waitlists come after launch, ahead of the planned UK resale cap.
7. **Quality.** A modern, fast, accessible product that feels a generation newer than the incumbents.

## Business model

This is a hypothesis to test with early organisers.

| Plan | Price | Notes |
|---|---|---|
| Free events | Free | Builds supply and word of mouth |
| Standard | 1.5% + 35p per paid ticket, capped at £5 | Stripe's processing is charged on top |
| Payment plans | Extra 1% on plan orders | Reflects extra cost and risk |
| Later: Pro | Monthly subscription | Custom domains, API, advanced reporting |

On a £20 ticket the Standard fee is 65p, or 3.25%, before processing. That sits below most percentage-based platforms and close to flat per-ticket tools, while including festival features.

Organisers choose whether to absorb the fee or pass it to the buyer. Either way, the buyer sees one all-in price from the first screen.

## Design partner

The first design partner is a multi-day festival with camping, add-ons, payment plans and
donations, so it exercises nearly every differentiator. It is deliberately not named here:
this repository is public and nothing has been signed, so naming a prospective customer is
theirs to do, not ours.

The plan is to onboard it for its **2028** sales cycle, after its August 2027 event. A smaller real event should run on the platform first, to prove it before a large sale depends on it.

## Principles

1. **Trust beats cleverness.** Ticketing handles people's money and plans.
2. **Boring at the core, delightful at the edge.** Simple, proven infrastructure. Careful, polished experiences.
3. **Mobile first for buyers, desktop first for organisers.**
4. **Every feature must work for the third organiser, not just the first.** Nothing is hard-coded to one event.
5. **Ship thin vertical slices.** Each slice works end to end before the next one starts.

## What we are not building

- Enterprise venue contracts or box-office hardware
- Our own payment processing or crypto
- A generic event-management suite for agendas, speakers and exhibitors
- A social network for fans
- Dynamic surge pricing, which conflicts with the fair-pricing position
