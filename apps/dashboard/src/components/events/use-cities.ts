'use client';

import { organizerPlacesControllerCitiesOptions } from '@mela/api-client/query';
import type { DiscoveryCity } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';

import { browserApi } from '../../lib/browser/browser-api';

/** A day: the cities Mela lists in change by hand, from the platform console. */
const CITIES_STALE_MS = 24 * 60 * 60 * 1_000;

/**
 * The cities Mela lists events in, read through the query cache (decision 1070), so every event
 * form opened in a session shares one read, and a failed read is tried again. The list is a
 * convenience: without it the event is still placed by its address, so a failure shows nothing.
 */
export function useCities(organizationId: string): DiscoveryCity[] {
  const { data } = useQuery({
    ...organizerPlacesControllerCitiesOptions({
      client: browserApi,
      path: { orgId: organizationId },
    }),
    staleTime: CITIES_STALE_MS,
  });

  return data?.items ?? [];
}
