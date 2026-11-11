'use client';

import { DEFAULT_LANGUAGE, languageOf, type Language } from '@mela/contracts';
import { HOME_TIME_ZONE, LANGUAGE_LOCALES, messageFormats } from '@mela/i18n';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { IntlProvider } from 'use-intl';

import en from '../../messages/en.json';
import ne from '../../messages/ne.json';

const LANGUAGE_KEY = 'mela-door-language';

export const MESSAGES = { en, ne } as const;

/**
 * The language this phone last spoke, else the browser's, else English. It reads the device, so it
 * is only ever called after the page has mounted: the server draws English, and so does the first
 * render in the browser, or the two would disagree.
 */
function deviceLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);

    if (saved) {
      return languageOf(saved);
    }
  } catch {
    // Without storage, the browser's own language decides.
  }

  return navigator.language.toLowerCase().startsWith('ne') ? 'ne' : DEFAULT_LANGUAGE;
}

function rememberLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // The account's language comes back with the next session.
  }
}

/** The device's language, once the page has mounted, and English until then. */
export function useDeviceLanguage(): Language {
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);

  useEffect(() => {
    queueMicrotask(() => {
      setLanguage(deviceLanguage());
    });
  }, []);

  return language;
}

const ChooseLanguage = createContext<(language: Language) => void>(() => undefined);

/** Sets the language the app speaks, and keeps it on this phone for the next visit, offline too. */
export function useChooseLanguage(): (language: Language) => void {
  return use(ChooseLanguage);
}

export type LanguageProviderProps = { children: ReactNode };

/**
 * Everything the door app says, in the language of whoever is signed in (decision 442). The
 * messages are bundled and the language is kept on the device, so a phone opened with no signal
 * still speaks it.
 */
export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);
  const formats = useMemo(() => messageFormats(language), [language]);

  useEffect(() => {
    queueMicrotask(() => {
      setLanguage(deviceLanguage());
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = LANGUAGE_LOCALES[language];
  }, [language]);

  const choose = useCallback((next: Language) => {
    rememberLanguage(next);
    setLanguage(next);
  }, []);

  return (
    <ChooseLanguage value={choose}>
      <IntlProvider
        formats={formats}
        locale={language}
        messages={MESSAGES[language]}
        timeZone={HOME_TIME_ZONE}
      >
        {children}
      </IntlProvider>
    </ChooseLanguage>
  );
}
