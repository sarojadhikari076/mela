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

/*
 * Links into Mela from the storefront's own addresses (doc 23's links, decisions 1040 and 1042).
 * The storefront serves Apple's and Google's files from these, the app claims the same paths, and
 * opens each at its own screen. Only pages Mela has a screen for are claimed: an event's checkout
 * and help stay on the web, so a payment the web started comes back to the web, and the hall's
 * screen of a page from abroad stays in a TV's browser.
 */

/** The storefront's Nepali pages, under `/ne`, open the same screens. */
const NEPALI = '/ne';

/** Each storefront page with one slug, and the app's screen for it. */
const MELA_PAGES: Record<string, string> = {
  e: '/event',
  o: '/organiser',
  artists: '/artist',
  venues: '/venue',
  cities: '/city',
};

/** Pages Mela answers at the same path, with what the address asks kept. */
const MELA_AS_IS = ['/events', '/find-tickets'] as const;

/** A family's page (doc 22's family pack, B5): My functions, and each function's own pages. */
const FAMILY = 'f';
const FAMILY_PAGES = ['table', 'gifts', 'abroad'] as const;

/**
 * Pages opened by a key in the link's fragment, as the venue or the family sent them: a quote, a
 * receipt and a household's invitation. The key goes to the screen inside the app, as an order's
 * token does, and never into an address a server reads (decision 253).
 */
const KEYED_PAGES: Record<string, string> = { q: '/quote', receipts: '/receipt', i: '/invitation' };

/** The page from abroad, by its key in the path (decision 959); its hall's screen stays on the TV. */
const ABROAD = 'a';
const ABROAD_KEY = /^[\w-]{22}$/;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ORDER_CODE = /^[A-Z0-9-]{4,40}$/;

/** The address without its language: `/ne/e/x` is `/e/x`. */
const withoutLanguage = (pathname: string) =>
  pathname === NEPALI || pathname.startsWith(`${NEPALI}/`)
    ? pathname.slice(NEPALI.length) || '/'
    : pathname;

/** A screen opened by a token, the token from the link's fragment as its parameter. */
function withToken(screen: string, hash: string): string {
  const token = hash.replace(/^#/, '');

  return token === '' ? screen : `${screen}?${new URLSearchParams({ token }).toString()}`;
}

/** A page of one id, such as `/e/<slug>`: its screen, or null when it isn't one of Mela's. */
function onePagePath(section: string, id: string, hash: string): string | null {
  if (section === 'orders') {
    return ORDER_CODE.test(id) ? withToken(`/order/${id}`, hash) : null;
  }

  const keyed = KEYED_PAGES[section];

  if (keyed !== undefined) {
    return UUID.test(id) ? withToken(`${keyed}/${id}`, hash) : null;
  }

  if (section === ABROAD) {
    return ABROAD_KEY.test(id) ? `/abroad/${id}` : null;
  }

  const screen = MELA_PAGES[section];

  return screen !== undefined && SLUG.test(id) ? `${screen}/${id}` : null;
}

/** `/f`, `/f/<booking>` and its own pages: My functions, the family's page, and each of them. */
function familyPath(parts: readonly string[]): string | null {
  const [id, page, ...rest] = parts;

  if (id === undefined || id === '') {
    return '/functions';
  }

  if (!UUID.test(id) || rest.length > 0) {
    return null;
  }

  if (page === undefined) {
    return `/function/${id}`;
  }

  return FAMILY_PAGES.some((each) => each === page) ? `/function/${id}/${page}` : null;
}

/**
 * The app's screen for a storefront address, or null for anything Mela has no screen for, which
 * the app then opens as it is. An order's token comes in the fragment, as its email has it, and
 * goes to the order's screen as its parameter, inside the app: never to a server (decision 253).
 */
export function melaAppPath(pathname: string, search = '', hash = ''): string | null {
  const path = withoutLanguage(pathname);

  if (MELA_AS_IS.some((page) => page === path)) {
    return `${path}${search}`;
  }

  const [, section = '', id = '', ...rest] = path.split('/');

  if (section === FAMILY) {
    return familyPath([id, ...rest]);
  }

  return rest.length > 0 || id === '' ? null : onePagePath(section, id, hash);
}

/** Apple's components for one page's path, and the same page in Nepali. */
const bothLanguages = (path: string, exclude = false) =>
  [path, `${NEPALI}${path}`].map((each) => ({ '/': each, ...(exclude && { exclude: true }) }));

/**
 * The storefront's `apple-app-site-association`: the pages Mela opens, an event's own pages under
 * it and the hall's screen of a page from abroad excluded first (they stay on the web), and the
 * storefront's passwords for the app's sign-in.
 */
export function melaAppleAppSiteAssociation(teamId: string) {
  const appId = `${teamId}.${NATIVE_APP_IDS.mobile}`;

  return {
    applinks: {
      details: [
        {
          appIDs: [appId],
          components: [
            ...bothLanguages('/e/*/*', true),
            ...bothLanguages(`/${ABROAD}/*/screen`, true),
            ...Object.keys(MELA_PAGES).flatMap((section) => bothLanguages(`/${section}/*`)),
            ...bothLanguages('/orders/*'),
            ...MELA_AS_IS.flatMap((path) => bothLanguages(path)),
            ...bothLanguages(`/${FAMILY}`),
            ...[FAMILY, ...Object.keys(KEYED_PAGES), ABROAD].flatMap((section) =>
              bothLanguages(`/${section}/*`),
            ),
          ],
        },
      ],
    },
    webcredentials: { apps: [appId] },
  };
}

/** The storefront's `assetlinks.json`, for Mela. */
export function melaAndroidAssetLinks(fingerprints: readonly string[]) {
  return [
    {
      relation: [
        'delegate_permission/common.handle_all_urls',
        'delegate_permission/common.get_login_creds',
      ],
      target: {
        namespace: 'android_app',
        package_name: NATIVE_APP_IDS.mobile,
        sha256_cert_fingerprints: [...fingerprints],
      },
    },
  ];
}

/**
 * What Mela's intent filters claim. Android can't exclude a path, so an event and a page from
 * abroad are claimed by an advanced pattern of exactly one slug or key (Android 12 and later),
 * which leaves an event's checkout and help, and the hall's screen, to the web; older Android
 * opens them in the browser.
 */
export const MELA_ANDROID_PATHS = {
  patterns: ['e', ABROAD].flatMap((section) => [`/${section}/[^/]+`, `${NEPALI}/${section}/[^/]+`]),
  prefixes: [
    'o',
    'artists',
    'venues',
    'cities',
    'orders',
    FAMILY,
    ...Object.keys(KEYED_PAGES),
  ].flatMap((section) => [`/${section}/`, `${NEPALI}/${section}/`]),
  paths: [...MELA_AS_IS, `/${FAMILY}`].flatMap((path) => [path, `${NEPALI}${path}`]),
} as const;
