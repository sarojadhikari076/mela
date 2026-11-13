import {
  DEFAULT_LANGUAGE,
  DEFAULT_TIMEZONE,
  homeTimeZoneOf,
  languageOf,
  type Language,
} from '@mela/contracts';
import { messageFormats } from '@mela/i18n';
import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

import { getActiveMembership, getCurrentUser } from '../lib/server/session';

import { LANGUAGE_COOKIE } from './language';
import { MESSAGES } from './messages';

/** The signed-in account's language, or null when nobody is, or the API can't say just now. */
async function accountLanguage(): Promise<Language | null> {
  try {
    return (await getCurrentUser())?.language ?? null;
  } catch {
    // Choosing words must never take a page down: a page that needs the user fails on its own.
    return null;
  }
}

/**
 * Where the organisation being worked in reads the clock (decision 597), for the times that
 * belong to no one event: an order paid, a ledger entry, a member invited. The platform console
 * and the pages before sign-in have no organisation, and read the default.
 */
async function organisationTimeZone(): Promise<string> {
  try {
    const active = await getActiveMembership();

    return active ? homeTimeZoneOf(active.currency) : DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * The account's language when someone is signed in, which follows them to any device; before
 * that, the one this browser last chose; else English (decision 442). `getCurrentUser` is cached
 * for the request, and every signed-in page asks it anyway. So is the active membership.
 */
export default getRequestConfig(async () => {
  const locale =
    (await accountLanguage()) ??
    languageOf((await cookies()).get(LANGUAGE_COOKIE)?.value ?? DEFAULT_LANGUAGE);

  return {
    locale,
    messages: MESSAGES[locale],
    formats: messageFormats(locale),
    timeZone: await organisationTimeZone(),
  };
});
