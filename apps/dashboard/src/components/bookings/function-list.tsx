import { Heading } from '@heroui/react';
import { languageOf, type FunctionSheet } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';
import { StatusChip } from '@mela/ui';
import type { Route } from 'next';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDate } from '../../lib/booking-format';
import { timeOf } from '../../lib/venue-format';

export type FunctionListProps = { sheets: readonly FunctionSheet[] };

/**
 * A run of days' functions under a heading a day (decision 826): each a line the floor plans
 * from, its time, hall, family and occasion, with the plates on the right where the kitchen looks.
 * A line opens the function's sheet.
 */
export function FunctionList({ sheets }: FunctionListProps) {
  const t = useTranslations('venue.sheet');
  const words = useTranslations('bookings');
  const language = languageOf(useLocale());
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const days = [...new Set(sheets.map(({ date }) => date))];

  return (
    <div className="flex flex-col gap-6">
      {days.map((date) => (
        <section key={date} aria-labelledby={`day-${date}`} className="flex flex-col gap-2">
          <Heading className="text-sm font-semibold" id={`day-${date}`} level={2}>
            {bsDate(date, language)} · {adDay(date, language)}
          </Heading>
          <ul className="flex flex-col divide-y divide-separator rounded-lg border border-separator bg-surface">
            {sheets
              .filter((sheet) => sheet.date === date)
              .map((sheet) => (
                <li key={sheet.bookingId}>
                  <Link
                    className="flex items-center gap-4 px-4 py-3 hover:bg-default/40 focus-visible:outline-2 focus-visible:outline-focus"
                    href={`/venue/functions/${sheet.bookingId}` as Route}
                  >
                    <span className="hidden w-24 shrink-0 text-sm text-muted tabular-nums @medium/page:inline">
                      {digits(timeOf(sheet.startMinute))}–{digits(timeOf(sheet.endMinute))}
                    </span>
                    <span className="flex min-w-0 grow flex-col">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-medium">{sheet.familyName}</span>
                        {sheet.status === 'HELD' && (
                          <StatusChip tone="attention">{words('status.HELD')}</StatusChip>
                        )}
                      </span>
                      <span className="truncate text-sm text-muted">
                        {/* A phone has no room for a time column, so the time leads this line. */}
                        <span className="tabular-nums @medium/page:hidden">
                          {digits(timeOf(sheet.startMinute))}–{digits(timeOf(sheet.endMinute))}{' '}
                          ·{' '}
                        </span>
                        {sheet.hallName} · {sheet.shiftName} · {words(`occasion.${sheet.occasion}`)}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end">
                      <span className="font-semibold tabular-nums">
                        {sheet.plates === null ? '—' : digits(String(sheet.plates))}
                      </span>
                      <span className="text-xs text-muted">{t('platesShort')}</span>
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
