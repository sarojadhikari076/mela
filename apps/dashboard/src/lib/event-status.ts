import type { EventView } from '@ticketpulse/contracts';

export const EVENT_STATUS_LABELS: Record<EventView['status'], string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  CANCELLED: 'Cancelled',
  ARCHIVED: 'Archived',
};

export const EVENT_STATUS_COLORS: Record<
  EventView['status'],
  'default' | 'accent' | 'success' | 'danger'
> = {
  DRAFT: 'default',
  PUBLISHED: 'success',
  CANCELLED: 'danger',
  ARCHIVED: 'default',
};
