'use client';

import {
  DoorSession,
  type DoorProblem,
  type DoorScanAnswer,
  type ScanInput,
} from '@mela/door-core';
import { useCallback, useEffect, useEffectEvent, useMemo, useSyncExternalStore } from 'react';
import { useTranslations } from 'use-intl';

import { webDoorPorts } from './door-ports';

/** Often enough that two doors rarely disagree, and rarely enough to spare a weak signal. */
const SYNC_EVERY_MS = 15_000;

export type { ScanInput } from '@mela/door-core';

export type ScanAnswer =
  Extract<DoorScanAnswer, { kind: 'result' }> | { kind: 'problem'; message: string };

type UseDoorEventArgs = {
  organizationId: string;
  eventId: string;
  actorName: string;
  onSessionEnded: () => void;
};

/**
 * One event in the web door (decision 1004): `@mela/door-core`'s session, synced every fifteen
 * seconds, on coming back online and when the page is shown again, its problems in the door's
 * words.
 */
export function useDoorEvent({
  organizationId,
  eventId,
  actorName,
  onSessionEnded,
}: UseDoorEventArgs) {
  const t = useTranslations('scanner');
  const session = useMemo(
    () => new DoorSession(webDoorPorts({ organizationId, eventId, actorName })),
    [organizationId, eventId, actorName],
  );
  const snapshot = useSyncExternalStore(session.subscribe, session.read, session.read);

  const sessionEnded = useEffectEvent(onSessionEnded);

  // The API no longer takes the session: the door signs out once, whichever call found it.
  useEffect(() => {
    if (snapshot.isSessionEnded) {
      sessionEnded();
    }
  }, [snapshot.isSessionEnded]);

  useEffect(() => {
    const now = () => void session.sync();
    const timer = setInterval(now, SYNC_EVERY_MS);

    void session.open();
    window.addEventListener('online', now);
    document.addEventListener('visibilitychange', now);

    return () => {
      clearInterval(timer);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', now);
    };
  }, [session]);

  /** A problem in the door's words; `needsSignal` says which step it was. */
  const say = useCallback(
    (problem: DoorProblem, needsSignal = t('offlineStale')): string => {
      switch (problem.code) {
        case 'SESSION_ENDED':
          return t('sessionEnded');
        case 'OFFLINE_STALE':
          return t('offlineStale');
        case 'NEEDS_SIGNAL':
          return needsSignal;
        case 'REFUSED':
          return problem.title ?? t('serverSaid', { status: problem.status });
      }
    },
    [t],
  );

  return {
    ...snapshot,
    scan: async (input: ScanInput, gateId: string | null): Promise<ScanAnswer> => {
      const answer = await session.scan(input, gateId);

      return answer.kind === 'result' ? answer : { kind: 'problem', message: say(answer.problem) };
    },
    passFor: (input: ScanInput) => session.passFor(input),
    addPeople: async (ticketId: string, scanId: string, people: number) => {
      const problem = await session.addPeople(ticketId, scanId, people);

      return problem && say(problem, t('addNeedsSignal'));
    },
    undo: async (ticketId: string) => {
      const problem = await session.undo(ticketId);

      return problem && say(problem, t('undoNeedsSignal'));
    },
    sync: () => session.sync(),
    dismissConflicts: () => session.dismissConflicts(),
  };
}
