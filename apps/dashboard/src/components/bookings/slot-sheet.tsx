'use client';

import { ArrowRight } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { languageOf, type Calendar, type CalendarSlot } from '@mela/contracts';
import { FormSheet } from '@mela/ui';
import type { Route } from 'next';
import { useLocale, useTranslations } from 'next-intl';

import { adDay, bsDate, whenInNepal } from '../../lib/booking-format';
import { ButtonLink } from '../../shared/button-link';

import { EnquirySheet } from './booking-sheet';

export type SlotSheetProps = {
  organizationId: string;
  calendar: Calendar;
  date: string;
  slot: CalendarSlot;
  canWrite: boolean;
  onClose: () => void;
};

/**
 * One hall for one shift on one day, from the calendar (doc 22, P1d). Free: log the family and
 * hold it, in one step. Taken: whose it is, a way to their booking, and the waitlist. A day that
 * has passed only says what happened.
 */
export function SlotSheet({
  organizationId,
  calendar,
  date,
  slot,
  canWrite,
  onClose,
}: SlotSheetProps) {
  const t = useTranslations('bookings');
  const hall = calendar.halls.find(({ id }) => id === slot.hallId)?.name ?? '';
  const shift = calendar.shifts.find(({ id }) => id === slot.shiftId)?.name ?? '';
  const title = `${hall} · ${shift}`;
  const isPast = date < calendar.today;
  const about = <SlotAbout date={date} slot={slot} />;

  if (!canWrite || isPast || slot.state === 'COMPLETED') {
    return (
      <FormSheet title={title} onClose={onClose}>
        {about}
      </FormSheet>
    );
  }

  const isFree = slot.state === 'FREE';

  return (
    <EnquirySheet
      organizationId={organizationId}
      slot={{ hallId: slot.hallId, shiftId: slot.shiftId, date }}
      then={isFree ? 'HOLD' : 'WAITLIST'}
      words={{
        addTitle: title,
        add: t(isFree ? 'slot.hold' : 'slot.waitlist'),
        added: t(isFree ? 'calendar.held' : 'slot.waitlist'),
      }}
      onClose={onClose}
    >
      {about}
      <Paragraph className="font-medium">
        {t(isFree ? 'slot.holdTitle' : 'slot.waitlistTitle')}
      </Paragraph>
    </EnquirySheet>
  );
}

type SlotAboutProps = { date: string; slot: CalendarSlot };

/** The day, who has the slot and for how long, a way to their booking, and who waits on it. */
function SlotAbout({ date, slot }: SlotAboutProps) {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const family = slot.familyName ?? '';
  const until = slot.heldUntil ? whenInNepal(slot.heldUntil, language) : '';
  const says: Record<CalendarSlot['state'], string> = {
    FREE: t('slot.free'),
    HELD: t('slot.heldBy', { family, until }),
    CONFIRMED: t('slot.bookedBy', { family }),
    COMPLETED: t('slot.bookedBy', { family }),
    BLOCKED: t('slot.takenBy', { family }),
  };

  return (
    <div className="flex flex-col gap-2">
      <Paragraph className="font-medium">
        {bsDate(date, language)} · {adDay(date, language)}
      </Paragraph>
      <Paragraph className="text-muted" size="sm">
        {says[slot.state]}
      </Paragraph>
      {slot.bookingId && (
        <div>
          <ButtonLink href={`/venue/bookings/${slot.bookingId}` as Route} variant="secondary">
            {t('slot.openBooking', { family })}
            <ArrowRight aria-hidden />
          </ButtonLink>
        </div>
      )}
      {slot.state !== 'FREE' && (
        <Paragraph className="text-muted" size="sm">
          {t('slot.waitingCount', { count: slot.waiting })}
        </Paragraph>
      )}
    </div>
  );
}
