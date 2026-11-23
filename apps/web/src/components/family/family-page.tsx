'use client';

import { ArrowLeft, CircleExclamation } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Skeleton } from '@heroui/react';
import { attempt, familyControllerList, familyControllerView } from '@mela/api-client';
import { familyFailure } from '@mela/buyer-core';
import {
  familyBookingListSchema,
  familyBookingSchema,
  type FamilyBooking,
  type FamilyBookingSummary,
} from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { Link } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { FamilyAbroadCard } from '../abroad/family-abroad-card';
import { FamilyGiftsCard } from '../gifts/family-gifts-card';

import { FamilyDelegates } from './family-delegates';
import { FamilyGate } from './family-gate';
import { FamilyGuests } from './family-guests';
import { FamilyHeadcount } from './family-headcount';
import { BookingHeader } from './family-header';
import { FamilyMoneyPanel } from './family-money';
import { familyHeaders } from './family-session';
import { useFamilyData, type FamilyLoaded } from './use-family-data';

type GateProps = { title: string; onProved: (token: string) => void };

/** The heading, the intro and the gate, for a phone that hasn't proved its number. */
function Gate({ title, onProved }: GateProps) {
  const t = useTranslations('family.gate');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading className="text-2xl font-bold" level={1}>
          {title}
        </Heading>
        <Paragraph className="text-muted">{t('intro')}</Paragraph>
      </div>
      <FamilyGate onProved={onProved} />
    </div>
  );
}

/** The page's placeholder while it loads, and while the countries Mela texts stream in. */
export function FamilyLoading() {
  const t = useTranslations('family');

  return <Skeleton aria-label={t('loading')} className="h-96 w-full rounded-2xl" />;
}

type UnreachableProps = { onRetry: () => void };

function Unreachable({ onRetry }: UnreachableProps) {
  const t = useTranslations('family');

  return (
    <EmptyState
      action={
        <Button variant="secondary" onPress={onRetry}>
          {t('gate.open')}
        </Button>
      }
      icon={CircleExclamation}
      title={t('unreachable')}
    />
  );
}

type SignOutProps = { onSignOut: () => void };

function SignOut({ onSignOut }: SignOutProps) {
  const t = useTranslations('family');

  return (
    <Button className="self-start" size="sm" variant="tertiary" onPress={onSignOut}>
      {t('signOut')}
    </Button>
  );
}

type FamilyBookingViewProps = {
  booking: FamilyBooking;
  token: string;
  onChanged: () => void;
  onSignOut: () => void;
};

/** One function: where and when, its money for whoever may see it, and the host's delegates. */
function FamilyBookingView({ booking, token, onChanged, onSignOut }: FamilyBookingViewProps) {
  const t = useTranslations('family');
  const { access, money, delegates } = booking;

  return (
    <div className="flex flex-col gap-5">
      <BookingHeader booking={booking}>
        {booking.plates !== null && (
          <Paragraph size="sm">{t('plates', { plates: booking.plates })}</Paragraph>
        )}
        {access.role === 'DELEGATE' && access.name && (
          <Paragraph className="text-muted" size="sm">
            {t('asDelegate', { name: access.name })}
          </Paragraph>
        )}
      </BookingHeader>
      {money ? (
        <FamilyMoneyPanel money={money} />
      ) : (
        <Paragraph className="text-muted" size="sm">
          {t('money.hidden')}
        </Paragraph>
      )}
      {access.permissions.includes('GUESTS') ? (
        <FamilyGuests booking={booking} token={token} onChanged={onChanged} />
      ) : (
        booking.headcount.households > 0 && <FamilyHeadcount headcount={booking.headcount} />
      )}
      <FamilyGiftsCard booking={booking} />
      <FamilyAbroadCard booking={booking} />
      {delegates && (
        <FamilyDelegates
          booking={booking}
          delegates={delegates}
          token={token}
          onChanged={onChanged}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm" href="/f">
          {t('allBookings')}
        </Link>
        <SignOut onSignOut={onSignOut} />
      </div>
    </div>
  );
}

/**
 * The family's page (doc 22, P2a), at `/ne/f/<booking>`: the function, its money and receipts by
 * BS date, and for the host, the people they trust. Opened by the number's proof on this phone, or
 * by a code texted to it; a booking the number doesn't reach looks like one that isn't there.
 */
export function FamilyBookingPage() {
  const t = useTranslations('family');
  const { bookingId } = useParams<{ bookingId: string }>();
  const load = useCallback(
    async (token: string): Promise<FamilyLoaded<FamilyBooking>> => {
      const result = await attempt(() =>
        familyControllerView({
          client: browserApi,
          path: { bookingId },
          headers: familyHeaders(token),
        }),
      );

      return result.ok
        ? { state: 'ready', data: familyBookingSchema.parse(result.data) }
        : { state: familyFailure(result.status) };
    },
    [bookingId],
  );
  const { token, loaded, proved, reload, signOut } = useFamilyData(load);

  switch (loaded.state) {
    case 'loading':
      return <FamilyLoading />;
    case 'gate':
      return <Gate title={t('gate.title')} onProved={proved} />;
    case 'unreachable':
      return <Unreachable onRetry={reload} />;
    case 'missing':
      return (
        <EmptyState
          action={
            <Button variant="secondary" onPress={signOut}>
              <ArrowLeft aria-hidden />
              {t('anotherNumber')}
            </Button>
          }
          icon={CircleExclamation}
          title={t('missing')}
        >
          {t('missingHint')}
        </EmptyState>
      );
    case 'ready':
      return (
        <FamilyBookingView
          booking={loaded.data}
          token={token ?? ''}
          onChanged={reload}
          onSignOut={signOut}
        />
      );
  }
}

type FamilyBookingListProps = { bookings: FamilyBookingSummary[]; onSignOut: () => void };

function FamilyBookingList({ bookings, onSignOut }: FamilyBookingListProps) {
  const t = useTranslations('family');

  return (
    <div className="flex flex-col gap-5">
      <Heading className="text-2xl font-bold" level={1}>
        {t('allBookings')}
      </Heading>
      {bookings.length === 0 ? (
        <EmptyState icon={CircleExclamation} title={t('none')}>
          {t('noneHint')}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {bookings.map((booking) => (
            <li key={booking.id}>
              <Link
                className="block rounded-2xl border border-separator p-4 transition-colors hover:bg-default"
                href={`/f/${booking.id}`}
              >
                <BookingHeader booking={booking} level={2} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <SignOut onSignOut={onSignOut} />
    </div>
  );
}

/** `/ne/f`: every function the proved number reaches, at any venue, the soonest first. */
export function FamilyBookingsPage() {
  const t = useTranslations('family');
  const load = useCallback(async (token: string): Promise<FamilyLoaded<FamilyBookingSummary[]>> => {
    const result = await attempt(() =>
      familyControllerList({ client: browserApi, headers: familyHeaders(token) }),
    );

    return result.ok
      ? { state: 'ready', data: familyBookingListSchema.parse(result.data).bookings }
      : { state: familyFailure(result.status) };
  }, []);
  const { loaded, proved, reload, signOut } = useFamilyData(load);

  switch (loaded.state) {
    case 'loading':
      return <FamilyLoading />;
    case 'gate':
      return <Gate title={t('gate.listTitle')} onProved={proved} />;
    case 'unreachable':
    case 'missing':
      return <Unreachable onRetry={reload} />;
    case 'ready':
      return <FamilyBookingList bookings={loaded.data} onSignOut={signOut} />;
  }
}
