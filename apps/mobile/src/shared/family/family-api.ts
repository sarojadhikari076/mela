import {
  accountControllerFamilySessions,
  attempt,
  familyAbroadControllerRead,
  familyControllerList,
  familyControllerView,
  familyGuestsControllerGuests,
  giftsControllerRead,
  type Attempt,
} from '@mela/api-client';
import { familyFailure, type FamilyFailure } from '@mela/buyer-core';
import {
  abroadSettingsSchema,
  accountFamilySessionsSchema,
  FAMILY_TOKEN_HEADER,
  familyBookingListSchema,
  familyBookingSchema,
  familyGuestsSchema,
  giftLedgerSchema,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';
import type { z } from 'zod';

import { api } from '../session';

import type { FamilyProof } from './kept-proofs';

/** The header the family's proof goes in, so no address or log ever holds it (decision 923). */
export const familyHeaders = (token: string) => ({ [FAMILY_TOKEN_HEADER]: token });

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

/** What a failed read means: a refusal of the proof, a page not there, or no answer. */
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
 * Each family read is kept by the number that opened it, not by its proof: the account mints a
 * fresh proof each time it's asked, and a key with the proof in it would never be read again.
 */
export const familyKeys = {
  all: ['family'] as const,
  ofPhone: (phone: string) => ['family', phone] as const,
  list: (phone: string) => ['family', phone, 'list'] as const,
  booking: (phone: string, id: string) => ['family', phone, 'booking', id] as const,
  guests: (phone: string, id: string) => ['family', phone, 'guests', id] as const,
  ledger: (phone: string, id: string) => ['family', phone, 'ledger', id] as const,
  abroad: (phone: string, id: string) => ['family', phone, 'abroad', id] as const,
};

/** A proof for each of the account's proved mobiles a palace booking knows (decision 923). */
export const accountFamilySessionsQuery = queryOptions({
  queryKey: ['account', 'family-sessions'],
  queryFn: async () => {
    const result = await attempt(() => accountControllerFamilySessions({ client: api }));

    if (!result.ok) {
      throw new FamilyCallFailed(result.status, result.code);
    }

    return accountFamilySessionsSchema.parse(result.data).items;
  },
});

/** Every function a number reaches, at any venue, the soonest first. */
export const familyListQuery = ({ phone, token }: FamilyProof) =>
  queryOptions({
    queryKey: familyKeys.list(phone),
    queryFn: () =>
      read(
        () => attempt(() => familyControllerList({ client: api, headers: familyHeaders(token) })),
        familyBookingListSchema,
      ).then(({ bookings }) => bookings),
    retry: retryUnlessRefused,
  });

/** One function as this number reads it: the host sees everything, a delegate what they may. */
export const familyBookingQuery = ({ phone, token }: FamilyProof, bookingId: string) =>
  queryOptions({
    queryKey: familyKeys.booking(phone, bookingId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            familyControllerView({
              client: api,
              path: { bookingId },
              headers: familyHeaders(token),
            }),
          ),
        familyBookingSchema,
      ),
    retry: retryUnlessRefused,
  });

/** The households and the headcount, for the host and a delegate with `GUESTS`. */
export const familyGuestsQuery = ({ phone, token }: FamilyProof, bookingId: string) =>
  queryOptions({
    queryKey: familyKeys.guests(phone, bookingId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            familyGuestsControllerGuests({
              client: api,
              path: { bookingId },
              headers: familyHeaders(token),
            }),
          ),
        familyGuestsSchema,
      ),
    retry: retryUnlessRefused,
  });

/** The sagun ledger, for the host and `GIFTS`, on a proof from the last day (decision 955). */
export const giftLedgerQuery = ({ phone, token }: FamilyProof, bookingId: string) =>
  queryOptions({
    queryKey: familyKeys.ledger(phone, bookingId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            giftsControllerRead({
              client: api,
              path: { bookingId },
              headers: familyHeaders(token),
            }),
          ),
        giftLedgerSchema,
      ),
    retry: retryUnlessRefused,
  });

/** The host's page from abroad, its blessings waiting first (decision 958). */
export const abroadSettingsQuery = ({ phone, token }: FamilyProof, bookingId: string) =>
  queryOptions({
    queryKey: familyKeys.abroad(phone, bookingId),
    queryFn: () =>
      read(
        () =>
          attempt(() =>
            familyAbroadControllerRead({
              client: api,
              path: { bookingId },
              headers: familyHeaders(token),
            }),
          ),
        abroadSettingsSchema,
      ),
    retry: retryUnlessRefused,
  });
