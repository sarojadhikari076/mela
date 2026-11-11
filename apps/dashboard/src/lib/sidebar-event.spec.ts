import { describe, expect, it } from 'vitest';

import { shownSidebarEvent, type SidebarEvent } from './sidebar-event';

function event(id: string, slug: string): SidebarEvent {
  return {
    id,
    slug,
    name: slug,
    status: 'PUBLISHED',
    startsAt: '2027-07-04T18:00:00.000Z',
    coverImageUrl: null,
    startsLabel: 'Sun, 4 Jul 2027',
  };
}

const jazz = event('jazz', 'moonlight-jazz-night');
const festival = event('festival', 'riverside-festival-2027');
const dhun = event('dhun', 'dhun-nights-kathmandu-2027');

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
