import { NATIVE_APP_IDS } from './native-apps.js';

/*
 * Links into Mela Business from the dashboard's own addresses (doc 23's links; decision 1002). The
 * dashboard serves Apple's and Google's files from these, the app claims the same paths, and
 * opens each at its own screen for it. A dashboard page the app has no screen for stays in the
 * browser, so a link never opens an app that can't show it.
 */

/** The venue's pages, which the app has screens for. Opened at any path under this. */
const VENUE = '/venue';

/** Links the app answers at the dashboard's own path, with the token in the fragment (992, 994). */
const ANSWERED_AS_IS = ['/reset-password', '/invite'] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Each venue page with a screen in the app, and that screen. A page with an id takes it along. */
const SCREENS: Record<string, string> = {
  '': '/',
  calendar: '/calendar',
  bookings: '/bookings',
  functions: '/functions',
  money: '/money',
};

const SCREENS_FOR_ONE: Record<string, string> = { bookings: '/booking', functions: '/function' };

/**
 * The app's screen for a dashboard path: a venue page's own, the venue's day for one it has no
 * screen for, and null for anything else, which the app opens as it is.
 */
export function businessAppPath(pathname: string): string | null {
  if (pathname !== VENUE && !pathname.startsWith(`${VENUE}/`)) {
    return null;
  }

  const [section = '', id, ...rest] = pathname.slice(VENUE.length + 1).split('/');
  const screen = SCREENS[section] ?? '/';
  const one = SCREENS_FOR_ONE[section];

  if (id !== undefined && id !== '' && rest.length === 0 && one && UUID.test(id)) {
    return `${one}/${id}`;
  }

  return screen;
}

const APPLE_TEAM_ID = /^[A-Z0-9]{10}$/;
const ANDROID_CERT_FINGERPRINT = /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/;

/** Apple's ten-character Team ID, as the developer account shows it. */
export function isAppleTeamId(value: string): boolean {
  return APPLE_TEAM_ID.test(value);
}

/** An app signing certificate's SHA-256, as Play Console's App signing page shows it. */
export function isAndroidCertFingerprint(value: string): boolean {
  return ANDROID_CERT_FINGERPRINT.test(value);
}

/**
 * `/.well-known/apple-app-site-association`: the paths Mela Business opens, a team email's switch
 * into a venue page among them, and the app's right to the dashboard's saved passwords, so the
 * sign-in screen's AutoFill offers them.
 */
export function appleAppSiteAssociation(teamId: string) {
  const appId = `${teamId}.${NATIVE_APP_IDS.business}`;

  return {
    applinks: {
      details: [
        {
          appIDs: [appId],
          components: [
            { '/': VENUE },
            { '/': `${VENUE}/*` },
            ...ANSWERED_AS_IS.map((path) => ({ '/': path })),
            { '/': '/switch', '?': { to: `${VENUE}*` } },
          ],
        },
      ],
    },
    webcredentials: { apps: [appId] },
  };
}

/**
 * `/.well-known/assetlinks.json`: the dashboard's links may open Mela Business, and it may offer
 * the dashboard's saved sign-ins, for each certificate the app is signed with.
 */
export function androidAssetLinks(fingerprints: readonly string[]) {
  return [
    {
      relation: [
        'delegate_permission/common.handle_all_urls',
        'delegate_permission/common.get_login_creds',
      ],
      target: {
        namespace: 'android_app',
        package_name: NATIVE_APP_IDS.business,
        sha256_cert_fingerprints: [...fingerprints],
      },
    },
  ];
}

/** The paths Android's intent filters claim: it can't match a query, so not the switch. */
export const BUSINESS_ANDROID_PATHS = {
  prefixes: [VENUE],
  paths: [...ANSWERED_AS_IS],
} as const;
