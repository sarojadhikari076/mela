import { describe, expect, it } from 'vitest';

import { checkoutDetailsSchema } from './checkout.js';

const buyer = {
  firstName: 'Asha',
  lastName: 'Gurung',
  email: 'asha@example.com',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  postcode: '',
  country: 'NP',
  ageConfirmed: false,
  answers: [],
  attendees: [],
};
const refusedFields = (details: object) => {
  const result = checkoutDetailsSchema.safeParse(details);

  return result.success ? [] : result.error.issues.map(({ path }) => path.join('.'));
};

/**
 * Decision 599: a buyer gives an address only when they want one on their invoice. An address
 * that is given has to be a whole one.
 */
describe("a checkout's billing address", () => {
  it('is not asked of a buyer who gives none', () => {
    expect(refusedFields(buyer)).toEqual([]);
    expect(refusedFields({ ...buyer, country: 'GB' })).toEqual([]);
  });

  it('needs its town once its first line is given', () => {
    expect(refusedFields({ ...buyer, addressLine1: 'Jhamsikhel Road 12' })).toEqual(['city']);
    expect(
      refusedFields({ ...buyer, addressLine1: 'Jhamsikhel Road 12', city: 'Lalitpur' }),
    ).toEqual([]);
  });

  it('needs a UK postcode shaped like one, on a UK address only', () => {
    const british = { ...buyer, country: 'GB', addressLine1: '1 Clifton Road', city: 'Bristol' };

    expect(refusedFields(british)).toEqual(['postcode']);
    expect(refusedFields({ ...british, postcode: 'nonsense' })).toEqual(['postcode']);
    expect(refusedFields({ ...british, postcode: 'bs8 1aa' })).toEqual([]);
  });

  it('is refused as a town or postcode with no first line', () => {
    expect(refusedFields({ ...buyer, city: 'Pokhara' })).toEqual(['addressLine1']);
  });
});
