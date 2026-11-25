import { describe, expect, it } from 'vitest';

import {
  CEREMONY_TEMPLATES,
  OCCASION_KINDS,
  OCCASION_PERMISSIONS,
  ceremonyInputSchema,
  createOccasionSchema,
  occasionCan,
  updateOccasionSchema,
} from './occasions.js';

const HOME = { kind: 'BRATABANDHA', setting: 'HOME', place: { localLevelId: 316, ward: 4 } };

describe('starting a function (doc 24, decision 1107)', () => {
  it('fills what the family left out', () => {
    expect(createOccasionSchema.parse({ kind: 'PASNI', setting: 'UNDECIDED' })).toEqual({
      kind: 'PASNI',
      title: '',
      date: null,
      setting: 'UNDECIDED',
      place: null,
      guestEstimate: null,
      budgetMinor: null,
    });
  });

  it('asks where the home is for a function at home, and only the local level', () => {
    expect(createOccasionSchema.safeParse({ ...HOME, place: null }).success).toBe(false);
    expect(
      createOccasionSchema.safeParse({ ...HOME, place: { localLevelId: 316, ward: null } }).success,
    ).toBe(true);
  });

  it('takes a budget past the Rs 2.14 crore a 32-bit integer of paisa holds', () => {
    const fiveCrore = 5 * 10_000_000 * 100;

    expect(createOccasionSchema.parse({ ...HOME, budgetMinor: fiveCrore }).budgetMinor).toBe(
      fiveCrore,
    );
  });

  it('refuses a ward no local level has, and a title on two lines', () => {
    expect(
      createOccasionSchema.safeParse({ ...HOME, place: { localLevelId: 316, ward: 34 } }).success,
    ).toBe(false);
    expect(createOccasionSchema.safeParse({ ...HOME, title: 'Aarav\nbratabandha' }).success).toBe(
      false,
    );
  });

  it('changes anything but the kind, and something', () => {
    expect(updateOccasionSchema.safeParse({}).success).toBe(false);
    expect(updateOccasionSchema.safeParse({ kind: 'WEDDING' }).success).toBe(false);
    expect(updateOccasionSchema.parse({ date: null })).toEqual({ date: null });
  });
});

describe('ceremonies', () => {
  it('gives every kind at least one, and a wedding its five in order', () => {
    for (const kind of OCCASION_KINDS) {
      expect(CEREMONY_TEMPLATES[kind].length).toBeGreaterThan(0);
    }

    expect(CEREMONY_TEMPLATES.WEDDING.map(({ kind, dayOffset }) => [kind, dayOffset])).toEqual([
      ['TILAK', -2],
      ['MEHENDI', -1],
      ['JANTI', 0],
      ['WEDDING', 0],
      ['RECEPTION', 1],
    ]);
  });

  it('asks a name of one the family makes up, and an end after the start', () => {
    expect(ceremonyInputSchema.safeParse({ kind: 'OTHER' }).success).toBe(false);
    expect(ceremonyInputSchema.safeParse({ kind: 'OTHER', name: 'Swayambar' }).success).toBe(true);
    expect(
      ceremonyInputSchema.safeParse({ kind: 'FEAST', startMinute: 1080, endMinute: 1020 }).success,
    ).toBe(false);
  });
});

describe('what a member may do (ADR 0013)', () => {
  const host = { role: 'HOST', permissions: [] } as const;
  const cohost = { role: 'COHOST', permissions: ['GATE'] } as const;

  it('lets the host do everything, members included', () => {
    for (const permission of OCCASION_PERMISSIONS) {
      expect(occasionCan(host, permission)).toBe(true);
    }

    expect(occasionCan(host, 'MEMBERS')).toBe(true);
  });

  it('lets a co-host see the function and do only what the host chose', () => {
    expect(occasionCan(cohost, 'VIEW')).toBe(true);
    expect(occasionCan(cohost, 'GATE')).toBe(true);
    expect(occasionCan(cohost, 'GUESTS')).toBe(false);
    expect(occasionCan(cohost, 'MEMBERS')).toBe(false);
  });
});
