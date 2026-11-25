import { safeReturnPath } from '@mela/contracts';
import type { Route } from 'next';
import { headers } from 'next/headers';

import { nextQuery } from '../auth-params';

/** Set by `proxy.ts` on every page request. */
export const RETURN_PATH_HEADER = 'x-return-path';

/** Sign-in, remembering the page that sent them there. */
export async function signInReturningHere(): Promise<Route> {
  const path = safeReturnPath((await headers()).get(RETURN_PATH_HEADER) ?? undefined) ?? '/';

  return `/sign-in${nextQuery(path)}` as Route;
}

/** A person's own pages, which someone with no organisation yet can still open (decision 844). */
