/**
 * The words of Mela staff's notices to the person they acted on, and of an urgent report to a
 * team, in English, the source (decision 444). Split from `team.ts` only to keep each file short.
 */
export const staffEn = {
  staff: {
    reason: 'Reason',
    footer: 'Reply to this email or write to {support} and a person will read it.',
    appeal: "If you think this is wrong, tell us at {support} and we'll look again.",
    suspended: {
      subject: '{organisation} is suspended on Mela',
      calloutTitle: 'Selling has stopped',
      calloutBody:
        'Your event pages are offline and no new orders can be taken. Tickets already bought still work, and the money already taken is unaffected.',
      eyebrow: 'Your organisation',
      heading: "We've suspended your organisation",
      body: 'Hi {name}, Mela has suspended {organisation}. You can still sign in and see your orders and your attendees, but nothing can be sold while the suspension is in place.',
      preview: '{organisation} has been suspended: {reason}',
    },
    takenDown: {
      subject: '{event} has been taken down',
      calloutTitle: 'This event is offline',
      calloutBody:
        'Its page is gone and no new orders can be taken for it. Your other events are unaffected, and tickets already bought still work.',
      eyebrow: 'Your event',
      heading: "We've taken {event} down",
      body: 'Hi {name}, Mela has taken {event} down. Buyers can no longer find it or buy from it.',
      preview: '{event} has been taken down: {reason}',
    },
    disabled: {
      subject: 'Your Mela account has been disabled',
      calloutTitle: 'You can no longer sign in',
      calloutBody:
        'Any organisations you belong to carry on without you, and anything you bought as a ticket buyer is unaffected.',
      heading: "We've disabled your account",
      body: 'Hi {name}, Mela has disabled your account and signed you out everywhere.',
      preview: 'Your account has been disabled: {reason}',
    },
    twoFactorReset: {
      subject: 'Two-step verification was turned off on your account',
      calloutTitle: 'Set it up again when you sign in',
      calloutBody:
        'Owners, admins and finance have to use two-step verification, so you will be asked to set it up on your next sign-in.',
      heading: 'Two-step verification was reset',
      body: 'Hi {name}, Mela support turned off two-step verification on your account, and your old backup codes no longer work.',
      warn: "If this wasn't you asking, tell us at {support} straight away.",
      preview: 'Two-step verification was turned off on your account.',
    },
  },
  urgent: {
    subject: 'Urgent report at {event}',
    action: 'Open the report',
    calloutTitle: 'Reported as a safety concern',
    calloutBody:
      'Check it now. If someone may be in danger, tell security or the emergency services on site.',
    reference: 'Reference',
    about: 'About',
    where: 'Where',
    notGiven: 'Not given',
    theySaid: 'They said',
    eyebrow: 'Urgent report',
    footer:
      'Sent to the people who manage events at {organisation}, because a report was marked as a safety concern.',
    heading: 'Someone reported a safety concern',
    body: 'Hi {name}, a safety concern was just reported at {event}.',
    preview: '{kind} at {event}: {summary}',
  },
} as const;
