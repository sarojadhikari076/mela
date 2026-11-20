import { meControllerMe } from '@mela/api-client';
import { currentUserSchema, type CurrentUser } from '@mela/contracts';
import { createNativeApi } from '@mela/native/api';
import { createNativeAuth } from '@mela/native/auth';
import { clientIdentity } from '@mela/native/identity';
import { useQuery } from '@tanstack/react-query';

import { API_URL } from '../lib/config';

const IDENTITY = clientIdentity('business');

/** Better Auth, its session kept in the secure store (decision 985). */
export const auth = createNativeAuth({ baseURL: API_URL, client: IDENTITY });

/** The API, with the session and the app's name on every call (decision 975). */
const api = createNativeApi({
  baseUrl: API_URL,
  client: IDENTITY,
  cookie: () => auth.getCookie(),
});

export const ME_QUERY = ['me'] as const;

async function readMe(): Promise<CurrentUser> {
  const { data } = await meControllerMe({ client: api, throwOnError: true });

  return currentUserSchema.parse(data);
}

export type CurrentSession = {
  /** Better Auth is still reading the session from the secure store. */
  isPending: boolean;
  isSignedIn: boolean;
  /** Who is signed in, with their organisations, once the API has answered. */
  user: CurrentUser | null;
};

/** The session this phone holds and, once the API answers, who it belongs to. */
export function useCurrentSession(): CurrentSession {
  const { data: session, isPending } = auth.useSession();
  const me = useQuery({ queryKey: ME_QUERY, queryFn: readMe, enabled: Boolean(session) });

  return { isPending, isSignedIn: Boolean(session), user: me.data ?? null };
}
