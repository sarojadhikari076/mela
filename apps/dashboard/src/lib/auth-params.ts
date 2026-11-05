import { safeReturnPath } from '@ticketpulse/contracts';
import type { Route } from 'next';

/** `error` is set by Better Auth when Google or Apple sends someone back without signing in. */
export type AuthParams = { next?: string; error?: string; reset?: string };

/** A page in the dashboard, and never anywhere else, so a crafted sign-in link can't send anyone away. */
export function nextPage({ next }: AuthParams): Route {
  return next === 'invite' ? '/invite' : ((safeReturnPath(next) ?? '/') as Route);
}

/** Carries where someone was going through sign-in, verification and sign-up. */
export function nextQuery(next: string): string {
  if (next === '/') {
    return '';
  }

  return `?next=${next === '/invite' ? 'invite' : encodeURIComponent(next)}`;
}
