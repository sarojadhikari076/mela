import { describe, expect, it } from 'vitest';

import {
  androidAssetLinks,
  appleAppSiteAssociation,
  businessAppPath,
  isAndroidCertFingerprint,
  isAppleTeamId,
  melaAndroidAssetLinks,
  melaAppleAppSiteAssociation,
  MELA_ANDROID_PATHS,
  melaAppPath,
} from './native-links.js';

const TEAM = 'ABCDE12345';
const FINGERPRINT = Array.from({ length: 32 }, () => 'AB').join(':');

describe('links into Mela Business (decision 1002)', () => {
  it('tells Apple which of the dashboard’s paths the app opens, and shares its passwords', () => {
    const file = appleAppSiteAssociation(TEAM);

    expect(file.applinks.details).toEqual([
      {
        appIDs: ['ABCDE12345.com.melatickets.business'],
        components: [
          { '/': '/venue' },
          { '/': '/venue/*' },
          { '/': '/reset-password' },
          { '/': '/invite' },
          { '/': '/switch', '?': { to: '/venue*' } },
        ],
      },
    ]);
    expect(file.webcredentials.apps).toEqual(['ABCDE12345.com.melatickets.business']);
  });

  it('tells Android the app may open the dashboard’s links and its saved sign-ins', () => {
    expect(androidAssetLinks([FINGERPRINT])).toEqual([
      {
        relation: [
          'delegate_permission/common.handle_all_urls',
          'delegate_permission/common.get_login_creds',
        ],
        target: {
          namespace: 'android_app',
          package_name: 'com.melatickets.business',
          sha256_cert_fingerprints: [FINGERPRINT],
        },
      },
    ]);
  });

  it('takes only a real team id and certificate fingerprint', () => {
    expect(isAppleTeamId(TEAM)).toBe(true);
    expect(isAppleTeamId('abcde12345')).toBe(false);
    expect(isAppleTeamId('ABCDE1234')).toBe(false);
    expect(isAndroidCertFingerprint(FINGERPRINT)).toBe(true);
    expect(isAndroidCertFingerprint('AB:CD')).toBe(false);
  });

  it('opens each dashboard page at the app’s own screen for it', () => {
    const id = '019a0000-0000-7000-8000-000000000003';

    expect(businessAppPath('/venue')).toBe('/');
    expect(businessAppPath('/venue/calendar')).toBe('/calendar');
    expect(businessAppPath('/venue/bookings')).toBe('/bookings');
    expect(businessAppPath(`/venue/bookings/${id}`)).toBe(`/booking/${id}`);
    expect(businessAppPath('/venue/functions')).toBe('/functions');
    expect(businessAppPath(`/venue/functions/${id}`)).toBe(`/function/${id}`);
    expect(businessAppPath('/venue/money')).toBe('/money');
  });

  it('opens a venue page the app has no screen for at the venue’s day, and nothing else', () => {
    expect(businessAppPath('/venue/setup')).toBe('/');
    expect(businessAppPath('/venue/bookings/not-an-id')).toBe('/bookings');
    expect(businessAppPath('/events')).toBeNull();
    expect(businessAppPath('/reset-password')).toBeNull();
  });
});

describe('links into Mela (decision 1040)', () => {
  it('opens each storefront page Mela has a screen for, in either language', () => {
    expect(melaAppPath('/e/riverside-festival-2027')).toBe('/event/riverside-festival-2027');
    expect(melaAppPath('/ne/e/dhun-nights')).toBe('/event/dhun-nights');
    expect(melaAppPath('/o/dhun-live')).toBe('/organiser/dhun-live');
    expect(melaAppPath('/artists/dj-kanchan')).toBe('/artist/dj-kanchan');
    expect(melaAppPath('/venues/thamel-basement')).toBe('/venue/thamel-basement');
    expect(melaAppPath('/cities/pokhara')).toBe('/city/pokhara');
    expect(melaAppPath('/events', '?when=weekend&city=pokhara')).toBe(
      '/events?when=weekend&city=pokhara',
    );
    expect(melaAppPath('/find-tickets')).toBe('/find-tickets');
  });

  it('takes an order’s token from the fragment to its screen, never into an address', () => {
    expect(melaAppPath('/orders/ML-3RBK8B', '', '#abc.def')).toBe('/order/ML-3RBK8B?token=abc.def');
    expect(melaAppPath('/orders/ML-3RBK8B')).toBe('/order/ML-3RBK8B');
  });

  it('leaves an event’s checkout and help, and every page it has no screen for, to the web', () => {
    expect(melaAppPath('/e/riverside/checkout/019a0000')).toBeNull();
    expect(melaAppPath('/e/riverside/help')).toBeNull();
    expect(melaAppPath('/e/Not A Slug')).toBeNull();
    expect(melaAppPath('/')).toBeNull();
  });

  it('tells Apple the same, excluding an event’s own pages before claiming its page', () => {
    const [details] = melaAppleAppSiteAssociation(TEAM).applinks.details;

    expect(details?.appIDs).toEqual(['ABCDE12345.com.melatickets.app']);
    expect(details?.components.slice(0, 6)).toEqual([
      { '/': '/e/*/*', exclude: true },
      { '/': '/ne/e/*/*', exclude: true },
      { '/': '/a/*/screen', exclude: true },
      { '/': '/ne/a/*/screen', exclude: true },
      { '/': '/e/*' },
      { '/': '/ne/e/*' },
    ]);
    expect(details?.components).toContainEqual({ '/': '/orders/*' });

    const abroad = details?.components.findIndex(({ '/': path }) => path === '/a/*') ?? -1;
    const screen = details?.components.findIndex(({ '/': path }) => path === '/a/*/screen') ?? -1;

    expect(details?.components[screen]).toEqual({ '/': '/a/*/screen', exclude: true });
    expect(screen).toBeLessThan(abroad);
    expect(details?.components).toEqual(
      expect.arrayContaining(
        ['/f', '/f/*', '/q/*', '/receipts/*', '/i/*', '/ne/f/*', '/ne/i/*'].map((path) => ({
          '/': path,
        })),
      ),
    );
    expect(melaAndroidAssetLinks([FINGERPRINT])[0]?.target.package_name).toBe(
      'com.melatickets.app',
    );
  });
});

