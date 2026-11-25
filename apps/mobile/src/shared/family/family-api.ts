import {
  attempt,
  familyAbroadControllerRead,
  familyControllerList,
  familyControllerView,
  giftsControllerRead,
  type Attempt,
} from '@mela/api-client';
import { familyFailure, type FamilyFailure } from '@mela/buyer-core';
import {
  abroadSettingsSchema,
  familyBookingListSchema,
  familyBookingSchema,
  giftLedgerSchema,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';
import type { z } from 'zod';

import { api } from '../session';

/** A family call the API refused or nobody answered, with what that means for the page. */
export class FamilyCallFailed extends Error {
  readonly status: number | null;
  readonly code: string | null;
  readonly failure: FamilyFailure;

  constructor(status: number | null, code: string | null) {
    super(`The family's call answered ${String(status ?? 'nothing')}`);
    this.name = 'FamilyCallFailed';
    this.status = status;
    this.code = code;
    this.failure = familyFailure(status);
  }
}

/** What a failed read means: signed out, a page not there, or no answer. */
export const failureOf = (error: unknown): FamilyFailure =>
  error instanceof FamilyCallFailed ? error.failure : 'unreachable';

/** One call, parsed by its contract, or thrown as what the page should say. */
export async function read<Schema extends z.ZodType>(
  call: () => Promise<Attempt<unknown>>,
  schema: Schema,
): Promise<z.infer<Schema>> {
  const result = await call();

  if (!result.ok) {
    throw new FamilyCallFailed(result.status, result.code);
  }

  return schema.parse(result.data);
}

/** A refusal is the answer; only no answer, or a server failing, is worth asking again. */
export const retryUnlessRefused = (count: number, error: unknown) =>
  failureOf(error) === 'unreachable' && count < 2;

/**
 * Every family read, on the signed-in account's session (decision 1127), which reaches what the
 * account's proved mobiles are on (decision 1124). Each account keeps its answers in its own
 * database (decision 994), so the keys need not name it.
 */
export const familyKeys = {
  all: ['family'] as const,
  list: ['family', 'list'] as const,
  booking: (id: string) => ['family', 'booking', id] as const,
  guests: (id: string) => ['family', 'guests', id] as const,
  ledger: (id: string) => ['family', 'ledger', id] as const,
  abroad: (id: string) => ['family', 'abroad', id] as const,
};

/** Every palace function the account's mobiles reach, at any venue, the soonest first. */
export const familyListQuery = queryOptions({
  queryKey: familyKeys.list,
  queryFn: () =>
    read(() => attempt(() => familyControllerList({ client: api })), familyBookingListSchema).then(
      ({ bookings }) => bookings,
    ),
  retry: retryUnlessRefused,
});

/** One function as the account reads it: the host sees everything, a delegate what they may. */
export const familyBookingQuery = (bookingId: string) =>
  queryOptions({
    queryKey: familyKeys.booking(bookingId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            familyControllerView({
              client: api,
              path: { bookingId },
            }),
          ),
        familyBookingSchema,
      ),
    retry: retryUnlessRefused,
  });

/** The sagun ledger, for the host and `GIFTS`, on a mobile proved in the last day (decision 955). */
export const giftLedgerQuery = (bookingId: string) =>
  queryOptions({
    queryKey: familyKeys.ledger(bookingId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            giftsControllerRead({
              client: api,
              path: { bookingId },
            }),
          ),
        giftLedgerSchema,
      ),
    retry: retryUnlessRefused,
  });

/** The host's page from abroad, its blessings waiting first (decision 958). */
export const abroadSettingsQuery = (bookingId: string) =>
  queryOptions({
    queryKey: familyKeys.abroad(bookingId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            familyAbroadControllerRead({
              client: api,
              path: { bookingId },
            }),
          ),
        abroadSettingsSchema,
      ),
    retry: retryUnlessRefused,
  });
