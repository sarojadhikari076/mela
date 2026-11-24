import type { IssueDetail } from '@mela/contracts';
import type { IconName } from '@mela/native/ui/icon';

export type IssueStatus = IssueDetail['status'];

/** Where an issue can go from where it is: on, done or closed, or back open. */
export const NEXT_STATUSES: Record<IssueStatus, readonly IssueStatus[]> = {
  OPEN: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED', 'CLOSED'],
  RESOLVED: ['OPEN'],
  CLOSED: ['OPEN'],
};

/** Each move's icon: resolving ticks it off, starting starts the clock, reopening goes back. */
export const MOVE_ICONS: Record<IssueStatus, IconName> = {
  OPEN: 'undo',
  IN_PROGRESS: 'clock',
  RESOLVED: 'checkCircle',
  CLOSED: 'close',
};

/** What a change to an issue sets: its status or whether it is urgent. */
export type IssueChange = { status?: IssueStatus; priority?: IssueDetail['priority'] };
