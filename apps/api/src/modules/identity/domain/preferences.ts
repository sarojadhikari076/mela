import {
  ALL_PUSH_KINDS,
  NOTIFICATION_KINDS,
  type AnyPushKind,
  type NotificationKind,
  type Preferences,
  type StartPage,
  type UpdatePreferences,
} from '@mela/contracts';

/** What is stored: the start page, and only the emails and pushes switched off (846, 1001). */
export type StoredPreferences = {
  startPage: StartPage;
  emailsOff: readonly NotificationKind[];
  pushesOff: readonly AnyPushKind[];
};

/** Each kind on unless it is in the list switched off. */
function onUnless<Kind extends string>(
  kinds: readonly Kind[],
  off: readonly Kind[],
): Record<Kind, boolean> {
  return Object.fromEntries(kinds.map((kind) => [kind, !off.includes(kind)])) as Record<
    Kind,
    boolean
  >;
}

/** Someone who never chose anything opens on Home and gets every email and push. */
export function preferencesOf(stored: StoredPreferences | null): Preferences {
  return {
    startPage: stored?.startPage ?? 'HOME',
    emails: onUnless(NOTIFICATION_KINDS, stored?.emailsOff ?? []),
    pushes: onUnless(ALL_PUSH_KINDS, stored?.pushesOff ?? []),
  };
}

/**
 * The kinds switched off once these switches are applied, in the kinds' own order, each once. A
 * switch turned back on stores nothing, so the default for a kind added later reaches everyone.
 */
function offAfter<Kind extends string>(
  kinds: readonly Kind[],
  current: readonly Kind[],
  switches: Partial<Record<Kind, boolean>>,
): Kind[] {
  return kinds.filter((kind) => {
    const isOn = switches[kind];

    return isOn === undefined ? current.includes(kind) : !isOn;
  });
}

export const emailsOffAfter = (
  current: readonly NotificationKind[],
  emails: NonNullable<UpdatePreferences['emails']>,
): NotificationKind[] => offAfter(NOTIFICATION_KINDS, current, emails);

/** The same for pushes to either app (decisions 1001 and 1050). */
export const pushesOffAfter = (
  current: readonly AnyPushKind[],
  pushes: NonNullable<UpdatePreferences['pushes']>,
): AnyPushKind[] => offAfter(ALL_PUSH_KINDS, current, pushes);
