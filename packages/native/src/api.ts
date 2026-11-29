import { createApiClient, REQUEST_TIMEOUT_MS, type ApiClient } from '@mela/api-client';
import {
  NATIVE_APP_HEADER,
  nativeAppHeader,
  TWO_FACTOR_REQUIRED,
  TWO_STEP_NEEDED,
  type NativeAppClient,
} from '@mela/contracts';

type NativeApiArgs = {
  baseUrl: string;
  client: NativeAppClient;
  /** The session cookie Better Auth's Expo client keeps, or empty when signed out. */
  cookie: () => string | Promise<string>;
  /**
   * Told when the API refuses the session a request carried (decision 1063), so the app asks
   * `GET /v1/me` again and its signed-out screen takes over, whichever screen met the refusal.
   */
  onRefused?: () => void;
  /**
   * Told when protected work is refused for want of two-step (ADR 0015): `setup` when the account
   * has no authenticator yet (`TWO_FACTOR_REQUIRED`), `verify` when it has one and this session
   * hasn't passed it (`TWO_STEP_NEEDED`), so the app can ask, whichever screen met the refusal.
   */
  onTwoStep?: (need: TwoStepNeed) => void;
  fetch?: typeof globalThis.fetch;
};

export type TwoStepNeed = 'setup' | 'verify';

/** What a 403's problem code asks for, or null when it asks for nothing of the kind. */
async function twoStepNeedOf(response: Response): Promise<TwoStepNeed | null> {
  try {
    const { code } = (await response.clone().json()) as { code?: unknown };

    if (code === TWO_FACTOR_REQUIRED) {
      return 'setup';
    }

    return code === TWO_STEP_NEEDED ? 'verify' : null;
  } catch {
    return null;
  }
}

/** The request that reads who is signed in: its own refusal is what the app's session reads. */
const isMe = (url: string) => new URL(url).pathname.endsWith('/v1/me');

/**
 * Gives up on a request the API hasn't answered in `REQUEST_TIMEOUT_MS` (decision 1063), as the
 * web's server reads do, so a stuck call on a weak signal ends in the app's error state rather than
 * a spinner. An `AbortController`, as Hermes has no `AbortSignal.timeout` or `AbortSignal.any`.
 */
async function withinTimeout(send: typeof globalThis.fetch, request: Request): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  request.signal.addEventListener('abort', () => {
    controller.abort();
  });

  try {
    return await send(new Request(request, { credentials: 'omit', signal: controller.signal }));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The API as an app calls it: every request names the app (decision 975) and carries the session
 * cookie from the secure store, never one from a cookie jar, which an app doesn't share with
 * anything (`credentials: 'omit'`, as Better Auth's Expo guide says).
 */
export function createNativeApi({
  baseUrl,
  client,
  cookie,
  onRefused,
  onTwoStep,
  fetch,
}: NativeApiArgs): ApiClient {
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

      const response = await withinTimeout(send, request);

      if (response.status === 401 && session && !isMe(request.url)) {
        onRefused?.();
      }

      if (response.status === 403 && onTwoStep) {
        const need = await twoStepNeedOf(response);

        if (need !== null) {
          onTwoStep(need);
        }
      }

      return response;
    },
  });
}
