import type { EventView, PoolView, TicketTypeView } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { eventCardFor, type EventCardWords } from './event-card';

/** Says the key and its values, so a test reads which words the card asked for. */
const say = (key: string, values?: Record<string, unknown>) =>
  values ? `${key}(${Object.values(values).join(',')})` : key;

const WORDS = {
  labels: say,
  summary: say,
  countdown: say,
  detail: say,
} as unknown as EventCardWords;

const NOW = Date.parse('2026-11-19T12:00:00.000Z');

function event(overrides: Partial<EventView> = {}): EventView {
  return {
    id: 'jazz',
    slug: 'moonlight-jazz-night',
    name: 'Moonlight Jazz Night',
    status: 'PUBLISHED',
    publishAt: null,
    venueName: 'The Assembly Rooms',
    city: 'Bath',
    timezone: 'Europe/London',
    startsAt: '2027-03-12T19:30:00.000Z',
    endsAt: '2027-03-12T23:00:00.000Z',
    coverImageUrl: null,
    isListed: false,
    discovery: 'PENDING',
    takedown: null,
    ...overrides,
  } as EventView;
}

const POOL = { id: 'room', name: 'Main room', capacity: 120, sold: 47, held: 3 } as PoolView;

function ticket(overrides: Partial<TicketTypeView> = {}): TicketTypeView {
  return {
    id: 'standard',
    name: 'Standard',
    status: 'ACTIVE',
    salesState: 'ON_SALE',
    salesEndsAt: null,
    stock: { capacity: 120, sold: 47, held: 3 },
    ...overrides,
  } as TicketTypeView;
}

const card = (overrides: Partial<Parameters<typeof eventCardFor>[0]> = {}) =>
  eventCardFor({
    event: event(),
    pools: [POOL],
    tickets: [ticket()],
    now: NOW,
    language: 'en',
    words: WORDS,
    ...overrides,
  });

describe("the breadcrumb's event card (decision 892)", () => {
  it('links to the overview and says where and when', () => {
    expect(card().href).toBe('/events/moonlight-jazz-night');
    expect(card().place).toBe('The Assembly Rooms, Bath');
    expect(card().when.text).toContain('12 Mar 2027');
  });

  it('says sold of capacity from the pool, as the overview does, and the countdown', () => {
    expect(card().facts).toEqual([
      { label: 'kpis.sold', value: 'cardSold(47,120)' },
      { label: 'startsIn', value: 'days(114)' },
    ]);
  });

  it('shows no figure of nought on a draft (decision 746)', () => {
    expect(card({ event: event({ status: 'DRAFT' }) }).facts.map(({ label }) => label)).toEqual([
      'startsIn',
    ]);
  });

  it('says when sales end, when the first ticket stops selling before the event', () => {
    const tickets = [
      ticket({ salesEndsAt: '2027-03-01T12:00:00.000Z' }),
      ticket({ id: 'later', salesEndsAt: '2027-03-10T12:00:00.000Z' }),
    ];

    expect(card({ tickets }).facts.map(({ label }) => label)).toEqual([
      'kpis.sold',
      'salesEnd',
      'startsIn',
    ]);
    expect(card({ tickets }).facts[1]?.value).toContain('1 Mar 2027');
  });

  it('carries the listing chip only while Mela lists the event', () => {
    expect(card().chips).toHaveLength(1);
    expect(card({ event: event({ isListed: true, discovery: 'APPROVED' }) }).chips).toHaveLength(2);
  });
});
