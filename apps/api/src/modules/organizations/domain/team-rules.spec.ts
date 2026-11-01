import {
  canGrantRole,
  canManageMember,
  type InvitableRole,
  type OrganizationRole,
} from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

const STAFF: InvitableRole[] = ['event_manager', 'finance', 'door_staff'];

describe('team rules', () => {
  it('lets an owner grant any invitable role', () => {
    for (const role of ['admin', ...STAFF] as InvitableRole[]) {
      expect(canGrantRole('owner', role)).toBe(true);
    }
  });

  it('lets an admin grant staff roles, but not admin', () => {
    for (const role of STAFF) {
      expect(canGrantRole('admin', role)).toBe(true);
    }

    expect(canGrantRole('admin', 'admin')).toBe(false);
  });

  it.each<OrganizationRole>(['event_manager', 'finance', 'door_staff'])(
    'never lets %s grant a role',
    (actor) => {
      expect(canGrantRole(actor, 'door_staff')).toBe(false);
    },
  );

  it('lets an owner manage everyone but owners', () => {
    expect(canManageMember('owner', 'admin')).toBe(true);
    expect(canManageMember('owner', 'door_staff')).toBe(true);
    expect(canManageMember('owner', 'owner')).toBe(false);
  });

  it('lets an admin manage staff, but no one level with or above them', () => {
    expect(canManageMember('admin', 'finance')).toBe(true);
    expect(canManageMember('admin', 'admin')).toBe(false);
    expect(canManageMember('admin', 'owner')).toBe(false);
  });

  it('never lets staff manage anyone', () => {
    expect(canManageMember('event_manager', 'door_staff')).toBe(false);
  });
});
