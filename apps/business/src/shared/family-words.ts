import { createTranslator } from 'use-intl';

import ne from '../../messages/ne.json';

/**
 * What a family reads from a manager's phone, always in Nepali, as on the dashboard (decision
 * 912): the quote's link opens the Nepali page and the SMS Mela sends is Nepali, so a manager
 * working in English mustn't send the family an English message.
 */
export const familyWords = createTranslator({ locale: 'ne', messages: ne, namespace: 'family' });
