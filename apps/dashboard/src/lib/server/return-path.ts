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
const OWN_PAGES = ['/account'];

/** Whether the page being asked for is one of the person's own, not an organisation's. */
export async function isOwnPage(): Promise<boolean> {
  const path = (await headers()).get(RETURN_PATH_HEADER) ?? '';

  return OWN_PAGES.some(
    (page) => path === page || path.startsWith(`${page}?`) || path.startsWith(`${page}/`),
  );
}
