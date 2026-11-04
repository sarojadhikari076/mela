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
  /** The API and anything else the browser fetches from, as origins. */
  connect: string[];
  /** Where images come from beyond the app itself, such as public storage. */
  images?: string[];
  scripts?: string[];
  frames?: string[];
  isDevelopment: boolean;
};

const unique = (values: (string | false | null | undefined)[]) => [
  ...new Set(values.filter((value): value is string => Boolean(value))),
];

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

export function contentSecurityPolicy({
  nonce,
  connect,
  images = [],
  scripts = [],
  frames = [],
  isDevelopment,
}: PolicyOptions): string {
  const isSecure = connect.every((origin) => origin.startsWith('https:'));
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
    ['frame-src', frames.length > 0 ? frames : ["'none'"]],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
  ];

  return [
    ...directives.map(([name, values]) => `${name} ${values.join(' ')}`),
    // Locally everything is plain HTTP, which upgrading would break.
    ...(isSecure && !isDevelopment ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/** The rest of the security headers every app sends with its policy. */
export function securityHeaders(
  policy: string,
  { referrerPolicy = 'strict-origin-when-cross-origin' } = {},
): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: policy },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: referrerPolicy },
  ];
}
