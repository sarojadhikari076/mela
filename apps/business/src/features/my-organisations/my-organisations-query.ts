import { meControllerMyOrganizationList } from '@mela/api-client';
import { myOrganizationListSchema, type MyOrganization } from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api } from '../../shared/session';

/** The organisations the account is on, with its role and whether it's the only owner of each. */
export const myOrganisationsQuery = queryOptions({
  queryKey: ['my-organisations'] as const,
  queryFn: async (): Promise<MyOrganization[]> => {
    const { data } = await meControllerMyOrganizationList({ client: api, throwOnError: true });

    return myOrganizationListSchema.parse(data).items;
  },
});
