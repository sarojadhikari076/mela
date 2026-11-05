'use client';

import { doorControllerEvents, organizationsControllerList } from '@ticketpulse/api-client';
import {
  CHECKIN_ROLES,
  doorEventListSchema,
  membershipListSchema,
  type DoorEvent,
} from '@ticketpulse/contracts';
import { useCallback, useEffect, useState } from 'react';

import { authClient, runAuthCall, signInWithPassword } from './auth-client';
import { browserApi, ONLINE_TIMEOUT_MS } from './browser-api';
import { OFFLINE_GRACE_MS } from './door-state';
import { forget, seal, sealedNames, unseal, wipe } from './vault';

const SESSION = 'session';
const EVENTS = 'events';

export type DoorUser = { id: string; name: string; email: string };

export type SignInResult = { problem: string | null; needsCode: boolean };

type SavedSession = { user: DoorUser; checkedAt: string };

/** An event with the organisation it belongs to, which every call needs. */
export type ScannableEvent = DoorEvent & { organizationId: string; organizationName: string };

export type SessionState =
  | { kind: 'loading' }
  | { kind: 'signed-out'; reason: string | null }
  | { kind: 'signed-in'; user: DoorUser; isOffline: boolean };

type SessionReply = { user: DoorUser } | null;

/** Null when the server can't be reached, as opposed to saying nobody is signed in. */
async function askServer(): Promise<SessionReply | undefined> {
  try {
    const { data, error } = await authClient.getSession({
      fetchOptions: { signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS * 2) },
    });

    if (error && error.status >= 500) {
      return undefined;
    }

    return data
      ? { user: { id: data.user.id, name: data.user.name, email: data.user.email } }
      : null;
  } catch {
    return undefined;
  }
}

/** The events this person may scan, across every organisation where their role allows it. */
async function loadEvents(): Promise<ScannableEvent[]> {
  const { data } = await organizationsControllerList({ client: browserApi, throwOnError: true });
  const memberships = membershipListSchema
    .parse(data)
    .items.filter(({ role }) => CHECKIN_ROLES.some((allowed) => allowed === role));
  const lists = await Promise.all(
    memberships.map(async ({ id, name }) => {
      const reply = await doorControllerEvents({
        client: browserApi,
        path: { orgId: id },
        throwOnError: true,
      });

      return doorEventListSchema
        .parse(reply.data)
        .items.map((event) => ({ ...event, organizationId: id, organizationName: name }));
    }),
  );

  return lists.flat();
}

/**
 * Who is signed in, kept on the device so a phone that loses signal mid-shift keeps working for
 * a while. A different person signing in on the same phone starts from nothing.
 */
export function useSession() {
  const [session, setSession] = useState<SessionState>({ kind: 'loading' });
  const [events, setEvents] = useState<ScannableEvent[] | null>(null);
  const [eventsProblem, setEventsProblem] = useState<string | null>(null);

  const refreshEvents = useCallback(async () => {
    try {
      const loaded = await loadEvents();

      await seal(EVENTS, loaded);
      setEvents(loaded);
      setEventsProblem(null);
    } catch {
      setEvents((await unseal<ScannableEvent[]>(EVENTS)) ?? []);
      setEventsProblem('No signal, so these are the events this phone already knows.');
    }
  }, []);

  const accept = useCallback(
    async (user: DoorUser, isOffline: boolean) => {
      if (!isOffline) {
        await seal(SESSION, { user, checkedAt: new Date().toISOString() } satisfies SavedSession);
      }

      setSession({ kind: 'signed-in', user, isOffline });
      await refreshEvents();
    },
    [refreshEvents],
  );

  useEffect(() => {
    let isCurrent = true;

    async function boot() {
      const saved = await unseal<SavedSession>(SESSION);
      const reply = await askServer();

      if (!isCurrent) {
        return;
      }

      if (reply === undefined) {
        const isFresh = saved && Date.now() - Date.parse(saved.checkedAt) < OFFLINE_GRACE_MS;

        if (saved && isFresh) {
          await accept(saved.user, true);
        } else {
          setSession({
            kind: 'signed-out',
            reason: "We can't reach the server, so you can't sign in yet.",
          });
        }

        return;
      }

      if (reply && (!saved || saved.user.id === reply.user.id)) {
        await accept(reply.user, false);
      } else {
        setSession({ kind: 'signed-out', reason: null });
      }
    }

    void boot();

    return () => {
      isCurrent = false;
    };
  }, [accept]);

  /**
   * With `code`, finishes a sign-in that 2FA held back. Without, starts one, and returns
   * `needsCode` when the account asks for its authenticator app.
   */
  const signIn = useCallback(
    async (email: string, password: string, code?: string): Promise<SignInResult> => {
      if (code) {
        const problem = await runAuthCall(() => authClient.twoFactor.verifyTotp({ code }));

        if (problem) {
          return { problem, needsCode: true };
        }
      } else {
        const started = await signInWithPassword(email, password);

        if (started.problem || started.needsCode) {
          return started;
        }
      }

      const reply = await askServer();

      if (!reply) {
        return {
          problem: "We couldn't reach the server. Check your signal and try again.",
          needsCode: false,
        };
      }

      const saved = await unseal<SavedSession>(SESSION);

      // Someone else's tickets and unsent scans don't belong to this person.
      if (saved && saved.user.id !== reply.user.id) {
        await wipe();
      }

      await accept(reply.user, false);

      return { problem: null, needsCode: false };
    },
    [accept],
  );

  /** Wipes the device, so call it only once the person has been told what's unsent. */
  const signOut = useCallback(async (reason: string | null = null) => {
    await authClient.signOut().catch(() => undefined);
    await wipe();
    setEvents(null);
    setSession({ kind: 'signed-out', reason });
  }, []);

  /** The server says the session ended. Unsent scans stay, so the same person can send them. */
  const expire = useCallback(async () => {
    await forget(SESSION);
    setSession({ kind: 'signed-out', reason: 'Your session ended. Sign in again to carry on.' });
  }, []);

  return { session, events, eventsProblem, refreshEvents, signIn, signOut, expire };
}

/** How many scans on this phone haven't reached the server, across every event. */
export async function unsentScans(): Promise<number> {
  const names = (await sealedNames()).filter((name) => name.startsWith('event:'));
  const states = await Promise.all(names.map((name) => unseal<{ queue: unknown[] }>(name)));

  return states.reduce((total, state) => total + (state?.queue.length ?? 0), 0);
}
