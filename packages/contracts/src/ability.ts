import { Ability, AbilityBuilder } from '@casl/ability';

import { ORGANIZATION_ROLES, type OrganizationRole } from './organization.js';

/**
 * What a member may do, as one table the API and the dashboard both read. Doc 14, decision 294.
 *
 * `Ability`, not `createMongoAbility`: no rule here carries conditions, so the Mongo matcher is
 * never needed and tree-shakes out of the dashboard bundle. A rule's scope is not expressed here
 * either — an event manager's event list and the tenant boundary stay in `TenantContext`, where
 * they can be read from the database per request (doc 18 records why).
 */
/**
 * `write`, not CASL's `manage`: `manage` is a wildcard that matches every other action, so an
 * event manager allowed to change an order would silently also be allowed to refund one.
 */
export const ABILITY_ACTIONS = ['read', 'write', 'refund'] as const;

export type AbilityAction = (typeof ABILITY_ACTIONS)[number];

/**
 * The things a route acts on. Named for what a person would call them, not for a table: `Team`
 * covers members and invitations, `Checkin` is the door's own work and `Door` is setting it up.
 * `BoxOffice` is selling at the door, and `Allocation` is setting places aside for a seller to
 * sell and reading every seller's takings (decisions 456 and 457).
 *
 * A venue's three (doc 22, decision 671): `Hall` is the halls, shifts, price card and booking terms;
 * `Booking` is enquiries, holds, quotes and changes; `Receipt` is money recorded and its receipts.
 * `FunctionSheet` is the floor's copy of a function (decision 680): read by everyone who works it,
 * door staff included, while the family's number and the money stay with `Booking` and `Receipt`.
 */
export const ABILITY_SUBJECTS = [
  'Allocation',
  'Attention',
  'AuditEntry',
  'Booking',
  'BoxOffice',
  'Checkin',
  'Door',
  'Event',
  'FunctionSheet',
  'Guest',
  'Hall',
  'Inventory',
  'Issue',
  'LiveFeed',
  'Order',
  'Organization',
  'PayoutAccount',
  'PromoCode',
  'Receipt',
  'SensitiveAnswer',
  'Team',
  'VatSettings',
] as const;

export type AbilitySubject = (typeof ABILITY_SUBJECTS)[number];

export type AppAbility = Ability<[AbilityAction, AbilitySubject]>;

type Grants = Readonly<Partial<Record<AbilityAction, readonly AbilitySubject[]>>>;

/** Everything an owner or an admin can read. Neither is ever scoped to one event. */
const READS_EVERYTHING = ABILITY_SUBJECTS;

/**
 * One line per role, so adding a role to `ORGANIZATION_ROLES` without deciding what it may do is
 * a compile error. `Record`, not `Partial<Record>`, is what makes that true.
 */
export const GRANTS: Record<OrganizationRole, Grants> = {
  owner: {
    read: READS_EVERYTHING,
    write: [
      'Allocation',
      'Booking',
      'BoxOffice',
      'Checkin',
      'Door',
      'Event',
      'Guest',
      'Hall',
      'Inventory',
      'Issue',
      'Order',
      'Organization',
      'PayoutAccount',
      'PromoCode',
      'Receipt',
      'Team',
      'VatSettings',
    ],
    refund: ['Order'],
  },
  admin: {
    read: READS_EVERYTHING,
    // Doc 03 keeps payouts with the owner: Stripe asks for the legal identity of whoever connects.
    write: [
      'Allocation',
      'Booking',
      'BoxOffice',
      'Checkin',
      'Door',
      'Event',
      'Guest',
      'Hall',
      'Inventory',
      'Issue',
      'Order',
      'Organization',
      'PromoCode',
      'Receipt',
      'Team',
      'VatSettings',
    ],
    refund: ['Order'],
  },
  /**
   * Doc 03: works only the events they're assigned to, which `TenantContext` enforces. Doc 07:
   * moving money is a finance decision, so an event manager who may change an order can't refund
   * one. Doc 09: health-related answers reach the people who run the event and nobody else.
   *
   * At a venue the same role books (decision 671): enquiries, holds and quotes from the price card,
   * which the owner sets, and it sees what each booking has paid without taking the money itself,
   * since a receipt names the cashier who saw it arrive.
   */
  event_manager: {
    read: [
      'Allocation',
      'Attention',
      'Booking',
      'BoxOffice',
      'Checkin',
      'Event',
      'FunctionSheet',
      'Guest',
      'Hall',
      'Inventory',
      'Issue',
      'LiveFeed',
      'Order',
      'Organization',
      'PromoCode',
      'Receipt',
      'SensitiveAnswer',
    ],
    write: [
      'Allocation',
      'Booking',
      'BoxOffice',
      'Checkin',
      'Door',
      'Event',
      'Guest',
      'Inventory',
      'Issue',
      'Order',
      'PromoCode',
    ],
  },
  /**
   * Money and reports. Giving away places is an event decision, not a money one, so finance only
   * reads guests. Doc 14, decision 267: no reports to deal with, and doc 03 keeps it away from the
   * door. Health answers are not theirs to read (doc 09).
   *
   * At a venue, finance is the cashier (decision 671): it records the money a family pays and gives
   * the receipt, and reads the bookings and the price card that money is for.
   */
  finance: {
    read: [
      'Allocation',
      'Attention',
      'Booking',
      'BoxOffice',
      'Event',
      'FunctionSheet',
      'Guest',
      'Hall',
      'Inventory',
      'LiveFeed',
      'Order',
      'Organization',
      'PayoutAccount',
      'PromoCode',
      'Receipt',
      'VatSettings',
    ],
    write: ['Order', 'Receipt'],
    refund: ['Order'],
  },
  /**
   * The door, and the information point. Door staff see no sales and no money: doc 03 says the
   * door only needs to find a ticket, and decision 267 gives them the reports people bring there.
   * At a venue they read the function sheet, without the family's number (decision 680).
   */
  door_staff: {
    read: [
      'Attention',
      'BoxOffice',
      'Checkin',
      'Event',
      'FunctionSheet',
      'Issue',
      'LiveFeed',
      'Organization',
    ],
    write: ['BoxOffice', 'Checkin', 'Issue'],
  },
  /**
   * An outlet or an agent (decision 457): sells what was set aside for it, at the events it is
   * on, and nothing else. It never scans, and never reads an order, a report or the team.
   */
  seller: {
    read: ['BoxOffice', 'Organization'],
    write: ['BoxOffice'],
  },
};

/** The same rules for every member of a role, built once per request on the API. */
export function abilityFor(role: OrganizationRole): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(Ability);

  for (const [action, subjects] of Object.entries(GRANTS[role]) as [
    AbilityAction,
    readonly AbilitySubject[],
  ][]) {
    for (const subject of subjects) {
      can(action, subject);
    }
  }

  return build();
}

/**
 * Which roles hold a grant. For the places that need the list rather than a yes or no: who can be
 * given a report, and which of the team hears a live topic.
 */
export function rolesWith(
  action: AbilityAction,
  subject: AbilitySubject,
): readonly OrganizationRole[] {
  return ORGANIZATION_ROLES.filter((role) => (GRANTS[role][action] ?? []).includes(subject));
}

/** One yes or no, without building an ability. What a page uses to decide whether to show. */
export function roleCan(
  role: OrganizationRole,
  action: AbilityAction,
  subject: AbilitySubject,
): boolean {
  return (GRANTS[role][action] ?? []).includes(subject);
}
