import type { Translation } from './en.js';
import type { invitationsEn } from './invitations.js';

/** A household's invitation in Nepali: `invitations.ts`'s keys, values and tags. */
export const invitationsNe: Translation<typeof invitationsEn> = {
  functionInvite: {
    subject: '{function}: तपाईंलाई निम्तो छ',
    subjectUntitled: 'तपाईंलाई निम्तो छ',
    preview: 'दिन र ठाउँ हेर्न, र तपाईंहरू कति जना आउँदै हुनुहुन्छ भन्न निम्तो खोल्नुहोस्।',
    eyebrow: 'निम्तो',
    heading: 'तपाईंलाई निम्तो छ',
    body: '{household}, दिन र ठाउँ हेर्न, र तपाईंहरू कति जना आउँदै हुनुहुन्छ भन्न आफ्नो निम्तो खोल्नुहोस्।',
    day: 'दिन',
    place: 'ठाउँ',
    notDecided: 'अझै तय भएको छैन',
    ward: '{place}, वडा नं. {ward, number}',
    action: 'निम्तो खोल्नुहोस्',
    app: '<link>मेला एप</link> मा सबै निम्ता एकै ठाउँमा राख्नुहोस्, एकै छुवाइमा जवाफ दिनुहोस् र ढोकामा आफ्नो पास देखाउनुहोस्।',
    footer:
      '{function} ले मेलामा आफ्नो पाहुनाको सूचीमा तपाईंको इमेल राख्नुभयो। उहाँहरूलाई चिन्नुहुन्न भने यो बेवास्ता गर्न सक्नुहुन्छ।',
    footerUntitled:
      'एउटा परिवारले मेलामा आफ्नो पाहुनाको सूचीमा तपाईंको इमेल राख्नुभयो। उहाँहरूलाई चिन्नुहुन्न भने यो बेवास्ता गर्न सक्नुहुन्छ।',
  },
};
