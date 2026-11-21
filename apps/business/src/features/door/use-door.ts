import {
  DoorSession,
  type DoorProblem,
  type DoorScanAnswer,
  type ScanInput,
} from '@mela/door-core';
import { onlineManager } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useTranslations } from 'use-intl';

import { nativeDoorPorts } from '../../shared/door-ports';
import { holdDoor } from '../../shared/door-store';

/** Often enough that two doors rarely disagree, and rarely enough to spare a weak signal. */
const SYNC_EVERY_MS = 15_000;

export type DoorAnswer =
  Extract<DoorScanAnswer, { kind: 'result' }> | { kind: 'problem'; message: string };

/** One event's door as the screens read it: what it knows, and what it can do. */
export type DoorView = ReturnType<typeof useDoor>;

type UseDoorArgs = {
  organizationId: string;
  eventId: string;
  userId: string;
  actorName: string;
  onSessionEnded: () => void;
};

/**
 * One event at Mela Business's door (decision 1005): `@mela/door-core`'s session, as the web door
 * runs it, synced every fifteen seconds, on reconnecting and when the app comes back, its problems
 * in the app's words.
 */
export function useDoor({
  organizationId,
  eventId,
  userId,
  actorName,
  onSessionEnded,
}: UseDoorArgs) {
  const t = useTranslations('door');
  const session = useMemo(
    () => new DoorSession(nativeDoorPorts({ organizationId, eventId, userId, actorName })),
    [organizationId, eventId, userId, actorName],
  );
  const snapshot = useSyncExternalStore(session.subscribe, session.read, session.read);
  const sessionEnded = useEffectEvent(onSessionEnded);

  useEffect(() => {
    if (snapshot.isSessionEnded) {
      sessionEnded();
    }
  }, [snapshot.isSessionEnded]);

  useEffect(() => {
    const now = () => void session.sync();
    const timer = setInterval(now, SYNC_EVERY_MS);
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        now();
      }
    });
    const network = onlineManager.subscribe((isOnline) => {
      if (isOnline) {
        now();
      }
    });

    const release = holdDoor(eventId);

    void session.open();

    return () => {
      release();
      clearInterval(timer);
      app.remove();
      network();
    };
  }, [session, eventId]);

  /** A problem in the door's words; `needsSignal` names the step that needed it. */
  const say = (problem: DoorProblem, needsSignal = t('offlineStale')): string => {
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
  };

  return {
    ...snapshot,
    scan: async (input: ScanInput, gateId: string | null): Promise<DoorAnswer> => {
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
