import { describe, expect, it } from '@jest/globals';
import { BUSINESS_ANDROID_PATHS } from '@mela/contracts';

// The file is `app.config.ts`: `.config` is part of its name, not an extension to drop.
// eslint-disable-next-line import-x/extensions
import appConfig from '../../app.config';

import { appPathForLink, linkFragment } from './link';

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

describe('a link into the app (decision 1002)', () => {
  const BOOKING = '019a0000-0000-7000-8000-000000000003';
  const UTSAV = '019a0000-0000-7000-8000-0000000000a1';

  it('opens a dashboard venue page at the app’s own screen, by its address or the app’s scheme', () => {
    expect(appPathForLink(`https://app.melatickets.com/venue/bookings/${BOOKING}`)).toBe(
      `/booking/${BOOKING}`,
    );
    expect(appPathForLink('https://app.melatickets.com/venue/calendar?month=2083-08')).toBe(
      '/calendar',
    );
    expect(appPathForLink(`melabusiness://venue/functions/${BOOKING}`)).toBe(
      `/function/${BOOKING}`,
    );
    expect(appPathForLink('/venue/money')).toBe('/money');
  });

  it('switches to a team email’s organisation before its venue page', () => {
    const link = `https://app.melatickets.com/switch?org=${UTSAV}&to=${encodeURIComponent(
      `/venue/bookings/${BOOKING}`,
    )}`;

    expect(appPathForLink(link)).toBe(
      `/switch?org=${UTSAV}&to=${encodeURIComponent(`/booking/${BOOKING}`)}`,
    );
  });

  it('leaves every other link as it came, its token kept', () => {
    for (const link of [
      'https://app.melatickets.com/reset-password#a1B2',
      'melabusiness://invite#c3D4',
      `melabusiness://booking/${BOOKING}`,
      'https://app.melatickets.com/switch?org=x&to=/issues',
      'https://evil.example/venue/bookings',
      'not a link at all',
    ]) {
      expect(appPathForLink(link)).toBe(link);
    }
  });

  /** The config as a build sees it, with or without Mela's Apple team (Node keeps env as text). */
  const configFor = (teamId = '') => {
    const before = process.env.APPLE_TEAM_ID;

    process.env.APPLE_TEAM_ID = teamId;

    try {
      return appConfig({ config: {} } as Parameters<typeof appConfig>[0]);
    } finally {
      if (before === undefined) {
        delete process.env.APPLE_TEAM_ID;
      } else {
        process.env.APPLE_TEAM_ID = before;
      }
    }
  };

  it('is claimed on Android at the paths the dashboard says the app opens', () => {
    const data = configFor().android?.intentFilters?.flatMap((filter) => filter.data ?? []) ?? [];

    expect(data.map((each) => each.pathPrefix).filter(Boolean)).toEqual(
      BUSINESS_ANDROID_PATHS.prefixes,
    );
    expect(data.map((each) => each.path).filter(Boolean)).toEqual(BUSINESS_ANDROID_PATHS.paths);
  });

  it('is claimed on iOS only by a build with Mela’s Apple team, which Xcode needs to sign it', () => {
    expect(configFor('ABCDE12345').ios?.associatedDomains).toEqual([
      'applinks:app.melatickets.com',
      'webcredentials:app.melatickets.com',
    ]);
    expect(configFor('').ios?.associatedDomains).toBeUndefined();
  });
});
