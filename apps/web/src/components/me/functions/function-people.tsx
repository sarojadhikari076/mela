'use client';

import { Paragraph } from '@heroui/react';
import type { FamilyBooking, Occasion } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import { CohostNote } from './cohost-note';
import { FamilyDelegates } from './family-delegates';
import { FUNCTION_CARD } from './function-card-class';
import { useFunction } from './function-context';
import { PeopleCard } from './people-card';

export type FunctionPeopleProps = {
  occasion: Occasion;
  /** A palace booking's family page, whose trusted people are its function's (decision 1113). */
  booking: FamilyBooking | null;
  /**
   * Reads the booking's page again. Its trusted people are the booking's, so a change to them is
   * shown by reading the booking, not only the function (decision 1137).
   */
  onBookingChanged?: () => void;
};

/**
 * Who helps run the function (K1.2): the host manages co-hosts, a co-host sees who they are and
 * may leave. A palace booking's function takes its people from the booking, where the host
 * trusts them with its money, guests and gifts.
 */
export function FunctionPeople({ occasion, booking, onBookingChanged }: FunctionPeopleProps) {
  const t = useTranslations('family');
  const { reload } = useFunction();

  if (booking) {
    return booking.delegates ? (
      <FamilyDelegates
        booking={booking}
        delegates={booking.delegates}
        onChanged={() => {
          onBookingChanged?.();
          reload();
        }}
      />
    ) : (
      <section className={FUNCTION_CARD}>
        <Paragraph className="text-muted">
          {t('asDelegate', { name: booking.access.name ?? '' })}
        </Paragraph>
      </section>
    );
  }

  return occasion.access.role === 'HOST' ? (
    <PeopleCard occasion={occasion} />
  ) : (
    <CohostNote occasion={occasion} />
  );
}
