import { createHmac, timingSafeEqual } from 'node:crypto';

/** Better Auth's session cookie, with the `__Secure-` prefix it takes when served over HTTPS. */
const SESSION_COOKIE = /(?:^|;\s*)(?:__Secure-)?better-auth\.session_token=([^;]+)/;

/**
 * The session token from a cookie, but **only if its signature checks out**.
 *
 * Rate limits are counted per client, and the client's identity is whatever this returns, so a
 * value a caller can choose freely is a value a caller can use to mint a fresh bucket per request.
 * Reading the cookie without checking it would be exactly that hole: no session would be needed,
 * because nothing would establish that one existed.
 *
 * Verifying costs nothing here. Better Auth sets the cookie with `setSignedCookie`, which is
 * `encodeURIComponent(token + '.' + base64(HMAC-SHA256(token, secret)))`, so the same secret this
 * process already holds settles it with no database or Redis read — which matters, because this
 * runs before the authorization guard on every request. Forging one needs `BETTER_AUTH_SECRET`.
 *
 * This is the one place that depends on Better Auth's cookie format rather than its API, because
 * the guard that resolves sessions properly runs *after* the throttler and `AuthModule` is not
 * global, so its service cannot be injected into `core` without inverting the module boundary.
 * It fails closed: anything it cannot verify returns null and the caller counts by address
 * instead, which is safe but shares one bucket. `rate-limit-tracker.test.ts` asserts the granular
 * half, so a release that changes the format fails the suite rather than quietly degrading.
 */
export function verifiedSessionToken(
  cookieHeader: string | undefined,
  secret: string,
): string | null {
  const raw = SESSION_COOKIE.exec(cookieHeader ?? '')?.[1];

  if (!raw) {
    return null;
  }

  let value: string;

  try {
    value = decodeURIComponent(raw);
  } catch {
    // A malformed escape, which `decodeURIComponent` throws on rather than returning.
    return null;
  }

  // The signature is base64, which never contains a dot, and the token is alphanumeric. Splitting
  // on the last one is therefore exact even if a future token format grows separators of its own.
  const separator = value.lastIndexOf('.');

  if (separator <= 0 || separator === value.length - 1) {
    return null;
  }

  const token = value.slice(0, separator);
  const given = Buffer.from(value.slice(separator + 1));
  const expected = Buffer.from(createHmac('sha256', secret).update(token).digest('base64'));

  // `timingSafeEqual` throws on a length mismatch, and a length is not a secret.
  if (given.length !== expected.length) {
    return null;
  }

  return timingSafeEqual(given, expected) ? token : null;
}
