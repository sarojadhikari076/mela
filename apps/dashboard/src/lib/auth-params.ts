import { safeReturnPath } from '@mela/contracts';
import type { Route } from 'next';

/** `error` is set by Better Auth when Google or Apple sends someone back without signing in. */
export type AuthParams = { next?: string; error?: string; reset?: string };

/**
 * A page in the dashboard, and never anywhere else, so a crafted sign-in link can't send anyone
 * away. With nothing asked for, `/start` opens the page the person chose to open on (845).
 */
export function nextPage({ next }: AuthParams): Route {
  return next === 'invite' ? '/invite' : ((safeReturnPath(next) ?? '/start') as Route);
}

/**
 * Carries where someone was going through sign-in, verification and sign-up. Home and the start
 * page are where every step goes anyway, so they carry nothing.
 */
export function nextQuery(next: string): string {
  if (next === '/' || next === '/start') {
    return '';
  }

  return `?next=${next === '/invite' ? 'invite' : encodeURIComponent(next)}`;
}
