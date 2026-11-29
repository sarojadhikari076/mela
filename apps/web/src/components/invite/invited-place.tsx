'use client';

import type { InvitedFunction } from '@mela/contracts';

import { useFunctionWords } from '../me/functions/function-words';
import { usePlaces } from '../me/functions/use-places';

export type InvitedPlaceProps = { invited: Pick<InvitedFunction, 'setting' | 'place'> };

/**
 * Where a function at home is, "Ward 4, Budhanilkantha, Kathmandu", named from Mela's list of
 * places in the browser, as a household's own invitation names it; the setting until it loads.
 */
export function InvitedPlace({ invited }: InvitedPlaceProps) {
  const words = useFunctionWords();
  const book = usePlaces();

  return <>{words.place(invited, book)}</>;
}
