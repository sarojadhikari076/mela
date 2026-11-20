import { MAX_SIGNED_IN_ACCOUNTS } from '@mela/contracts';
import type { BetterAuthPlugin } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { parseCookies } from 'better-auth/cookies';
import { multiSession } from 'better-auth/plugins';

/**
 * Several accounts signed in on one browser, so the dashboard can switch between them without
 * signing out (decision 615). Each sign-in keeps its own session, and the browser holds a signed
 * `_multi-` copy of each one's token beside the session cookie, which is how the switcher lists
 * them and `set-active` swaps between them. Signing out ends all of them.
 */
export const MAX_ACCOUNTS_PER_BROWSER = MAX_SIGNED_IN_ACCOUNTS;

/** The suffix Better Auth's plugin gives each account's copy of its session cookie. */
const MULTI_SESSION_COOKIE = '_multi-';

type ReturnedSession = { session?: { token?: unknown } } | null | undefined;

/**
 * A browser signed in before the plugin holds a session cookie and no `_multi-` copy of it, so
 * that account would drop out of the switcher the moment a second one signed in. Reading the
 * session is enough to add the copy, written exactly as the plugin writes it at sign-in and
 * within the same limit.
 */
function keepEarlierSessionSwitchable(): BetterAuthPlugin {
  return {
    id: 'keep-earlier-session-switchable',
    hooks: {
      after: [
        {
          matcher: (context) => context.path === '/get-session',
          handler: createAuthMiddleware(async (ctx) => {
            const token = (ctx.context.returned as ReturnedSession)?.session?.token;

            if (typeof token !== 'string') {
              return;
            }

            const { name, attributes } = ctx.context.authCookies.sessionToken;
            const copy = `${name}${MULTI_SESSION_COOKIE}${token.toLowerCase()}`;
            const held = [...parseCookies(ctx.headers?.get('cookie') ?? '').keys()];

            if (
              held.includes(copy) ||
              held.filter((key) => key.includes(MULTI_SESSION_COOKIE)).length >=
                MAX_ACCOUNTS_PER_BROWSER
            ) {
              return;
            }

            await ctx.setSignedCookie(copy, token, ctx.context.secret, attributes);
          }),
        },
      ],
    },
  };
}

export function switchableAccounts(): BetterAuthPlugin[] {
  return [
    multiSession({ maximumSessions: MAX_ACCOUNTS_PER_BROWSER }),
    keepEarlierSessionSwitchable(),
  ];
}
