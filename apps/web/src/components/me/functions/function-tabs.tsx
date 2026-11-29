'use client';

import { familyControllerView } from '@mela/api-client';
import { familyBookingSchema, type FamilyBooking, type Occasion } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { ReadStates } from '../ui/read-states';
import { useRead } from '../use-read';

import { FunctionBooking } from './function-booking';
import { functionTabs, type FunctionTab } from './function-console';
import { useFunction } from './function-context';
import { FunctionGuests } from './function-guests';
import { FunctionOverview } from './function-overview';
import { FunctionPeople } from './function-people';
import { MoneyCard } from './money-card';
import { PlanCard } from './plan-card';

type TabProps = { tab: FunctionTab; children: (occasion: Occasion) => ReactNode };

/** A tab this member can't see is not found, as the API would answer its reads. */
function Tab({ tab, children }: TabProps) {
  const t = useTranslations('me');
  const { occasion } = useFunction();

  if (!functionTabs(occasion).includes(tab)) {
    return <EmptyState title={t('missing')}>{t('missingHint')}</EmptyState>;
  }

  return <div className="flex max-w-3xl flex-col gap-6">{children(occasion)}</div>;
}

/** A palace booking's family page, by its function's id, which is the booking's (decision 1112). */
function useBookingPage(occasion: Occasion) {
  return useRead(
    occasion.venueBooked ? `booking:${occasion.id}` : null,
    () => familyControllerView({ client: browserApi, path: { bookingId: occasion.id } }),
    (data): FamilyBooking => familyBookingSchema.parse(data),
  );
}

/** A function's overview: its ceremonies, and for the host, cancelling it. */
export function OverviewTab() {
  return <Tab tab="overview">{() => <FunctionOverview />}</Tab>;
}

/** What has to be done, by whom and by when (K1.5), for every member to see. */
export function PlanTab() {
  return <Tab tab="plan">{(occasion) => <PlanCard occasion={occasion} />}</Tab>;
}

/** The households invited, their answers and passes, and sending their invitations. */
export function GuestsTab() {
  return <Tab tab="guests">{(occasion) => <FunctionGuests occasion={occasion} />}</Tab>;
}

/** The vendors the family added and what was agreed and paid (K1.6). */
export function MoneyTab() {
  return <Tab tab="money">{(occasion) => <MoneyCard occasion={occasion} />}</Tab>;
}

type PeopleProps = { occasion: Occasion };

function People({ occasion }: PeopleProps) {
  const booking = useBookingPage(occasion);

  if (!occasion.venueBooked) {
    return <FunctionPeople booking={null} occasion={occasion} />;
  }

  return (
    <ReadStates read={booking}>
      {(page) => (
        <FunctionPeople booking={page} occasion={occasion} onBookingChanged={booking.reload} />
      )}
    </ReadStates>
  );
}

/** Who helps run the function: its co-hosts, or a palace booking's trusted people. */
export function PeopleTab() {
  return <Tab tab="people">{(occasion) => <People occasion={occasion} />}</Tab>;
}

function Booking({ occasion }: PeopleProps) {
  const booking = useBookingPage(occasion);

  return <ReadStates read={booking}>{(page) => <FunctionBooking booking={page} />}</ReadStates>;
}

/** A palace booking's own page: the hall and day, and its money, as its family page held them. */
export function BookingTab() {
  return <Tab tab="booking">{(occasion) => <Booking occasion={occasion} />}</Tab>;
}
