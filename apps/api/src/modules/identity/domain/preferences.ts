import {
  NOTIFICATION_KINDS,
  type NotificationKind,
  type Preferences,
  type StartPage,
  type UpdatePreferences,
} from '@mela/contracts';

/** What is stored: the start page, and only the emails switched off (decision 846). */
export type StoredPreferences = { startPage: StartPage; emailsOff: readonly NotificationKind[] };

/** Someone who never chose anything opens on Home and gets every email. */
export function preferencesOf(stored: StoredPreferences | null): Preferences {
  const off = new Set(stored?.emailsOff ?? []);

  return {
    startPage: stored?.startPage ?? 'HOME',
    emails: {
      URGENT_ISSUE: !off.has('URGENT_ISSUE'),
      PUBLISH_FAILED: !off.has('PUBLISH_FAILED'),
      REFUNDS_OWED: !off.has('REFUNDS_OWED'),
      PAYOUT_SENT: !off.has('PAYOUT_SENT'),
    },
  };
}

/**
 * The emails switched off once these switches are applied, in the kinds' own order, each once. A
 * switch turned back on stores nothing, so the default for a kind added later reaches everyone.
 */
export function emailsOffAfter(
  current: readonly NotificationKind[],
  emails: NonNullable<UpdatePreferences['emails']>,
): NotificationKind[] {
  return NOTIFICATION_KINDS.filter((kind) => {
    const isOn = emails[kind];

    return isOn === undefined ? current.includes(kind) : !isOn;
  });
}
