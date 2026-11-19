import {
  NOTIFICATION_RECIPIENTS,
  type NotificationKind,
  type OrganizationRole,
} from '@mela/contracts';

/** The emails a person can't switch off, each said once so nobody wonders where they went. */
export type AlwaysSent = 'payoutProblems' | 'access' | 'security';

export type NotificationGroup = {
  id: 'eventDay' | 'events' | 'money' | 'account';
  kinds: readonly NotificationKind[];
  alwaysSent: readonly AlwaysSent[];
};

const GROUPS: readonly NotificationGroup[] = [
  { id: 'eventDay', kinds: ['URGENT_ISSUE'], alwaysSent: [] },
  { id: 'events', kinds: ['PUBLISH_FAILED'], alwaysSent: [] },
  { id: 'money', kinds: ['REFUNDS_OWED', 'PAYOUT_SENT'], alwaysSent: ['payoutProblems'] },
  { id: 'account', kinds: [], alwaysSent: ['access', 'security'] },
];

/** Payout failures go where payouts do: to owners and finance (decision 846). */
const PAYOUT_ROLES: readonly OrganizationRole[] = NOTIFICATION_RECIPIENTS.PAYOUT_SENT;

/**
 * Account › Notifications' rows for someone holding these roles across their organisations: a
 * row only where some role of theirs is sent that email, and no group left with nothing in it.
 */
export function notificationGroupsFor(roles: readonly OrganizationRole[]): NotificationGroup[] {
  const receives = (kind: NotificationKind) =>
    NOTIFICATION_RECIPIENTS[kind].some((role) => roles.includes(role));

  return GROUPS.map(({ id, kinds, alwaysSent }) => ({
    id,
    kinds: kinds.filter(receives),
    alwaysSent: alwaysSent.filter(
      (always) => always !== 'payoutProblems' || PAYOUT_ROLES.some((role) => roles.includes(role)),
    ),
  })).filter(({ kinds, alwaysSent }) => kinds.length > 0 || alwaysSent.length > 0);
}
