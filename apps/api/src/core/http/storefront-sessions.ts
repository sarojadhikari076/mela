import {
  PROXIED_BY_HEADER,
  STOREFRONT_COOKIE_PREFIX,
  STOREFRONT_SIGNED_IN_COOKIE,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { EnvService } from '../config/env.service.js';

/** Better Auth's cookies (session, cached session, multi-session, two-step), with or without `__Secure-`. */
const AUTH_COOKIE = /^(?:__Secure-)?better-auth\./;
const AUTH_PREFIX = /^(__Secure-)?better-auth\./;
const STOREFRONT_PREFIX = new RegExp(
  `^(__Secure-)?${STOREFRONT_COOKIE_PREFIX.replace('.', '\\.')}`,
);

/**
 * Where the storefront's session is read (decision 1046, ADR 0015): the routes of the people who
 * take what Mela's providers offer, as Mela, the app, reaches them. The account's own (its
 * tickets, invitations and data), a family's functions and their pack, its contacts, and the few
 * of Better Auth's that need the session or two-step's cookie. Signing in needs neither. Nothing an
 * organisation runs is ever reached from the storefront's cookie, so a script on its pages can't
 * touch a business.
 */
const BUYER_PATHS = [
  /^\/v1\/account(?:\/|$)/,
  /^\/v1\/(?:occasions|contacts|family)(?:\/|$)/,
  /^\/v1\/auth\/(?:get-session|sign-out|two-factor\/verify-(?:totp|backup-code))$/,
];

/** A cookie header with every sign-in cookie taken out, or null when nothing else is left. */
export function withoutSignIn(cookieHeader: string): string | null {
  const kept = cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .filter((pair) => pair !== '' && !AUTH_COOKIE.test(pair));

  return kept.length > 0 ? kept.join('; ') : null;
}

/**
 * A storefront call's cookies as Better Auth should see them: no other app's session ever, and the
 * storefront's own under Better Auth's names on the buyer's routes only. Null when none is left.
 */
export function storefrontCookies(cookieHeader: string, path: string): string | null {
  const isBuyerPath = BUYER_PATHS.some((pattern) => pattern.test(path));
  const kept = cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .filter((pair) => pair !== '' && !AUTH_COOKIE.test(pair))
    .filter((pair) => !pair.startsWith(`${STOREFRONT_SIGNED_IN_COOKIE}=`))
    .flatMap((pair) => {
      if (!STOREFRONT_PREFIX.test(pair)) {
        return [pair];
      }

      return isBuyerPath ? [pair.replace(STOREFRONT_PREFIX, '$1better-auth.')] : [];
    });

  return kept.length > 0 ? kept.join('; ') : null;
}

/** The hint the storefront's pages read, set or cleared beside the session cookie it follows. */
function hintFor(sessionCookie: string): string {
  const attributes = sessionCookie.split(';').map((part) => part.trim());
  const value = attributes[0]?.split('=')[1] ?? '';
  const isCleared = value === '' || attributes.some((part) => /^max-age=0$/i.test(part));
  const lifetime = attributes.filter((part) => /^(?:max-age|expires)=/i.test(part));
  const secure = attributes.some((part) => /^secure$/i.test(part)) ? ['Secure'] : [];

  return [
    `${STOREFRONT_SIGNED_IN_COOKIE}=${isCleared ? '' : '1'}`,
    'Path=/',
    'SameSite=Lax',
    ...(isCleared ? ['Max-Age=0'] : lifetime),
    ...secure,
  ].join('; ');
}

/** Better Auth's cookies renamed for the storefront, with the hint beside its session cookie. */
export function forStorefront(cookies: readonly string[]): string[] {
  const renamed = cookies.map((cookie) =>
    cookie.replace(AUTH_PREFIX, `$1${STOREFRONT_COOKIE_PREFIX}`),
  );
  const session = renamed.find((cookie) =>
    new RegExp(`^(?:__Secure-)?${STOREFRONT_COOKIE_PREFIX.replace('.', '\\.')}session_token=`).test(
      cookie,
    ),
  );

  return session === undefined ? renamed : [...renamed, hintFor(session)];
}

function asList(value: number | string | readonly string[]): readonly string[] {
  return typeof value === 'object' ? value : [String(value)];
}

/**
 * Decision 1046, reworking 733. A call the storefront's proxy sent on reads only the storefront's
 * own session, and only on the buyer's routes, and the cookies Better Auth sets on it go back under
 * the storefront's name. Any other call from the storefront's page, such as a script there calling
 * the dashboard's `/v1`, is signed out, as decision 733 had every storefront call.
 */
export function scopeStorefrontSessions(app: INestApplication): void {
  const storefront = app.get(EnvService).get('WEB_URL');

  app.use((request: Request, response: Response, next: NextFunction) => {
    const { cookie, origin } = request.headers;

    if (request.headers[PROXIED_BY_HEADER] === 'web') {
      const kept = cookie === undefined ? null : storefrontCookies(cookie, request.path);

      if (kept === null) {
        delete request.headers.cookie;
      } else {
        request.headers.cookie = kept;
      }

      const setHeader = response.setHeader.bind(response);

      response.setHeader = (name: string, value: number | string | readonly string[]) =>
        setHeader(name, name.toLowerCase() === 'set-cookie' ? forStorefront(asList(value)) : value);
    } else if (origin === storefront && cookie !== undefined) {
      const kept = withoutSignIn(cookie);

      if (kept === null) {
        delete request.headers.cookie;
      } else {
        request.headers.cookie = kept;
      }
    }

    next();
  });
}
