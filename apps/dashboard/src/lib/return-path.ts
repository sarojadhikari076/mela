import { safeReturnPath } from '@ticketpulse/contracts';
import type { Route } from 'next';
import { headers } from 'next/headers';

import { nextQuery } from './invitation-link';

/** Set by `proxy.ts` on every page request. */
export const RETURN_PATH_HEADER = 'x-return-path';

/** Sign-in, remembering the page that sent them there. */
export async function signInReturningHere(): Promise<Route> {
  const path = safeReturnPath((await headers()).get(RETURN_PATH_HEADER) ?? undefined) ?? '/';

  return `/sign-in${nextQuery(path)}` as Route;
}
