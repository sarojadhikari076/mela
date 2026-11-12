/**
 * Every word of the emails to the people who run an organisation, and about a person's own
 * account, in English, the source (decision 442): each goes out in the language its reader chose
 * in the dashboard. `team-ne.ts` holds the same keys, values and tags, which `messages.spec.ts`
 * checks. Mela's own support inbox reads English, so the refund-by-hand notice isn't here.
 */
export const teamEn = {
  security: {
    eyebrow: 'Account security',
    footer:
      'We send this whenever something changes how you sign in, so you’d know if it wasn’t you.',
    wasntYou: 'Wasn’t you?',
    review: 'Review your security',
    when: 'When',
    reset: {
      subject: 'Reset your Mela password',
      action: 'Choose a new password',
      calloutTitle: "If you didn't ask for this",
      calloutBody:
        'You can ignore it. Your password stays the same, and nobody can change it without this link.',
      heading: 'Reset your password',
      body: 'Hi {name}, choose a new password with the button below. The link works once, for {minutes, number} minutes, and signs you out everywhere else.',
      preview: 'Choose a new password. The link works for {minutes, number} minutes.',
    },
    changed: {
      subject: 'Your Mela password was changed',
      action: 'Reset my password',
      calloutBody: 'Reset your password now, then turn on two-step verification under Security.',
      heading: 'Your password was changed',
      body: 'Hi {name}, the password for your Mela account was just changed, and every device was signed out.',
      preview: 'Your password was just changed, and every device was signed out.',
    },
    twoFactor: {
      label: 'Two-step verification',
      on: {
        subject: 'Two-step verification was turned on',
        value: 'On',
        heading: 'Two-step verification is on',
        body: 'Hi {name}, signing in now asks for a code from your authenticator app as well as your password.',
        preview: 'Two-step verification was turned on for your account.',
        calloutTitle: 'Keep your backup codes safe',
        calloutBody: 'They’re the only way in if you lose your phone. Each one works once.',
      },
      off: {
        subject: 'Two-step verification was turned off',
        value: 'Off',
        heading: 'Two-step verification is off',
        body: 'Hi {name}, signing in no longer asks for a code from your authenticator app. Only your password protects your account now.',
        preview: 'Two-step verification was turned off for your account.',
        calloutBody: 'Reset your password straight away, then turn two-step verification back on.',
      },
    },
    signIn: {
      method: 'Sign-in method',
      change: 'Change',
      connected: {
        subject: '{provider} sign-in was connected to your account',
        value: 'Connected',
        heading: 'You can sign in with {provider}',
        body: 'Hi {name}, your {provider} account was connected, so Continue with {provider} now signs you in.',
        preview: '{provider} sign-in was connected to your account.',
        calloutBody: 'Reset your password, then disconnect {provider} on Security.',
      },
      disconnected: {
        subject: '{provider} sign-in was removed from your account',
        value: 'Disconnected',
        heading: '{provider} sign-in is off',
        body: 'Hi {name}, your {provider} account was disconnected, so it no longer signs you in.',
        preview: '{provider} sign-in was removed from your account.',
        calloutBody: 'Reset your password, then check your sign-in methods on Security.',
      },
    },
  },
  welcome: {
    subject: 'Welcome to Mela',
    footer:
      'You made a Mela account with this address. If that wasn’t you, ignore this email, or reset the password from the sign-in page.',
    preview: 'Your account is ready. Three steps to your first sale.',
    eyebrow: 'Welcome',
    heading: 'Your account is ready, {name}',
    intro:
      'Mela sells tickets for festivals and independent events, with honest all-in prices and money paid straight to you through Stripe.',
    open: 'Open your dashboard',
    stepsTitle: 'Three steps to your first sale',
    organisationTitle: 'Create your organisation',
    organisationDetail: 'Its name is what buyers see as the seller, with your own web address.',
    stripeTitle: 'Connect Stripe',
    stripeDetail: 'In Settings, under Payouts. Ticket money goes to your account, not ours.',
    publishTitle: 'Add an event and publish',
    publishDetail: 'Tickets, prices and a refund policy. The checklist tells you what’s left.',
    joiningTitle: 'Joining someone’s team?',
    joiningBody:
      'Open the invitation they sent. It takes you straight to their organisation, with no setting up.',
  },
  team: {
    organisation: 'Organisation',
    event: 'Event',
    was: 'Was',
    now: 'Now',
    canDo: 'What it can do',
    openDashboard: 'Open the dashboard',
    roles: {
      owner: {
        label: 'Owner',
        article: 'the owner',
        can: 'Everything, including payouts and the team.',
      },
      admin: {
        label: 'Admin',
        article: 'an admin',
        can: 'Everything except payouts, including the team.',
      },
      event_manager: {
        label: 'Event manager',
        article: 'an event manager',
        can: 'Creates and edits events, tickets and promotions, and reads orders.',
      },
      finance: {
        label: 'Finance',
        article: 'finance',
        can: 'Reads events and orders, and handles refunds and finance.',
      },
      door_staff: {
        label: 'Door staff',
        article: 'door staff',
        can: 'Scans tickets at the events and gates they’re given.',
      },
      seller: {
        label: 'Seller',
        article: 'a seller',
        can: 'Sells the tickets set aside for them in the door app, and nothing else.',
      },
    },
    invitation: {
      subject: 'Join {organisation} on Mela',
      action: 'Accept invitation',
      invitedBy: 'Invited by',
      yourRole: 'Your role',
      eyebrow: 'Team invitation',
      footer:
        "This link works for 7 days. If you weren't expecting it, you can ignore this email, and nothing will change.",
      heading: 'Join {organisation}',
      body: '{inviter} invited you to help run events at {organisation} as {role}. Accept with this address, or make an account with it first.',
      preview: '{inviter} invited you to {organisation} on Mela.',
    },
    roleChanged: {
      subject: 'Your role at {organisation} is now {role}',
      changedBy: 'Changed by',
      footer: "You're on the team at {organisation}. Ask its owner or an admin about your role.",
      heading: 'Your role has changed',
      body: 'Hi {name}, {by} made you {role} at {organisation}. It applies from your next page in the dashboard.',
      preview: '{by} made you {role} at {organisation}.',
    },
    removed: {
      subject: 'You’ve been removed from {organisation}',
      calloutBody:
        'Your Mela account still works, along with any other teams you’re on. Tickets you bought aren’t affected.',
      footer:
        'You were on the team at {organisation}. If this is a mistake, ask its owner to invite you again.',
      heading: 'You’re no longer on {organisation}',
      body: 'Hi {name}, {by} removed you from {organisation}, so you can no longer see or change its events, orders or settings.',
      preview: '{by} removed you from {organisation} on Mela.',
    },
    readiness: {
      DESCRIPTION: 'Describe your event',
      SELLABLE_TICKET: 'Put a ticket on sale',
      REFUND_POLICY: 'Choose a refund policy',
      NOT_ENDED: 'Set a date in the future',
      PAYOUTS: 'Connect Stripe to get paid',
      SUMMARY: 'Add a one-line summary',
      COVER_IMAGE: 'Add a cover image',
    },
    publishFailed: {
      subject: '{event} didn’t go on sale',
      action: 'Fix and publish',
      calloutTitle: 'Still to do',
      calloutEmpty: 'Open the event’s checklist to see what’s left.',
      wasDue: 'Was due',
      draft: 'Draft, with no schedule',
      eyebrow: 'Scheduled publish',
      footer:
        'Sent to the people who manage events at {organisation}, because this event was scheduled to publish by itself.',
      heading: '{event} is still a draft',
      body: "Hi {name}, {event} was due to go on sale, but it wasn't ready, so nothing went live and buyers can't see it yet.",
      next: 'Finish the checklist, then publish now or schedule a new time.',
      preview: "{event} was due to go on sale, but wasn't ready. Here's what's left.",
    },
    refundsOwed: {
      subject: '{event} is cancelled: {amount} to refund',
      action: 'Refund everyone',
      calloutTitle: 'Nothing has been refunded yet',
      calloutBody:
        'Cancelling doesn’t move money. Check your Stripe balance covers it, then choose Refund everyone on the event’s page.',
      orders: 'Orders',
      owed: 'Owed',
      eyebrow: 'Event cancelled',
      footer: 'Sent to the owner, admins and finance at {organisation}, who can refund buyers.',
      buyers: '{count, plural, one {{count, number} buyer is} other {{count, number} buyers are}}',
      heading: '{buyers} waiting for a refund',
      body: 'Hi {name}, {event} was cancelled, and {buyers} owed {amount} in all, booking fees included.',
      emailed: 'Each buyer is emailed as their refund goes through.',
      preview: '{event} was cancelled. {amount} is owed to buyers.',
    },
  },
  payoutCheck: {
    eyebrow: 'Identity check',
    open: 'Open the check',
    footer: 'Sent to the owner and finance at {organisation} when Mela reviews its identity check.',
    preview: 'Your identity check for {organisation}: {state}.',
    states: {
      APPROVE: 'approved',
      REQUEST_CHANGES: 'changes needed',
      REJECT: 'refused',
    },
    APPROVE: {
      subject: 'Mela has approved {organisation} for payouts',
      heading: 'You can be paid out',
      body: 'Hi {name}, Mela has checked who {organisation} is and the bank account it gave. Rupees Mela collects for you can now be paid out to that account.',
      calloutBody: 'Changing these details later pauses payouts until Mela checks them again.',
    },
    REQUEST_CHANGES: {
      subject: 'Mela needs a change to {organisation}’s identity check',
      heading: 'One more thing before Mela can pay you',
      body: 'Hi {name}, Mela looked at the identity check for {organisation} and needs something changed before it can approve it.',
      calloutTitle: 'What Mela asked for',
      action: 'Change and send again',
    },
    REJECT: {
      subject: 'Mela could not approve {organisation} for payouts',
      heading: 'Your identity check was refused',
      body: 'Hi {name}, Mela could not approve the identity check for {organisation}, so it can’t pay out to the account given. Reply to this email if you think this is wrong.',
      calloutTitle: 'Why',
    },
  },
  payouts: {
    eyebrow: 'Payouts',
    open: 'Open Payouts',
    footer:
      'Sent to the owner and finance at {organisation} whenever Stripe changes your payout status.',
    preview: 'Payouts for {organisation}: {state}.',
    states: {
      NOT_CONNECTED: 'Not connected',
      IN_REVIEW: 'In review',
      ACTION_NEEDED: 'Action needed',
      ACTIVE: 'Active',
      DISCONNECTED: 'Disconnected',
    },
    inReview: {
      subject: 'Payouts for {organisation} are in review',
      heading: 'Stripe is reviewing your account',
      body: 'Hi {name}, Stripe is looking at the details for {organisation}. This usually takes a day or two.',
      calloutBody:
        'Stripe is checking your details. Nothing to do yet: we’ll email when it changes.',
    },
    active: {
      subject: 'Payouts are active for {organisation}',
      heading: 'You’re ready to be paid',
      body: "Hi {name}, Stripe has approved {organisation}. Ticket money now reaches your bank account on Stripe's payout schedule.",
      calloutBody: 'Published events with paid tickets can take payments.',
    },
    actionNeeded: {
      subject: 'Stripe needs something from {organisation}',
      heading: 'Stripe needs a few details',
      body: 'Hi {name}, Stripe asked for more information about {organisation} before it can keep paying you.',
      calloutTitle: 'Sales may stop',
      calloutBody:
        'Until Stripe has what it asked for, it can pause payments or payouts. Only the owner can finish it.',
      action: 'Finish with Stripe',
    },
    disconnected: {
      subject: "{organisation} can't take payments any more",
      heading: 'Your Stripe account is disconnected',
      body: "Hi {name}, the Stripe account for {organisation} was closed or disconnected from Mela. Paid tickets can't be sold until the owner connects Stripe again.",
      calloutTitle: 'Paid sales have stopped',
      calloutBody:
        'Free tickets still work. Refunds for earlier orders go through the old account, so contact Stripe if it was closed.',
      action: 'Connect Stripe again',
    },
  },
} as const;
