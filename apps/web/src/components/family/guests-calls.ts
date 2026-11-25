import {
  familyGuestsControllerAdd,
  familyGuestsControllerGuests,
  familyGuestsControllerRemove,
  familyGuestsControllerText,
  occasionGuestsControllerAdd,
  occasionGuestsControllerGuests,
  occasionGuestsControllerRemove,
  occasionGuestsControllerText,
  type attempt,
} from '@mela/api-client';
import type { HouseholdInput } from '@mela/contracts';

import { browserApi } from '../../lib/browser-api';

import { familyHeaders } from './family-session';

/** One API call, as `attempt` takes it. */
type Call = Parameters<typeof attempt>[0];

/**
 * The guest list's calls (decision 1121): the family page's, by a palace booking, or a function's
 * own, for any function. The list, its rows and its form use whichever they are given.
 */
export type GuestsCalls = {
  read: Call;
  add: (body: HouseholdInput) => Call;
  remove: (householdId: string) => Call;
  text: (householdId: string) => Call;
};

export function familyPageGuests(bookingId: string, token: string): GuestsCalls {
  const headers = familyHeaders(token);
  const at = (householdId: string) => ({ bookingId, householdId });

  return {
    read: () => familyGuestsControllerGuests({ client: browserApi, path: { bookingId }, headers }),
    add: (body) => () =>
      familyGuestsControllerAdd({ client: browserApi, path: { bookingId }, headers, body }),
    remove: (id) => () =>
      familyGuestsControllerRemove({ client: browserApi, path: at(id), headers }),
    text: (id) => () => familyGuestsControllerText({ client: browserApi, path: at(id), headers }),
  };
}

export function functionGuests(occasionId: string, token: string): GuestsCalls {
  const headers = familyHeaders(token);
  const at = (householdId: string) => ({ occasionId, householdId });

  return {
    read: () =>
      occasionGuestsControllerGuests({ client: browserApi, path: { occasionId }, headers }),
    add: (body) => () =>
      occasionGuestsControllerAdd({ client: browserApi, path: { occasionId }, headers, body }),
    remove: (id) => () =>
      occasionGuestsControllerRemove({ client: browserApi, path: at(id), headers }),
    text: (id) => () => occasionGuestsControllerText({ client: browserApi, path: at(id), headers }),
  };
}
