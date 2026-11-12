import type { SeedEvent, SeedTicket } from './event-types.js';

/**
 * Discovery's seed (stream C): artists and venues shared across organisers, in real cities, and
 * listed events on Dhun Live (in rupees, around the valley and beyond) and Saptarangi (in dollars,
 * for Nepalis in Australia). Every name is invented. Nothing here touches Community Picnic or
 * Lantern Rooms (CLAUDE.md).
 */

export const ARTISTS = [
  { slug: 'the-phewa-collective', name: 'The Phewa Collective' },
  { slug: 'asha-gurung', name: 'Asha Gurung' },
  { slug: 'bhairav-rock', name: 'Bhairav Rock' },
  { slug: 'nima-sherpa-quartet', name: 'Nima Sherpa Quartet' },
  { slug: 'yeti-express', name: 'Yeti Express' },
  { slug: 'dj-kanchan', name: 'DJ Kanchan' },
  { slug: 'lalitpur-brass', name: 'Lalitpur Brass Band' },
  { slug: 'sunita-pun', name: 'Sunita Pun' },
] as const;

export const VENUES = [
  {
    slug: 'jhamsikhel-music-hall',
    name: 'Jhamsikhel Music Hall',
    address: 'Jhamsikhel Road',
    city: 'lalitpur',
  },
  {
    slug: 'lakeside-amphitheatre',
    name: 'Lakeside Amphitheatre',
    address: 'Lakeside Road 6',
    city: 'pokhara',
  },
  {
    slug: 'thamel-basement',
    name: 'Thamel Basement',
    address: 'Chaksibari Marg',
    city: 'kathmandu',
  },
  {
    slug: 'potters-square-yard',
    name: "Potters' Square Yard",
    address: 'Talako',
    city: 'bhaktapur',
  },
  {
    slug: 'sauraha-river-stage',
    name: 'Sauraha River Stage',
    address: 'Riverside, Sauraha',
    city: 'chitwan',
  },
  {
    slug: 'marrickville-town-hall',
    name: 'Marrickville Town Hall',
    address: '303 Marrickville Road',
    city: 'sydney',
  },
  {
    slug: 'brunswick-community-hall',
    name: 'Brunswick Community Hall',
    address: '12 Victoria Street',
    city: 'melbourne',
  },
] as const;

type VenueSlug = (typeof VENUES)[number]['slug'];
type ArtistSlug = (typeof ARTISTS)[number]['slug'];

/** A seeded event and where discovery places it. `soonDays` dates it from the day it is seeded. */
export type DiscoverySeed = SeedEvent & {
  citySlug: string;
  venue: VenueSlug;
  lineup: ArtistSlug[];
  featuredRank?: number;
  soonDays?: number;
};

const NEPAL = {
  currency: 'NPR',
  timezone: 'Asia/Kathmandu',
  status: 'PUBLISHED',
  refundPolicy: 'UP_TO_7_DAYS',
} as const;
const SYDNEY = {
  currency: 'AUD',
  timezone: 'Australia/Sydney',
  status: 'PUBLISHED',
  refundPolicy: 'UP_TO_14_DAYS',
} as const;
const MELBOURNE = { ...SYDNEY, timezone: 'Australia/Melbourne' } as const;
const HALL = [{ name: 'Hall', capacity: 400 }];

const paid = (name: string, priceMinor: number): SeedTicket => ({
  name,
  category: 'Entry',
  kind: 'PAID',
  priceMinor,
  pools: ['Hall'],
});

