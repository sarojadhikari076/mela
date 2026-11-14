import type { AuditAction, EventAction, EventView } from '@mela/contracts';

type EventStatus = EventView['status'];

export type LifecycleFacts = {
  hasEnded: boolean;
  hasSales: boolean;
  /** Only asked of a cancelled event: any order still holding a buyer's money. */
  owesBuyers?: boolean;
};

const NEXT_STATUS: Record<EventAction, EventStatus> = {
  PUBLISH: 'PUBLISHED',
  UNPUBLISH: 'DRAFT',
  CANCEL: 'CANCELLED',
  ARCHIVE: 'ARCHIVED',
};

export const AUDIT_ACTION_OF: Record<EventAction, AuditAction> = {
  PUBLISH: 'EVENT_PUBLISHED',
  UNPUBLISH: 'EVENT_UNPUBLISHED',
  CANCEL: 'EVENT_CANCELLED',
  ARCHIVE: 'EVENT_ARCHIVED',
};

/** Changes to cancelled or archived events would never reach the buyers they affect. */
export const EDITABLE_STATUSES: readonly EventStatus[] = ['DRAFT', 'PUBLISHED'];

export function nextStatus(action: EventAction): EventStatus {
  return NEXT_STATUS[action];
}

/**
 * The whole state machine. Going back to draft is for mistakes, so it stops at the first sale or
 * hold. After that only cancelling, which promises refunds, can take an event off sale, and a
 * cancelled event is archived only once those refunds are made.
 */
export function availableActions(
  status: EventStatus,
  { hasEnded, hasSales, owesBuyers = false }: LifecycleFacts,
): EventAction[] {
  switch (status) {
    case 'DRAFT':
      return hasEnded ? ['ARCHIVE'] : ['PUBLISH', 'ARCHIVE'];
    case 'PUBLISHED':
      if (hasEnded) {
        return ['ARCHIVE'];
      }

      return hasSales ? ['CANCEL'] : ['UNPUBLISH', 'CANCEL'];
    case 'CANCELLED':
      // Archived, it could no longer be refunded in one go, and its proceeds would stop being
      // held for the buyers (decision 622). Refunded or cancelled, every order first.
      return owesBuyers ? [] : ['ARCHIVE'];
    case 'ARCHIVED':
      return [];
  }
}
