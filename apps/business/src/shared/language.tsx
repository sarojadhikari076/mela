import type { Language } from '@mela/contracts';
import { messageFormats } from '@mela/i18n';
import { getCalendars, getLocales } from 'expo-localization';
import { useMemo, useState, type ReactNode } from 'react';
import { IntlProvider } from 'use-intl';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

const MESSAGES = { en, ne } as const;

/**
 * The language a screen reads in before anyone signs in: Nepali when the phone prefers it to
 * English, else English. Signed in, the account's own choice wins, as on the dashboard (442).
 */
function deviceLanguage(): Language {
  const preferred = getLocales().find(
    ({ languageCode }) => languageCode === 'ne' || languageCode === 'en',
  );

  return preferred?.languageCode === 'ne' ? 'ne' : 'en';
}

/**
 * The language the app reads in: the account's once the API has said, else the last account's
 * this session, else the phone's (decision 991). Between one account's answers and the next, as
 * a switch or a sign-in lands, the app keeps reading in the language it was in rather than
 * passing through the phone's.
 */
export function useReadingLanguage(accountLanguage: Language | null): Language {
  const [last, setLast] = useState<Language | null>(accountLanguage);

  if (accountLanguage !== null && accountLanguage !== last) {
    setLast(accountLanguage);
  }

  return accountLanguage ?? last ?? deviceLanguage();
}

type LanguageProviderProps = {
  language: Language;
  children: ReactNode;
};

/**
 * ICU messages through use-intl, with the door app's number formats (Nepali digits in Nepali),
 * in the phone's own time zone.
 */
export function LanguageProvider({ language, children }: LanguageProviderProps) {
  const formats = useMemo(() => messageFormats(language), [language]);

  return (
    <IntlProvider
      formats={formats}
      locale={language}
      messages={MESSAGES[language]}
      timeZone={getCalendars()[0].timeZone ?? 'UTC'}
    >
      {children}
    </IntlProvider>
  );
}
