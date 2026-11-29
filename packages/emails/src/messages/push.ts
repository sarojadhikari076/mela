/**
 * The words of a push to the people running a venue or an event (doc 23's Push; decisions 1001
 * and 1015), and to Mela's buyers and families (decision 1050), in English, the source. What
 * happened and where, never a code, an amount, a mobile number or an email address: the app
 * fetches the rest once it's opened, behind its lock.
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
    /** Mela's, to a buyer or a family (decision 1050), under the same rule. */
    mela: {
      ticketsReady: {
        title: 'Your tickets are ready',
        body: 'Your tickets for {event} are in Mela, and show at the door with no signal.',
      },
      eventTomorrow: {
        title: 'See you tomorrow',
        body: '{event} is tomorrow. Your tickets are ready in Mela.',
      },
      eventMoved: {
        title: 'Your event has changed',
        body: '{event} has a new date, time or place. Open your order to see it.',
      },
      eventCancelled: {
        title: 'Your event is cancelled',
        body: '{event} is cancelled. Open your order to see what happens next.',
      },
      householdAnswered: {
        title: 'A household answered',
        body: '{household} answered your invitation. Open your guest list to see who’s coming.',
      },
      blessingWaiting: {
        title: 'A blessing is waiting',
        body: 'Someone sent your family a blessing from abroad. Open it to let it through.',
      },
      problemReply: {
        title: 'A reply to your report',
        body: 'The organiser of {event} replied. Open it to read and answer.',
      },
      planDue: {
        untitled: 'Your function',
        body: '{count, plural, one {# task is} other {# tasks are}} due in the next week. Open the plan to tick them off.',
      },
      /** To a guest whose mobile or address the family invited (ADR 0015): the function's name over it. */
      invitation: {
        untitled: 'An invitation',
        body: 'You’re invited. Open it to see the day and the place, and say how many of you are coming.',
      },
    },
  },
};
