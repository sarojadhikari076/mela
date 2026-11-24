import { DEFAULT_LANGUAGE } from '@mela/contracts';

import { WEB_URL } from '../../lib/config';

/** The page buyers see for an event: English at the web's plain addresses, Nepali under `/ne` (decision 440). */
export function publicEventUrl(slug: string, language: string): string {
  const prefix = language === DEFAULT_LANGUAGE ? '' : `/${language}`;

  return `${WEB_URL}${prefix}/e/${slug}`;
}
