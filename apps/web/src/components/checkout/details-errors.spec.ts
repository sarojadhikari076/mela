import { checkoutDetailsSchema } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { errorKeyFor } from './details-errors';

/**
 * Decision 440. Every field the shared schema can refuse has a message of ours, so a Nepali buyer
 * never meets the schema's English. A field added to the schema without one fails here.
 */
describe('errorKeyFor', () => {
  it('has a message for every field the buyer types into', () => {
    const empty = checkoutDetailsSchema.safeParse({
      firstName: '',
      lastName: '',
      email: 'not an email',
      phone: 'x',
      addressLine1: '',
      addressLine2: '',
      city: '',
      postcode: '',
      country: 'GB',
      ageConfirmed: false,
      answers: [],
      attendees: [],
    });
    const refused = empty.success ? [] : empty.error.issues;

    expect(refused.length).toBeGreaterThan(0);

    for (const { path, code } of refused) {
      expect(errorKeyFor(String(path.at(-1)), code), path.join('.')).not.toBeNull();
    }
  });

  it("tells a UK postcode's shape from a missing one, and a friend's email from the buyer's", () => {
    expect(errorKeyFor('postcode', 'custom')).toBe('postcodeLike');
    expect(errorKeyFor('postcode', 'too_small')).toBe('postcode');
    expect(errorKeyFor('attendeeEmail', 'invalid_format')).toBe('attendeeEmail');
    expect(errorKeyFor('attendeeEmail', 'custom')).toBe('attendeeEmailNeeded');
  });

  it('leaves the messages this form writes itself as they are', () => {
    expect(errorKeyFor('ageConfirmed', 'custom')).toBeNull();
    expect(errorKeyFor('0', 'custom')).toBeNull();
  });
});
