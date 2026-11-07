import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from './site';

/**
 * Who is selling, on every page.
 *
 * `eventStructuredData` in `event-structured-data.ts` describes one event; nothing described the
 * publisher, so a crawler had no way to tell that every event on the site comes from the same
 * seller. The two `@id`s are what tie them together: the `WebSite` points at the `Organization`,
 * and an event's `organizer` is the organiser, not us.
 *
 * The logo is the PNG in `public/`, not the app icon, because Next fingerprints `icon.svg` into a
 * hashed path and schema.org wants a URL that stays put.
 */
export function siteStructuredData() {
  const base = siteUrl();

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: SITE_NAME,
        url: base,
        description: SITE_DESCRIPTION,
        logo: {
          '@type': 'ImageObject',
          url: `${base}/icon-512.png`,
          width: 512,
          height: 512,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        name: SITE_NAME,
        url: base,
        description: SITE_DESCRIPTION,
        inLanguage: 'en-GB',
        publisher: { '@id': `${base}/#organization` },
      },
    ],
  };
}
