/**
 * The words of a push to the people running a venue or an event (doc 23's Push; decisions 1001
 * and 1015), in English, the source. What happened and where, never a code, an amount, a mobile
 * number or an email address: the app fetches the rest once it's opened, behind its lock.
 */
export const pushEn = {
  push: {
    newEnquiry: {
      title: 'New enquiry',
      body: '{family} at {venue}. Open it to call them back.',
    },
    morningFunctions: {
      title: 'Today’s functions',
      body: '{count, plural, one {# function} other {# functions}} at {venue} today. Open the sheets for the kitchen and the door.',
    },
    paymentDue: {
      title: 'Payments due tomorrow',
      body: '{count, plural, one {# family owes} other {# families owe}} {venue} an instalment tomorrow.',
    },
    firstSale: {
      title: 'First sale',
      body: '{event} has sold its first ticket.',
    },
    soldOut: {
      title: 'Sold out',
      body: '{ticket} has sold out at {event}.',
    },
    newIssue: {
      title: 'New issue',
      body: '{kind} at {event}. Open it to reply.',
    },
  },
};
