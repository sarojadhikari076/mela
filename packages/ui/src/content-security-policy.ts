/**
 * One Content Security Policy for all three Next.js apps, so they can't drift apart.
 *
 * With a nonce, only scripts carrying it run, plus what they load (`strict-dynamic`). Without one,
 * Next.js's inline scripts need `'unsafe-inline'`, which is the price of cached pages: the
 * storefront's event pages and the door app's offline shell can't carry a fresh nonce each time.
 * Everything else still applies to them: where scripts, frames and connections may come from, and
 * that no one may frame the page. Doc 14, decision 280.
 */
export type PolicyOptions = {
  /** A fresh value per response, for pages rendered on each request. */
  nonce?: string | null;
  /**
   * Origins the browser fetches from besides the app's own. Not the API: every app proxies
   * `/v1` through its own origin, so the browser never calls the API's.
   */
  connect?: string[];
  /** Where images come from beyond the app itself, such as public storage. */
  images?: string[];
  scripts?: string[];
  frames?: string[];
  /** Where the app's forms may post besides itself, such as a payment provider's own page. */
  forms?: string[];
  /** Whether the app itself is served over HTTPS, so asking to upgrade can't break it. */
  isSecure: boolean;
  isDevelopment: boolean;
};

const unique = (values: (string | false | null | undefined)[]) => [
  ...new Set(values.filter((value): value is string => Boolean(value))),
];

/** The origins given, or `'none'` when there are none, since an empty directive means nothing. */
const orNone = (values: string[]) => (values.length > 0 ? values : ["'none'"]);

/** An origin from a URL, so a path or a trailing slash in configuration can't widen anything. */
export function originOf(url: string | undefined): string | null {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

/** The origins of whichever URLs are set, in order. */
export function originsOf(...urls: (string | undefined)[]): string[] {
  return urls.map(originOf).filter((origin): origin is string => origin !== null);
}

/** Whether a URL is served over HTTPS. A missing or broken one is not. */
export function isHttps(url: string | undefined): boolean {
  return originOf(url)?.startsWith('https:') ?? false;
}

export function contentSecurityPolicy({
  nonce,
  connect = [],
  images = [],
  scripts = [],
  frames = [],
  forms = [],
  isSecure,
  isDevelopment,
}: PolicyOptions): string {
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    [
      'script-src',
      unique([
        "'self'",
        nonce ? `'nonce-${nonce}'` : "'unsafe-inline'",
        nonce && "'strict-dynamic'",
        // React's development build evaluates source maps and refreshes modules.
        isDevelopment && "'unsafe-eval'",
        ...scripts,
      ]),
    ],
    // HeroUI and React Aria set style attributes, which nonces can't cover.
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', unique(["'self'", 'data:', 'blob:', ...images])],
    ['font-src', ["'self'", 'data:']],
    ['connect-src', unique(["'self'", ...connect, isDevelopment && 'ws:'])],
    ['frame-src', orNone(frames)],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', unique(["'self'", ...forms])],
    ['frame-ancestors', ["'none'"]],
  ];

  return [
    ...directives.map(([name, values]) => `${name} ${values.join(' ')}`),
    // A local build is plain HTTP, which upgrading would break.
    ...(isSecure && !isDevelopment ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/** No app records sound or knows where anyone is. The door app asks for the camera itself. */
const NO_DEVICE_ACCESS = 'camera=(), microphone=(), geolocation=()';

export type SecurityHeaderOptions = {
  referrerPolicy?: string;
  permissionsPolicy?: string;
};

/**
 * The headers every response carries. The policy is left out where the app sets it per request
 * with a nonce, so static files and prefetches still get the rest.
 */
export function securityHeaders(
  policy: string | null,
  {
    referrerPolicy = 'strict-origin-when-cross-origin',
    permissionsPolicy = NO_DEVICE_ACCESS,
  }: SecurityHeaderOptions = {},
): { key: string; value: string }[] {
  return [
    ...(policy === null ? [] : [{ key: 'Content-Security-Policy', value: policy }]),
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: referrerPolicy },
    { key: 'Permissions-Policy', value: permissionsPolicy },
  ];
}
