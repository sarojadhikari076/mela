import type { EventType, RefundPolicy } from '@ticketpulse/contracts';

type SeedTicket = {
  name: string;
  category: string;
  description?: string;
  kind: 'PAID' | 'FREE' | 'DONATION';
  priceMinor: number;
  pools?: string[];
  ownCapacity?: number;
  ownSold?: number;
  /** Reaches events seeded before this ticket existed. Existing events otherwise stay as they are. */
  addedLater?: boolean;
  itemType?: 'ADMISSION' | 'MERCHANDISE' | 'PARKING' | 'CAMPING' | 'FOOD_AND_DRINK' | 'UPGRADE';
  saleMode?: 'STANDALONE' | 'ADD_ON';
  status?: 'DRAFT' | 'ACTIVE' | 'PAUSED';
  visibility?: 'PUBLIC' | 'HIDDEN_WHEN_UNAVAILABLE' | 'UNLISTED' | 'STAFF_ONLY';
  salesStartsAt?: string;
  salesEndsAt?: string;
  validFrom?: string;
  validUntil?: string;
  releaseAfter?: string;
  maxPerOrder?: number;
  maxPerParent?: number;
  minimumAge?: number;
  parents?: string[];
};

export type SeedOption = {
  name: string;
  description?: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'TEXT';
  scope?: 'PER_ITEM' | 'PER_ORDER';
  isRequired?: boolean;
  isSensitive?: boolean;
  tickets: string[];
  choices?: { name: string; priceChangeMinor?: number; capacity?: number; sold?: number }[];
};

/** Two colours for generated artwork, so screens show real images without any stored files. */
export type SeedArt = [from: string, to: string];

