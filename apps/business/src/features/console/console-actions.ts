import type { PlatformEvent } from '@mela/contracts';

import type { ActionCopy } from './action-copy';
import { DIRECTORY_ACTIONS } from './actions-directory';
import { MONEY_ACTIONS } from './actions-money';
import { PLATFORM_ACTIONS } from './actions-platform';
import { REVIEW_ACTIONS } from './actions-review';

export type { ActionCopy } from './action-copy';

/** Everything the console's staff do to a listing, a refund or a payout (decision 1029). */
export const CONSOLE_ACTIONS = [
  'list',
  'unlist',
  'takeDown',
  'restore',
  'refundSent',
  'refundFailed',
  'payoutApprove',
  'payoutPaid',
  'payoutFailed',
  'payoutCancel',
  'checkApprove',
  'checkChanges',
  'checkReject',
  'complaintResolve',
  'doorFeePaid',
  'orgSuspend',
  'orgReinstate',
  'feeOverrideEnd',
  'userSignOut',
  'userDisable',
  'userEnable',
  'userResetTwoStep',
  'userRole',
  'noticeEnd',
  'saaitRemove',
  'queueRetry',
] as const;

export type ConsoleAction = (typeof CONSOLE_ACTIONS)[number];

/**
 * Every action as the dashboard words it, section by section (decision 1029): one table the menus,
 * the plain yes and the reason sheet all read.
 */
export const ACTIONS: Record<ConsoleAction, ActionCopy> = {
  ...REVIEW_ACTIONS,
  ...MONEY_ACTIONS,
  ...DIRECTORY_ACTIONS,
  ...PLATFORM_ACTIONS,
};

/** An action named in a link, or null for one that isn't. */
export const actionOf = (value: string | undefined): ConsoleAction | null =>
  CONSOLE_ACTIONS.find((action) => action === value) ?? null;

/** What an admin can do to one event's listing; support only opens its page (decision 1029). */
export function listingActions(event: PlatformEvent): ConsoleAction[] {
  return [
    ...(event.discovery === 'APPROVED' ? [] : (['list'] as const)),
    ...(event.discovery === 'REJECTED' ? [] : (['unlist'] as const)),
    event.takenDownAt === null ? 'takeDown' : 'restore',
  ];
}
