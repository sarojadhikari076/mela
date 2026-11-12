'use client';

import { withFieldMessages, type SayRefusal } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';
import type { FieldValues, Resolver } from 'react-hook-form';

import en from '../../../messages/en/validation.json';

type ValidationKey = keyof (typeof en)['validation'];

/** A schema's English message, found: its key under `validation`, and the numbers it carried. */
export type ValidationMessage = { key: ValidationKey; values: Record<string, number> };

/** A number the schemas write into a message, such as the 100 in "Use 100 characters or fewer". */
const NUMBER_PLACEHOLDER = /\{(\w+), number, count\}/g;

const escapeForPattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** One English message as a pattern, each number placeholder matching a whole number. */
function patternFor(message: string): { pattern: RegExp; names: string[] } {
  const names = [...message.matchAll(NUMBER_PLACEHOLDER)].map(([, name]) => name ?? '');
  const literals = message.split(NUMBER_PLACEHOLDER).filter((_, index) => index % 2 === 0);

  return { pattern: new RegExp(`^${literals.map(escapeForPattern).join('(\\d+)')}$`), names };
}

function isValidationKey(key: string): key is ValidationKey {
  return Object.hasOwn(en.validation, key);
}

/**
 * Each English message the shared schemas write, back to its key under `validation`, so a form's
 * errors can be said in the account's language without a map per form (decision 442). The English
 * values are the schemas' own words, with `{count, number, count}` where a schema writes a limit;
 * `use-resolver.spec.ts` checks that every message in `@mela/contracts` has one.
 */
const PATTERNS = Object.entries(en.validation).flatMap(([key, message]) =>
  isValidationKey(key) ? [{ key, ...patternFor(message) }] : [],
);

/** The validation key, and any numbers, for one of the schemas' English messages. */
export function validationKeyFor(message: string | undefined): ValidationMessage | undefined {
  if (message === undefined) {
    return undefined;
  }

  for (const { key, pattern, names } of PATTERNS) {
    const match = pattern.exec(message);

    if (match) {
      return {
        key,
        values: Object.fromEntries(names.map((name, i) => [name, Number(match[i + 1])])),
      };
    }
  }

  return undefined;
}

/**
 * `withFieldMessages` for a resolver that also transforms what it accepts, such as one whose
 * schema fills in defaults: the refusals are reworded and the accepted values pass through as the
 * schema made them.
 */
function reworded<Values extends FieldValues, Context, Transformed>(
  resolver: Resolver<Values, Context, Transformed>,
  say: SayRefusal,
): Resolver<Values, Context, Transformed> {
  return async (values, context, options) => {
    const result = await resolver(values, context, options);

    if (Object.keys(result.errors).length === 0) {
      return result;
    }

    const refused = withFieldMessages<Values>(() => ({ values: {}, errors: result.errors }), say);
    const { errors } = await refused(values, context, options);

    return { values: {}, errors };
  };
}

/**
 * Says one of the API's field refusals in the account's language, for `applyFieldProblems`: the
 * API writes the shared schemas' English, so the same key lookup as a form's own resolver finds
 * its words, and a message with no translation stays English.
 */
export function useSayFieldProblem(): (message: string) => string {
  const t = useTranslations('validation');
  const language = useLocale();

  return useCallback(
    (message) => {
      const found = language === 'en' ? undefined : validationKeyFor(message);

      return found ? t(found.key, found.values) : message;
    },
    [language, t],
  );
}

/**
 * A form's resolver, its refusals in the account's language. A message with no translation yet
 * stays in the schema's English rather than vanishing.
 */
export function useResolver<Values extends FieldValues, Context, Transformed>(
  resolver: Resolver<Values, Context, Transformed>,
): Resolver<Values, Context, Transformed> {
  const t = useTranslations('validation');
  const language = useLocale();

  return useMemo(
    () =>
      language === 'en'
        ? resolver
        : reworded(resolver, ({ message }) => {
            const found = validationKeyFor(message);

            return found ? t(found.key, found.values) : message;
          }),
    [resolver, language, t],
  );
}
