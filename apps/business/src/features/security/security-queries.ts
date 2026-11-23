import { mySessionsControllerList } from '@mela/api-client';
import {
  signedInDeviceListSchema,
  SOCIAL_PROVIDERS,
  type SignedInDevice,
  type SocialProvider,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';

import { api, auth } from '../../shared/session';

/** Everything Security shows, which a change to any of it reads again. */
export const securityKey = ['security'] as const;

/** Where the account is signed in, this phone first (decision 1017). */
export const devicesQuery = queryOptions({
  queryKey: [...securityKey, 'devices'] as const,
  queryFn: async (): Promise<SignedInDevice[]> => {
    const { data } = await mySessionsControllerList({ client: api, throwOnError: true });

    return [...signedInDeviceListSchema.parse(data).items].sort(
      (a, b) => Number(b.isCurrent) - Number(a.isCurrent),
    );
  },
});

/** A way besides a password the account signs in, as Better Auth links it. */
export type ConnectedAccount = { provider: SocialProvider; accountId: string };

/** The accounts connected for signing in, Google's and Apple's, as Better Auth links them. */
export const connectedQuery = queryOptions({
  queryKey: [...securityKey, 'connected'] as const,
  queryFn: async (): Promise<ConnectedAccount[]> => {
    const { data, error } = await auth.listAccounts();

    if (error) {
      throw new Error(error.message ?? 'The connected accounts could not be read');
    }

    return SOCIAL_PROVIDERS.flatMap((provider) =>
      data
        .filter(({ providerId }) => providerId === provider)
        .map(({ accountId }) => ({ provider, accountId })),
    );
  },
});
