import type { Language } from '@mela/contracts';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

import { SITE_NAME } from './site';

const MESSAGES = { en, ne } satisfies Record<Language, unknown>;

/** Every share card's size, the one Facebook, WhatsApp and X all show whole. */
export const SHARE_CARD_SIZE = { width: 1200, height: 630 };

/**
 * The pages with a share card of their own, by English address: each has an `opengraph-image`
 * and a `twitter-image` beside it (decision 587). A page's `openGraph` that names `images` makes
 * Next skip that file, so these are the pages `pageAddresses` gives no image. A test holds this
 * list to the files.
 */
export const PAGES_WITH_OWN_CARD: ReadonlySet<string> = new Set([
  '/organisers',
  '/organisers/box-office',
  '/organisers/check-in',
  '/organisers/payments',
  '/pricing',
  '/palaces',
  '/vendors',
]);

/**
 * The home page's card, drawn from its hero (`app/[locale]/opengraph-image.ts`), as the picture
 * for every page with none of its own. Named here, not left to Next, which adds the file only to
 * its own segment, and a page's `openGraph` replaces that. The alt is in the page's language,
 * since unlike a card file's `alt` this one is read for each language.
 */
export function siteShareImage(language: Language) {
  return {
    url: `/${language}/opengraph-image`,
    ...SHARE_CARD_SIZE,
    type: 'image/png',
    alt: `${SITE_NAME}: ${MESSAGES[language].home.title}`,
  };
}

/** A page's `openGraph` images: the home page's card, or none where its own card file says. */
export function shareImagesFor(path: string, language: Language) {
  return PAGES_WITH_OWN_CARD.has(path) ? {} : { images: [siteShareImage(language)] };
}
