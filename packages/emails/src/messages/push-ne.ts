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
    firstSale: {
      title: 'पहिलो बिक्री',
      body: '{event} को पहिलो टिकट बिक्यो।',
    },
    soldOut: {
      title: 'सबै बिक्यो',
      body: '{event} मा {ticket} सबै बिक्यो।',
    },
    newIssue: {
      title: 'नयाँ समस्या',
      body: '{event} मा: {kind}। जवाफ दिन खोल्नुहोस्।',
    },
    mela: {
      ticketsReady: {
        title: 'तपाईंका टिकट तयार छन्',
        body: '{event} का टिकट मेलामा छन्, र ढोकामा नेटवर्कबिना पनि देखिन्छन्।',
      },
      eventTomorrow: {
        title: 'भोलि भेटौँ',
        body: '{event} भोलि हो। तपाईंका टिकट मेलामा तयार छन्।',
      },
      eventMoved: {
        title: 'तपाईंको कार्यक्रम बदलियो',
        body: '{event} को मिति, समय वा ठाउँ बदलियो। हेर्न अर्डर खोल्नुहोस्।',
      },
      eventCancelled: {
        title: 'तपाईंको कार्यक्रम रद्द भयो',
        body: '{event} रद्द भयो। अब के हुन्छ हेर्न अर्डर खोल्नुहोस्।',
      },
      householdAnswered: {
        title: 'एउटा घरले जवाफ दियो',
        body: '{household} ले तपाईंको निम्तोको जवाफ दियो। को आउँदैछन् हेर्न पाहुनाको सूची खोल्नुहोस्।',
      },
      blessingWaiting: {
        title: 'एउटा आशीर्वाद पर्खिरहेको छ',
        body: 'विदेशबाट कसैले तपाईंको परिवारलाई आशीर्वाद पठायो। देखाउन खोल्नुहोस्।',
      },
      problemReply: {
        title: 'तपाईंको रिपोर्टको जवाफ',
        body: '{event} का आयोजकले जवाफ दिए। पढ्न र जवाफ दिन खोल्नुहोस्।',
      },
      planDue: {
        untitled: 'तपाईंको समारोह',
        body: 'अर्को एक हप्तामा {count, plural, other {# काम}} गर्नुपर्ने छ। सकिएपछि चिनो लगाउन योजना खोल्नुहोस्।',
      },
      invitation: {
        untitled: 'एउटा निम्तो',
        body: 'तपाईंलाई निम्तो छ। दिन र ठाउँ हेर्न, र तपाईंहरू कति जना आउँदै हुनुहुन्छ भन्न खोल्नुहोस्।',
      },
    },
  },
};
