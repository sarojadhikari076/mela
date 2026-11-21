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
import { OFFLINE_GRACE_MS } from '@mela/door-core';
import { useRetryWhile } from '@mela/ui/reconnect';
import { useCallback, useEffect, useState } from 'react';

import { useChooseLanguage } from '../i18n/language';

import { authClient, runAuthCall, signInWithPassword } from './auth-client';
import { browserApi, ONLINE_TIMEOUT_MS } from './browser-api';
import { belongsToSomeoneElse, isSignOutPending, markSignOutPending, resume } from './device-owner';
import { useAuthMessages } from './use-auth-messages';
import { forget, seal, sealedNames, unseal, wipe } from './vault';

const SESSION = 'session';
const EVENTS = 'events';
/** Whose events, manifests and unsent scans these are, which outlives an ended session. */
const OWNER = 'owner';
/** The door app's own choices, which belong to the person who made them. */
const CHOICES = ['mela-door-place', 'mela-door-mode'];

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
  await seal(OWNER, { id: user.id });
}

/** A phone from before the owner was kept has only its saved session to say whose it is. */
async function ownerId(): Promise<string | null> {
  const owner = await unseal<{ id: string }>(OWNER);

  return owner?.id ?? (await unseal<SavedSession>(SESSION))?.user.id ?? null;
}

/** True once the server has ended the session, so the cookie on this phone is no use to anyone. */
async function endSessionOnServer(): Promise<boolean> {
  try {
    const { error } = await authClient.signOut({
      fetchOptions: { signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS * 2) },
    });

    return !error;
  } catch {
    return false;
  }
}

/** Everything on the phone, and the choices the app remembers for whoever made them. */
async function clearDevice(): Promise<void> {
  await wipe();

  try {
    CHOICES.forEach((key) => {
      localStorage.removeItem(key);
    });
  } catch {
    // Nothing to clear where nothing could be kept.
  }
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

type Accept = (user: DoorUser, language: Language | null, isOffline: boolean) => Promise<void>;

type StartUpArgs = {
  accept: Accept;
  setSession: (session: SessionState) => void;
  /** False once the screen that asked has gone, so nothing is set on it. */
  isCurrent: () => boolean;
};

/**
 * With no signal: the person saved on this phone carries on for a while, unless they signed out,
 * which the server is still to hear.
 */
async function resumeOffline({ accept, setSession }: StartUpArgs): Promise<void> {
  const saved = await unseal<SavedSession>(SESSION);
  const isFresh = saved !== null && Date.now() - Date.parse(saved.checkedAt) < OFFLINE_GRACE_MS;

  if (saved && isFresh && !isSignOutPending()) {
    await accept(saved.user, saved.language ?? null, true);
  } else {
    setSession({ kind: 'signed-out', reason: 'unreachable' });
  }
}

/** Who, if anyone, carries on when the app opens (`resume`). */
async function startUp(args: StartUpArgs): Promise<void> {
  const owner = await ownerId();
  const reply = await askServer();

  if (!args.isCurrent()) {
    return;
  }

  if (reply === undefined) {
    await resumeOffline(args);
    return;
  }

  const next = resume({
    isSignOutPending: isSignOutPending(),
    ownerId: owner,
    serverUserId: reply?.user.id ?? null,
  });

  if (next === 'accept' && reply) {
    await args.accept(reply.user, reply.language, false);
    return;
  }

  // Signed out at a gate with no signal: the server hears of it now, before anyone carries on.
  if (next === 'end-session-first' && (await endSessionOnServer())) {
    markSignOutPending(false);
  }

  args.setSession({ kind: 'signed-out', reason: null });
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

    void startUp({ accept, setSession, isCurrent: () => isCurrent });

    return () => {
      isCurrent = false;
    };
  }, [accept]);

  // A server that didn't answer at launch is asked again until it does, and the first answer
  // clears the banner by starting up afresh (UX-20, decision 794).
  const retry = useCallback(async () => {
    if ((await askServer()) === undefined) {
      return false;
    }

    await startUp({ accept, setSession, isCurrent: () => true });

    return true;
  }, [accept]);

  useRetryWhile(session.kind === 'signed-out' && session.reason === 'unreachable', retry);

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

      // Someone else's tickets and unsent scans don't belong to this person, even when their
      // session ended rather than being signed out of. Their own scans stay for them to send.
      if (belongsToSomeoneElse(await ownerId(), reply.user.id)) {
        await clearDevice();
      }

      // Signing in replaced the cookie a sign-out with no signal left behind.
      markSignOutPending(false);
      await accept(reply.user, reply.language, false);

      return { problem: null, needsCode: false };
    },
    [accept, authMessages],
  );

  /**
   * Wipes the device, so call it only once the person has been told what's unsent. With no signal
   * the server can't end the session, and its cookie is out of the app's reach, so the next launch
   * ends it before letting anyone in (`resume`).
   */
  const signOut = useCallback(async (reason: SignedOutReason | null = null) => {
    markSignOutPending(!(await endSessionOnServer()));
    await clearDevice();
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
