import {
  attempt,
  platformDiscoveryControllerAddCity,
  platformDiscoveryControllerChangeCity,
} from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { CityForm } from '../features/console/city-form';
import { CONSOLE_KEY } from '../features/console/console-queries';
import { discoveryQuery } from '../features/console/platform-queries';
import { useProblem } from '../shared/problem';
import { api } from '../shared/session';
import { SheetPage, SheetWaiting } from '../shared/sheet-page';

/** A city added or changed (decision 1032): a page sheet. */
export default function ConsoleCityRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();
  const discovery = useQuery(discoveryQuery);
  const city = discovery.data?.cities.find((candidate) => candidate.id === id);

  if (id !== undefined && city === undefined) {
    return <SheetWaiting />;
  }

  return (
    <SheetPage title={city === undefined ? 'Add a city' : city.name}>
      <CityForm
        city={city}
        onSave={async (body) => {
          const result = await attempt(() =>
            city === undefined
              ? platformDiscoveryControllerAddCity({ client: api, body })
              : platformDiscoveryControllerChangeCity({ client: api, path: { id: city.id }, body }),
          );

          if (!result.ok) {
            return sayProblem(result);
          }

          await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
          toast.show({ variant: 'success', label: `${body.name} is saved` });
          router.back();

          return null;
        }}
      />
    </SheetPage>
  );
}
