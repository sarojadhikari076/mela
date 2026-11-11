import type { FieldError, FieldErrors, FieldValues, Resolver } from 'react-hook-form';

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

function isFieldError(value: unknown): value is FieldError {
  return typeof value === 'object' && value !== null && 'type' in value && 'message' in value;
}

/**
 * Every error, wherever it sits in the form's tree, with its message rewritten by `say`. An
 * attendee's email is told apart from the buyer's, since its wording names a friend.
 */
function rewrite(
  errors: unknown,
  say: (field: string, error: FieldError) => string | undefined,
  field = '',
): unknown {
  if (isFieldError(errors)) {
    return { ...errors, message: say(field, errors) };
  }

  if (Array.isArray(errors)) {
    return errors.map((error: unknown) => rewrite(error, say, field));
  }

  if (typeof errors === 'object' && errors !== null) {
    return Object.fromEntries(
      Object.entries(errors).map(([key, value]) => [
        key,
        rewrite(value, say, field === 'attendees' && key === 'email' ? 'attendeeEmail' : key),
      ]),
    );
  }

  return errors;
}

type SayArgs = { field: string; type: string; message: string | undefined };

/** `resolver`, with each error's message passed through `say` on its way to the form. */
function withMessages<Values extends FieldValues>(
  resolver: Resolver<Values>,
  say: (args: SayArgs) => string | undefined,
): Resolver<Values> {
  return async (...args) => {
    const result = await resolver(...args);

    if (Object.keys(result.errors).length === 0) {
      return result;
    }

    return {
      values: {},
      errors: rewrite(result.errors, (field, { type, message }) =>
        say({ field, type: String(type), message }),
      ) as FieldErrors<Values>,
    };
  };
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
    : withMessages(resolver, ({ field, type, message }) => {
        const key = errorKeyFor(field, type);

        return key === null ? message : say(key);
      });
}
