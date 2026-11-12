import type { FieldProblem } from '@mela/contracts';
import type {
  FieldError,
  FieldErrors,
  FieldValues,
  Path,
  Resolver,
  UseFormReturn,
} from 'react-hook-form';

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

/** Whether a dotted path, such as `attendees.0.email`, holds anything in a form's values. */
function hasValueAt(values: unknown, path: string): boolean {
  let at = values;

  for (const key of path.split('.')) {
    if (typeof at !== 'object' || at === null || !(key in at)) {
      return false;
    }

    at = (at as Record<string, unknown>)[key];
  }

  return true;
}

/**
 * Puts the fields an API refusal named against their own fields, so "Enter a valid email" appears
 * under the email and not as a line above the form. Only a path the form holds is applied, because
 * an error set on a name nothing renders is never seen. `say` words one in the page's language.
 *
 * Returns whether any landed: when none did, the caller still shows the form-level message, which
 * is what a refusal about the request as a whole needs.
 */
export function applyFieldProblems<Values extends FieldValues>(
  form: Pick<UseFormReturn<Values>, 'getValues' | 'setError'>,
  fields: readonly FieldProblem[],
  say: (message: string) => string = (message) => message,
): boolean {
  const values: unknown = form.getValues();
  const known = fields.filter(({ path }) => hasValueAt(values, path));

  for (const { path, message } of known) {
    form.setError(path as Path<Values>, { type: 'server', message: say(message) });
  }

  return known.length > 0;
}
