/**
 * Every model a family's function owns (ADR 0013), with the field that says which function: the
 * occasion client adds it to every read and write, as the tenant client adds an organisation.
 * `Occasion` is the root, scoped by its own id. `scoped-models.spec.ts` decides every model in the
 * schema as a tenant's, an occasion's or the platform's, so a new table is never left undecided.
 */
export const OCCASION_MODELS: Readonly<Record<string, string>> = {
  BudgetLine: 'occasionId',
  Ceremony: 'occasionId',
  Occasion: 'id',
  OccasionMember: 'occasionId',
  OccasionVendor: 'occasionId',
  PlanTask: 'occasionId',
  VendorPayment: 'occasionId',
};

/**
 * Models that carry an occasion but belong to an organisation, which the tenant client scopes and
 * never follows to the occasion's own rows: a palace's booking, and the family pack's rows while
 * both keys stand, from K1.3's expand half to its contract half (decisions 1105 and 1112).
 */
export const OCCASION_LINKS: ReadonlySet<string> = new Set([
  'AbroadPage',
  'Blessing',
  'Booking',
  'FunctionEvent',
  'Gift',
  'Household',
]);
