import { isGsmText, smsSegments, type Language } from '@mela/contracts';

import { translatorFor } from './i18n.js';

/**
 * Each SMS costs the organiser (decision 447), so a text is held to one when it fits GSM's own
 * alphabet, as English does, and to two when it can't, as Nepali in Devanagari never does
 * (decision 448). The event's name is what gives way.
 */
const MAX_SEGMENTS_GSM = 1;
const MAX_SEGMENTS_UNICODE = 2;
const SHORTENED = '...';

/**
 * Typographic punctuation, and the middle dot and narrow spaces a written date carries, would send
 * a whole English SMS as Unicode, at 70 to an SMS.
 */
const PLAIN_PUNCTUATION: Readonly<Record<string, string>> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  '·': '-',
  '\u00a0': ' ',
  '\u202f': ' ',
};

function plain(text: string): string {
  return text.replace(
    /[‘’“”–—…·\u00a0\u202f]/g,
    (character) => PLAIN_PUNCTUATION[character] ?? character,
  );
}

function fits(text: string): boolean {
  return smsSegments(text) <= (isGsmText(text) ? MAX_SEGMENTS_GSM : MAX_SEGMENTS_UNICODE);
}

/** The text with the whole name if it fits, else the name cut short until it does. */
function fitted(eventName: string, write: (event: string) => string): string {
  const name = plain(eventName).trim();
  let text = write(name);

  for (let length = name.length - 1; !fits(text) && length > 0; length -= 1) {
    text = write(`${name.slice(0, length).trimEnd()}${SHORTENED}`);
  }

  return text;
}

export type TicketsSmsFacts = {
  language: Language;
  eventName: string;
  ticketCount: number;
  /** When it starts, already written in the buyer's language. */
  when: string;
  /** The tickets page, with its token in the fragment. */
  url: string;
};

/** The tickets themselves: what, when, and the link to show at the door. */
export function ticketsSms({ language, eventName, ticketCount, when, url }: TicketsSmsFacts) {
  const t = translatorFor(language);

  return fitted(eventName, (event) =>
    t('sms.tickets', { count: ticketCount, event, when: plain(when), url }),
  );
}

export type CodeSmsFacts = { language: Language; eventName: string; code: string };

/** The code that proves a buyer's number at checkout. */
export function codeSms({ language, eventName, code }: CodeSmsFacts) {
  const t = translatorFor(language);

  return fitted(eventName, (event) => t('sms.code', { code, event }));
}

/**
 * What a code proves a number for, as the API's lookup purposes name it (decision 453): a buyer's
 * orders or data, a palace family's booking page (decision 922), or a buyer account (decision 1033).
 */
export type LookupCodePurpose =
  'tickets' | 'privacy' | 'erasure' | 'family' | 'account' | 'deletion';

export type LookupCodeSmsFacts = {
  language: Language;
  code: string;
  purpose: LookupCodePurpose;
  minutes: number;
};

/**
 * The code that opens a buyer's orders or their data by phone. Names no event, so it always fits:
 * one SMS in English, two in Nepali. Erasure's warns, because it is the code to undo nothing with.
 */
export function lookupCodeSms({ language, code, purpose, minutes }: LookupCodeSmsFacts) {
  return translatorFor(language)(`sms.lookup.${purpose}`, { code, minutes });
}

export type SignInCodeSmsFacts = Omit<LookupCodeSmsFacts, 'purpose'>;

/** The code that signs a buyer in to Mela by their mobile (decision 1034). One SMS in English. */
export function signInCodeSms({ language, code, minutes }: SignInCodeSmsFacts) {
  return translatorFor(language)('sms.signIn', { code, minutes });
}
