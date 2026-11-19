'use client';

import { Calendar, Plus } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { toCurrencyCode, type BookingView, type VenueSetup } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { HeaderStep } from '../../lib/booking-header';

import { HoldSheet } from './hold-sheet';
import { RecordPaymentSheet } from './payment-sheets';

export type BookingHeaderActionProps = {
  organizationId: string;
  booking: BookingView;
  setup: VenueSetup;
  step: Exclude<HeaderStep, null>;
  /** Who usually pays, from the schedule, or the family's name. */
  payer: string;
};

/** The header's step and its sheet (decision 823), full width under the title on a phone. */
export function BookingHeaderAction({
  organizationId,
  booking,
  setup,
  step,
  payer,
}: BookingHeaderActionProps) {
  const t = useTranslations('bookings.booking');
  const money = useTranslations('money.panel');
  const [isOpen, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <Button
        className="w-full sm:w-auto"
        onPress={() => {
          setOpen(true);
        }}
      >
        {step === 'hold' ? <Calendar aria-hidden /> : <Plus aria-hidden />}
        {step === 'hold' ? t('hold') : money('record')}
      </Button>
      {isOpen && step === 'hold' && (
        <HoldSheet
          booking={booking}
          organizationId={organizationId}
          setup={setup}
          onClose={close}
        />
      )}
      {isOpen && step === 'record' && (
        <RecordPaymentSheet
          currency={toCurrencyCode(setup.currency)}
          path={{ orgId: organizationId, bookingId: booking.id }}
          payer={payer}
          onClose={close}
        />
      )}
    </>
  );
}
