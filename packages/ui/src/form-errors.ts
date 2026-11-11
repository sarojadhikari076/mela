import type { FieldError, FieldErrors, FieldValues, Resolver } from 'react-hook-form';

/** One field's refusal, as the schema wrote it, for a form to give in its page's language. */
export type FieldRefusal = {
  /** The field's own name, the last part of its path, such as `email`. */
  field: string;
  /** Its whole path, such as `attendees.0.email`. */
  path: string;
  /** Zod's issue code, such as `too_small`. */
  type: string;
  /** The schema's English. */
  message: string | undefined;
};

/** The words for a refusal, or undefined to keep the schema's. */
export type SayRefusal = (refusal: FieldRefusal) => string | undefined;

function isFieldError(value: unknown): value is FieldError {
  return typeof value === 'object' && value !== null && 'type' in value && 'message' in value;
}

function rewrite(errors: unknown, say: SayRefusal, path: string[]): unknown {
  if (isFieldError(errors)) {
    const { type, message } = errors;

    return {
      ...errors,
      message: say({ field: path.at(-1) ?? '', path: path.join('.'), type: String(type), message }),
    };
  }

  if (Array.isArray(errors)) {
    return errors.map((error: unknown, index) => rewrite(error, say, [...path, String(index)]));
  }

  if (typeof errors === 'object' && errors !== null) {
    return Object.fromEntries(
      Object.entries(errors).map(([key, value]) => [key, rewrite(value, say, [...path, key])]),
    );
  }

  return errors;
}

/**
 * A resolver whose refusals are worded by `say`, because the shared schemas write English and a
 * page may be in Nepali (decisions 440 and 442). The values it accepts are untouched.
 */
export function withFieldMessages<Values extends FieldValues, Context = unknown, Output = Values>(
  resolver: Resolver<Values, Context, Output>,
  say: SayRefusal,
): Resolver<Values, Context, Output> {
  return async (...args) => {
    const result = await resolver(...args);

    if (Object.keys(result.errors).length === 0) {
      return result;
    }

    return { values: {}, errors: rewrite(result.errors, say, []) as FieldErrors<Values> };
  };
}
