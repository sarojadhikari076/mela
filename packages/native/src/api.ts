import { createApiClient, type ApiClient } from '@mela/api-client';
import { NATIVE_APP_HEADER, nativeAppHeader, type NativeAppClient } from '@mela/contracts';

type NativeApiArgs = {
  baseUrl: string;
  client: NativeAppClient;
  /** The session cookie Better Auth's Expo client keeps, or empty when signed out. */
  cookie: () => string | Promise<string>;
  fetch?: typeof globalThis.fetch;
};

/**
 * The API as an app calls it: every request names the app (decision 975) and carries the session
 * cookie from the secure store, never one from a cookie jar, which an app doesn't share with
 * anything (`credentials: 'omit'`, as Better Auth's Expo guide says).
 */
export function createNativeApi({ baseUrl, client, cookie, fetch }: NativeApiArgs): ApiClient {
  const name = nativeAppHeader(client);
  const send = fetch ?? globalThis.fetch;

  return createApiClient({
    baseUrl,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      const session = await cookie();

      request.headers.set(NATIVE_APP_HEADER, name);

      if (session) {
        request.headers.set('cookie', session);
      }

      return send(new Request(request, { credentials: 'omit' }));
    },
  });
}
