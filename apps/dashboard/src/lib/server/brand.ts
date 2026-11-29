import type { BrandColorId } from '@mela/contracts';
import { headers } from 'next/headers';

import { RETURN_PATH_HEADER } from './return-path';
import { getActiveMembership } from './session';

/**
 * Mela's own pages, which keep the house red whoever is signed in: the ways into the product, the
 * person's own pages, which belong to no organisation (ADR 0015), and the console its staff run it
 * from. Everything else belongs to an organisation.
 */
const UNBRANDED = [
  '/sign-in',
  '/sign-up',
  '/add-account',
  '/invite',
  '/welcome',
  '/account',
  '/platform',
];

const isUnbranded = (path: string) =>
  UNBRANDED.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`),
  );

/**
 * The colour this page is accented with, for `data-brand` on `<html>`.
 *
 * It goes on the document rather than on the shell because HeroUI's popovers, drawers, dialogs and
 * toasts portal to `document.body`: a scope inside the shell would leave every one of them red
 * (doc 14, decision 309). The path comes from the header `proxy.ts` already sets, and the
 * membership is the same cached read every page under `(app)` makes anyway, so this costs nothing
 * there and no API call at all on the way in. A colour is never worth failing a page for, so a
 * problem reading it leaves the page red.
 */
export async function requestBrandColor(): Promise<BrandColorId | undefined> {
  const path = (await headers()).get(RETURN_PATH_HEADER) ?? '';

  if (path === '' || isUnbranded(path)) {
    return undefined;
  }

  const active = await getActiveMembership().catch(() => null);

  return active?.brandColor;
}
