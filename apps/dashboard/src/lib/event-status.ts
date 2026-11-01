import type {
  EventReadinessCheck,
  EventType,
  EventView,
  RefundPolicy,
} from '@ticketpulse/contracts';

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

/** A scheduled event is still a draft, but organisers should see it's going to go live. */
export function eventStatusChip({ status, publishAt }: Pick<EventView, 'status' | 'publishAt'>) {
  return status === 'DRAFT' && publishAt !== null
    ? { label: 'Scheduled', color: 'accent' as const }
    : { label: EVENT_STATUS_LABELS[status], color: EVENT_STATUS_COLORS[status] };
}

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  FESTIVAL: 'Festival',
  GIG: 'Gig or concert',
  CONFERENCE: 'Conference',
  CLUB_NIGHT: 'Club night',
  THEATRE: 'Theatre or performance',
  SPORT: 'Sport',
  COMMUNITY: 'Community event',
  OTHER: 'Something else',
};

export const FEE_MODE_LABELS: Record<EventView['feeMode'], string> = {
  PASS_ON: 'Added to the buyer’s price',
  ABSORB: 'Taken from your price',
};

export const REFUND_POLICY_LABELS: Record<RefundPolicy, string> = {
  NO_REFUNDS: 'No refunds',
  UP_TO_7_DAYS: 'Refunds up to 7 days before',
  UP_TO_14_DAYS: 'Refunds up to 14 days before',
  UP_TO_30_DAYS: 'Refunds up to 30 days before',
  CUSTOM: 'My own policy',
};

export const READINESS_LABELS: Record<EventReadinessCheck, string> = {
  DESCRIPTION: 'Describe your event',
  SELLABLE_TICKET: 'Put a ticket on sale',
  REFUND_POLICY: 'Choose a refund policy',
  NOT_ENDED: 'Set a date in the future',
  SUMMARY: 'Add a one-line summary',
  COVER_IMAGE: 'Add a cover image',
};
