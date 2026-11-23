import type { Language } from '@mela/contracts';
import { messageFormats } from '@mela/i18n';
import { getCalendars, getLocales } from 'expo-localization';
import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { IntlProvider, type AbstractIntlMessages } from 'use-intl';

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

type IntlLanguageProps = {
  language: Language;
  /** The app's own words, in each language. */
  messages: Readonly<Record<Language, AbstractIntlMessages>>;
  children: ReactNode;
};

/**
 * ICU messages through use-intl, with the door app's number formats (Nepali digits in Nepali),
 * in the phone's own time zone. Each app passes its own words.
 */
export function IntlLanguage({ language, messages, children }: IntlLanguageProps) {
  const formats = useMemo(() => messageFormats(language), [language]);

  return (
    <IntlProvider
      formats={formats}
      locale={language}
      messages={messages[language]}
      timeZone={getCalendars()[0].timeZone ?? 'UTC'}
    >
      {children}
    </IntlProvider>
  );
}

type LanguageProviderProps = { language: Language; children: ReactNode };

/** An app's language provider over its own words, as both apps' root layouts use it. */
export function languageProviderFor(
  messages: Readonly<Record<Language, AbstractIntlMessages>>,
): ComponentType<LanguageProviderProps> {
  return function LanguageProvider({ language, children }: LanguageProviderProps) {
    return (
      <IntlLanguage language={language} messages={messages}>
        {children}
      </IntlLanguage>
    );
  };
}
