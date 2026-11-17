import { describe, expect, it } from 'vitest';

import { abilityFor, ABILITY_SUBJECTS, GRANTS, roleCan, rolesWith } from './ability.js';
import { ORGANIZATION_ROLES } from './organization.js';

const EVERY_ROLE = ['owner', 'admin', 'event_manager', 'finance', 'door_staff', 'seller'] as const;
/** Everyone who works an event's dashboard or door: every role but the box office's sellers. */
const STAFF = ['owner', 'admin', 'event_manager', 'finance', 'door_staff'] as const;
const TOP = ['owner', 'admin'] as const;

/**
 * The role sets the routes carried before CASL, written out by hand: an independent record of what
 * the table is supposed to say, so `GRANTS` is checked against something it did not produce. This
 * is the dual check doc 18's Phase 3 asked for.
 */
const BEFORE_CASL = [
  ['write', 'Event', ['owner', 'admin', 'event_manager']],
  ['read', 'Order', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'Order', ['owner', 'admin', 'event_manager', 'finance']],
  ['refund', 'Order', ['owner', 'admin', 'finance']],
  ['read', 'SensitiveAnswer', ['owner', 'admin', 'event_manager']],
  ['read', 'Guest', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'Guest', ['owner', 'admin', 'event_manager']],
  ['read', 'PromoCode', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'PromoCode', ['owner', 'admin', 'event_manager']],
  ['read', 'Inventory', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'Inventory', ['owner', 'admin', 'event_manager']],
  ['read', 'Checkin', ['owner', 'admin', 'event_manager', 'door_staff']],
  ['write', 'Checkin', ['owner', 'admin', 'event_manager', 'door_staff']],
  ['write', 'Door', ['owner', 'admin', 'event_manager']],
  ['read', 'Issue', ['owner', 'admin', 'event_manager', 'door_staff']],
  ['write', 'Issue', ['owner', 'admin', 'event_manager', 'door_staff']],
  ['read', 'VatSettings', ['owner', 'admin', 'finance']],
  ['write', 'VatSettings', TOP],
  ['read', 'PayoutAccount', ['owner', 'admin', 'finance']],
  ['write', 'PayoutAccount', ['owner']],
  ['read', 'AuditEntry', TOP],
  ['read', 'Team', TOP],
  ['write', 'Team', TOP],
  // The routes that listed no roles at all, so any member could call them.
  ['read', 'Attention', STAFF],
  ['read', 'Event', STAFF],
  ['read', 'LiveFeed', STAFF],
  ['read', 'Organization', EVERY_ROLE],
  // The box office (decisions 456 and 457): sellers sell, and only managers set places aside.
  ['read', 'BoxOffice', EVERY_ROLE],
  ['write', 'BoxOffice', ['owner', 'admin', 'event_manager', 'door_staff', 'seller']],
  ['read', 'Allocation', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'Allocation', ['owner', 'admin', 'event_manager']],
] as const;

/**
 * A venue's subjects (doc 22, decision 671), written out by hand from the doc rather than read from
 * `GRANTS`: the same six roles, with `event_manager` booking, `finance` taking payments and the
 * owner and admins setting the halls and the price card. Door staff read the function sheet, the
 * floor's copy of a function (decision 680), and nothing else; sellers get nothing. The gate is
 * the door app's `Checkin` on a function's private event (P2), not a booking.
 */
const VENUE = [
  ['read', 'Hall', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'Hall', TOP],
  ['read', 'Booking', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'Booking', ['owner', 'admin', 'event_manager']],
  ['read', 'Receipt', ['owner', 'admin', 'event_manager', 'finance']],
  ['write', 'Receipt', ['owner', 'admin', 'finance']],
  ['read', 'FunctionSheet', ['owner', 'admin', 'event_manager', 'finance', 'door_staff']],
] as const;

describe('the ability table', () => {
  it.each(VENUE)(
    'grants %s %s on a venue to exactly the roles doc 22 names',
    (action, subject, roles) => {
      expect([...rolesWith(action, subject)].sort()).toEqual([...roles].sort());
    },
  );

  it('keeps door staff and sellers away from every venue subject', () => {
    for (const subject of ['Hall', 'Booking', 'Receipt'] as const) {
      for (const role of ['door_staff', 'seller'] as const) {
        expect([role, subject, roleCan(role, 'read', subject)]).toEqual([role, subject, false]);
      }
    }
  });

  it.each(BEFORE_CASL)(
    'grants %s %s to exactly the roles that held it',
    (action, subject, roles) => {
      expect([...rolesWith(action, subject)].sort()).toEqual([...roles].sort());
    },
  );

  it('keeps renaming the organisation with the owner and admins', () => {
    // The name is on every email, every PDF ticket and every event page, so finance and the
    // event-scoped roles must not be able to change it.
    expect(rolesWith('write', 'Organization')).toEqual(['owner', 'admin']);
  });

  it('lets every member read a code, except door staff and sellers', () => {
    expect(rolesWith('read', 'PromoCode')).toEqual(
      ORGANIZATION_ROLES.filter((role) => role !== 'door_staff' && role !== 'seller'),
    );
  });

  it('lets a seller do nothing but sell', () => {
    expect(GRANTS.seller).toEqual({ read: ['BoxOffice', 'Organization'], write: ['BoxOffice'] });
  });

  it('names the roles in the order the rest of the product does', () => {
    expect(EVERY_ROLE).toEqual(ORGANIZATION_ROLES);
  });

  it('gives the owner and admins every subject to read', () => {
    for (const role of ['owner', 'admin'] as const) {
      expect(GRANTS[role].read).toEqual(ABILITY_SUBJECTS);
    }
  });

  it('answers the same whether it is asked through CASL or the table', () => {
    for (const role of ORGANIZATION_ROLES) {
      const ability = abilityFor(role);

      for (const subject of ABILITY_SUBJECTS) {
        for (const action of ['read', 'write', 'refund'] as const) {
          expect(ability.can(action, subject)).toBe(roleCan(role, action, subject));
        }
      }
    }
  });

  it('grants nothing by accident: no role may refund anything but an order', () => {
    expect(rolesWith('refund', 'Order')).toEqual(['owner', 'admin', 'finance']);

    for (const subject of ABILITY_SUBJECTS.filter((name) => name !== 'Order')) {
      expect(rolesWith('refund', subject)).toEqual([]);
    }
  });
});
