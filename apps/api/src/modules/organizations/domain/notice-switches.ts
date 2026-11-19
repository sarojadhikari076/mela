import type { BankPayoutStatus, NotificationKind } from '@mela/contracts';

/** A notice as far as its switch is concerned: what kind it is, and a payout's status. */
type NoticeSwitchArgs = { kind: string; status?: BankPayoutStatus };

/**
 * The switch in Account › Notifications that can stop a team notice, or null for one that is
 * always sent (decision 846). A payout that failed or was cancelled, a change to how payouts are
 * paid and the identity check's answer are money the person has to act on, so no switch stops
 * them; a payout on its way or paid is news, which someone may prefer to read in Finance.
 */
export function switchFor({ kind, status }: NoticeSwitchArgs): NotificationKind | null {
  switch (kind) {
    case 'URGENT_ISSUE':
    case 'PUBLISH_FAILED':
    case 'REFUNDS_OWED':
      return kind;
    case 'PAYOUT_UPDATED':
      return status === 'FAILED' || status === 'CANCELLED' ? null : 'PAYOUT_SENT';
    default:
      return null;
  }
}
