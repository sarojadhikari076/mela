/**
 * The words of a push to the people running a venue (doc 23's Push; decision 1001), in English,
 * the source. What happened and where, never a code, an amount, a mobile number or an email
 * address: the app fetches the rest once it's opened, behind its lock.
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
  },
};
