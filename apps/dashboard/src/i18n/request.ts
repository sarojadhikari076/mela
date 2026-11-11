import { DEFAULT_LANGUAGE, languageOf, type Language } from '@mela/contracts';
import { messageFormats } from '@mela/i18n';
import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';
import { getCurrentUser } from '../lib/server/session';

import { LANGUAGE_COOKIE } from './language';

const MESSAGES: Record<Language, typeof en> = { en, ne };

/**
 * The account's language when someone is signed in, which follows them to any device; before
 * that, the one this browser last chose; else English (decision 442). `getCurrentUser` is cached
 * for the request, and every signed-in page asks it anyway.
 */
export default getRequestConfig(async () => {
  const user = await getCurrentUser();
  const locale =
    user?.language ?? languageOf((await cookies()).get(LANGUAGE_COOKIE)?.value ?? DEFAULT_LANGUAGE);

  return { locale, messages: MESSAGES[locale], formats: messageFormats(locale) };
});
