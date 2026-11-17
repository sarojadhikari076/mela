import {
  ArrowUturnCcwLeft,
  Briefcase,
  Calendar,
  ClockArrowRotateLeft,
  CreditCard,
  Comments,
  Gear,
  House,
  Megaphone,
  Persons,
  Receipt,
  Server,
  ShieldCheck,
  Sparkles,
  Wallet,
  Star,
} from '@gravity-ui/icons';
import type {
  ComplaintStatus,
  BankPayoutStatus,
  EventDiscovery,
  OrganizerCheckStatus,
  PaymentProviderId,
  VerificationDocumentKind,
  PayoutStatus,
  PlatformAction,
  PlatformAttentionKind,
  SaaitKind,
} from '@mela/contracts';
import type { Route } from 'next';

import type { NavIcon } from '../navigation';

type ChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export const PLATFORM_NAV: { href: Route; label: string; icon: NavIcon; isExact?: boolean }[] = [
  { href: '/platform', label: 'Overview', icon: House, isExact: true },
  { href: '/platform/organizations', label: 'Organisations', icon: Briefcase },
  { href: '/platform/events', label: 'Events', icon: Calendar },
  { href: '/platform/discovery', label: 'Discovery', icon: Star },
  { href: '/platform/users', label: 'People', icon: Persons },
  { href: '/platform/checks', label: 'Organiser checks', icon: ShieldCheck },
  { href: '/platform/payouts', label: 'Payouts', icon: Wallet },
  { href: '/platform/door-fees', label: 'Door fees', icon: CreditCard },
  { href: '/platform/refunds', label: 'Refunds to send', icon: ArrowUturnCcwLeft },
  { href: '/platform/orders', label: 'Orders', icon: Receipt },
  { href: '/platform/complaints', label: 'Complaints', icon: Comments },
  { href: '/platform/announcements', label: 'Notices', icon: Megaphone },
  { href: '/platform/saait', label: 'Saait dates', icon: Sparkles },
  { href: '/platform/settings', label: 'Settings', icon: Gear },
  { href: '/platform/audit-log', label: 'Platform log', icon: ClockArrowRotateLeft },
  { href: '/platform/system', label: 'System', icon: Server },
];

/** What a saait date is auspicious for (decision 676). */
export const SAAIT_KIND_LABELS: Record<SaaitKind, string> = {
  MARRIAGE: 'Marriage',
  BRATABANDHA: 'Bratabandha',
  PASNI: 'Pasni',
};

export const SAAIT_KIND_COLORS: Record<SaaitKind, ChipColor> = {
  MARRIAGE: 'accent',
  BRATABANDHA: 'success',
  PASNI: 'warning',
};

export const DISCOVERY_LABELS: Record<EventDiscovery, string> = {
  PENDING: 'In review',
  APPROVED: 'Listed',
  REJECTED: 'Not listed',
};

export const DISCOVERY_COLORS: Record<EventDiscovery, ChipColor> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'default',
};

export const PAYOUT_LABELS: Record<PayoutStatus, string> = {
  NOT_CONNECTED: 'Not connected',
  ACTION_NEEDED: 'Action needed',
  IN_REVIEW: 'In review',
  ACTIVE: 'Active',
  DISCONNECTED: 'Disconnected',
};

export const PAYOUT_COLORS: Record<PayoutStatus, ChipColor> = {
  NOT_CONNECTED: 'default',
  ACTION_NEEDED: 'danger',
  IN_REVIEW: 'warning',
  ACTIVE: 'success',
  DISCONNECTED: 'danger',
};

/** Each entry reads as a sentence: "Suspended Riverside Events". */
export const PLATFORM_ACTION_LABELS: Record<PlatformAction, string> = {
  ORGANIZATION_SUSPENDED: 'Suspended',
  ORGANIZATION_REINSTATED: 'Reinstated',
  ORGANIZATION_NOTE_ADDED: 'Added a note to',
  EVENT_DISCOVERY_APPROVED: 'Listed',
  EVENT_DISCOVERY_REJECTED: 'Declined to list',
  EVENT_TAKEN_DOWN: 'Took down',
  EVENT_RESTORED: 'Restored',
  USER_DISABLED: 'Disabled',
  USER_ENABLED: 'Enabled',
  USER_SESSIONS_REVOKED: 'Signed out everywhere',
  USER_TWO_FACTOR_RESET: 'Reset two-step verification for',
  USER_PLATFORM_ROLE_CHANGED: 'Changed platform access for',
  QUEUE_FAILURES_RETRIED: 'Retried failed jobs in',
  ORGANIZER_CHECK_APPROVED: 'Approved the identity check of',
  ORGANIZER_CHECK_CHANGES_REQUESTED: 'Asked for changes to the identity check of',
  ORGANIZER_CHECK_REJECTED: 'Refused the identity check of',
  ORGANIZER_ACCOUNT_REVEALED: 'Opened the bank account number of',
  REFUND_SENT_BY_HAND: 'Sent a refund by hand for',
  REFUND_BY_HAND_FAILED: "Couldn't send a refund for",
  PAYOUT_APPROVED: 'Approved a payout to',
  PAYOUTS_EXPORTED: 'Made the bank file for',
  PAYOUT_PAID: 'Marked paid a payout to',
  PAYOUT_FAILED: 'Marked failed a payout to',
  PAYOUT_CANCELLED_BY_STAFF: 'Cancelled a payout to',
  DOOR_FEES_PAID: 'Recorded door fees paid by',
  PLATFORM_SETTING_CHANGED: 'Changed the setting',
  ORGANIZATION_POLICY_CHANGED: 'Changed the terms of',
  ORGANIZATION_FEE_OVERRIDE_ADDED: 'Added a fee override for',
  ORGANIZATION_FEE_OVERRIDE_ENDED: 'Ended a fee override for',
  VIEW_AS_ORGANIZER_STARTED: 'Started viewing',
  VIEW_AS_ORGANIZER_ENDED: 'Stopped viewing',
  ANNOUNCEMENT_PUBLISHED: 'Published the notice',
  ANNOUNCEMENT_ENDED: 'Ended the notice',
  DISCOVERY_FEATURED_CHANGED: 'Changed the featured events:',
  ARTIST_MERGED: 'Merged the artist',
  VENUE_MERGED: 'Merged the venue',
  CITY_ADDED: 'Added the city',
  CITY_CHANGED: 'Changed the city',
  COMPLAINT_ASSIGNED: 'Took the complaint',
  COMPLAINT_REPLIED: 'Answered the complaint',
  COMPLAINT_RESOLVED: 'Resolved the complaint',
  SAAIT_DATES_ADDED: 'Added saait dates in',
  SAAIT_DATE_REMOVED: 'Took off the saait date',
};

