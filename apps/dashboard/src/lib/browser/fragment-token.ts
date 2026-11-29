import { signInLinkOf } from '@mela/contracts';

const TOKEN_KEY = 'invitation-token';

/** The address bar without its fragment, so a token or code leaves history and shared screens. */
function dropFragment(): void {
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
}

/**
 * A token that arrives in the URL's fragment, which browsers don't send to servers. It moves to
 * `sessionStorage` so it survives a reload or signing in, and leaves the address bar, browser
 * history and any shared screen.
 */
function takeFragmentToken(key: string): string | null {
  const fromLink = window.location.hash.slice(1);

  try {
    if (fromLink) {
      sessionStorage.setItem(key, fromLink);
      dropFragment();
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

/**
 * The emailed sign-in link's fragment (`#email=…&code=…`, ADR 0015), held here once it has left
 * the address bar and until it is used. Never stored: the code works once, for minutes, and a
 * reload has no need of it.
 */
let signInFragment: string | null = null;

/** The sign-in link this page was opened with, as a string so a snapshot of it holds still. */
export function takeSignInLink(): string | null {
  if (signInLinkOf(window.location.hash)) {
    signInFragment = window.location.hash;
    dropFragment();
  }

  return signInFragment;
}

/** Done with, whether it signed in or not, so coming back to the page doesn't try it again. */
export function clearSignInLink(): void {
  signInFragment = null;
}
