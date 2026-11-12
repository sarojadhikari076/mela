import { describe, expect, it } from 'vitest';

import { CRUMB_LABELS, eventNavItems } from './navigation';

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
