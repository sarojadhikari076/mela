import { describe, expect, it } from 'vitest';

import type { EventChoice } from './event-choice';
import { chooseSidebarEvent, shownSidebarEvent } from './sidebar-event';

function event(id: string, slug: string, overrides: Partial<EventChoice> = {}): EventChoice {
  return {
    id,
    slug,
    name: slug,
    status: 'PUBLISHED',
    startsAt: '2027-07-04T18:00:00.000Z',
    coverImageUrl: null,
    startsLabel: 'Sun, 4 Jul 2027',
    ...overrides,
  };
}

const jazz = event('jazz', 'moonlight-jazz-night');
const festival = event('festival', 'riverside-festival-2027');
const dhun = event('dhun', 'dhun-nights-kathmandu-2027');

describe('the event the sidebar holds open (decision 890)', () => {
  const past = event('past', 'last-year', { startsAt: '2025-07-04T18:00:00.000Z' });
  const now = Date.parse('2026-11-19T12:00:00.000Z');

  it('is the one you last had open', () => {
    expect(chooseSidebarEvent([past, jazz, festival], festival.id, now)).toBe(festival.id);
  });

  it('is else the next one coming up, not one already over', () => {
    expect(chooseSidebarEvent([past, jazz, festival], 'gone', now)).toBe(jazz.id);
  });

  it('is none for an organisation with no events', () => {
    expect(chooseSidebarEvent([], undefined, now)).toBeNull();
  });
});

describe('the event the sidebar shows', () => {
  it("is the page's own event, whatever was chosen before", () => {
    expect(
      shownSidebarEvent([jazz, festival], {
        slug: festival.slug,
        chosen: jazz.id,
        fallback: jazz.id,
      }),
    ).toBe(festival);
  });

  it('is the one chosen in the sidebar, over the server’s first choice', () => {
    expect(
      shownSidebarEvent([jazz, festival], {
        slug: undefined,
        chosen: festival.id,
        fallback: jazz.id,
      }),
    ).toBe(festival);
  });

  // The bug: after switching organisation, the sidebar still held the old organisation's event.
  it('is the server’s choice when the one chosen belongs to another organisation', () => {
    expect(shownSidebarEvent([dhun], { slug: undefined, chosen: jazz.id, fallback: dhun.id })).toBe(
      dhun,
    );
  });

  it('is none when the page’s event is not in the list', () => {
    expect(
      shownSidebarEvent([jazz], { slug: dhun.slug, chosen: jazz.id, fallback: jazz.id }),
    ).toBeUndefined();
  });
});
