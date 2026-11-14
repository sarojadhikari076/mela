/**
 * Whose data this phone holds, and a sign-out the server never heard.
 *
 * Each lives where the event that must not erase it can't reach: the owner in the vault under its
 * own name, which an ended session (`expire`) doesn't forget; the pending sign-out in
 * `localStorage`, which signing out's wipe of the vault doesn't touch. Without them, a phone signed out at a gate
 * with no signal kept its session cookie (it is `HttpOnly`, so only the server can end it) and the
 * next launch with signal signed that person straight back in; and a session that ended mid-shift
 * let the next person to sign in inherit the last one's events, attendees and unsent scans.
 */

const SIGN_OUT_PENDING_KEY = 'mela-door-sign-out-pending';

/** What starting up has to go on: what this phone remembers, and what the server says. */
export type ResumeArgs = {
  /** A sign-out on this phone that the server never confirmed. */
  isSignOutPending: boolean;
  /** Who this phone's data belongs to, if anyone. */
  ownerId: string | null;
  /** Who the server says is signed in, or null for nobody. */
  serverUserId: string | null;
};

export type Resume = 'end-session-first' | 'accept' | 'signed-out';

/**
 * Whether the person the server knows may carry on. Never after a sign-out the server didn't hear,
 * which has to reach it first; never someone the phone's data doesn't belong to; and, with no data
 * on the phone at all, as after storage was cleared, the person whose cookie this is.
 */
export function resume({ isSignOutPending, ownerId, serverUserId }: ResumeArgs): Resume {
  if (isSignOutPending) {
    return 'end-session-first';
  }

  if (serverUserId === null) {
    return 'signed-out';
  }

  return ownerId === null || ownerId === serverUserId ? 'accept' : 'signed-out';
}

/** Whether signing in as `userId` must clear what someone else left on this phone first. */
export function belongsToSomeoneElse(ownerId: string | null, userId: string): boolean {
  return ownerId !== null && ownerId !== userId;
}

export function isSignOutPending(): boolean {
  try {
    return localStorage.getItem(SIGN_OUT_PENDING_KEY) === '1';
  } catch {
    return false;
  }
}

export function markSignOutPending(isPending: boolean): void {
  try {
    if (isPending) {
      localStorage.setItem(SIGN_OUT_PENDING_KEY, '1');
    } else {
      localStorage.removeItem(SIGN_OUT_PENDING_KEY);
    }
  } catch {
    // Without storage there is nothing to carry over to the next launch either.
  }
}
