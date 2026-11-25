import {
  occasionGuestsControllerAdd,
  occasionGuestsControllerGuests,
  occasionGuestsControllerRemove,
  occasionGuestsControllerText,
  type attempt,
} from '@mela/api-client';
import type { HouseholdInput } from '@mela/contracts';

import { browserApi } from '../../lib/browser/browser-api';

/** One API call, as `attempt` takes it. */
type Call = Parameters<typeof attempt>[0];

/**
 * The guest list's calls (decision 1121), on a function's own routes since Mine (decision 1125),
 * for a palace booking's function as for one at home. The list, its rows and its form take them.
 */
export type GuestsCalls = {
  read: Call;
  add: (body: HouseholdInput) => Call;
  remove: (householdId: string) => Call;
  text: (householdId: string) => Call;
};

/** A function's own guest list, for any function, a palace booking's included (decision 1121). */
export function functionGuests(occasionId: string): GuestsCalls {
  const at = (householdId: string) => ({ occasionId, householdId });

  return {
    read: () => occasionGuestsControllerGuests({ client: browserApi, path: { occasionId } }),
    add: (body) => () =>
      occasionGuestsControllerAdd({ client: browserApi, path: { occasionId }, body }),
    remove: (id) => () => occasionGuestsControllerRemove({ client: browserApi, path: at(id) }),
    text: (id) => () => occasionGuestsControllerText({ client: browserApi, path: at(id) }),
  };
}
