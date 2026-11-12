import type { Translation } from './en.js';
import type { moneyEn } from './money.js';

/** `money.ts` in Nepali: the same keys, values and tags (decision 441). */
export const moneyNe: Translation<typeof moneyEn> = {
  payoutUpdated: {
    eyebrow: 'भुक्तानी',
    open: 'भुक्तानी खोल्नुहोस्',
    footer: '{organisation} को भुक्तानी अगाडि बढ्दा मालिक र वित्त टोलीलाई पठाइएको।',
    preview: '{organisation} को {amount} भुक्तानी: {state}।',
    detailLabel: 'सन्दर्भ वा कारण',
    amountLabel: 'रकम',
    states: {
      REQUESTED: 'माग गरिएको',
      APPROVED: 'स्वीकृत',
      SENT: 'तपाईंको बैंकमा पठाइएको',
      PAID: 'भुक्तानी भयो',
      FAILED: 'भुक्तानी भएन',
      CANCELLED: 'रद्द',
    },
    subject: 'तपाईंको {amount} भुक्तानी {state}',
    heading: 'तपाईंको भुक्तानी {state}',
    body: {
      REQUESTED: 'नमस्ते {name}, Mela ले {amount} को माग पायो र जाँच्नेछ।',
      APPROVED:
        'नमस्ते {name}, Mela ले {organisation} का लागि {amount} स्वीकृत गर्‍यो र अर्को बैंक ट्रान्सफरमा पठाउनेछ।',
      SENT: 'नमस्ते {name}, Mela ले {amount} तपाईंको बैंक खातामा पठायो। नेपालका बैंकले प्रायः एक कार्यदिन लगाउँछन्।',
      PAID: 'नमस्ते {name}, {amount} तपाईंको बैंक खातामा पुग्यो। बैंकको सन्दर्भ तल छ।',
      FAILED:
        'नमस्ते {name}, तपाईंको बैंकले {amount} को ट्रान्सफर स्वीकार गरेन, त्यसैले यो Mela ले तपाईंका लागि राखेको रकममा फर्कियो। सेटिङमा खाता विवरण जाँच्नुहोस्।',
      CANCELLED:
        'नमस्ते {name}, Mela ले {amount} को भुक्तानी रद्द गर्‍यो, र यो Mela ले तपाईंका लागि राखेको रकममा फर्कियो।',
    },
  },
  payoutCheck: {
    eyebrow: 'पहिचान जाँच',
    open: 'जाँच खोल्नुहोस्',
    footer: '{organisation} को पहिचान जाँच Mela ले हेरेपछि मालिक र वित्त टोलीलाई पठाइएको।',
    preview: '{organisation} को पहिचान जाँच: {state}।',
    states: {
      APPROVE: 'स्वीकृत',
      REQUEST_CHANGES: 'परिवर्तन चाहिन्छ',
      REJECT: 'अस्वीकृत',
    },
    APPROVE: {
      subject: 'Mela ले {organisation} लाई भुक्तानीका लागि स्वीकृत गर्‍यो',
      heading: 'अब भुक्तानी पाउन सक्नुहुन्छ',
      body: 'नमस्ते {name}, Mela ले {organisation} को पहिचान र दिइएको बैंक खाता जाँच्यो। Mela ले तपाईंका लागि उठाएको रुपैयाँ अब त्यही खातामा भुक्तानी हुन सक्छ।',
      calloutBody: 'पछि यी विवरण बदलेमा Mela ले फेरि नजाँचेसम्म भुक्तानी रोकिन्छ।',
    },
    REQUEST_CHANGES: {
      subject: '{organisation} को पहिचान जाँचमा Mela लाई परिवर्तन चाहिन्छ',
      heading: 'भुक्तानीअघि अझै एउटा कुरा',
      body: 'नमस्ते {name}, Mela ले {organisation} को पहिचान जाँच हेर्‍यो र स्वीकृत गर्नुअघि केही परिवर्तन चाहिन्छ।',
      calloutTitle: 'Mela ले मागेको कुरा',
      action: 'बदलेर फेरि पठाउनुहोस्',
    },
    REJECT: {
      subject: 'Mela ले {organisation} लाई भुक्तानीका लागि स्वीकृत गर्न सकेन',
      heading: 'तपाईंको पहिचान जाँच अस्वीकृत भयो',
      body: 'नमस्ते {name}, Mela ले {organisation} को पहिचान जाँच स्वीकृत गर्न सकेन, त्यसैले दिइएको खातामा भुक्तानी गर्न सक्दैन। यो गलत हो जस्तो लागे यही इमेलमा जवाफ दिनुहोस्।',
      calloutTitle: 'कारण',
    },
  },
  invoice: {
    TAX_INVOICE: 'कर बीजक',
    INVOICE: 'बीजक',
    number: 'बीजक नं. {number}, आर्थिक वर्ष {fiscalYear}',
    seller: 'बिक्रेता',
    pan: 'स्थायी लेखा नम्बर {pan}',
    buyer: 'खरिदकर्ता',
    order: 'अर्डर {code}, {event}',
    date: 'मिति',
    item: 'विवरण',
    quantity: 'संख्या',
    price: 'दर',
    amount: 'रकम',
    discount: 'छुट',
    tickets: 'टिकट',
    taxable: 'करयोग्य रकम',
    vat: 'मूल्य अभिवृद्धि कर {rate}%',
    noVat: 'मूल्य अभिवृद्धि कर लगाइएको छैन: बिक्रेता स्थायी लेखा नम्बरमा मात्र दर्ता छ।',
    fees: 'Mela को बुकिङ र सन्देश शुल्क',
    feesNote: 'टिकटसँगै Mela लाई तिरिएको, यो बिक्रीको भाग होइन।',
    total: 'जम्मा भुक्तानी',
    footer: '{seller} ले Mela मार्फत जारी गरेको। आफ्नो अभिलेखका लागि राख्नुहोस्।',
  },
};
