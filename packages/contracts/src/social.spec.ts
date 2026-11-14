import { describe, expect, it } from 'vitest';

import { SOCIAL_VARIABLES, socialLinksFrom } from './social.js';

describe("Mela's links elsewhere", () => {
  it('shows nothing until an account is set', () => {
    expect(socialLinksFrom({})).toEqual([]);
  });

  it('shows each network that is set, in a fixed order, whatever order they are set in', () => {
    expect(
      socialLinksFrom({
        SOCIAL_TIKTOK: 'https://www.tiktok.com/@melatickets',
        SOCIAL_FACEBOOK: 'https://www.facebook.com/melatickets',
      }).map(({ name }) => name),
    ).toEqual(['Facebook', 'TikTok']);
  });

  it('refuses anything but an https address', () => {
    expect(
      socialLinksFrom({
        SOCIAL_FACEBOOK: 'http://facebook.com/melatickets',
        SOCIAL_INSTAGRAM: 'javascript:alert(1)',
        SOCIAL_X: 'melatickets',
      }),
    ).toEqual([]);
  });

  it('names a variable for every network, so a host can read them one by one', () => {
    expect(SOCIAL_VARIABLES).toEqual([
      'SOCIAL_FACEBOOK',
      'SOCIAL_INSTAGRAM',
      'SOCIAL_TIKTOK',
      'SOCIAL_YOUTUBE',
      'SOCIAL_X',
      'SOCIAL_LINKEDIN',
    ]);
  });
});
