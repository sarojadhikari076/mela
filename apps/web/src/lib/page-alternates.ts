import { languageOf, type Language } from '@mela/contracts';

import { shareImagesFor } from './share-image';
import { siteOpenGraph } from './site';

/** An address in a language: English at the address it always had, Nepali under `/ne` (440). */
function addressIn(path: string, language: Language): string {
  if (language === 'en') {
    return path;
  }

  return path === '/' ? `/${language}` : `/${language}${path}`;
}

/**
 * The metadata that says which address is this page's own and where its other language lives, so
 * a search engine offers each reader theirs (decision 440). `path` is the English address.
 *
 * Its `openGraph` replaces the layout's, so it carries the site's name, type, language and
 * picture too: the home page's card, unless the page has its own `opengraph-image` file.
 */
export function pageAddresses(path: string, locale: string) {
  const language = languageOf(locale);
  const canonical = addressIn(path, language);

  return {
    alternates: {
      canonical,
      languages: { en: path, ne: addressIn(path, 'ne'), 'x-default': path },
    },
    openGraph: { ...siteOpenGraph(language), url: canonical, ...shareImagesFor(path, language) },
  };
}
