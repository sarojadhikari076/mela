import type { complaintsEn } from './complaints.js';
import type { Translation } from './en.js';

/** The complaint emails in Nepali: `complaints.ts`'s keys, values and tags, in other words. */
export const complaintsNe: Translation<typeof complaintsEn> = {
  complaints: {
    eyebrow: 'तपाईंको उजुरी',
    reference: 'सन्दर्भ',
    answerBy: 'जवाफ दिने मिति',
    youSaid: 'तपाईंले भन्नुभयो',
    received: {
      subject: 'तपाईंको उजुरी {reference} हामीलाई मिल्यो',
      heading: 'तपाईंको उजुरी हामीलाई मिल्यो',
      body: 'नमस्ते {name}, मेलालाई जानकारी दिनुभएकोमा धन्यवाद। हाम्रो टोलीले हेरेर {date} भित्र जवाफ दिनेछ।',
      follow: 'थप्नुपर्ने केही भए यो इमेलमा जवाफ दिनुहोस्, र छिटो भेट्न सन्दर्भ नम्बर राख्नुहोस्।',
      preview: 'सन्दर्भ {reference}। हामी {date} भित्र जवाफ दिनेछौँ।',
      footer: 'तपाईंले मेलालाई उजुरी पठाउनुभयो। हामी हरेक उजुरीको जवाफ १५ दिनभित्र दिन्छौँ।',
    },
    reply: {
      subject: 'मेलाले तपाईंको उजुरी {reference} को जवाफ दियो',
      heading: 'तपाईंको उजुरीको जवाफ आयो',
      lead: 'नमस्ते {name}, तपाईंको उजुरीको हाम्रो जवाफ यस्तो छ।',
      next: 'यसले समाधान नभए यो इमेलमा जवाफ दिनुहोस्।',
      footer: 'तपाईंले मेलालाई उजुरी पठाउनुभयो। जवाफ मेलाको टोलीबाट आउँछ।',
      from: 'मेला',
    },
  },
};
