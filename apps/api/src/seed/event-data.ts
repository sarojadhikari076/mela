import type { SeedEvent } from './event-types.js';
import { RIVERSIDE_FESTIVAL } from './riverside-festival.js';

export type { SeedArt, SeedEvent, SeedOption } from './event-types.js';

/**
 * Three events, one for each state a screen has to work in, so every one of them can be looked at
 * without making data by hand:
 *
 * - **Riverside Festival 2027** is full. Published and most of the way through its on-sale, with
 *   six categories, releases, add-ons, merchandise, options, 1,240 places sold, guests, promo
 *   codes, gates, attendee reports and artwork. This is the one that fills a chart.
 * - **Moonlight Jazz Night** is partial. Published, a small room, a handful of tickets and 40
 *   places sold: enough to be real, little enough to read at a glance.
 * - **Community Picnic** is empty. A draft with nothing set up, so the readiness checklist, the
 *   ticket board's empty columns and "Add tickets" can all be seen as a new organiser sees them.
 *
 * `Lantern Rooms`, the owner's second organisation, is emptier still: it has no events at all.
 */
export const EVENTS: SeedEvent[] = [
  RIVERSIDE_FESTIVAL,
  // The partial state. A real event with a few tickets and modest sales, where every figure on a
  // page can be checked by counting.
  {
    cover: ['#1c2541', '#6741d9'],
    name: 'Moonlight Jazz Night',
    slug: 'moonlight-jazz-night',
    description: 'An evening of live jazz in an intimate room.',
    eventType: 'GIG',
    summary: 'Live jazz in Bath.',
    minimumAge: 18,
    refundPolicy: 'UP_TO_7_DAYS',
    venueName: 'The Assembly Rooms',
    venueAddress: '12 Bennett Street',
    city: 'Bath',
    // Published, because buyers and the door app need a second live event, and the browser suite
    // used to rely on someone having published this one by hand in a shared database.
    status: 'PUBLISHED',
    startsAt: '2027-03-12T19:30:00.000Z',
    endsAt: '2027-03-12T22:30:00.000Z',
    categories: ['Seats', 'Extras'],
    // Sold and on-hold counts are set by hand until checkout exists, so these screens have
    // something to show, and capacity can be tested against them.
    pools: [{ name: 'Main room', capacity: 120, sold: 40, held: 3 }],
    tickets: [
      { name: 'Standard', category: 'Seats', kind: 'PAID', priceMinor: 2500, pools: ['Main room'] },
      {
        name: 'Concession',
        category: 'Seats',
        description: 'For students, under 25s and people claiming benefits.',
        kind: 'PAID',
        priceMinor: 1500,
        pools: ['Main room'],
      },
      {
        name: 'Free Pre-show Talk',
        category: 'Seats',
        description: 'A short talk with the band before doors.',
        kind: 'FREE',
        priceMinor: 0,
        ownCapacity: 5000,
        addedLater: true,
      },
      {
        name: 'Interval Drink',
        category: 'Extras',
        kind: 'PAID',
        priceMinor: 650,
        itemType: 'FOOD_AND_DRINK',
        saleMode: 'ADD_ON',
        ownCapacity: 100,
      },
    ],
  },
  // The empty state: a draft with no capacity, no categories and no tickets, and no refund policy,
  // so its checklist still has work to do. Leave it empty — it is the only place these screens can
  // be seen with nothing in them.
  {
    name: 'Community Picnic',
    slug: 'community-picnic',
    description: 'A free afternoon in the park. Donations welcome.',
    eventType: 'COMMUNITY',
    venueName: 'Victoria Park',
    venueAddress: 'Park Lane',
    city: 'Bristol',
    startsAt: '2027-05-16T11:00:00.000Z',
    endsAt: '2027-05-16T16:00:00.000Z',
    categories: [],
    pools: [],
    tickets: [],
  },
];
