import { describe, expect, it } from 'vitest';

import { pageAddresses } from './page-alternates';
import { OPEN_GRAPH_LOCALE, SITE_NAME, siteOpenGraph } from './site';

describe('a page’s addresses', () => {
  it('names the English address as its own, with the Nepali one beside it', () => {
    expect(pageAddresses('/organisers', 'en').alternates).toEqual({
      canonical: '/organisers',
      languages: { en: '/organisers', ne: '/ne/organisers', 'x-default': '/organisers' },
    });
  });

  it('names the Nepali address as its own under /ne, and the home page as /ne alone', () => {
    expect(pageAddresses('/organisers', 'ne').alternates.canonical).toBe('/ne/organisers');
    expect(pageAddresses('/', 'ne').alternates.canonical).toBe('/ne');
  });

  // A page's `openGraph` replaces the layout's whole, so these have to come from the page itself.
  it.each([
    ['en', 'en_GB', '/terms'],
    ['ne', 'ne_NP', '/ne/terms'],
  ] as const)('gives a share card in %s the site name, type and %s', (locale, ogLocale, url) => {
    expect(pageAddresses('/terms', locale).openGraph).toEqual({
      siteName: SITE_NAME,
      type: 'website',
      locale: ogLocale,
      url,
    });
  });

  it('leaves the share image to the page’s own opengraph-image file', () => {
    expect(pageAddresses('/organisers', 'en').openGraph).not.toHaveProperty('images');
  });

  it('falls back to English for a language it does not know', () => {
    expect(pageAddresses('/pricing', 'fr').openGraph).toMatchObject({
      locale: 'en_GB',
      url: '/pricing',
    });
  });
});

describe('what every share card says about the site', () => {
  it('names each language in Open Graph’s spelling', () => {
    expect(OPEN_GRAPH_LOCALE).toEqual({ en: 'en_GB', ne: 'ne_NP' });
    expect(siteOpenGraph('ne')).toEqual({ siteName: 'Mela', type: 'website', locale: 'ne_NP' });
  });
});
