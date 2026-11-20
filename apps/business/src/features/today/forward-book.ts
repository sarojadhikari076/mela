import { forwardBookControllerRead } from '@mela/api-client';
import { forwardBookSchema, type ForwardBook } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/**
 * A venue's home in one request (doc 22, decision 679): the week's functions, who needs a call,
 * the saait months and the money. An account's answer, so it's kept on the phone and opens
 * offline with when it was fetched (decision 994).
 */
export function forwardBookQuery(organizationId: string) {
  return queryOptions({
    queryKey: ['venue', organizationId, 'forward-book'] as const,
    queryFn: async (): Promise<ForwardBook> => {
      const { data } = await forwardBookControllerRead({
        client: api,
        path: { orgId: organizationId },
        throwOnError: true,
      });

      return forwardBookSchema.parse(data);
    },
  });
}