describe('a family’s and its guests’ links into Mela (B5)', () => {
  const BOOKING = '019a0000-0000-7000-8000-000000000001';
  const ABROAD_KEY = 'AbCdEfGhIjKlMnOpQrStUv';

  it('opens My functions, a family’s page and each of its own pages, in either language', () => {
    expect(melaAppPath('/f')).toBe('/functions');
    expect(melaAppPath('/ne/f')).toBe('/functions');
    expect(melaAppPath(`/ne/f/${BOOKING}`)).toBe(`/function/${BOOKING}`);
    expect(melaAppPath(`/f/${BOOKING}/table`)).toBe(`/function/${BOOKING}/table`);
    expect(melaAppPath(`/ne/f/${BOOKING}/gifts`)).toBe(`/function/${BOOKING}/gifts`);
    expect(melaAppPath(`/f/${BOOKING}/abroad`)).toBe(`/function/${BOOKING}/abroad`);
  });

  it('takes a quote’s, a receipt’s and an invitation’s key from the fragment into the app alone', () => {
    expect(melaAppPath(`/ne/q/${BOOKING}`, '', '#q.key')).toBe(`/quote/${BOOKING}?token=q.key`);
    expect(melaAppPath(`/receipts/${BOOKING}`, '', '#r.key')).toBe(
      `/receipt/${BOOKING}?token=r.key`,
    );
    expect(melaAppPath(`/ne/i/${BOOKING}`, '?utm=x', '#i.key')).toBe(
      `/invitation/${BOOKING}?token=i.key`,
    );
    expect(melaAppPath(`/i/${BOOKING}`)).toBe(`/invitation/${BOOKING}`);
  });

  it('opens the page from abroad by its key, and leaves the hall’s screen to the TV’s browser', () => {
    expect(melaAppPath(`/ne/a/${ABROAD_KEY}`)).toBe(`/abroad/${ABROAD_KEY}`);
    expect(melaAppPath(`/a/${ABROAD_KEY}/screen`)).toBeNull();
    expect(melaAppPath('/a/too-short')).toBeNull();
  });

  it('leaves anything that isn’t one of these pages to the web', () => {
    expect(melaAppPath('/f/not-a-booking')).toBeNull();
    expect(melaAppPath(`/f/${BOOKING}/elsewhere`)).toBeNull();
    expect(melaAppPath(`/f/${BOOKING}/table/more`)).toBeNull();
    expect(melaAppPath('/q/not-a-quote', '', '#t')).toBeNull();
    expect(melaAppPath(`/i/${BOOKING}/more`, '', '#k')).toBeNull();
  });

  it('tells Android the same: a page from abroad by exactly one key, so never its screen', () => {
    expect(MELA_ANDROID_PATHS.patterns).toEqual(
      expect.arrayContaining(['/a/[^/]+', '/ne/a/[^/]+']),
    );
    expect(MELA_ANDROID_PATHS.prefixes).toEqual(
      expect.arrayContaining(['/f/', '/q/', '/receipts/', '/i/', '/ne/f/', '/ne/i/']),
    );
    expect(MELA_ANDROID_PATHS.paths).toEqual(expect.arrayContaining(['/f', '/ne/f']));
  });
});
