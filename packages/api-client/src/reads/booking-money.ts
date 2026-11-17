import { signedIn, unlessForbidden, type ApiClient } from '../client.js';
import {
  bookingPaymentsControllerMoney,
  bookingPaymentsControllerMoneyDue,
  bookingPaymentsControllerTakings,
} from '../generated/sdk.gen.js';
import type {
  BookingMoneyDtoOutput,
  MoneyDueDtoOutput,
  TakingsDtoOutput,
} from '../generated/types.gen.js';

/**
 * A booking's schedule, payments and receipts (doc 22, P1f). Null for a role that can't read them
 * (decision 671), and for a booking that isn't this venue's.
 */
export async function getBookingMoney(
  client: ApiClient,
  cookie: string,
  orgId: string,
  bookingId: string,
): Promise<BookingMoneyDtoOutput | null> {
  const reply = await bookingPaymentsControllerMoney({
    ...signedIn(client, cookie),
    path: { orgId, bookingId },
  });

  return reply.response?.status === 404 ? null : unlessForbidden('the booking’s money', reply);
}

type TakingsDays = { from: string; to: string };

/** A venue's takings by cashier over some days, `YYYY-MM-DD` in Nepal (decision 724). */
export async function getTakings(
  client: ApiClient,
  cookie: string,
  orgId: string,
  { from, to }: TakingsDays,
): Promise<TakingsDtoOutput | null> {
  return unlessForbidden(
    'the takings',
    await bookingPaymentsControllerTakings({
      ...signedIn(client, cookie),
      path: { orgId },
      query: { from, to },
    }),
  );
}

/** What a venue's bookings owe on instalments due by a day (decision 726). */
export async function getMoneyDue(
  client: ApiClient,
  cookie: string,
  orgId: string,
  by: string,
): Promise<MoneyDueDtoOutput | null> {
  return unlessForbidden(
    'money due',
    await bookingPaymentsControllerMoneyDue({
      ...signedIn(client, cookie),
      path: { orgId },
      query: { by },
    }),
  );
}
