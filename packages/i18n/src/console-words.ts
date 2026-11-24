import type {
  BankPayoutStatus,
  COMPLAINT_CATEGORIES,
  ComplaintStatus,
  EventDiscovery,
  OrganizerCheckStatus,
  PaymentProviderId,
  PayoutStatus,
  PlatformAction,
  PlatformAttentionKind,
  SaaitKind,
  VendorArea,
  VendorCategory,
  VerificationDocumentKind,
} from '@mela/contracts';

/**
 * Mela's console in English, which is the only language it reads in (decision 442): the words for
 * each state and action, shared by the dashboard's `/platform` pages and Mela Business's console
 * (decision 1029), so a refund or a check reads the same on both.
 */

/** What a saait date is auspicious for (decision 676). */
export const SAAIT_KIND_LABELS: Record<SaaitKind, string> = {
  MARRIAGE: 'Marriage',
  BRATABANDHA: 'Bratabandha',
  PASNI: 'Pasni',
};

export const DISCOVERY_LABELS: Record<EventDiscovery, string> = {
  PENDING: 'In review',
  APPROVED: 'Listed',
  REJECTED: 'Not listed',
};

export const PAYOUT_LABELS: Record<PayoutStatus, string> = {
  NOT_CONNECTED: 'Not connected',
  ACTION_NEEDED: 'Action needed',
  IN_REVIEW: 'In review',
  ACTIVE: 'Active',
  DISCONNECTED: 'Disconnected',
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

export const CHECK_DOCUMENT_LABELS: Record<VerificationDocumentKind, string> = {
  IDENTITY: 'Citizenship certificate or passport',
  COMPANY_REGISTRATION: 'Company registration certificate',
  PAN_CERTIFICATE: 'PAN certificate',
  BANK_PROOF: 'Cheque or bank statement',
};

/** What needs someone on the console's front page, as a sentence for its count. */
export const ATTENTION_LABELS: Record<PlatformAttentionKind, (count: number) => string> = {
  WORKER_STOPPED: () => 'The worker has stopped: emails, refunds and jobs are waiting',
  URGENT_ISSUES: (count) =>
    `${String(count)} urgent attendee ${count === 1 ? 'report is' : 'reports are'} open`,
  REFUNDS_FAILED: (count) =>
    `${String(count)} ${count === 1 ? 'refund' : 'refunds'} failed at Stripe`,
  OUTBOX_BACKLOG: (count) => `${String(count)} events are waiting in the outbox`,
  DISCOVERY_PENDING: (count) =>
    `${String(count)} ${count === 1 ? 'event waits' : 'events wait'} for review before listing`,
  PAYOUTS_ACTION_NEEDED: (count) =>
    `${String(count)} ${count === 1 ? 'organisation needs' : 'organisations need'} to finish Stripe`,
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

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  OPEN: 'Waiting for us',
  ANSWERED: 'Answered',
  RESOLVED: 'Resolved',
};

export const COMPLAINT_CATEGORY_LABELS: Record<(typeof COMPLAINT_CATEGORIES)[number], string> = {
  TICKETS: 'Tickets or getting in',
  REFUND: 'A refund',
  EVENT: 'An event or organiser',
  PAYMENT: 'A payment',
  PRIVACY: 'Personal data',
  OTHER: 'Something else',
};

/** What each service on the vendor waitlist is called in the console (decision 1104). */
export const VENDOR_CATEGORY_LABELS: Record<VendorCategory, string> = {
  VENUE: 'Venue',
  PHOTO_VIDEO: 'Photo and video',
  MAKEUP_MEHENDI: 'Makeup and mehendi',
  DRESS_TAILOR: 'Dress and tailor',
  DECOR_TENT: 'Decor and tent',
  CATERING: 'Catering',
  MUSIC: 'Baja and music',
  PANDIT: 'Pandit',
  OTHER: 'Something else',
};

export const VENDOR_AREA_LABELS: Record<VendorArea, string> = {
  KATHMANDU: 'Kathmandu',
  LALITPUR: 'Lalitpur',
  BHAKTAPUR: 'Bhaktapur',
  ELSEWHERE: 'Outside the Valley',
};

/** "Old name: Riverside · Currency: NPR", what a platform log entry recorded beside its reason. */
export function describePlatformDetails(details: Record<string, string> | null): string {
  return Object.entries(details ?? {})
    .filter(([key]) => key !== 'organizationId')
    .map(([key, value]) => `${humanize(key)}: ${value}`)
    .join(' · ');
}

function humanize(key: string): string {
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
}
