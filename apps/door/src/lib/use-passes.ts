'use client';

import { checkinControllerAddPeople } from '@mela/api-client';
import { addedPeopleSchema } from '@mela/contracts';
import { useCallback, type RefObject } from 'react';
import { useTranslations } from 'use-intl';

import { browserApi, ONLINE_TIMEOUT_MS } from './browser-api';
import { isUnreachable, problemOf } from './door-reply';
import { passOf, rememberPeople, type DoorState, type ScanInput } from './door-state';
import { ticketIdFrom } from './verify';

/** A household's pass the phone knows, before it is sent: what it admits and who is in on it. */
export type KnownPass = NonNullable<ReturnType<typeof passOf>>;

type UsePassesArgs = {
  organizationId: string;
  eventId: string;
  /** What the phone holds now. */
  current: RefObject<DoorState | null>;
  /** Folds a server's answer into the phone's state, in the queue with the scans. */
  fold: (change: (latest: DoorState | null) => DoorState | null) => Promise<void>;
};

/**
 * A household's pass at the door (doc 22, P2c; decision 930): knowing one before it is sent, so the
 * door asks "how many?", and adding late arrivals to one already in.
 */
export function usePasses({ organizationId, eventId, current, fold }: UsePassesArgs) {
  const t = useTranslations('scanner');

  /** From what the phone holds. A code it can't check, or a ticket, is null: sent as it is. */
  const passFor = useCallback(
    async (input: ScanInput): Promise<KnownPass | null> => {
      const held = current.current;

      if (!held) {
        return null;
      }

      const ticketId =
        'credential' in input
          ? await ticketIdFrom(input.credential, held.manifest.keys)
          : input.ticketId;

      return passOf(held, ticketId);
    },
    [current],
  );

  /**
   * Online only, as an undo is: the other doors have to hear of it before it means anything. The
   * problem in words, or null once added.
   */
  const addPeople = useCallback(
    async (ticketId: string, scanId: string, people: number): Promise<string | null> => {
      const reply = await checkinControllerAddPeople({
        client: browserApi,
        path: { orgId: organizationId, eventId, scanId },
        body: { people },
        signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS * 2),
      }).catch(() => ({ response: undefined, error: undefined, data: undefined }));

      if (!reply.data) {
        return isUnreachable(reply)
          ? t('addNeedsSignal')
          : problemOf(reply, (status) => t('serverSaid', { status }));
      }

      const added = addedPeopleSchema.parse(reply.data);

      await fold((latest) => latest && rememberPeople(latest, ticketId, added.people));

      return null;
    },
    [fold, organizationId, eventId, t],
  );

  return { passFor, addPeople };
}
