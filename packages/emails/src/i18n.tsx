import { DEFAULT_LANGUAGE, type Language } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { createContext, use, type ReactNode } from 'react';
import { createTranslator } from 'use-intl/core';

import { complaintsNe } from './messages/complaints-ne.js';
import { complaintsEn } from './messages/complaints.js';
import { en as buyerEn } from './messages/en.js';
import { invitationsNe } from './messages/invitations-ne.js';
import { invitationsEn } from './messages/invitations.js';
import { moneyNe } from './messages/money-ne.js';
import { moneyEn } from './messages/money.js';
import { myDataNe } from './messages/my-data-ne.js';
import { myDataEn } from './messages/my-data.js';
import { ne as buyerNe } from './messages/ne.js';
import { pushNe } from './messages/push-ne.js';
import { pushEn } from './messages/push.js';
import { staffNe } from './messages/staff-ne.js';
import { staffEn } from './messages/staff.js';
import { teamNe } from './messages/team-ne.js';
import { teamEn } from './messages/team.js';

/**
 * Every email's words: a buyer's, the team's, about money, staff's, complaints', pushes', and a
 * family's invitations.
 */
const en = {
  ...buyerEn,
  ...teamEn,
  ...moneyEn,
  ...staffEn,
  ...complaintsEn,
  ...pushEn,
  ...myDataEn,
  ...invitationsEn,
};
const ne = {
  ...buyerNe,
  ...teamNe,
  ...moneyNe,
  ...staffNe,
  ...complaintsNe,
  ...pushNe,
  ...myDataNe,
  ...invitationsNe,
};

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

/** The words of an email in its reader's language: for a template, and for the API's own text. */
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
 * An email in one language, from the frame's `lang` to the footer's links. Only the notice to
 * Mela's own support inbox is rendered without it, and stays English.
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
