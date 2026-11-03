import type { Route } from 'next';

const TOKEN_KEY = 'invitation-token';

/** `error` is set by Better Auth when Google or Apple sends someone back without signing in. */
export type AuthParams = { next?: string; error?: string; reset?: string };

/** Only ever this one page, so a crafted sign-in link can't send anyone somewhere else. */
export function nextPage({ next }: AuthParams): Route {
  return next === 'invite' ? '/invite' : '/';
}

/**
 * A token that arrives in the URL's fragment, which browsers don't send to servers. It moves to
 * `sessionStorage` so it survives a reload or signing in, and leaves the address bar, browser
 * history and any shared screen.
 */
export function takeFragmentToken(key: string): string | null {
  const fromLink = window.location.hash.slice(1);

  try {
    if (fromLink) {
      sessionStorage.setItem(key, fromLink);
      window.history.replaceState(null, '', window.location.pathname);
    }

    return sessionStorage.getItem(key);
  } catch {
    return fromLink || null;
  }
}

export function takeInvitationToken(): string | null {
  return takeFragmentToken(TOKEN_KEY);
}

export function clearInvitationToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing was stored, so there's nothing to clear.
  }
}
