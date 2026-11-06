import { describe, expect, it } from 'vitest';

import { abilityFor, ABILITY_SUBJECTS, GRANTS, roleCan, rolesWith } from './ability.js';
import { ORGANIZATION_ROLES } from './organization.js';

const EVERY_ROLE = ['owner', 'admin', 'event_manager', 'finance', 'door_staff'] as const;
const TOP = ['owner', 'admin'] as const;

/**
 * The role sets the routes carried before CASL, written out here rather than imported, because
 * the constants that held them are gone. This is the record of what the table is supposed to say,
 * and it is the dual check doc 18's Phase 3 asked for: it is what let those constants be deleted.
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
  ['read', 'Attention', EVERY_ROLE],
  ['read', 'Event', EVERY_ROLE],
  ['read', 'LiveFeed', EVERY_ROLE],
  ['read', 'Organization', EVERY_ROLE],
] as const;

describe('the ability table', () => {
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

  it('lets every member read a code, except door staff', () => {
    expect(rolesWith('read', 'PromoCode')).toEqual(
      ORGANIZATION_ROLES.filter((role) => role !== 'door_staff'),
    );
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
