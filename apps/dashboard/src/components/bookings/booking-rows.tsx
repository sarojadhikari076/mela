'use client';

import { ListUl } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import { languageOf, type BookingSummary, type Slot } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDate, whenInNepal } from '../../lib/booking-format';

import { STANDING, STATUS_COLORS } from './slot-styles';

/** A hall's or a shift's name by id, which a slot names. */
export type Names = { halls: Record<string, string>; shifts: Record<string, string> };

/** "Shubha · Evening · 9 Mangsir 2083 (Wed 25 Nov)". */
export function useSlotText(names: Names) {
  const language = languageOf(useLocale());

  return ({ hallId, shiftId, date }: Slot) =>
    `${names.halls[hallId] ?? '—'} · ${names.shifts[shiftId] ?? '—'} · ${bsDate(date, language)} (${adDay(date, language)})`;
}

export type BookingRowsProps = { bookings: readonly BookingSummary[]; names: Names };

/**
 * Enquiries and bookings as a manager scans them on a phone: the family, the state, the slot and
 * how long a hold has left, each row a link to the booking.
 */
export function BookingRows({ bookings, names }: BookingRowsProps) {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const slotText = useSlotText(names);
  /** A slot it no longer holds, after a release, lapse or cancel, is what the family asked for. */
  const slotLine = ({ slot, status }: BookingSummary) => {
    if (!slot) {
      return t('list.noSlot');
    }

    return STANDING.includes(status)
      ? slotText(slot)
      : t('list.askedFor', { slot: slotText(slot) });
  };

  if (bookings.length === 0) {
    return (
      <EmptyState isPlain icon={ListUl} size="sm" title={t('list.empty')}>
        {t('list.emptyHint')}
      </EmptyState>
    );
  }

  return (
    <ul
      aria-label={t('list.title')}
      className="flex flex-col divide-y divide-separator rounded-2xl border border-separator bg-surface px-4"
    >
      {bookings.map((booking) => (
        <li key={booking.id}>
          <Link
            className="flex flex-col gap-1 rounded-lg py-3 hover:bg-default/40 focus-visible:outline-2 focus-visible:outline-focus"
            href={`/venue/bookings/${booking.id}`}
          >
            <span className="flex items-center gap-2">
              <span className="grow truncate font-medium">{booking.familyName}</span>
              <Chip color={STATUS_COLORS[booking.status]} size="sm" variant="soft">
                {t(`status.${booking.status}`)}
              </Chip>
            </span>
            <span className="text-sm text-muted">{slotLine(booking)}</span>
            <span className="text-xs text-muted">
              {t(`occasion.${booking.occasion}`)}
              {booking.heldUntil &&
                ` · ${t('list.heldUntil', { until: whenInNepal(booking.heldUntil, language) })}`}
              {booking.status === 'ENQUIRY' && booking.lapsedAt && ` · ${t('list.lapsed')}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
