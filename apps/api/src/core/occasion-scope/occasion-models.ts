/**
 * Every model a family's function owns (ADR 0013), with the field that says which function: the
 * occasion client adds it to every read and write, as the tenant client adds an organisation.
 * `Occasion` is the root, scoped by its own id. `scoped-models.spec.ts` decides every model in the
 * schema as a tenant's, an occasion's or the platform's, so a new table is never left undecided.
 */
export const OCCASION_MODELS: Readonly<Record<string, string>> = {
  AbroadPage: 'occasionId',
  Blessing: 'occasionId',
  BudgetLine: 'occasionId',
  Ceremony: 'occasionId',
  FunctionEvent: 'occasionId',
  Gift: 'occasionId',
  Household: 'occasionId',
  Occasion: 'id',
  OccasionMember: 'occasionId',
  OccasionVendor: 'occasionId',
  PlanTask: 'occasionId',
  VendorPayment: 'occasionId',
};

/**
 * Models that carry an occasion but belong to an organisation, which the tenant client scopes and
 * never follows to the occasion's own rows: a palace's booking (decision 1105).
 */
export const OCCASION_LINKS: ReadonlySet<string> = new Set(['Booking']);

/**
 * Occasion models that still carry the venue's `organization_id` and `booking_id` beside their
 * occasion, written by both releases while K1.3's expand half stands (decisions 1119 and 1120):
 * the family's gifts, its page from abroad and its blessings, its guest list, and the event its
 * passes are issued on, which stays in the organisation that runs the door. No tenant client
 * reaches them; K1.8 drops the booking's keys.
 */
export const VENUE_KEYED_OCCASION_MODELS: ReadonlySet<string> = new Set([
  'AbroadPage',
  'Blessing',
  'FunctionEvent',
  'Gift',
  'Household',
]);
