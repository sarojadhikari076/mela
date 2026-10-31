import type { EventView } from '@ticketpulse/contracts';

export const EVENT_STATUS_LABELS: Record<EventView['status'], string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  CANCELLED: 'Cancelled',
  ARCHIVED: 'Archived',
};
