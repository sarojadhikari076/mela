import { describe, expect, it } from 'vitest';

import { abilityFor, ABILITY_SUBJECTS, GRANTS, roleCan, rolesWith } from './ability.js';
import { CHECKIN_ROLES, DOOR_MANAGER_ROLES } from './checkin.js';
import { EVENT_EDITOR_ROLES } from './event.js';
import { GUEST_EDITOR_ROLES, GUEST_READER_ROLES } from './guests.js';
import { ISSUE_ROLES } from './issues.js';
import {
  ORDER_EDITOR_ROLES,
  ORDER_READER_ROLES,
  ORDER_REFUND_ROLES,
  SENSITIVE_ANSWER_ROLES,
} from './orders.js';
import { ORGANIZATION_ROLES, VAT_EDITOR_ROLES, VAT_READER_ROLES } from './organization.js';
import { PAYOUT_EDITOR_ROLES, PAYOUT_READER_ROLES } from './payments.js';

/**
 * The dual check doc 18's Phase 3 asks for: every role set the routes used before CASL, against
 * the grants that replace it. These assertions are what lets the constants be deleted, and they
 * stay afterwards as the record of what the table is supposed to say.
 */
describe('the ability table', () => {
  it.each([
    ['write', 'Event', EVENT_EDITOR_ROLES],
    ['read', 'Order', ORDER_READER_ROLES],
    ['write', 'Order', ORDER_EDITOR_ROLES],
    ['refund', 'Order', ORDER_REFUND_ROLES],
    ['read', 'SensitiveAnswer', SENSITIVE_ANSWER_ROLES],
    ['read', 'Guest', GUEST_READER_ROLES],
    ['write', 'Guest', GUEST_EDITOR_ROLES],
    ['write', 'PromoCode', EVENT_EDITOR_ROLES],
    ['read', 'Checkin', CHECKIN_ROLES],
    ['write', 'Checkin', CHECKIN_ROLES],
    ['write', 'Door', DOOR_MANAGER_ROLES],
    ['write', 'Issue', ISSUE_ROLES],
    ['read', 'VatSettings', VAT_READER_ROLES],
    ['write', 'VatSettings', VAT_EDITOR_ROLES],
    ['read', 'PayoutAccount', PAYOUT_READER_ROLES],
    ['write', 'PayoutAccount', PAYOUT_EDITOR_ROLES],
  ] as const)('grants %s %s to exactly the roles that held it before', (action, subject, roles) => {
    expect([...rolesWith(action, subject)].sort()).toEqual([...roles].sort());
  });

  it('lets every member read a code, except door staff', () => {
    expect(rolesWith('read', 'PromoCode')).toEqual(
      ORGANIZATION_ROLES.filter((role) => role !== 'door_staff'),
    );
  });

  it.each(['Attention', 'Event', 'LiveFeed', 'Organization'] as const)(
    'lets every member read %s, as the routes with no role list did',
    (subject) => {
      expect(rolesWith('read', subject)).toEqual(ORGANIZATION_ROLES);
    },
  );

  it.each(['AuditEntry', 'Team'] as const)('keeps %s with the owner and admins', (subject) => {
    expect(rolesWith('read', subject)).toEqual(['owner', 'admin']);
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
