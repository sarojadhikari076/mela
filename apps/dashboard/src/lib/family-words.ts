import { createTranslator } from 'next-intl';

import family from '../../messages/ne/family.json';

/**
 * What a family reads from a manager's phone, the quote's and receipt's links and a reminder of
 * money due, always in Nepali (decision 912): the link opens the Nepali page and the SMS Mela
 * sends is Nepali, so a manager working in English mustn't send the family an English message.
 * Only this one small file reaches the browser, not the Nepali dashboard. `family.json` in English
 * is kept beside it so the two languages hold the same keys (`messages.spec.ts`).
 */
export const familyWords = createTranslator({
  locale: 'ne',
  messages: family,
  namespace: 'family',
});
