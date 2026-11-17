import {
  getApiClient,
  getBooking as fetchBooking,
  getBookings as fetchBookings,
  getVenueCalendar as fetchVenueCalendar,
} from '@mela/api-client';
import {
  bookingListSchema,
  bookingSchema,
  calendarSchema,
  type BookingStatus,
} from '@mela/contracts';

import { getCookie } from './request-cookie';

/** A BS month of the venue's halls, or null for a role that may not read bookings (decision 671). */
export async function getVenueCalendar(organizationId: string, year: number, month: number) {
  const calendar = await fetchVenueCalendar(getApiClient(), await getCookie(), organizationId, {
    year,
    month,
  });

  return calendar && calendarSchema.parse(calendar);
}

export async function getBookings(organizationId: string, status?: BookingStatus) {
  const list = await fetchBookings(getApiClient(), await getCookie(), organizationId, status);

  return list && bookingListSchema.parse(list);
}

/** Null when it isn't this venue's booking. */
export async function getBooking(organizationId: string, bookingId: string) {
  const booking = await fetchBooking(getApiClient(), await getCookie(), organizationId, bookingId);

  return booking && bookingSchema.parse(booking);
}
