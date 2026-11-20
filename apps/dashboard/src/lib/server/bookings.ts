import {
  getApiClient,
  getBookingHeadcount as fetchBookingHeadcount,
  getBookingMoney as fetchBookingMoney,
  getMoneyDue as fetchMoneyDue,
  getTakings as fetchTakings,
  getBooking as fetchBooking,
  getBookings as fetchBookings,
  getVenueCalendar as fetchVenueCalendar,
} from '@mela/api-client';
import {
  bookingListSchema,
  bookingMoneySchema,
  bookingSchema,
  calendarSchema,
  headcountSchema,
  moneyDueSchema,
  takingsSchema,
  type BookingListQuery,
} from '@mela/contracts';
import { cache } from 'react';

import { getCookie } from './request-cookie';

/** A BS month of the venue's halls, or null for a role that may not read bookings (decision 671). */
export async function getVenueCalendar(organizationId: string, year: number, month: number) {
  const calendar = await fetchVenueCalendar(getApiClient(), await getCookie(), organizationId, {
    year,
    month,
  });

  return calendar && calendarSchema.parse(calendar);
}

/** A page of the bookings list, or null for a role that may not read bookings (decision 822). */
export async function getBookings(organizationId: string, query: BookingListQuery) {
  const list = await fetchBookings(getApiClient(), await getCookie(), organizationId, query);

  return list && bookingListSchema.parse(list);
}

/** One booking, read once per request: its page and its crumb both ask. Null when it isn't this venue's. */
export const getBooking = cache(async (organizationId: string, bookingId: string) => {
  const booking = await fetchBooking(getApiClient(), await getCookie(), organizationId, bookingId);

  return booking && bookingSchema.parse(booking);
});

/** A booking's schedule, payments and receipts, or null for a role that can't read them (P1f). */
export async function getBookingMoney(organizationId: string, bookingId: string) {
  const money = await fetchBookingMoney(
    getApiClient(),
    await getCookie(),
    organizationId,
    bookingId,
  );

  return money && bookingMoneySchema.parse(money);
}

/** The family's expected headcount, counts only (P2b, rule 4). */
export async function getBookingHeadcount(organizationId: string, bookingId: string) {
  const headcount = await fetchBookingHeadcount(
    getApiClient(),
    await getCookie(),
    organizationId,
    bookingId,
  );

  return headcount && headcountSchema.parse(headcount);
}

/** Takings by cashier over Nepal days, `YYYY-MM-DD` (decision 724). */
export async function getTakings(organizationId: string, from: string, to: string) {
  const takings = await fetchTakings(getApiClient(), await getCookie(), organizationId, {
    from,
    to,
  });

  return takings && takingsSchema.parse(takings);
}

/** What the venue's bookings owe on instalments due by a day (decision 726). */
export async function getMoneyDue(organizationId: string, by: string) {
  const due = await fetchMoneyDue(getApiClient(), await getCookie(), organizationId, by);

  return due && moneyDueSchema.parse(due);
}
