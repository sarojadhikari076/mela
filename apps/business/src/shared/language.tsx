import type { Language } from '@mela/contracts';
import { messageFormats } from '@mela/i18n';
import { getCalendars, getLocales } from 'expo-localization';
import { useMemo, type ReactNode } from 'react';
import { IntlProvider } from 'use-intl';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

const MESSAGES = { en, ne } as const;

/**
 * The language a screen reads in before anyone signs in: Nepali when the phone prefers it to
 * English, else English. Signed in, the account's own choice wins, as on the dashboard (442).
 */
export function deviceLanguage(): Language {
  const preferred = getLocales().find(
    ({ languageCode }) => languageCode === 'ne' || languageCode === 'en',
  );

  return preferred?.languageCode === 'ne' ? 'ne' : 'en';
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
