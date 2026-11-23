'use client';

import { Clock, MapPin } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { clockIn, startInstant } from '@mela/buyer-core';
import { languageOf, type AbroadPage } from '@mela/contracts';
import { LANGUAGE_LOCALES } from '@mela/i18n';
import { useBrowserValue } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDay } from '../../lib/palace-dates';

const NEPAL = 'Asia/Kathmandu';

/** The reader's own zone, known only in their browser. */
const readerZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export type AbroadWhenProps = { page: AbroadPage };

/**
 * The day in Bikram Sambat with AD beside it, the venue, and the start in Nepal's clock and the
 * reader's own (decision 964), since the page is for relatives in Doha, Tokyo and London.
 */
export function AbroadWhen({ page }: AbroadWhenProps) {
  const t = useTranslations('abroad.page');
  const language = languageOf(useLocale());
  const zone = useBrowserValue<string | null>(readerZone, null);
  const locale = LANGUAGE_LOCALES[language];
  const start =
    page.date !== null && page.startMinute !== null
      ? startInstant(page.date, page.startMinute)
      : null;

  return (
    <div className="flex flex-col gap-2">
      {page.date && (
        <Paragraph className="text-xl font-semibold">
          {bsDay(page.date, language)}
          <span className="ms-2 text-base font-normal text-muted">
            {adDay(page.date, language)}
          </span>
        </Paragraph>
      )}
      <Paragraph className="flex items-center gap-2 text-muted" size="sm">
        <MapPin aria-hidden />
        {t('at', { venue: page.venueName })}
      </Paragraph>
      {start && (
        <div className="flex items-start gap-2 text-sm text-muted">
          <Clock aria-hidden className="mt-1 shrink-0" />
          <div className="flex flex-col">
            <span>{t('startsNepal', { time: clockIn(start, locale, NEPAL) })}</span>
            {zone !== null && zone !== NEPAL && (
              <span>{t('startsHere', { time: clockIn(start, locale, zone) })}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
