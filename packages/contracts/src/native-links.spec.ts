import { describe, expect, it } from 'vitest';

import {
  androidAssetLinks,
  appleAppSiteAssociation,
  businessAppPath,
  isAndroidCertFingerprint,
  isAppleTeamId,
  melaAndroidAssetLinks,
  melaAppleAppSiteAssociation,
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
    expect(melaAppPath('/f/019a0000')).toBeNull();
    expect(melaAppPath('/e/Not A Slug')).toBeNull();
    expect(melaAppPath('/')).toBeNull();
  });

  it('tells Apple the same, excluding an event’s own pages before claiming its page', () => {
    const [details] = melaAppleAppSiteAssociation(TEAM).applinks.details;

    expect(details?.appIDs).toEqual(['ABCDE12345.com.melatickets.app']);
    expect(details?.components.slice(0, 4)).toEqual([
      { '/': '/e/*/*', exclude: true },
      { '/': '/ne/e/*/*', exclude: true },
      { '/': '/e/*' },
      { '/': '/ne/e/*' },
    ]);
    expect(details?.components).toContainEqual({ '/': '/orders/*' });
    expect(melaAndroidAssetLinks([FINGERPRINT])[0]?.target.package_name).toBe(
      'com.melatickets.app',
    );
  });
});
