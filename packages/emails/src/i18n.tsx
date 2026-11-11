import { DEFAULT_LANGUAGE, type Language } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { createContext, use, type ReactNode } from 'react';
import { createTranslator } from 'use-intl/core';

import { en } from './messages/en.js';
import { ne } from './messages/ne.js';

const MESSAGES = { en, ne } as const;

function create(language: Language) {
  return createTranslator({
    locale: LANGUAGE_LOCALES[language],
    // Nepali holds English's keys, values and tags (`messages.spec.ts`), so every call is typed
    // against the English message, and a dropped `{amount}` is a type error in either language.
    messages: MESSAGES[language] as typeof en,
  });
}

export type EmailTranslator = ReturnType<typeof create>;

const translators = new Map<Language, EmailTranslator>();

/** The words of a buyer's email in their language: for a template, and for the API's own text. */
export function translatorFor(language: Language): EmailTranslator {
  let translator = translators.get(language);

  if (!translator) {
    translator = create(language);
    translators.set(language, translator);
  }

  return translator;
}

const LanguageContext = createContext<Language>(DEFAULT_LANGUAGE);

export type InLanguageProps = { language: Language; children: ReactNode };

/**
 * An email in one language, from the frame's `lang` to the footer's links. Organisers' and Mela's
 * own emails are rendered without it, and stay English.
 */
export function InLanguage({ language, children }: InLanguageProps) {
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

export function useLanguage(): Language {
  return use(LanguageContext);
}

export function useWords(): EmailTranslator {
  return translatorFor(useLanguage());
}
