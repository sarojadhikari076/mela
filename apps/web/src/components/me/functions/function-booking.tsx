'use client';

import { ChevronRight } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import type { FamilyBooking } from '@mela/contracts';
import { digitsIn } from '@mela/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { AppLink } from '../../app-link';

import { BookingHeader } from './family-header';
import { FamilyMoneyPanel } from './family-money';
import { FUNCTION_CARD } from './function-card-class';

export type FunctionBookingProps = { booking: FamilyBooking };

/**
 * A palace booking's own page in its function's console: the venue, hall and day, the plates,
 * what is agreed, paid and still owed with every receipt (P2a), for whoever may see the money.
 * The sagun book and the page from abroad keep their own pages, opened by the family's proof,
 * until Phase A's A6.
 */
export function FunctionBooking({ booking }: FunctionBookingProps) {
  const t = useTranslations('family');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const { access, money } = booking;
  const isHost = access.role === 'HOST';

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <section className={FUNCTION_CARD}>
        <BookingHeader booking={booking} level={2}>
          {booking.plates !== null && (
            <Paragraph size="sm">
              {t('plates', { plates: booking.plates, shown: digitsIn(booking.plates, language) })}
            </Paragraph>
          )}
        </BookingHeader>
      </section>
      {money ? (
        <FamilyMoneyPanel money={money} />
      ) : (
        <Paragraph className="text-muted" size="sm">
          {t('money.hidden')}
        </Paragraph>
      )}
      {isHost && (
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {(['gifts', 'abroad'] as const).map((page) => (
            <AppLink
              key={page}
              className="inline-flex min-h-11 items-center gap-1 text-sm text-link"
              href={`/f/${booking.id}/${page}`}
            >
              {t(`onStorefront.${page}`)}
              <ChevronRight aria-hidden className="size-3.5" />
            </AppLink>
          ))}
        </div>
      )}
    </div>
  );
}