export const PAYOUT_STATUS_LABELS: Record<BankPayoutStatus, string> = {
  REQUESTED: 'Asked for',
  APPROVED: 'Approved',
  SENT: 'Sent',
  PAID: 'Paid',
  FAILED: 'Not paid',
  CANCELLED: 'Cancelled',
};

export const PAYMENT_PROVIDER_LABELS: Record<PaymentProviderId, string> = {
  STRIPE: 'Stripe',
  KHALTI: 'Khalti',
  ESEWA: 'eSewa',
};

export const CHECK_STATUS_LABELS: Record<OrganizerCheckStatus, string> = {
  DRAFT: 'Not sent',
  SUBMITTED: 'Waiting',
  CHANGES_REQUESTED: 'Changes asked for',
  APPROVED: 'Approved',
  REJECTED: 'Refused',
};

export const CHECK_STATUS_COLORS: Record<OrganizerCheckStatus, ChipColor> = {
  DRAFT: 'default',
  SUBMITTED: 'warning',
  CHANGES_REQUESTED: 'accent',
  APPROVED: 'success',
  REJECTED: 'danger',
};

export const CHECK_DOCUMENT_LABELS: Record<VerificationDocumentKind, string> = {
  IDENTITY: 'Citizenship certificate or passport',
  COMPANY_REGISTRATION: 'Company registration certificate',
  PAN_CERTIFICATE: 'PAN certificate',
  BANK_PROOF: 'Cheque or bank statement',
};

export const ATTENTION: Record<
  PlatformAttentionKind,
  { label: (count: number) => string; href: Route }
> = {
  WORKER_STOPPED: {
    label: () => 'The worker has stopped: emails, refunds and jobs are waiting',
    href: '/platform/system',
  },
  URGENT_ISSUES: {
    label: (count) =>
      `${String(count)} urgent attendee ${count === 1 ? 'report is' : 'reports are'} open`,
    href: '/platform/organizations',
  },
  REFUNDS_FAILED: {
    label: (count) => `${String(count)} ${count === 1 ? 'refund' : 'refunds'} failed at Stripe`,
    href: '/platform/orders?status=PARTIALLY_REFUNDED',
  },
  OUTBOX_BACKLOG: {
    label: (count) => `${String(count)} events are waiting in the outbox`,
    href: '/platform/system',
  },
  DISCOVERY_PENDING: {
    label: (count) =>
      `${String(count)} ${count === 1 ? 'event waits' : 'events wait'} for review before listing`,
    href: '/platform/events?discovery=PENDING',
  },
  PAYOUTS_ACTION_NEEDED: {
    label: (count) =>
      `${String(count)} ${count === 1 ? 'organisation needs' : 'organisations need'} to finish Stripe`,
    href: '/platform/organizations',
  },
};

/** Whole days or hours, for uptime and ages. */
export function describeDuration(seconds: number): string {
  if (seconds < 60) {
    return `${String(seconds)}s`;
  }

  if (seconds < 3600) {
    return `${String(Math.floor(seconds / 60))} min`;
  }

  if (seconds < 86_400) {
    return `${String(Math.floor(seconds / 3600))} h`;
  }

  return `${String(Math.floor(seconds / 86_400))} days`;
}

export function describeBytes(bytes: number): string {
  const megabytes = bytes / 1_048_576;

  return megabytes >= 1024 ? `${(megabytes / 1024).toFixed(1)} GB` : `${megabytes.toFixed(0)} MB`;
}

/** A server page reads these, so they live here rather than in a client component (decision 501). */
export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  OPEN: 'Waiting for us',
  ANSWERED: 'Answered',
  RESOLVED: 'Resolved',
};

export const COMPLAINT_CATEGORY_LABELS = {
  TICKETS: 'Tickets or getting in',
  REFUND: 'A refund',
  EVENT: 'An event or organiser',
  PAYMENT: 'A payment',
  PRIVACY: 'Personal data',
  OTHER: 'Something else',
} as const;
