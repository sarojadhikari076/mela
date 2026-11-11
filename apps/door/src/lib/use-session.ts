'use client';

import {
  doorControllerEvents,
  meControllerMe,
  organizationsControllerList,
} from '@mela/api-client';
import {
  type DoorEvent,
  doorEventListSchema,
  languageOf,
  type Language,
  membershipListSchema,
  roleCan,
} from '@mela/contracts';
import { useCallback, useEffect, useState } from 'react';

import { useChooseLanguage } from '../i18n/language';

import { authClient, runAuthCall, signInWithPassword } from './auth-client';
import { browserApi, ONLINE_TIMEOUT_MS } from './browser-api';
import { OFFLINE_GRACE_MS } from './door-state';
import { useAuthMessages } from './use-auth-messages';
import { forget, seal, sealedNames, unseal, wipe } from './vault';

const SESSION = 'session';
const EVENTS = 'events';

export type DoorUser = { id: string; name: string; email: string };

export type SignInResult = { problem: string | null; needsCode: boolean };

/** The language is what the account chose, kept so a phone opened with no signal still speaks it. */
type SavedSession = { user: DoorUser; language?: Language; checkedAt: string };

/** Why nobody is signed in, as a key to the words for it, which are said in the language then. */
export type SignedOutReason = 'unreachable' | 'ended';

/** An event with the organisation it belongs to, which every call needs. */
export type ScannableEvent = DoorEvent & { organizationId: string; organizationName: string };

export type SessionState =
  | { kind: 'loading' }
  | { kind: 'signed-out'; reason: SignedOutReason | null }
  | { kind: 'signed-in'; user: DoorUser; isOffline: boolean };

type SessionReply = { user: DoorUser; language: Language | null } | null;

/** What the account reads in. Null when it can't be asked, and the phone keeps the language it had. */
async function accountLanguage(): Promise<Language | null> {
  try {
    const { data } = await meControllerMe({
      client: browserApi,
      signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS * 2),
    });

    return data ? languageOf(data.language) : null;
  } catch {
    return null;
  }
}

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
      ? {
          user: { id: data.user.id, name: data.user.name, email: data.user.email },
          language: await accountLanguage(),
        }
      : null;
  } catch {
    return undefined;
  }
}

/** Kept sealed on the device, with when it was last checked, for a phone that goes offline. */
async function saveSession(user: DoorUser, language: Language | null): Promise<void> {
  await seal(SESSION, {
    user,
    ...(language && { language }),
    checkedAt: new Date().toISOString(),
  } satisfies SavedSession);
}

/** The events this person may scan, across every organisation where their role allows it. */
async function loadEvents(): Promise<ScannableEvent[]> {
  const { data } = await organizationsControllerList({ client: browserApi, throwOnError: true });
  const memberships = membershipListSchema
    .parse(data)
    .items.filter(({ role }) => roleCan(role, 'read', 'Checkin'));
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
  const [eventsProblem, setEventsProblem] = useState<'noSignal' | null>(null);
  const authMessages = useAuthMessages();
  const chooseLanguage = useChooseLanguage();

  const refreshEvents = useCallback(async () => {
    try {
      const loaded = await loadEvents();

      await seal(EVENTS, loaded);
      setEvents(loaded);
      setEventsProblem(null);
    } catch {
      setEvents((await unseal<ScannableEvent[]>(EVENTS)) ?? []);
      setEventsProblem('noSignal');
    }
  }, []);

  const accept = useCallback(
    async (user: DoorUser, language: Language | null, isOffline: boolean) => {
      if (!isOffline) {
        await saveSession(user, language);
      }

      if (language) {
        chooseLanguage(language);
      }

      setSession({ kind: 'signed-in', user, isOffline });
      await refreshEvents();
    },
    [chooseLanguage, refreshEvents],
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
          await accept(saved.user, saved.language ?? null, true);
        } else {
          setSession({ kind: 'signed-out', reason: 'unreachable' });
        }

        return;
      }

      if (reply && (!saved || saved.user.id === reply.user.id)) {
        await accept(reply.user, reply.language, false);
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
        const problem = await runAuthCall(
          () => authClient.twoFactor.verifyTotp({ code }),
          authMessages,
        );

        if (problem) {
          return { problem, needsCode: true };
        }
      } else {
        const started = await signInWithPassword(email, password, authMessages);

        if (started.problem || started.needsCode) {
          return started;
        }
      }

      const reply = await askServer();

      if (!reply) {
        return { problem: authMessages.unreachable, needsCode: false };
      }

      const saved = await unseal<SavedSession>(SESSION);

      // Someone else's tickets and unsent scans don't belong to this person.
      if (saved && saved.user.id !== reply.user.id) {
        await wipe();
      }

      await accept(reply.user, reply.language, false);

      return { problem: null, needsCode: false };
    },
    [accept, authMessages],
  );

  /** Wipes the device, so call it only once the person has been told what's unsent. */
  const signOut = useCallback(async (reason: SignedOutReason | null = null) => {
    await authClient.signOut().catch(() => undefined);
    await wipe();
    setEvents(null);
    setSession({ kind: 'signed-out', reason });
  }, []);

  /** The server says the session ended. Unsent scans stay, so the same person can send them. */
  const expire = useCallback(async () => {
    await forget(SESSION);
    setSession({ kind: 'signed-out', reason: 'ended' });
  }, []);

  return { session, events, eventsProblem, refreshEvents, signIn, signOut, expire };
}

/** How many scans on this phone haven't reached the server, across every event. */
export async function unsentScans(): Promise<number> {
  const names = (await sealedNames()).filter((name) => name.startsWith('event:'));
  const states = await Promise.all(names.map((name) => unseal<{ queue: unknown[] }>(name)));

  return states.reduce((total, state) => total + (state?.queue.length ?? 0), 0);
}
