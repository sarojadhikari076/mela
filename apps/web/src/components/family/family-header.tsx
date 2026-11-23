'use client';

import { Clock, MapPin } from '@gravity-ui/icons';
import { Chip, Heading, Paragraph } from '@heroui/react';
import { languageOf, type FamilyBookingSummary } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { adDay, bsDay, shiftClock } from '../../lib/palace-dates';

const STATUS_COLORS = {
  ENQUIRY: 'default',
  HELD: 'warning',
  CONFIRMED: 'success',
  COMPLETED: 'default',
  CANCELLED: 'danger',
} as const;

type WhereAndWhenProps = { booking: FamilyBookingSummary };

/** The day in Bikram Sambat, large, its AD day beside it, and the hall and shift with times. */
function WhereAndWhen({ booking }: WhereAndWhenProps) {
  const t = useTranslations('family');
  const language = languageOf(useLocale());
  const { date, hallName, shiftName, startMinute, endMinute } = booking;

  if (!date || !hallName) {
    return <Paragraph className="text-muted">{t('noSlot')}</Paragraph>;
  }

  return (
    <div className="flex flex-col gap-1">
      <Paragraph className="text-xl font-semibold">
        {bsDay(date, language)}
        <span className="ms-2 text-base font-normal text-muted">{adDay(date, language)}</span>
      </Paragraph>
      <Paragraph className="flex flex-wrap items-center gap-x-2 text-muted" size="sm">
        <MapPin aria-hidden />
        {hallName}
        {shiftName && (
          <>
            <Clock aria-hidden className="ms-2" />
            {shiftName}
            {startMinute !== null && endMinute !== null && (
              <span>
                ({shiftClock(startMinute, language)}–{shiftClock(endMinute, language)})
              </span>
            )}
          </>
        )}
      </Paragraph>
    </div>
  );
}

export type BookingHeaderProps = {
  booking: FamilyBookingSummary;
  /** 1 on the booking's own page; 2 for each booking in the list. */
  level?: 1 | 2;
  children?: ReactNode;
};

/** Whose function, where and when, and its state, in the family's words. */
export function BookingHeader({ booking, level = 1, children }: BookingHeaderProps) {
  const t = useTranslations('family');

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Paragraph className="text-muted" size="sm">
          {t('from', { venue: booking.venueName })}
        </Paragraph>
        <Heading
          className={level === 1 ? 'text-2xl sm:text-3xl' : 'text-lg font-semibold'}
          level={level}
        >
          {booking.familyName}
        </Heading>
        <div className="flex flex-wrap gap-2">
          <Chip size="sm" variant="soft">
            {t(`occasion.${booking.occasion}`)}
          </Chip>
          <Chip color={STATUS_COLORS[booking.status]} size="sm" variant="soft">
            {t(`status.${booking.status}`)}
          </Chip>
        </div>
      </div>
      <WhereAndWhen booking={booking} />
      {children}
    </div>
  );
}
