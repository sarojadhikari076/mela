import type { AuditAction, EventAction, EventView } from '@ticketpulse/contracts';

type EventStatus = EventView['status'];

export type LifecycleFacts = { hasEnded: boolean; hasSales: boolean };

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
 * hold. After that only cancelling, which promises refunds, can take an event off sale.
 */
export function availableActions(
  status: EventStatus,
  { hasEnded, hasSales }: LifecycleFacts,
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
      return ['ARCHIVE'];
    case 'ARCHIVED':
      return [];
  }
}
