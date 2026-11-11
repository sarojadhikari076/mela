'use client';

import { withFieldMessages } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { FieldValues, Resolver } from 'react-hook-form';

import en from '../../../messages/en/validation.json';

type ValidationKey = keyof (typeof en)['validation'];

/**
 * Each English message the shared schemas write, back to its key under `validation`, so a form's
 * errors can be said in the account's language without a map per form (decision 442). The English
 * values are the schemas' own words; `use-resolver.spec.ts` checks the ones the forms meet.
 */
const KEYS = new Map(
  Object.entries(en.validation).map(([key, message]) => [message, key as ValidationKey]),
);

/** The validation key for one of the schemas' English messages, if it has one. */
export function validationKeyFor(message: string | undefined): ValidationKey | undefined {
  return message === undefined ? undefined : KEYS.get(message);
}

/**
 * A form's resolver, its refusals in the account's language. A message with no translation yet
 * stays in the schema's English rather than vanishing.
 */
export function useResolver<Values extends FieldValues>(
  resolver: Resolver<Values>,
): Resolver<Values> {
  const t = useTranslations('validation');
  const language = useLocale();

  return useMemo(
    () =>
      language === 'en'
        ? resolver
        : withFieldMessages(resolver, ({ message }) => {
            const key = validationKeyFor(message);

            return key ? t(key) : message;
          }),
    [resolver, language, t],
  );
}