export type SeedEvent = {
  cover?: SeedArt;
  logo?: SeedArt;
  ticketImages?: Record<string, SeedArt>;
  name: string;
  slug: string;
  description: string;
  venueName: string;
  venueAddress: string;
  city: string;
  status?: 'DRAFT' | 'PUBLISHED';
  eventType?: EventType;
  summary?: string;
  minimumAge?: number;
  refundPolicy?: RefundPolicy;
  startsAt: string;
  endsAt: string;
  categories: string[];
  pools: { name: string; capacity: number; sold?: number; held?: number }[];
  tickets: SeedTicket[];
  options?: SeedOption[];
};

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
  // The full state. Everything a festival can have, and the only event with enough orders to read
  // a chart from.
  {
    cover: ['#d9480f', '#5f3dc4'],
    logo: ['#e03131', '#f59f00'],
    ticketImages: {
      'Festival T-Shirt': ['#1864ab', '#0b7285'],
      'Festival Hoodie': ['#2b8a3e', '#364fc7'],
    },
    name: 'Riverside Festival 2027',
    slug: 'riverside-festival-2027',
    description: 'Three days of music, food and camping by the river.',
    eventType: 'FESTIVAL',
    summary: 'Three days of music, food and camping in Bristol.',
    refundPolicy: 'UP_TO_14_DAYS',
    venueName: 'Riverside Park',
    venueAddress: '1 River Road',
    city: 'Bristol',
    status: 'PUBLISHED',
    startsAt: '2027-07-02T15:00:00.000Z',
    endsAt: '2027-07-04T21:00:00.000Z',
    categories: ['General admission', 'VIP', 'Camping', 'Parking', 'Merchandise', 'Access'],
    pools: [
      { name: 'Site capacity', capacity: 5000, sold: 1240, held: 18 },
      { name: 'Camping', capacity: 800, sold: 310 },
    ],
    tickets: [
      {
        name: 'Early Bird Weekend',
        category: 'General admission',
        description: 'Our lowest price, for the first 500 people.',
        kind: 'PAID',
        priceMinor: 8500,
        pools: ['Site capacity'],
        ownCapacity: 500,
        ownSold: 500,
      },
      {
        name: 'Weekend Pass',
        category: 'General admission',
        description: 'Entry for all three days.',
        kind: 'PAID',
        priceMinor: 12000,
        pools: ['Site capacity'],
        releaseAfter: 'Early Bird Weekend',
      },
      {
        name: 'Final Release Weekend',
        category: 'General admission',
        kind: 'PAID',
        priceMinor: 14000,
        pools: ['Site capacity'],
        releaseAfter: 'Weekend Pass',
      },
      {
        name: 'Saturday Day Pass',
        category: 'General admission',
        description: 'Saturday only, from 10am until the last act.',
        kind: 'PAID',
        priceMinor: 6500,
        pools: ['Site capacity'],
        salesStartsAt: '2027-03-01T10:00:00.000Z',
        validFrom: '2027-07-03T09:00:00.000Z',
        validUntil: '2027-07-03T23:00:00.000Z',
      },
      {
        name: 'Sunday Day Pass',
        category: 'General admission',
        description: 'Sunday only, from 10am until the last act.',
        kind: 'PAID',
        priceMinor: 6500,
        pools: ['Site capacity'],
        salesStartsAt: '2027-03-01T10:00:00.000Z',
        validFrom: '2027-07-04T09:00:00.000Z',
        validUntil: '2027-07-04T21:00:00.000Z',
      },
      {
        name: 'VIP Weekend',
        category: 'VIP',
        description: 'Private bar, viewing deck and fast-track entry. Over 18s only.',
        kind: 'PAID',
        priceMinor: 22000,
        pools: ['Site capacity'],
        ownCapacity: 300,
        ownSold: 112,
        minimumAge: 18,
      },
      {
        name: 'Backstage Tour',
        category: 'VIP',
        description: 'A guided tour on Saturday afternoon.',
        kind: 'PAID',
        priceMinor: 3500,
        itemType: 'UPGRADE',
        saleMode: 'ADD_ON',
        ownCapacity: 40,
        ownSold: 40,
        maxPerParent: 1,
        parents: ['VIP Weekend'],
      },
      {
        name: 'Weekend + Camping',
        category: 'Camping',
        description: 'Entry for all three days, with a camping pitch.',
        kind: 'PAID',
        priceMinor: 16000,
        pools: ['Site capacity', 'Camping'],
      },
      {
        name: 'Campervan Pitch',
        category: 'Camping',
        description: 'A hard-standing pitch. Up to 7.5 tonnes.',
        kind: 'PAID',
        priceMinor: 6000,
        itemType: 'CAMPING',
        saleMode: 'ADD_ON',
        ownCapacity: 60,
        ownSold: 22,
        salesEndsAt: '2027-06-20T22:59:00.000Z',
      },
      {
        name: 'Weekend Parking',
        category: 'Parking',
        description: 'A space in the main car park for the whole weekend.',
        kind: 'PAID',
        priceMinor: 1500,
        itemType: 'PARKING',
        saleMode: 'ADD_ON',
        ownCapacity: 900,
        ownSold: 266,
      },
      {
        name: 'Blue Badge Parking',
        category: 'Parking',
        description:
          'Step-free spaces beside the accessible entrance. Free for Blue Badge holders.',
        kind: 'FREE',
        priceMinor: 0,
        itemType: 'PARKING',
        saleMode: 'ADD_ON',
        ownCapacity: 40,
        ownSold: 9,
        maxPerParent: 1,
      },
      {
        name: 'Festival T-Shirt',
        category: 'Merchandise',
        description: 'Collect from the merch tent. Printed on organic cotton.',
        kind: 'PAID',
        priceMinor: 2500,
        itemType: 'MERCHANDISE',
        saleMode: 'ADD_ON',
        ownCapacity: 400,
        ownSold: 145,
      },
      {
        name: 'Festival Hoodie',
        category: 'Merchandise',
        description: 'Heavyweight, with the 2027 line-up on the back.',
        kind: 'PAID',
        priceMinor: 4500,
        itemType: 'MERCHANDISE',
        saleMode: 'ADD_ON',
        ownCapacity: 200,
        ownSold: 61,
      },
      {
        name: 'Tote Bag',
        category: 'Merchandise',
        kind: 'PAID',
        priceMinor: 1200,
        itemType: 'MERCHANDISE',
        saleMode: 'ADD_ON',
        status: 'PAUSED',
        ownCapacity: 150,
      },
      {
        name: 'Personal Assistant',
        category: 'Access',
        description: 'Free for one essential companion with any ticket.',
        kind: 'FREE',
        priceMinor: 0,
        saleMode: 'ADD_ON',
        pools: ['Site capacity'],
        maxPerParent: 1,
      },
      {
        name: 'Volunteer',
        category: 'Access',
        description: 'Issued by the volunteer team.',
        kind: 'FREE',
        priceMinor: 0,
        pools: ['Site capacity'],
        visibility: 'STAFF_ONLY',
      },
    ],
    options: [
      {
        name: 'T-shirt size',
        type: 'SINGLE_CHOICE',
        isRequired: true,
        tickets: ['Festival T-Shirt'],
        choices: [
          { name: 'Small', capacity: 80, sold: 30 },
          { name: 'Medium', capacity: 140, sold: 62 },
          { name: 'Large', capacity: 120, sold: 41 },
          { name: 'XXL', priceChangeMinor: 200, capacity: 60, sold: 12 },
        ],
      },
      {
        name: 'Access requirements',
        description: 'Tell us what you need, so we can plan for it.',
        type: 'MULTIPLE_CHOICE',
        isSensitive: true,
        tickets: ['Weekend Pass', 'Weekend + Camping', 'VIP Weekend'],
        choices: [
          { name: 'Wheelchair space', capacity: 24, sold: 9 },
          { name: 'Step-free route' },
          { name: 'Hearing loop' },
          { name: 'British Sign Language interpreter' },
          { name: 'Assistance dog' },
        ],
      },
      {
        name: 'Dietary needs',
        description: 'For the VIP dinner on Saturday.',
        type: 'MULTIPLE_CHOICE',
        isSensitive: true,
        tickets: ['VIP Weekend'],
        choices: [
          { name: 'Vegetarian' },
          { name: 'Vegan' },
          { name: 'Halal' },
          { name: 'Gluten free' },
          { name: 'Nut allergy' },
        ],
      },
      {
        name: 'Vehicle registration',
        type: 'TEXT',
        isRequired: true,
        tickets: ['Weekend Parking', 'Blue Badge Parking', 'Campervan Pitch'],
      },
      {
        name: 'How did you hear about us?',
        type: 'SINGLE_CHOICE',
        scope: 'PER_ORDER',
        tickets: ['Weekend Pass', 'Weekend + Camping', 'VIP Weekend'],
        choices: [{ name: 'Friends' }, { name: 'Social media' }, { name: 'Came last year' }],
      },
    ],
  },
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
