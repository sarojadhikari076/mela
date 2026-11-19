import { describe, expect, it } from 'vitest';

import {
  CRUMB_LABELS,
  currentEventGroup,
  eventNavGroups,
  eventNavItems,
  isItemActive,
  isWorkspaceItemActive,
  NAV_GROUPS,
  navGroupsFor,
} from './navigation';

const hrefs = (offers: Parameters<typeof navGroupsFor>[0]) =>
  navGroupsFor(offers).flatMap(({ items }) => items.map(({ href }) => href));

const labels = (offers: Parameters<typeof navGroupsFor>[0]) =>
  navGroupsFor(offers).flatMap(({ items }) => items.map(({ label }) => label));

describe('the menus an organisation sees (decisions 670 and 742)', () => {
  it('give one that sells tickets its workspace, with Payouts under Finance', () => {
    expect(hrefs('TICKETS')).toEqual([
      '/',
      '/events',
      '/orders',
      '/audience',
      '/finance',
      '/issues',
      '/settings',
    ]);
  });

  it('leave a venue no page a ticket sale makes', () => {
    const ticketPages = NAV_GROUPS.flatMap(({ items }) =>
      items.filter(({ line }) => line === 'tickets').map(({ href }) => href),
    );

    expect(hrefs('VENUE').filter((href) => ticketPages.includes(href))).toEqual([]);
    expect(hrefs('VENUE')).toEqual(expect.arrayContaining(['/', '/venue', '/settings']));
  });

  it('give an organisation that offers both every page there is, with headings', () => {
    expect(hrefs('BOTH')).toEqual(NAV_GROUPS.flatMap(({ items }) => items.map(({ href }) => href)));
    expect(navGroupsFor('BOTH').filter(({ isLabelled }) => isLabelled)).toHaveLength(2);
    expect(navGroupsFor('TICKETS').some(({ isLabelled }) => isLabelled)).toBe(false);
  });

  it('name no page twice, so one word is one place (UX-8)', () => {
    for (const offers of ['TICKETS', 'VENUE', 'BOTH'] as const) {
      expect(new Set(labels(offers)).size).toBe(labels(offers).length);
    }
  });

  it('never keep a group with nothing in it', () => {
    for (const offers of ['TICKETS', 'VENUE', 'BOTH'] as const) {
      expect(navGroupsFor(offers).every(({ items }) => items.length > 0)).toBe(true);
    }
  });

  it('keep Finance marked on its Payouts tab', () => {
    const finance = NAV_GROUPS.flatMap(({ items }) => items).find(
      ({ href }) => href === '/finance',
    );

    expect(finance && isItemActive(finance, '/payouts')).toBe(true);
    expect(finance && isItemActive(finance, '/orders')).toBe(false);
  });
});

describe('an event’s sections (decisions 743 and 890)', () => {
  it('are six, with every page of an event under one of them', () => {
    const groups = eventNavGroups({ slug: 'dhun-nights', canEdit: true });

    expect(groups.map(({ label }) => label)).toEqual([
      'overview',
      'tickets',
      'orders',
      'people',
      'eventDay',
      'settings',
    ]);
    expect(groups.flatMap(({ pages }) => pages)).toHaveLength(12);
  });

  it('leave out Settings for a role that can’t edit, and switched-off features', () => {
    const groups = eventNavGroups({
      slug: 'dhun-nights',
      canEdit: false,
      features: { guestLists: false, boxOffice: false } as never,
    });
    const pages = groups.flatMap(({ pages: shown }) => shown.map(({ label }) => label));

    expect(groups.map(({ label }) => label)).not.toContain('settings');
    expect(pages).not.toContain('guestList');
    expect(pages).not.toContain('boxOffice');
  });
});

describe('an event in the sidebar (decision 890)', () => {
  const groups = eventNavGroups({ slug: 'dhun-nights', canEdit: true });
  const events = NAV_GROUPS.flatMap(({ items }) => items).find(({ href }) => href === '/events');

  it('marks the section a page is in, whichever of its pages it is', () => {
    expect(currentEventGroup(groups, '/events/dhun-nights/capacity')?.label).toBe('tickets');
    expect(currentEventGroup(groups, '/events/dhun-nights/box-office')?.label).toBe('eventDay');
    expect(currentEventGroup(groups, '/events/dhun-nights')?.label).toBe('overview');
  });

  it('marks no section on Preview, which belongs to none', () => {
    expect(currentEventGroup(groups, '/events/dhun-nights/preview')).toBeUndefined();
  });

  it('leaves Events unmarked inside an event, whose section is marked instead', () => {
    expect(events && isWorkspaceItemActive(events, '/events/dhun-nights/orders')).toBe(false);
    expect(events && isWorkspaceItemActive(events, '/events')).toBe(true);
    expect(events && isWorkspaceItemActive(events, '/events/new')).toBe(true);
    // The bottom bar has no event's links, so it keeps Events marked.
    expect(events && isItemActive(events, '/events/dhun-nights/orders')).toBe(true);
  });
});

describe('the crumbs', () => {
  it('name every page of an event by the word its menu uses', () => {
    const pages = eventNavItems({ slug: 'dhun-nights', canEdit: true }).flatMap(
      ({ href, label }) => {
        const page = href.split('/')[3];

        return page === undefined || page === 'tickets' ? [] : [[page, label]];
      },
    );

    expect(pages.length).toBeGreaterThan(10);
    expect(pages.map(([page]) => [page, CRUMB_LABELS[page ?? '']])).toEqual(pages);
  });
});
