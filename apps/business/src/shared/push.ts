import {
  includesLine,
  NOTIFICATION_KINDS,
  NOTIFICATION_RECIPIENTS,
  PUSH_KINDS,
  PUSH_LINES,
  PUSH_RECIPIENTS,
  type CurrentUser,
  type NotificationKind,
  type PushKind,
} from '@mela/contracts';
import { useRegisterThisPhone as useRegisterForApp } from '@mela/native/push';

import { api, APP, useCurrentSession } from './session';

/*
 * Push on this phone for Mela Business (doc 23's Push; decision 1001), on `@mela/native/push`
 * (decision 1050): which pushes someone's roles are sent, and the phone registered for the
 * account in use.
 */

/**
 * The pushes someone is sent, which Settings lists to switch off: those a role of theirs acts on,
 * in an organisation that has that line (decision 1016), so a palace's manager isn't offered an
 * event's first sale.
 */
export function pushKindsFor(user: Pick<CurrentUser, 'memberships'>): PushKind[] {
  return PUSH_KINDS.filter((kind) =>
    user.memberships.some(
      ({ role, offers }) =>
        PUSH_RECIPIENTS[kind].includes(role) && includesLine(offers, PUSH_LINES[kind]),
    ),
  );
}

/** This phone, registered for the account in use, at each switch and change of language. */
export function useRegisterThisPhone(): void {
  const { account, user } = useCurrentSession();

  useRegisterForApp({
    api,
    app: APP,
    userId: account?.userId ?? null,
    language: user?.language ?? null,
  });
}

/**
 * The emails to the team someone is sent and can switch off (decision 846): those a role of theirs
 * acts on, in an organisation that sells tickets, which every one of them is about.
 */
export function emailKindsFor(user: Pick<CurrentUser, 'memberships'>): NotificationKind[] {
  return NOTIFICATION_KINDS.filter((kind) =>
    user.memberships.some(
      ({ role, offers }) =>
        NOTIFICATION_RECIPIENTS[kind].includes(role) && includesLine(offers, 'tickets'),
    ),
  );
}
