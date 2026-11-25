import { attempt, placesControllerAll } from '@mela/api-client';
import { placesSchema } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { read } from './family/family-api';
import { api } from './session';

/** Nepal's provinces, districts and local levels (decision 1107): the same for everyone, for days. */
export const placesQuery = queryOptions({
  queryKey: ['places'] as const,
  queryFn: () => read(() => attempt(() => placesControllerAll({ client: api })), placesSchema),
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: Number.POSITIVE_INFINITY,
});
