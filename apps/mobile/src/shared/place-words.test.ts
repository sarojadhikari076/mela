import { describe, expect, it } from '@jest/globals';
import type { Places } from '@mela/contracts';

import { placeName, placeOptions } from './place-words';

const PLACES: Places = {
  provinces: [{ id: 3, nameEn: 'Bagmati', nameNe: 'बागमती' }],
  districts: [{ id: 27, provinceId: 3, nameEn: 'Kathmandu', nameNe: 'काठमाडौँ' }],
  localLevels: [
    { id: 318, districtId: 27, nameEn: 'Tokha', nameNe: 'टोखा', kind: 'MUNICIPALITY', wards: 11 },
    {
      id: 316,
      districtId: 27,
      nameEn: 'Budhanilkantha',
      nameNe: 'बुढानिलकण्ठ',
      kind: 'MUNICIPALITY',
      wards: 13,
    },
  ],
};

describe('Nepal’s places on the phone (decision 1115)', () => {
  it('lists each local level by name in the reader’s language, with its district', () => {
    expect(
      placeOptions(PLACES, 'en').map(({ label, description }) => [label, description]),
    ).toEqual([
      ['Budhanilkantha', 'Kathmandu'],
      ['Tokha', 'Kathmandu'],
    ]);
  });

  it('names a function’s place, its ward first when it has one', () => {
    const ward = (number: number) => `Ward ${String(number)}`;

    expect(placeName(PLACES, { localLevelId: 316, ward: 4 }, 'en', ward)).toBe(
      'Ward 4, Budhanilkantha, Kathmandu',
    );
    expect(placeName(PLACES, { localLevelId: 316, ward: null }, 'ne', ward)).toBe(
      'बुढानिलकण्ठ, काठमाडौँ',
    );
    expect(placeName(PLACES, { localLevelId: 9999, ward: null }, 'en', ward)).toBeNull();
  });
});
