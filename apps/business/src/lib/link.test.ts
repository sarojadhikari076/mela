import { describe, expect, it } from '@jest/globals';

import { linkFragment } from './link';

describe("a link's fragment", () => {
  it("is everything after the '#', from the app's scheme or the web", () => {
    expect(linkFragment('melabusiness://reset-password#a1B2-c3_d4')).toBe('a1B2-c3_d4');
    expect(linkFragment('https://app.melatickets.com/reset-password#a1B2')).toBe('a1B2');
  });

  it('is null for a link without one, an empty one, or no link at all', () => {
    expect(linkFragment('melabusiness://reset-password')).toBeNull();
    expect(linkFragment('melabusiness://reset-password#')).toBeNull();
    expect(linkFragment(null)).toBeNull();
  });
});
