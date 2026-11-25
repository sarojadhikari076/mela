'use client';

import { attempt, placesControllerAll } from '@mela/api-client';
import { placesSchema, type Language, type LocalLevel, type Places } from '@mela/contracts';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

/** A local level as a picker lists it: its own name, and the district it is in. */
export type PlaceOption = { id: number; name: string; district: string; wards: number };

export type PlaceBook = {
  options: (language: Language) => PlaceOption[];
  /** "Ward 4, Budhanilkantha, Kathmandu", or without the ward; null for one not on the list. */
  find: (
    localLevelId: number,
  ) => { level: LocalLevel; district: string; districtNe: string } | null;
};

let pending: Promise<Places | null> | null = null;

/** Fetched once a page, since it is the same for everyone and changes only with the map. */
function loadPlaces(): Promise<Places | null> {
  pending ??= attempt(() => placesControllerAll({ client: browserApi })).then((result) =>
    result.ok ? placesSchema.parse(result.data) : null,
  );

  return pending;
}

function bookOf(places: Places): PlaceBook {
  const districts = new Map(places.districts.map((district) => [district.id, district]));

  return {
    options: (language) =>
      places.localLevels
        .map((level) => {
          const district = districts.get(level.districtId);

          return {
            id: level.id,
            name: language === 'ne' ? level.nameNe : level.nameEn,
            district: (language === 'ne' ? district?.nameNe : district?.nameEn) ?? '',
            wards: level.wards,
          };
        })
        .toSorted((first, second) => first.name.localeCompare(second.name, language)),
    find: (localLevelId) => {
      const level = places.localLevels.find(({ id }) => id === localLevelId);
      const district = level && districts.get(level.districtId);

      return level && district
        ? { level, district: district.nameEn, districtNe: district.nameNe }
        : null;
    },
  };
}

/** Nepal's places for a picker or a place's name (decision 1107); null until they arrive. */
export function usePlaces(): PlaceBook | null {
  const [book, setBook] = useState<PlaceBook | null>(null);

  useEffect(() => {
    let isCurrent = true;

    void loadPlaces().then((places) => {
      if (isCurrent && places) {
        setBook(bookOf(places));
      }
    });

    return () => {
      isCurrent = false;
    };
  }, []);

  return book;
}
