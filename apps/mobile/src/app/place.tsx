import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { PlaceSheet } from '../features/discover/place-sheet';
import { choosePlace, useDiscoverPlace } from '../features/discover/place-store';
import { citiesQuery } from '../shared/public-events';

/** Choosing where Discover looks, a sheet over it; the choice stays with this phone. */
export default function PlaceRoute() {
  const router = useRouter();
  const cities = useQuery(citiesQuery);

  return (
    <PlaceSheet
      cities={cities.data}
      current={useDiscoverPlace(cities.data, cities.isError)}
      onChoose={(place) => {
        choosePlace(place);
        router.back();
      }}
    />
  );
}
