/**
 * Every model that belongs to no organisation and no family's function, and why (ADR 0013): read
 * and written through `PrismaService` by the module that owns it, for everyone or for one person.
 * `scoped-models.spec.ts` fails on a model in no list, so a new table is decided, never assumed.
 */
export const PLATFORM_MODELS: Readonly<Record<string, string>> = {
  Account: 'Better Auth’s sign-in methods, one person’s own',
  AnnouncementDismissal: 'which of Mela’s notices a person has closed',
  Artist: 'discovery’s public pages for artists, the same for everyone',
  BuyerContact: 'a buyer account’s proved contacts, one person’s own',
  Contact: 'an account’s address book, one person’s own, always read by its user id (1126)',
  CheckoutItem: 'a buyer’s checkout lines, before any organiser is in context',
  City: 'discovery’s cities, reference data the same for everyone',
  ComplaintReply: 'Mela’s staff answering a buyer’s complaint',
  Device: 'a phone registered for pushes, one person’s own',
  District: 'Nepal’s districts, reference data the same for everyone',
  EventListing: 'discovery’s public copy of a published event',
  GivenGift: 'a guest’s own record of gifts given, keyed by their number',
  LocalLevel: 'Nepal’s local levels, reference data the same for everyone',
  Organization: 'the tenant itself, which the tenant client scopes everything else by',
  OutboxEvent: 'the transactional outbox, written by every module and drained by the worker',
  PlatformAnnouncement: 'Mela’s notices to everyone, written by platform staff',
  PlatformAuditEntry: 'platform staff’s own audit trail',
  PlatformSetting: 'Mela’s own settings, written by platform staff',
  Province: 'Nepal’s provinces, reference data the same for everyone',
  SaaitDate: 'the patro’s saait days, reference data entered by staff',
  Session: 'Better Auth’s sessions, one person’s own',
  TicketLookup: 'a code proving a contact, before anyone is in context',
  TwoFactor: 'Better Auth’s second factor, one person’s own',
  User: 'Better Auth’s people, who may belong to many organisations',
  UserPreference: 'one person’s own settings',
  VendorInterest: 'the vendor waitlist, read by platform staff',
  Venue: 'discovery’s public pages for venues, the same for everyone',
  Verification: 'Better Auth’s verification tokens, before anyone is signed in',
  Ward: 'Nepal’s wards, reference data the same for everyone',
  WebhookEvent: 'payment providers’ webhooks, before any organiser is in context',
};
