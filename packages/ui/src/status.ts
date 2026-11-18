import type {
  AnnouncementSeverity,
  AnnouncementState,
  BankPayoutStatus,
  BookingStatus,
  ComplaintStatus,
  EventDiscovery,
  GuestStatus,
  IssueStatus,
  OrderStatus,
  OrganizerCheckStatus,
  PaymentStatus,
  PayoutStatus,
  PromoState,
  TicketSalesState,
} from '@mela/contracts';

/**
 * What a status means to the person reading it. Four tones and no more, and never the accent:
 * that is the organiser's brand colour and means "press this" (decision 740).
 */
export type StatusTone = 'live' | 'attention' | 'problem' | 'neutral';

/** The HeroUI colour each tone is drawn in. */
export const TONE_COLORS = {
  live: 'success',
  attention: 'warning',
  problem: 'danger',
  neutral: 'default',
} as const satisfies Record<StatusTone, 'success' | 'warning' | 'danger' | 'default'>;

/** An event's state as organisers see it: a draft with a publish time is `SCHEDULED`. */
type EventState = 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'CANCELLED' | 'ARCHIVED';

/** Every domain status in the product, by domain, against its tone. Labels live in messages. */
export const STATUS_TONES = {
  event: {
    DRAFT: 'neutral',
    SCHEDULED: 'attention',
    PUBLISHED: 'live',
    CANCELLED: 'problem',
    ARCHIVED: 'neutral',
  } satisfies Record<EventState, StatusTone>,
  listing: {
    PENDING: 'attention',
    APPROVED: 'live',
    REJECTED: 'neutral',
  } satisfies Record<EventDiscovery, StatusTone>,
  ticket: {
    DRAFT: 'neutral',
    ARCHIVED: 'neutral',
    PAUSED: 'attention',
    READY: 'neutral',
    SCHEDULED: 'neutral',
    WAITING_FOR_RELEASE: 'neutral',
    ON_SALE: 'live',
    SOLD_OUT: 'problem',
    ENDED: 'neutral',
  } satisfies Record<TicketSalesState, StatusTone>,
  promo: {
    ACTIVE: 'live',
    PAUSED: 'attention',
    SCHEDULED: 'neutral',
    ENDED: 'neutral',
    USED_UP: 'problem',
  } satisfies Record<PromoState, StatusTone>,
  order: {
    PAID: 'live',
    PARTIALLY_REFUNDED: 'attention',
    REFUNDED: 'neutral',
    CANCELLED: 'problem',
  } satisfies Record<OrderStatus, StatusTone>,
  issue: {
    OPEN: 'attention',
    IN_PROGRESS: 'neutral',
    RESOLVED: 'live',
    CLOSED: 'neutral',
  } satisfies Record<IssueStatus, StatusTone>,
  booking: {
    ENQUIRY: 'neutral',
    HELD: 'attention',
    CONFIRMED: 'live',
    COMPLETED: 'neutral',
    CANCELLED: 'problem',
  } satisfies Record<BookingStatus, StatusTone>,
  bookingPayment: {
    RECORDED: 'attention',
    CONFIRMED: 'live',
    VOIDED: 'neutral',
  } satisfies Record<PaymentStatus, StatusTone>,
  payout: {
    REQUESTED: 'attention',
    APPROVED: 'neutral',
    SENT: 'neutral',
    PAID: 'live',
    FAILED: 'problem',
    CANCELLED: 'neutral',
  } satisfies Record<BankPayoutStatus, StatusTone>,
  payments: {
    NOT_CONNECTED: 'neutral',
    ACTION_NEEDED: 'attention',
    IN_REVIEW: 'attention',
    ACTIVE: 'live',
    DISCONNECTED: 'problem',
  } satisfies Record<PayoutStatus, StatusTone>,
  check: {
    DRAFT: 'neutral',
    SUBMITTED: 'attention',
    CHANGES_REQUESTED: 'attention',
    APPROVED: 'live',
    REJECTED: 'problem',
  } satisfies Record<OrganizerCheckStatus, StatusTone>,
  guest: { ACTIVE: 'live', REVOKED: 'neutral' } satisfies Record<GuestStatus, StatusTone>,
  announcement: {
    SCHEDULED: 'neutral',
    SHOWING: 'live',
    ENDED: 'neutral',
  } satisfies Record<AnnouncementState, StatusTone>,
  severity: {
    INFO: 'neutral',
    WARNING: 'attention',
    CRITICAL: 'problem',
  } satisfies Record<AnnouncementSeverity, StatusTone>,
  complaint: {
    OPEN: 'attention',
    ANSWERED: 'neutral',
    RESOLVED: 'live',
  } satisfies Record<ComplaintStatus, StatusTone>,
} as const;

/** A yes/no state, such as a feature switched on or a ticket that still admits. */
export const onOffTone = (isOn: boolean): StatusTone => (isOn ? 'live' : 'neutral');
