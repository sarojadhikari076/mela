/**
 * Every word a buyer's email, calendar entry and ticket PDF says, in English, which is the source
 * (decision 440). ICU message format, as the storefront's. `ne.ts` holds the same keys, values and
 * tags, which `messages.spec.ts` checks, and every call is typed against these, so a missing key
 * or a dropped `{amount}` fails the build. Organisers' and Mela's own emails stay English, so only
 * the frame they share with a buyer's is here.
 */
export const en = {
  layout: {
    findTickets: 'Find my tickets',
    whatsOn: 'What’s on',
    sell: 'Sell tickets with Mela',
    dashboard: 'Dashboard',
    security: 'Security',
    pricing: 'Pricing',
    findMelaOn: 'Find Mela on',
    service:
      'A service email from Mela, about something you did or that affects you. It carries no marketing, so there’s nothing to unsubscribe from.',
    orOpen: 'Or open this link',
  },
  event: {
    when: 'When',
    addToCalendar: 'Add to Google Calendar',
    where: 'Where',
    directions: 'Get directions',
    admitOne: 'Admit one',
    holder: 'For {name}',
    position: 'Ticket {position, number} of {count, number}',
    qrAlt: 'QR code for {name}',
    doorCode: 'Door code',
    bookingFee: 'Booking fee',
    totalPaid: 'Total paid',
    includesVat: 'Includes {vat} VAT',
  },
  tickets: {
    title: '{count, plural, one {Your ticket} other {Your # tickets}}',
    detail:
      'Show one QR code per person at the door, on your phone or printed. Screenshots work too.',
    leftOutOnPage:
      '{count, plural, one {# more ticket is} other {# more tickets are}} on <link>your tickets page</link> and in the PDF.',
    leftOutInPdf:
      '{count, plural, one {# more ticket is} other {# more tickets are}} in the attached PDF.',
    goodToKnow: 'Good to know',
    ageLimit: 'Age limit',
    ageValue: '{age, number} and over. ID may be checked at the door.',
    refunds: 'Refunds',
    atTheDoor: 'At the door',
    atTheDoorValue: 'Each code lets one person in, once. Keep this email to yourself.',
  },
  refundPolicy: {
    ASK: 'Ask the organiser',
    NO_REFUNDS: 'No refunds',
    UP_TO_7_DAYS: 'Refunds up to 7 days before',
    UP_TO_14_DAYS: 'Refunds up to 14 days before',
    UP_TO_30_DAYS: 'Refunds up to 30 days before',
  },
  order: {
    subject: 'Your tickets for {event}',
    guestSubject: 'You’re on the guest list for {event}',
    footer:
      'Sold by {organiser}. Mela issues these tickets on their behalf. Please keep this email private: anyone with its link or QR codes can use your tickets.',
    guestFooter:
      'Given by {organiser}. Mela issues these tickets on their behalf. Please keep this email private: anyone with its link or QR codes can use your tickets.',
    eyebrow: 'Order confirmed',
    guestEyebrow: 'You’re on the guest list',
    guestLabel: 'Guest list',
    preview: "You're going to {event}. Order {code}, with your tickets inside.",
    guestPreview: '{organiser} has put you on the guest list for {event}.',
    heading: 'You’re going, {name}!',
    guestHeading: 'You’re on the guest list, {name}!',
    body: 'Your order for {event} is confirmed. Your tickets are below, and in the attached PDF.',
    guestBody:
      '{organiser} has put you on the guest list for {event}. Your tickets are below, and in the attached PDF.',
    viewTickets: 'View your tickets',
    receiptTitle: 'Order {code}',
    receiptDetail: 'Paid {date}, to {organiser}',
    changeTitle: 'Need to change something?',
    changeBody:
      '{organiser} runs this event, so ask them about refunds or changes. Lost this email? Use <link>Find my tickets</link> with this address.',
  },
  attendee: {
    subject: '{buyer} sent you {count, plural, one {a ticket} other {# tickets}} for {event}',
    footer:
      'Sold by {organiser}. Mela issues these tickets on their behalf, and sent this because {buyer} gave us your address. Please keep this email private: anyone with its QR codes can use your tickets.',
    eyebrow: 'From {buyer}',
    preview: '{buyer} sent you tickets for {event}.',
    heading: 'You’re going to {event}',
    body: '{buyer} booked this and asked us to send it to you. {count, plural, one {Your ticket is} other {Your tickets are}} below, and in the attached PDF.',
    askBuyer: 'Ask {buyer}, who made the booking.',
  },
  reminder: {
    startsIn: '{when, select, today {today} tomorrow {tomorrow} other {on {date}}}',
    subject: '{event} is {startsIn}: your tickets',
    footer:
      'Sold by {organiser}. You booked with this address, order {code}. We send one reminder before each event.',
    eyebrow: 'See you {startsIn}',
    preview: '{event} is {startsIn}. Your tickets, the time and the way there, all in one place.',
    heading: 'Nearly time, {name}',
    body: '{event} is {startsIn}. Keep {count, plural, one {your ticket} other {your # tickets}} handy: the button opens them, ready to show at the door.',
    openTickets: 'Open your tickets',
    beforeYouGo: 'Before you go',
    readyTitle: 'Have your tickets ready',
    readyDetail:
      'Open them before you arrive, in case signal is poor at the gate. A printout works too.',
    oneEachTitle: 'One code per person',
    oneEachDetail:
      'Each QR code lets one person in, once. Send friends their own from your tickets page.',
    idTitle: 'Bring ID if you look under {challengeAge, number}',
    idDetail: 'It’s {age, number} and over, and the door may check.',
    journeyTitle: 'Plan the journey',
    journeyDetail: '<link>Get directions</link> to {venue}.',
  },
  notice: {
    footer:
      'Questions about this booking? Ask {organiser}, who runs {event}. Mela sells tickets on their behalf.',
    event: 'Event',
    order: 'Order',
    organiser: 'Organiser',
    viewTickets: 'View your tickets',
    eventCancelled: 'Event cancelled',
    cancelledNote: 'This event has been cancelled.',
    allVoided: 'Your tickets for this order no longer work.',
  },
  refund: {
    subject: 'Your refund of {amount}',
    eyebrow: 'Refund',
    heading: 'We’ve refunded {amount}',
    refunded: 'Refunded',
    toCard:
      'It goes back to the card you paid with, and usually arrives within 5 to 10 working days.',
    toWallet: 'It goes back to the {wallet} account you paid from.',
    someVoided:
      '{count, plural, one {# of your tickets no longer works.} other {# of your tickets no longer work.}} Any others are still valid.',
  },
  cancelled: {
    subject: 'Your order {code} was cancelled',
    eyebrow: 'Order cancelled',
    heading: 'Your order was cancelled',
  },
  latePayment: {
    subjectRefunded: 'We’ve refunded your {amount} for {event}',
    subjectByHand: 'We’re refunding your {amount} for {event}',
    eyebrow: 'Refund',
    soldOutRefunded: 'Those tickets had gone, so we’ve refunded you',
    soldOutByHand: 'Those tickets had gone, so we’re refunding you',
    notIssuedRefunded: 'We couldn’t issue your tickets, so we’ve refunded you',
    notIssuedByHand: 'We couldn’t issue your tickets, so we’re refunding you',
    soldOutBody:
      '{greeting}, your payment went through after your time to pay had ended, and by then someone else had bought the last of those tickets.',
    notIssuedBody: '{greeting}, your payment went through, but we couldn’t issue tickets for it.',
    refundedBody:
      'We’ve refunded the full {amount}. It goes back the way you paid, and usually arrives within 5 to 10 working days.',
    byHandBody:
      'We’re sending the full {amount} back to the {wallet} account you paid from. It usually arrives within 5 working days.',
    refundedLabel: 'Refunded',
    byHandLabel: 'Being refunded',
    note: 'You don’t have tickets for this order. If other tickets are still on sale, you can buy them again.',
    stillOnSale: 'See what’s still on sale',
  },
  greeting: {
    hello: 'Hi {name}',
    anyone: 'Hi there',
  },
  holderRefund: {
    subject:
      '{count, plural, one {Your ticket for {event} no longer works} other {# of your tickets for {event} no longer work}}',
    eyebrow: 'Ticket cancelled',
    heading:
      '{count, plural, one {Your ticket was cancelled} other {# of your tickets were cancelled}}',
    body: '{greeting}, {buyer}, who booked {event}, had {count, plural, one {the ticket} other {these tickets}} we sent you refunded. {count, plural, one {Its QR code} other {Their QR codes}} won’t let anyone in.',
    note: 'Any money goes back to {buyer}, so ask them if you weren’t expecting this.',
  },
  lookup: {
    subject: '{code} is your Mela code',
    eyebrow: 'Find my tickets',
    heading: 'Here’s your code',
    body: 'Enter it on the page you came from to see every order made with this address.',
    caption: 'Works once, for {minutes, number} minutes',
    preview: 'Your code is {code}. It works once, for {minutes, number} minutes.',
    footer:
      "If you didn't ask for this, you can ignore it. Nobody can see your tickets without this code.",
  },
  calendar: {
    order: 'Your tickets are order {code}. Open them from your confirmation email.',
    attendee: 'Your ticket for {event}.',
  },
  pdf: {
    title: 'Tickets for {event}',
    byline: 'By {organiser}',
    doorCode: 'Door code, if the QR won’t scan',
    ticket: 'Ticket',
    includes: 'Includes',
    when: 'When',
    where: 'Where',
    name: 'Name',
    order: 'Order',
    age: 'Age',
    ageValue: '{age, number} and over. ID may be asked for.',
    footer:
      'Ticket {position, number} of {count, number}. Each QR code lets one person in once, so keep it private.',
  },
  myData: {
    subject: '{code} is your Mela code',
    caption: 'Works once, for {minutes, number} minutes',
    preview: 'Your code is {code}. It works once, for {minutes, number} minutes.',
    heading: 'Here’s your code',
    accessEyebrow: 'Your data',
    accessFooter:
      "If you didn't ask for this, you can ignore it. Nobody can see your data without this code.",
    accessBody:
      'Enter it on the page you came from to download everything we hold about you: your orders, the answers you gave and anything you reported.',
    erasureEyebrow: 'Delete my data',
    erasureFooter:
      "If you didn't ask for this, ignore it and nothing happens. Nobody can delete your data without this code.",
    erasureBody:
      'Entering it deletes your name, address, phone number and the answers you gave when you bought. This cannot be undone.',
    erasureOrders:
      'Your orders stay, without you attached to them: we have to keep what we were paid and when, and your tickets will no longer have a name on them.',
    erasureCopy: 'If you only wanted a copy of your data, close this and ask for that instead.',
  },
  reports: {
    eyebrow: 'Your report',
    reference: 'Reference',
    about: 'About',
    event: 'Event',
    youSaid: 'You said',
    kinds: {
      LOST_ITEM: 'Lost something',
      FOUND_ITEM: 'Found something',
      SAFETY: 'Safety concern',
      ACCESSIBILITY: 'Accessibility',
      TICKETS_ENTRY: 'Tickets or entry',
      FACILITIES: 'Toilets, water or facilities',
      OTHER: 'Something else',
    },
    received: {
      subject: 'We’ve passed your report to {organiser}',
      action: 'Follow your report',
      dangerTitle: 'If anyone is in danger',
      dangerBody:
        'Call 999 now, or tell a steward or security on site. Reports aren’t watched around the clock.',
      footer:
        'You reported something at {event}. {organiser} runs the event and will reply through the link above.',
      heading: '{organiser} has your report',
      body: 'Hi {name}, thanks for telling us. Your report has gone to the team running {event}.',
      follow:
        'Follow it through the link below. You’ll see their replies, and can add anything you remember. We’ll email you when they reply.',
      preview: 'Reference {reference}. {organiser} will reply through your private link.',
    },
    update: {
      read: 'Read and reply',
      see: 'See your report',
      footer:
        'You reported something at {event}. Replies come from {organiser}, who runs the event.',
      REPLY: {
        subject: '{organiser} replied to your report',
        heading: 'There’s a reply to your report',
        lead: 'Hi {name}, {organiser} replied to your report.',
        preview: '{organiser} replied to your report.',
        next: 'Reply through the link if there’s more to say.',
      },
      RESOLVED: {
        subject: '{organiser} resolved your report',
        heading: 'Your report is resolved',
        lead: 'Hi {name}, {organiser} marked your report as resolved.',
        preview: '{organiser} marked your report as resolved.',
        next: 'If there’s still a problem, reply through the link and it opens again.',
      },
      CLOSED: {
        subject: '{organiser} closed your report',
        heading: 'Your report is closed',
        lead: 'Hi {name}, {organiser} closed your report.',
        preview: '{organiser} closed your report.',
        next: 'They’ve closed it, so it can’t take replies. If something new happens, report it from the event page.',
      },
    },
  },
  /**
   * Texts, which cost the organiser by the SMS (decision 447): English fits one, 160 characters,
   * and Nepali two, 134. `sms.ts` shortens the event's name to fit, and its spec holds both.
   */
  sms: {
    tickets:
      '{count, plural, one {Mela: 1 ticket} other {Mela: {count, number} tickets}} for {event}, {when}. Show at the door: {url}',
    code: '{code} is your Mela code for {event}. It works for 10 minutes. Never share it.',
    lookup: {
      tickets:
        '{code} is your Mela code to find your tickets. It works for {minutes, number} minutes. Never share it.',
      privacy:
        '{code} is your Mela code to download your data. It works for {minutes, number} minutes. Never share it.',
      erasure:
        '{code} is your Mela code to DELETE your data, which cannot be undone. If you did not ask, ignore it.',
      family:
        "{code} is your Mela code to open your family's booking. It works for {minutes, number} minutes. Never share it.",
      account:
        '{code} is your Mela code to add this number to your account. It works for {minutes, number} minutes. Never share it.',
    },
    signIn:
      '{code} is your code to sign in to Mela. It works for {minutes, number} minutes. Never share it.',
  },
} as const;

/** The same shape with any words in it, which is what a translation is held to. */
export type Translation<Messages = typeof en> = {
  readonly [Key in keyof Messages]: Messages[Key] extends string
    ? string
    : Translation<Messages[Key]>;
};
