/**
 * Every model that carries `organization_id` is in exactly one of these two (decision 1066, the
 * audit's CORE-03), and `scoping/scoped-models.spec.ts` fails on a model in neither, so a new
 * table is decided rather than reached by a hand-written filter nobody chose.
 */

/**
 * Reached by an organiser's routes through the tenant client, which adds the organisation to every
 * read and write and refuses an operation it can't scope. Platform code may still read one of these
 * through `PrismaService`, for every tenant, as the refund sweeper and staff's queues do.
 */
export const TENANT_MODELS: ReadonlySet<string> = new Set([
  'AbroadPage',
  'Allocation',
  'AuditLog',
  'Blessing',
  'Booking',
  'BookingAppointment',
  'BookingDelegate',
  'BookingInstalment',
  'BookingPayment',
  'BookingQuote',
  'BookingTerms',
  'Event',
  'EventArtist',
  'EventStaff',
  'FunctionEvent',
  'Gate',
  'Gift',
  'GuestImport',
  'Hall',
  'HallBlock',
  'HallPart',
  'HallRent',
  'Household',
  'InventoryPool',
  'Issue',
  'IssueMessage',
  'IssuedTicket',
  'LedgerEntry',
  'Media',
  'MenuPackage',
  'Message',
  'Occurrence',
  'OptionChoice',
  'OptionGroup',
  'Order',
  'OrderAnswer',
  'OrderEvent',
  'OrderItem',
  'Payout',
  'PeakPrice',
  'PromoCode',
  'PromoCodeTicket',
  'Receipt',
  'RefundRun',
  'Scan',
  'Shift',
  'TicketAddOn',
  'TicketCategory',
  'TicketType',
  'TicketTypeOptionGroup',
  'TicketTypePool',
  'VenueAddOn',
  'WaitlistEntry',
]);

/** Never through the tenant client: each is reached where no organiser is in context, and why. */
export const PLATFORM_REACH: Readonly<Record<string, string>> = {
  Checkout: 'a buyer’s checkout, before any organiser is in context',
  Complaint: 'a buyer’s complaint to Mela, answered by platform staff',
  FeePayment: 'Mela’s door fees, settled by platform staff',
  Hold: 'a buyer’s checkout holds stock, before any organiser is in context',
  Invitation: 'read by the person invited, who doesn’t belong to the organisation yet',
  Invoice: 'a buyer’s invoice, opened by their signed order link',
  InvoiceSequence: 'the numbering counter, locked inside the sale that takes a number',
  Member: 'Better Auth’s membership, read to decide which organisation is in context',
  OrganizationDailyUsage: 'the plan’s daily counts, kept by the limits for every route',
  OrganizationFeeOverride: 'a fee Mela agrees with an organisation, set by platform staff',
  OrganizationPolicy: 'what Mela allows an organisation, set by platform staff',
  OrganizerVerification: 'an organiser’s check, reviewed by platform staff',
  PaymentAccount: 'the connected Stripe account, written by Stripe’s webhooks',
  PlatformNote: 'platform staff’s notes on an organisation',
  PlatformViewGrant: 'platform staff’s permission to view as an organiser',
  PromoRedemption: 'a buyer’s checkout uses a code, before any organiser is in context',
  Refund: 'written by the refund sweeper and Stripe’s webhooks for every tenant',
  VerificationDocument: 'an organiser’s check, reviewed by platform staff',
};
