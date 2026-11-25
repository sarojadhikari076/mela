import {
  attempt,
  familyGuestsControllerAdd,
  familyGuestsControllerChange,
  familyGuestsControllerGuests,
  familyGuestsControllerRemove,
  familyGuestsControllerText,
  occasionGuestsControllerAdd,
  occasionGuestsControllerChange,
  occasionGuestsControllerGuests,
  occasionGuestsControllerRemove,
  occasionGuestsControllerText,
  type Attempt,
} from '@mela/api-client';
import { familyGuestsSchema, type HouseholdInput } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';
import type { Href } from 'expo-router';

import { api } from '../session';

import { familyHeaders, familyKeys, read, retryUnlessRefused } from './family-api';
import type { FamilyProof } from './kept-proofs';
import { occasionKeys } from './occasions-api';

type Call = Promise<Attempt<unknown>>;

/**
 * A guest list's calls (decision 1121): the family page's, by a palace booking, or a function's
 * own, for one no venue booked. The guests screen, its sheet and its actions use whichever they
 * are given.
 */
export type GuestsCalls = {
  /** The guests' own key first, then every read a change to them should refresh. */
  keys: readonly (readonly string[])[];
  read: () => Call;
  add: (body: HouseholdInput) => Call;
  change: (householdId: string, body: HouseholdInput) => Call;
  remove: (householdId: string) => Call;
  text: (householdId: string) => Call;
  /** The sheet that invites a household, or changes one. */
  sheet: (householdId?: string) => Href;
};

export function familyPageGuests({ phone, token }: FamilyProof, bookingId: string): GuestsCalls {
  const headers = familyHeaders(token);
  const at = (householdId: string) => ({ bookingId, householdId });

  return {
    keys: [familyKeys.guests(phone, bookingId), familyKeys.booking(phone, bookingId)],
    read: () =>
      attempt(() => familyGuestsControllerGuests({ client: api, path: { bookingId }, headers })),
    add: (body) =>
      attempt(() => familyGuestsControllerAdd({ client: api, path: { bookingId }, headers, body })),
    change: (id, body) =>
      attempt(() => familyGuestsControllerChange({ client: api, path: at(id), headers, body })),
    remove: (id) =>
      attempt(() => familyGuestsControllerRemove({ client: api, path: at(id), headers })),
    text: (id) => attempt(() => familyGuestsControllerText({ client: api, path: at(id), headers })),
    sheet: (householdId) => ({
      pathname: '/function/[id]/household',
      params: { id: bookingId, ...(householdId && { householdId }) },
    }),
  };
}

export function functionGuests({ phone, token }: FamilyProof, occasionId: string): GuestsCalls {
  const headers = familyHeaders(token);
  const at = (householdId: string) => ({ occasionId, householdId });

  return {
    keys: [occasionKeys.guests(phone, occasionId)],
    read: () =>
      attempt(() => occasionGuestsControllerGuests({ client: api, path: { occasionId }, headers })),
    add: (body) =>
      attempt(() =>
        occasionGuestsControllerAdd({ client: api, path: { occasionId }, headers, body }),
      ),
    change: (id, body) =>
      attempt(() => occasionGuestsControllerChange({ client: api, path: at(id), headers, body })),
    remove: (id) =>
      attempt(() => occasionGuestsControllerRemove({ client: api, path: at(id), headers })),
    text: (id) =>
      attempt(() => occasionGuestsControllerText({ client: api, path: at(id), headers })),
    sheet: (householdId) => ({
      pathname: '/occasion/[id]/household',
      params: { id: occasionId, ...(householdId && { householdId }) },
    }),
  };
}

/** The households and the headcount, for the host and whoever has `GUESTS`. */
export const guestsQuery = (calls: GuestsCalls) =>
  queryOptions({
    queryKey: calls.keys[0] ?? [],
    queryFn: () => read(calls.read, familyGuestsSchema),
    retry: retryUnlessRefused,
  });
