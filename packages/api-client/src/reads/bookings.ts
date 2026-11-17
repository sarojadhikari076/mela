import type { BookingStatus } from '@mela/contracts';

import { signedIn, unlessForbidden, unlessMissing, type ApiClient } from '../client.js';
import {
  bookingsControllerGet,
  bookingsControllerList,
  bookingsControllerMonth,
} from '../generated/sdk.gen.js';
import type {
  BookingDtoOutput,
  BookingListDtoOutput,
  CalendarDtoOutput,
} from '../generated/types.gen.js';

/** A Bikram Sambat month, 1 for Baisakh to 12 for Chaitra. */
type CalendarMonthArgs = { year: number; month: number };

/**
 * A venue's month of halls by date and shift (doc 22, P1d). Null for a role that can't read
 * bookings, and for an organisation that offers no venue (decision 670).
 */
export async function getVenueCalendar(
  client: ApiClient,
  cookie: string,
  orgId: string,
  { year, month }: CalendarMonthArgs,
): Promise<CalendarDtoOutput | null> {
  return unlessForbidden(
    'the calendar',
    await bookingsControllerMonth({
      ...signedIn(client, cookie),
      path: { orgId },
      query: { year, month },
    }),
  );
}

/** A venue's enquiries and bookings, newest first, or one state of them. */
export async function getBookings(
  client: ApiClient,
  cookie: string,
  orgId: string,
  status?: BookingStatus,
): Promise<BookingListDtoOutput | null> {
  return unlessForbidden(
    'the bookings',
    await bookingsControllerList({
      ...signedIn(client, cookie),
      path: { orgId },
      query: status ? { status } : {},
    }),
  );
}

/** One booking, or null when it isn't this venue's. */
export async function getBooking(
  client: ApiClient,
  cookie: string,
  orgId: string,
  bookingId: string,
): Promise<BookingDtoOutput | null> {
  return unlessMissing(
    'the booking',
    await bookingsControllerGet({ ...signedIn(client, cookie), path: { orgId, bookingId } }),
  );
}
