'use client';

import { languageOf } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { useLocale } from 'next-intl';

/** When a blessing was written, as a short day and time in the reader's own clock. */
export function useWrittenWhen() {
  const locale = LANGUAGE_LOCALES[languageOf(useLocale())];
  const format = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  return (iso: string) => format.format(new Date(iso));
}
