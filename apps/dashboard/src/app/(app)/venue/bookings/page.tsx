import {
  BOOKING_STATUSES,
  bookingListQuerySchema,
  includesLine,
  roleCan,
  type BookingListQuery,
  type BookingStatus,
} from '@mela/contracts';
import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import type { Names } from '../../../../components/bookings/booking-rows';
import { BookingsList } from '../../../../components/bookings/bookings-list';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getBookings } from '../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../lib/server/session';
import { getVenueSetup } from '../../../../lib/server/venue';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.list');

  return { title: `${t('title')} · Mela` };
}

type BookingsPageProps = { searchParams: Promise<ListQuery> };

/**
 * A state's tab keeps the search and the hall, and starts at its first page in its own order.
 */
function tabHref({ q, hallId }: BookingListQuery, status?: BookingStatus): Route {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries({ q, hallId, status })) {
    if (value) {
      params.set(key, value);
    }
  }

  const query = params.toString();

  return query ? `/venue/bookings?${query}` : '/venue/bookings';
}

/**
 * A venue's enquiries and bookings (doc 22, P1d; decision 822), searched and paged on the server,
 * a tab a state. Logging a family is the page's one action.
 */
export default async function BookingsPage({ searchParams }: BookingsPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const query = readListParams(bookingListQuerySchema, await searchParams);
  const [t, setup, page] = await Promise.all([
    getTranslations('bookings.list'),
    getVenueSetup(organization.id),
    getBookings(organization.id, query),
  ]);

  if (!page || !setup) {
    notFound();
  }

  const names: Names = {
    halls: Object.fromEntries(setup.halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(setup.shifts.map(({ id, name }) => [id, name])),
  };
  const status = query.status ?? null;
  const tabs = [
    { href: tabHref(query), label: t('all'), count: page.counts.ALL, isCurrent: status === null },
    ...BOOKING_STATUSES.map((each) => ({
      href: tabHref(query, each),
      label: t(`tab.${each}`),
      count: page.counts[each],
      isCurrent: status === each,
    })),
  ];

  return (
    <BookingsList
      allHref={tabHref(query)}
      canWrite={roleCan(organization.role, 'write', 'Booking')}
      halls={setup.halls.map(({ id, name }) => ({ id, name }))}
      isSearched={Boolean(query.q ?? query.hallId)}
      names={names}
      organizationId={organization.id}
      page={page}
      status={status}
      tabs={tabs}
    />
  );
}
