import { DELEGATE_PERMISSIONS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import {
  accessOf,
  canDo,
  delegateProblem,
  isShownToFamily,
  type LiveDelegate,
} from './family-access.js';

const HOST = '+9779841000001';
const UNCLE = '+9779851000002';
const STRANGER = '+9779861000003';

const delegate = (overrides: Partial<LiveDelegate> = {}): LiveDelegate => ({
  id: '01937a8e-0000-7000-8000-000000000001',
  name: 'Ram Mama',
  phone: UNCLE,
  permissions: [],
  ...overrides,
});

describe('who a proved number is on a booking (decision 924)', () => {
  it('is the host when it is the booking’s own number, with every permission', () => {
    expect(accessOf({ familyPhone: HOST }, [delegate()], HOST)).toEqual({
      role: 'HOST',
      name: null,
      permissions: [...DELEGATE_PERMISSIONS],
    });
  });

  it('is a delegate when the host added it, with what the host chose', () => {
    expect(accessOf({ familyPhone: HOST }, [delegate({ permissions: ['MONEY'] })], UNCLE)).toEqual({
      role: 'DELEGATE',
      name: 'Ram Mama',
      permissions: ['MONEY'],
    });
  });

  it('is nobody when it is neither', () => {
    expect(accessOf({ familyPhone: HOST }, [delegate()], STRANGER)).toBeNull();
  });

  it('is nobody on a booking with no number and no delegates', () => {
    expect(accessOf({ familyPhone: null }, [], HOST)).toBeNull();
  });

  it('is the host first, should the host’s number also be a delegate’s', () => {
    // The database refuses that row (decision 924), but the host's own number wins regardless.
    expect(accessOf({ familyPhone: HOST }, [delegate({ phone: HOST })], HOST)?.role).toBe('HOST');
  });
});

describe('what a reader may do', () => {
  it('lets the host see the money and manage delegates', () => {
    const host = accessOf({ familyPhone: HOST }, [], HOST);

    expect(host && canDo(host, 'MONEY')).toBe(true);
    expect(host && canDo(host, 'DELEGATES')).toBe(true);
  });

  it('lets a delegate see the money only when the host said so', () => {
    const without = accessOf({ familyPhone: HOST }, [delegate()], UNCLE);
    const withMoney = accessOf(
      { familyPhone: HOST },
      [delegate({ permissions: ['MONEY'] })],
      UNCLE,
    );

    expect(without && canDo(without, 'MONEY')).toBe(false);
    expect(withMoney && canDo(withMoney, 'MONEY')).toBe(true);
  });

  it('never lets a delegate manage delegates, whatever they were given', () => {
    const trusted = accessOf({ familyPhone: HOST }, [delegate({ permissions: ['MONEY'] })], UNCLE);

    expect(trusted && canDo(trusted, 'DELEGATES')).toBe(false);
  });
});

describe('adding a delegate', () => {
  it('takes a new number', () => {
    expect(delegateProblem({ familyPhone: HOST }, [delegate()], STRANGER)).toBeNull();
  });

  it('refuses the host’s own number', () => {
    expect(delegateProblem({ familyPhone: HOST }, [], HOST)).toBe('IS_HOST');
  });

  it('refuses someone already trusted', () => {
    expect(delegateProblem({ familyPhone: HOST }, [delegate()], UNCLE)).toBe('EXISTS');
  });

  it('refuses an eleventh', () => {
    const ten = Array.from({ length: 10 }, (_, index) =>
      delegate({ phone: `+97798410000${String(index).padStart(2, '0')}` }),
    );

    expect(delegateProblem({ familyPhone: HOST }, ten, STRANGER)).toBe('LIMIT');
  });
});

describe('which bookings a family sees', () => {
  it.each(['HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const)('shows one %s', (status) => {
    expect(isShownToFamily(status)).toBe(true);
  });

  it('shows no enquiry, which is the venue’s lead and holds nothing yet', () => {
    expect(isShownToFamily('ENQUIRY')).toBe(false);
  });
});
