import { withFieldMessages, type SayRefusal } from '@mela/ui';
import type { FieldValues, Resolver } from 'react-hook-form';

/**
 * A form's resolver as a page in `language` needs it. The shared schemas write English, and a
 * schema's own message beats anything a parse is given, so a page in another language says its
 * refusals through `say` instead (decision 440). `say` returns undefined to keep the schema's.
 */
export function inLanguage<Values extends FieldValues, Context, Output>(
  resolver: Resolver<Values, Context, Output>,
  language: string,
  say: SayRefusal,
): Resolver<Values, Context, Output> {
  return language === 'en'
    ? resolver
    : withFieldMessages(resolver, (refusal) => say(refusal) ?? refusal.message);
}
