import { describe, expect, it } from 'vitest';

import { pageAddresses } from './page-alternates';
import { siteShareImage } from './share-image';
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
      images: [siteShareImage(locale)],
    });
  });

  it('gives a page with no card of its own the home page’s, in its language', () => {
    expect(pageAddresses('/venues/the-roundhouse', 'ne').openGraph.images).toEqual([
      {
        url: '/ne/opengraph-image',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'Mela: अर्को रमाइलो साँझ खोज्नुहोस्',
      },
    ]);
    expect(pageAddresses('/', 'en').openGraph.images).toEqual([siteShareImage('en')]);
  });

  // Naming `images` would make Next skip the page's own `opengraph-image` file (decision 587).
  it.each(['/organisers', '/organisers/payments', '/pricing'])('leaves %s its own card', (path) => {
    expect(pageAddresses(path, 'en').openGraph).not.toHaveProperty('images');
    expect(pageAddresses(path, 'ne').openGraph).not.toHaveProperty('images');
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
