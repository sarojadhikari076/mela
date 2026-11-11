import { withFieldMessages } from '@mela/ui';
import type { FieldValues, Resolver } from 'react-hook-form';

import type en from '../../../messages/en.json';

/** A key under `checkout.errors`. */
export type DetailsErrorKey = keyof (typeof en)['checkout']['errors'];

/** The fields whose every refusal has one message, named after the field. */
const BY_FIELD: Partial<Record<string, DetailsErrorKey>> = {
  firstName: 'firstName',
  lastName: 'lastName',
  email: 'email',
  phone: 'phone',
  addressLine1: 'addressLine1',
  city: 'city',
};

/**
 * Which message an error on a field gets, by the field and by what was wrong with it: the
 * contracts' schema writes its messages in English, and a schema's own message beats anything a
 * parse is given, so they are replaced here instead (decision 440). Null leaves the message as it
 * came, which is right for the ones this form writes itself and for anything not listed.
 */
export function errorKeyFor(field: string, type: string): DetailsErrorKey | null {
  if (type === 'too_big') {
    return field === 'name' ? 'shorterName' : 'tooLong';
  }

  // The one refinement on the whole form: a UK postcode that isn't shaped like one.
  if (field === 'postcode') {
    return type === 'custom' ? 'postcodeLike' : 'postcode';
  }

  if (field === 'attendeeEmail') {
    return type === 'custom' ? 'attendeeEmailNeeded' : 'attendeeEmail';
  }

  return BY_FIELD[field] ?? null;
}

/**
 * The form's resolver as a page in `language` needs it: as it is in English, and with each
 * schema message replaced by ours, said through `say`, in any other.
 */
export function inLanguage<Values extends FieldValues>(
  resolver: Resolver<Values>,
  language: string,
  say: (key: DetailsErrorKey) => string,
): Resolver<Values> {
  return language === 'en'
    ? resolver
    : withFieldMessages(resolver, ({ field, path, type, message }) => {
        // A friend's email is its own message, apart from the buyer's.
        const named = field === 'email' && path.startsWith('attendees.') ? 'attendeeEmail' : field;
        const key = errorKeyFor(named, type);

        return key === null ? message : say(key);
      });
}
