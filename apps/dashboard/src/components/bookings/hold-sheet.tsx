'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { bookingsControllerHold, bookingsControllerMove } from '@mela/api-client';
import { languageOf, type BookingView, type Language, type VenueSetup } from '@mela/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { adDay, bsDate } from '../../lib/booking-format';
import { browserApi } from '../../lib/browser/browser-api';
import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

import { wordsFrom } from './booking-sheet';

type BookingWords = ReturnType<typeof useTranslations<'bookings.booking'>>;

const holdFormSchema = (t: BookingWords) =>
  z.object({
    hallId: z.string().min(1),
    shiftId: z.string().min(1),
    date: z.string().min(1, t('dateRequired')),
  });

type HoldValues = z.infer<ReturnType<typeof holdFormSchema>>;

/** Where the booking is held now, or the venue's first hall and shift for a new hold. */
function startingSlot(booking: BookingView, setup: VenueSetup): HoldValues {
  return (
    booking.slot ?? {
      hallId: setup.halls[0]?.id ?? '',
      shiftId: setup.shifts[0]?.id ?? '',
      date: '',
    }
  );
}

const bothDays = (date: string, language: Language) =>
  `${bsDate(date, language)} · ${adDay(date, language)}`;

export type HoldSheetProps = {
  organizationId: string;
  booking: BookingView;
  setup: VenueSetup;
  onClose: () => void;
};

/**
 * Holds a hall for an enquiry, or moves a hold, by hall, shift and day (doc 22, P1d). The day is
 * chosen in AD, which the phone's own picker knows, and read back in Bikram Sambat beneath it. The
 * database refuses a slot that is taken, and the sheet says so.
 */
export function HoldSheet({ organizationId, booking, setup, onClose }: HoldSheetProps) {
  const t = useTranslations('bookings.booking');
  const language = languageOf(useLocale());
  const call = useVenueCall();
  const form = useForm<HoldValues>({
    resolver: zodResolver(holdFormSchema(t)),
    defaultValues: startingSlot(booking, setup),
    mode: 'onTouched',
  });
  const date = useWatch({ control: form.control, name: 'date' });
  const isMove = booking.status === 'HELD';
  // A booking the family agreed moves its date and is re-quoted if the price changes (P1g).
  const isAgreed =
    booking.advanceMinor !== null && (booking.status === 'HELD' || booking.status === 'CONFIRMED');
  const request = isAgreed ? bookingsControllerMove : bookingsControllerHold;

  function send(values: HoldValues) {
    return call(() =>
      request({
        client: browserApi,
        path: { orgId: organizationId, bookingId: booking.id },
        body: values,
      }),
    );
  }

  return (
    <VenueSheet
      isNew
      form={form}
      send={send}
      words={wordsFrom({
        addTitle: t(isAgreed ? 'moveDateTitle' : isMove ? 'moveTitle' : 'holdTitle'),
        add: t(isAgreed ? 'moveDateButton' : 'holdButton'),
        added: t(isAgreed ? 'movedToast' : 'heldToast'),
      })}
      onClose={onClose}
    >
      <FormSelectField
        control={form.control}
        label={t('hall')}
        name="hallId"
        options={setup.halls.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <FormSelectField
        control={form.control}
        label={t('shift')}
        name="shiftId"
        options={setup.shifts.map(({ id, name }) => ({ value: id, label: name }))}
      />
      <DateTimeField
        control={form.control}
        description={date ? t('dateHint', { bs: bothDays(date, language) }) : undefined}
        granularity="day"
        label={t('date')}
        name="date"
      />
    </VenueSheet>
  );
}
