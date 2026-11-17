import { describe, expect, it } from 'vitest';

import { CRUMB_LABELS, eventNavItems, NAV_GROUPS, navGroupsFor } from './navigation';

const hrefs = (offers: Parameters<typeof navGroupsFor>[0]) =>
  navGroupsFor(offers).flatMap(({ items }) => items.map(({ href }) => href));

describe('the menus an organisation sees (decision 670)', () => {
  it('are unchanged for one that sells tickets, as every organisation did before venues', () => {
    expect(navGroupsFor('TICKETS')).toEqual(
      NAV_GROUPS.map(({ label, items }) => ({
        label,
        items: items.filter(({ line }) => line !== 'venue'),
      })).filter(({ items }) => items.length > 0),
    );
    expect(hrefs('TICKETS')).toEqual(expect.arrayContaining(['/events', '/orders', '/payouts']));
  });

  it('leave a venue no page a ticket sale makes', () => {
    const ticketPages = NAV_GROUPS.flatMap(({ items }) =>
      items.filter(({ line }) => line === 'tickets').map(({ href }) => href),
    );

    expect(ticketPages.length).toBeGreaterThan(5);
    expect(hrefs('VENUE').filter((href) => ticketPages.includes(href))).toEqual([]);
    expect(hrefs('VENUE')).toEqual(expect.arrayContaining(['/', '/team', '/settings']));
  });

  it('give an organisation that offers both every page there is', () => {
    expect(hrefs('BOTH')).toEqual(NAV_GROUPS.flatMap(({ items }) => items.map(({ href }) => href)));
  });

  it('show a venue’s halls and prices only where a venue is offered (P1b)', () => {
    expect(hrefs('VENUE')).toContain('/venue');
    expect(hrefs('BOTH')).toContain('/venue');
    expect(hrefs('TICKETS')).not.toContain('/venue');
  });

  it('never show a heading with nothing under it', () => {
    for (const offers of ['TICKETS', 'VENUE', 'BOTH'] as const) {
      expect(navGroupsFor(offers).every(({ items }) => items.length > 0)).toBe(true);
    }
  });
});

describe('the crumbs', () => {
  it('name every page of an event by the word its menu uses', () => {
    const pages = eventNavItems('dhun-nights', true).flatMap(({ href, label }) => {
      const page = href.split('/')[3];

      return page === undefined ? [] : [[page, label]];
    });

    expect(pages.length).toBeGreaterThan(10);
    expect(pages.map(([page]) => [page, CRUMB_LABELS[page ?? '']])).toEqual(pages);
  });
});
