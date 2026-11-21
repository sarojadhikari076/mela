import type { Translation } from './en.js';
import type { pushEn } from './push.js';

/** A push to a venue's people in Nepali: `push.ts`'s keys, values and tags. */
export const pushNe: Translation<typeof pushEn> = {
  push: {
    newEnquiry: {
      title: 'नयाँ सोधपुछ',
      body: '{venue} मा {family} को सोधपुछ। फर्केर फोन गर्न खोल्नुहोस्।',
    },
    morningFunctions: {
      title: 'आजका समारोह',
      body: '{venue} मा आज {count, plural, other {# समारोह}} छन्। भान्सा र ढोकाका लागि पाना खोल्नुहोस्।',
    },
    paymentDue: {
      title: 'भोलि तिर्नुपर्ने',
      body: '{count, plural, other {# परिवारले}} भोलि {venue} लाई किस्ता तिर्नुपर्ने छ।',
    },
  },
};
