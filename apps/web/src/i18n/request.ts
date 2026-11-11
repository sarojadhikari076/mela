import { messageFormats } from '@mela/i18n';
import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';

import { routing } from './routing';

/** Each language's messages, loaded only for the language asked for. */
const MESSAGES = {
  en: () => import('../../messages/en.json'),
  ne: () => import('../../messages/ne.json'),
} satisfies Record<(typeof routing.locales)[number], unknown>;

/**
 * The language comes from the `[locale]` segment, through Next's root params, so a cached page
 * keys on it like any other part of its address. A caller can name one instead, as an email or a
 * route handler, which has no segment, does.
 */
export default getRequestConfig(async ({ locale }) => {
  const requested = locale ?? (await rootParams.locale());

  if (!hasLocale(routing.locales, requested)) {
    notFound();
  }

  return {
    locale: requested,
    messages: (await MESSAGES[requested]()).default,
    formats: messageFormats(requested),
  };
});
