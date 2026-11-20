'use client';

import { Label, ProgressBar } from '@heroui/react';
import { venueHeadcountControllerOfOptions } from '@mela/api-client/query';
import { headcountSchema, type Headcount } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';

/**
 * Often enough to watch a hall fill on the night, and rarely enough to cost nothing on the other
 * days. A tab out of sight doesn't ask at all.
 */
const ARRIVALS_POLL_MS = 20_000;

export type BookingArrivalsProps = {
  organizationId: string;
  bookingId: string;
  headcount: Headcount;
};

/**
 * "312 of 340 arrived" (doc 22, P2c; decision 933): the people the door has let in on the
 * households' passes, out of those the households said are coming, read again while the page is
 * open. Counts only, as the rest of the panel (rule 4). The booking page has forms, so it isn't
 * refreshed whole by the live stream (decision 230); this one figure asks for itself.
 */
export function BookingArrivals({ organizationId, bookingId, headcount }: BookingArrivalsProps) {
  const t = useTranslations('bookings.booking');
  const { data } = useQuery({
    ...venueHeadcountControllerOfOptions({
      client: browserApi,
      path: { orgId: organizationId, bookingId },
    }),
    initialData: headcount,
    refetchInterval: ARRIVALS_POLL_MS,
  });
  const { arrived, coming } = headcountSchema.parse(data);

  if (arrived === null) {
    return null;
  }

  return (
    <ProgressBar
      aria-label={t('guestsArrivedLabel')}
      maxValue={Math.max(coming, arrived, 1)}
      value={arrived}
    >
      <Label>{t('guestsArrived', { arrived, coming })}</Label>
      <ProgressBar.Output />
      <ProgressBar.Track>
        <ProgressBar.Fill />
      </ProgressBar.Track>
    </ProgressBar>
  );
}
