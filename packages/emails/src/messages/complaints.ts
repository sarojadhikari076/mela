/**
 * The words of Mela's emails about a complaint to Mela (decision 501), in English, the source:
 * each goes out in the language the buyer wrote in. `complaints-ne.ts` holds the same keys, values
 * and tags, which `messages.spec.ts` checks.
 */
export const complaintsEn = {
  complaints: {
    eyebrow: 'Your complaint',
    reference: 'Reference',
    answerBy: 'We answer by',
    youSaid: 'You said',
    received: {
      subject: 'We have your complaint, {reference}',
      heading: 'We have your complaint',
      body: 'Hi {name}, thank you for telling Mela. Someone on our team will look into it and answer you by {date}.',
      follow:
        'Reply to this email if there is anything to add, and keep the reference so we can find it quickly.',
      preview: 'Reference {reference}. We will answer by {date}.',
      footer: 'You sent Mela a complaint. We answer every one within 15 days.',
    },
    reply: {
      subject: 'Mela replied to your complaint {reference}',
      heading: 'There is a reply to your complaint',
      lead: 'Hi {name}, here is our answer to your complaint.',
      next: 'Reply to this email if it does not settle things.',
      footer: 'You sent Mela a complaint. Replies come from Mela’s team.',
      from: 'Mela',
    },
  },
} as const;
