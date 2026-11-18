'use client';

import { organizerPlacesControllerCities } from '@mela/api-client';
import type { DiscoveryCity } from '@mela/contracts';
import { useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

/** The cities Mela lists events in, read once when the form opens. */
export function useCities(organizationId: string): DiscoveryCity[] {
  const [cities, setCities] = useState<DiscoveryCity[]>([]);

  useEffect(() => {
    void organizerPlacesControllerCities({
      client: browserApi,
      path: { orgId: organizationId },
    })
      .then(({ data }) => {
        setCities(data?.items ?? []);
      })
      // The list is a convenience: without it the event is still placed by its address.
      .catch(() => undefined);
  }, [organizationId]);

  return cities;
}
