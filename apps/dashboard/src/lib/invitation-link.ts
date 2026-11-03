import type { Route } from 'next';

const TOKEN_KEY = 'invitation-token';

/** `error` is set by Better Auth when Google or Apple sends someone back without signing in. */
export type AuthParams = { next?: string; error?: string };

/** Only ever this one page, so a crafted sign-in link can't send anyone somewhere else. */
export function nextPage({ next }: AuthParams): Route {
  return next === 'invite' ? '/invite' : '/';
}

/**
 * The token arrives in the URL's fragment, which browsers don't send to servers. It moves here so
 * it survives signing in and leaves the address bar, browser history and any shared screen.
 */
export function takeInvitationToken(): string | null {
  const fromLink = window.location.hash.slice(1);

  try {
    if (fromLink) {
      sessionStorage.setItem(TOKEN_KEY, fromLink);
      window.history.replaceState(null, '', window.location.pathname);
    }

    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return fromLink || null;
  }
}

export function clearInvitationToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing was stored, so there's nothing to clear.
  }
}
