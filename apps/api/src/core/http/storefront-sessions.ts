import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { EnvService } from '../config/env.service.js';

/** Better Auth's cookies (session, cached session, multi-session), with or without `__Secure-`. */
const AUTH_COOKIE = /^(?:__Secure-)?better-auth\./;

/** A cookie header with every sign-in cookie taken out, or null when nothing else is left. */
export function withoutSignIn(cookieHeader: string): string | null {
  const kept = cookieHeader
    .split(';')
    .map((pair) => pair.trim())
    .filter((pair) => pair !== '' && !AUTH_COOKIE.test(pair));

  return kept.length > 0 ? kept.join('; ') : null;
}

/**
 * A call from the storefront is always signed out (decision 733). The storefront has no sign-in,
 * but it shares the dashboard's site, so a script running there that called the dashboard's `/v1`
 * would carry an organiser's cookie with it. Locally every app is `localhost`, whose cookies ignore
 * the port, so a buyer's call carries one too. Dropping the cookie here, before Better Auth or any
 * guard reads it, makes both plain anonymous calls, which is all the storefront ever makes.
 */
export function forgetStorefrontSessions(app: INestApplication): void {
  const storefront = app.get(EnvService).get('WEB_URL');

  app.use((request: Request, _response: Response, next: NextFunction) => {
    const { cookie, origin } = request.headers;

    if (origin === storefront && cookie !== undefined) {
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
