import { describe, expect, it } from 'vitest';

import { PAGES_WITH_OWN_CARD, siteShareImage } from './share-image';

/** Every card file under the storefront's routes, read by the build rather than by hand. */
const CARD_FILES = Object.keys(import.meta.glob('/src/app/\\[locale\\]/**/opengraph-image.ts'));
const TWITTER_FILES = Object.keys(import.meta.glob('/src/app/\\[locale\\]/**/twitter-image.ts'));

/**
 * `/src/app/[locale]/(marketing)/organisers/payments/opengraph-image.ts` is `/organisers/payments`:
 * a route group, in brackets, is not part of the address.
 */
function addressOf(file: string): string {
  const folder = file
    .replace(/^\/src\/app\/\[locale\]/, '')
    .replace(/\/\([^/]+\)/g, '')
    .replace(/\/[^/]+$/, '');

  return folder === '' ? '/' : folder;
}

describe('the pages with a share card of their own', () => {
  // A card file the list misses is hidden behind the home page's card; a listed page with no
  // file shares no picture at all.
  it('are exactly the pages with an opengraph-image file, apart from the home page’s', () => {
    const pages = CARD_FILES.map(addressOf).filter((address) => address !== '/');

    expect(new Set(pages)).toEqual(PAGES_WITH_OWN_CARD);
  });

  it('each have a twitter-image beside it', () => {
    expect(new Set(TWITTER_FILES.map(addressOf))).toEqual(PAGES_WITH_OWN_CARD);
  });

  it('include the home page’s card, which every other page shares', () => {
    expect(CARD_FILES.map(addressOf)).toContain('/');
    expect(siteShareImage('en').url).toBe('/en/opengraph-image');
  });
});
