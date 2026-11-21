import {
  bookingPaymentsControllerMoney,
  bookingsControllerGet,
  bookingsControllerList,
  venueControllerSetup,
} from '@mela/api-client';
import {
  bookingListSchema,
  bookingMoneySchema,
  bookingSchema,
  venueSetupSchema,
  type BookingList,
  type BookingMoney,
  type BookingStatus,
  type BookingView,
  type VenueSetup,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';
import { venueKey } from '../../shared/venue-call';

/** What the list is cut to: a search by name or number, and one state or all. */
export type BookingsFilter = { q: string; status: BookingStatus | null };

const PAGE_SIZE = 25;

/**
 * A venue's enquiries and bookings, a page of 25 at a time as the list scrolls (decision 822).
 * Each page carries the counts for the state tags, with the search applied. Kept on the phone, so
 * the list last seen opens offline.
 */
export function bookingsQuery(organizationId: string, { q, status }: BookingsFilter) {
  return infiniteQueryOptions({
    queryKey: [...venueKey(organizationId), 'bookings', { q, status }] as const,
    queryFn: async ({ pageParam }): Promise<BookingList> => {
      const { data } = await bookingsControllerList({
        client: api,
        path: { orgId: organizationId },
        query: {
          page: pageParam,
          pageSize: PAGE_SIZE,
          ...(q !== '' && { q }),
          ...(status !== null && { status }),
        },
        throwOnError: true,
      });

      return bookingListSchema.parse(data);
    },
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
}

/**
 * One booking, with its appointments and the slots it waits on. Kept on the phone: M2's exit
 * test opens the booking last seen offline.
 */
export function bookingQuery(organizationId: string, bookingId: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'booking', bookingId] as const,
    queryFn: async (): Promise<BookingView> => {
      const { data } = await bookingsControllerGet({
        client: api,
        path: { orgId: organizationId, bookingId },
        throwOnError: true,
      });

      return bookingSchema.parse(data);
    },
  });
}

/** The venue's halls, shifts and terms, which name a booking's slot. */
export function venueSetupQuery(organizationId: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'setup'] as const,
    queryFn: async (): Promise<VenueSetup> => {
      const { data } = await venueControllerSetup({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return venueSetupSchema.parse(data);
    },
  });
}

/** Statuses the API answers for a role that may not read a booking's money, or none of it. */
const NOT_YOURS = new Set([403, 404]);

/**
 * A booking's schedule, payments and receipts (doc 22, P1f), or null for a role that may not read
 * them (decision 671). Kept on the phone with the booking.
 */
export function bookingMoneyQuery(organizationId: string, bookingId: string) {
  return queryOptions({
    queryKey: [...venueKey(organizationId), 'booking', bookingId, 'money'] as const,
    queryFn: async (): Promise<BookingMoney | null> => {
      const { data, response } = await bookingPaymentsControllerMoney({
        client: api,
        path: { orgId: organizationId, bookingId },
      });

      const status = response?.status ?? 0;

      if (NOT_YOURS.has(status)) {
        return null;
      }

      if (!response?.ok) {
        throw new Error(`The booking's money answered ${String(status)}`);
      }

      return bookingMoneySchema.parse(data);
    },
  });
}