/** Each event's times are its local evening, in UTC. */
export const DHUN_LIVE_EVENTS: DiscoverySeed[] = [
  {
    ...NEPAL,
    name: 'Pokhara Lakeside Live',
    slug: 'pokhara-lakeside-live',
    description: 'Folk rock by the lake at sunset, with the Phewa Collective and Asha Gurung.',
    summary: 'Folk rock by Phewa Lake at sunset.',
    venueName: 'Lakeside Amphitheatre',
    venueAddress: 'Lakeside Road 6',
    city: 'Pokhara',
    eventType: 'GIG',
    soonDays: 3,
    startsAt: '',
    endsAt: '',
    categories: ['Entry'],
    pools: HALL,
    tickets: [paid('General entry', 120_000), paid('Lakeside deck', 250_000)],
    cover: ['#0b3954', '#087e8b'],
    citySlug: 'pokhara',
    venue: 'lakeside-amphitheatre',
    lineup: ['the-phewa-collective', 'asha-gurung'],
    featuredRank: 1,
  },
  {
    ...NEPAL,
    name: 'Bass Valley: Thamel Club Night',
    slug: 'bass-valley-thamel',
    description: 'A late night of bass and electronica in a Thamel basement.',
    summary: 'Bass and electronica, late, in Thamel.',
    venueName: 'Thamel Basement',
    venueAddress: 'Chaksibari Marg',
    city: 'Kathmandu',
    eventType: 'CLUB_NIGHT',
    minimumAge: 18,
    soonDays: 5,
    startsAt: '',
    endsAt: '',
    categories: ['Entry'],
    pools: HALL,
    tickets: [paid('Entry', 80_000)],
    cover: ['#2b2d42', '#ef233c'],
    citySlug: 'kathmandu',
    venue: 'thamel-basement',
    lineup: ['dj-kanchan'],
  },
  {
    ...NEPAL,
    name: 'Bhaktapur Jatra Nights',
    slug: 'bhaktapur-jatra-nights',
    description: 'Three evenings of brass, drums and dance in the old square. Free to walk in.',
    summary: 'Brass, drums and dance in the old square. Free.',
    venueName: "Potters' Square Yard",
    venueAddress: 'Talako',
    city: 'Bhaktapur',
    eventType: 'FESTIVAL',
    startsAt: '2027-04-12T12:00:00.000Z',
    endsAt: '2027-04-14T16:00:00.000Z',
    categories: ['Entry'],
    pools: HALL,
    tickets: [
      { name: 'Free entry', category: 'Entry', kind: 'FREE', priceMinor: 0, pools: ['Hall'] },
    ],
    cover: ['#7f5539', '#ddb892'],
    citySlug: 'bhaktapur',
    venue: 'potters-square-yard',
    lineup: ['lalitpur-brass', 'sunita-pun'],
    featuredRank: 2,
  },
  {
    ...NEPAL,
    name: 'Chitwan Jungle Beats',
    slug: 'chitwan-jungle-beats',
    description: 'A weekend of music on the river at Sauraha, with camping nearby.',
    summary: 'A riverside weekend of music at Sauraha.',
    venueName: 'Sauraha River Stage',
    venueAddress: 'Riverside, Sauraha',
    city: 'Chitwan',
    eventType: 'FESTIVAL',
    startsAt: '2027-02-19T10:00:00.000Z',
    endsAt: '2027-02-21T16:00:00.000Z',
    categories: ['Entry'],
    pools: HALL,
    tickets: [paid('Weekend pass', 450_000), paid('Day pass', 200_000)],
    cover: ['#344e41', '#a3b18a'],
    citySlug: 'chitwan',
    venue: 'sauraha-river-stage',
    lineup: ['yeti-express', 'bhairav-rock', 'asha-gurung'],
  },
];

export const SAPTARANGI_EVENTS: DiscoverySeed[] = [
  {
    ...SYDNEY,
    name: 'Asha Gurung Live in Sydney',
    slug: 'asha-gurung-live-sydney',
    description: 'Asha Gurung on her first Australian tour, with the Phewa Collective.',
    summary: "Asha Gurung's first Australian tour.",
    venueName: 'Marrickville Town Hall',
    venueAddress: '303 Marrickville Road',
    city: 'Sydney',
    eventType: 'GIG',
    soonDays: 6,
    startsAt: '',
    endsAt: '',
    categories: ['Entry'],
    pools: HALL,
    tickets: [paid('General admission', 5500), paid('Front rows', 8900)],
    cover: ['#3a0ca3', '#f72585'],
    citySlug: 'sydney',
    venue: 'marrickville-town-hall',
    lineup: ['asha-gurung', 'the-phewa-collective'],
    featuredRank: 3,
  },
  {
    ...MELBOURNE,
    name: 'Teej Mela Melbourne',
    slug: 'teej-mela-melbourne',
    description: 'Teej songs, dance and food for the whole family.',
    summary: 'Teej songs, dance and food for the family.',
    venueName: 'Brunswick Community Hall',
    venueAddress: '12 Victoria Street',
    city: 'Melbourne',
    eventType: 'COMMUNITY',
    startsAt: '2027-08-28T06:00:00.000Z',
    endsAt: '2027-08-28T11:00:00.000Z',
    categories: ['Entry'],
    pools: HALL,
    tickets: [paid('Adult', 2500), paid('Child', 1000)],
    cover: ['#9d0208', '#ffba08'],
    citySlug: 'melbourne',
    venue: 'brunswick-community-hall',
    lineup: ['sunita-pun'],
  },
];

/**
 * Events seeded elsewhere, placed and given a lineup here. Dashain Sanjh stays waiting in the
 * console's review queue, which needs something in it; Dhun Nights is listed.
 */
export const PLACED = [
  {
    slug: 'dhun-nights-kathmandu-2027',
    venue: 'jhamsikhel-music-hall',
    lineup: ['bhairav-rock', 'yeti-express', 'nima-sherpa-quartet'],
    list: true,
  },
  {
    slug: 'dashain-sanjh-sydney-2027',
    venue: 'marrickville-town-hall',
    lineup: ['sunita-pun'],
    list: false,
  },
] as const satisfies { slug: string; venue: VenueSlug; lineup: ArtistSlug[]; list: boolean }[];
