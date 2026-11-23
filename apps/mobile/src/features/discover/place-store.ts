import type { PublicCity } from '@mela/contracts';
import { useSyncExternalStore } from 'react';

import { PHONE } from '../../shared/phone';

import { defaultPlace, deviceTimeZone, EVERYWHERE, placeSchema, type Place } from './place';

const KEY = 'place';

/** What the phone kept, or null for nothing or anything it can no longer read. */
function read(): Place | null {
  try {
    const kept = PHONE.read(KEY);

    return kept === null ? null : (placeSchema.safeParse(JSON.parse(kept)).data ?? null);
  } catch {
    return null;
  }
}

let chosen: Place | null = read();
const listeners = new Set<() => void>();

/** The place this phone chose, kept with its other settings (decision 990), or null if none yet. */
function useChosenPlace(): Place | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => chosen,
  );
}

export function choosePlace(place: Place): void {
  chosen = place;
  PHONE.write(KEY, JSON.stringify(place));

  for (const listener of listeners) {
    listener();
  }
}

/**
 * Where Discover looks now: the phone's choice, else its default once the cities are known, else
 * everywhere if they can't be read. Null only while a phone with no choice waits for the cities.
 */
export function useDiscoverPlace(
  cities: readonly PublicCity[] | undefined,
  citiesFailed: boolean,
): Place | null {
  const chosen = useChosenPlace();

  if (chosen !== null) {
    return chosen;
  }

  if (cities !== undefined) {
    return defaultPlace(cities, deviceTimeZone());
  }

  return citiesFailed ? EVERYWHERE : null;
}
