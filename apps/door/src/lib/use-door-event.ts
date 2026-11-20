'use client';

import {
  checkinControllerManifest,
  checkinControllerScan,
  checkinControllerStats,
  checkinControllerSync,
  checkinControllerUndo,
} from '@mela/api-client';
import {
  checkinStatsSchema,
  manifestSchema,
  MAX_SYNC_SCANS,
  scanResultSchema,
  syncResultSchema,
  type CheckinStats,
  type ScanResult,
} from '@mela/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'use-intl';

import { browserApi, ONLINE_TIMEOUT_MS } from './browser-api';
import { deviceId } from './device-id';
import { isUnreachable, problemOf } from './door-reply';
import {
  applyManifest,
  applySync,
  canScanOffline,
  judgeOffline,
  rememberAdmission,
  type DoorState,
  type ScanInput,
} from './door-state';
import { readManifest } from './manifest-pages';
import { useDoorVault } from './use-door-vault';
import { usePasses } from './use-passes';
import { unseal } from './vault';
import { ticketIdFrom } from './verify';

/** Often enough that two doors rarely disagree, and rarely enough to spare a weak signal. */
const SYNC_EVERY_MS = 15_000;
const SYNC_TIMEOUT_MS = 20_000;

export type { ScanInput } from './door-state';

export type ScanAnswer =
  { kind: 'result'; result: ScanResult; isOffline: boolean } | { kind: 'problem'; message: string };

export type EventStatus = 'loading' | 'ready' | 'removed' | 'unavailable';

type UseDoorEventArgs = {
  organizationId: string;
  eventId: string;
  actorName: string;
  onSessionEnded: () => void;
};

/**
 * One event on this phone: what it knows, and what it hasn't sent. Every change goes through one
 * queue of promises, so a scan and a sync can't overwrite each other's state.
 */
export function useDoorEvent({
  organizationId,
  eventId,
  actorName,
  onSessionEnded,
}: UseDoorEventArgs) {
  const t = useTranslations('scanner');
  const vaultName = `event:${organizationId}:${eventId}`;
  const { state, current, commit, restore, exclusive } = useDoorVault(vaultName);
  const [status, setStatus] = useState<EventStatus>('loading');
  const [isOnline, setIsOnline] = useState(true);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [serverStats, setServerStats] = useState<CheckinStats | null>(null);
  const ended = useRef(onSessionEnded);

  useEffect(() => {
    ended.current = onSessionEnded;
  });

  /** Folds a server's answer into whatever the phone holds by then, in the queue with the scans. */
  const fold = useCallback(
    (change: (latest: DoorState | null) => DoorState | null) =>
      exclusive(() => commit(change(current.current))),
    [commit, current, exclusive],
  );

  /**
   * Sends what's queued, then asks for what changed. Either can fail, and the next try picks up.
   *
   * The network is asked outside the queue scans go through, and only its answers are folded in
   * there, so a scan never waits on a slow sync. Answers are applied to the state as it is then,
   * by scan id and by ticket id, so scans made meanwhile are kept.
   */
  /** Sends the queue a batch at a time, until it's empty or the server stops answering. */
  const sendQueued = useCallback(
    async (signal: AbortSignal) => {
      const sent = new Set<string>();

      for (;;) {
        const batch = (current.current?.queue ?? [])
          .filter(({ clientId }) => !sent.has(clientId))
          .slice(0, MAX_SYNC_SCANS);

        if (batch.length === 0) {
          return;
        }

        const reply = await checkinControllerSync({
          client: browserApi,
          path: { orgId: organizationId, eventId },
          body: {
            deviceId: deviceId(),
            scans: batch.map(({ byName: _byName, ...scan }) => scan),
          },
          signal,
        }).catch(() => ({ response: undefined, error: undefined, data: undefined }));

        if (!reply.data) {
          return;
        }

        const result = syncResultSchema.parse(reply.data);

        batch.forEach(({ clientId }) => sent.add(clientId));
        await fold((latest) => latest && applySync(latest, result, new Date().toISOString()));
      }
    },
    [current, fold, organizationId, eventId],
  );

  const runSync = useCallback(async () => {
    const signal = AbortSignal.timeout(SYNC_TIMEOUT_MS);

    await sendQueued(signal);

    const held = current.current;
    const since = held && canScanOffline(held, new Date()) ? held.manifest.cursor : undefined;
    const reply = await readManifest(
      (query) =>
        checkinControllerManifest({
          client: browserApi,
          path: { orgId: organizationId, eventId },
          query,
          signal,
        }).catch(() => ({ response: undefined, error: undefined, data: undefined })),
      since,
    );

    if (reply.response?.status === 401) {
      ended.current();
      return;
    }

    // Taken off this event, or it's gone. Nothing of it stays on the phone.
    if (reply.response?.status === 404 || reply.response?.status === 403) {
      await fold(() => null);
      setStatus('removed');
      return;
    }

    if (reply.data === undefined) {
      setIsOnline(false);
      setStatus(current.current ? 'ready' : 'unavailable');
      return;
    }

    const manifest = manifestSchema.parse(reply.data);

    await fold((latest) => applyManifest(latest, manifest, new Date().toISOString()));
    setIsOnline(true);
    setStatus('ready');
    setLastSyncAt(new Date().toISOString());

    const stats = await checkinControllerStats({
      client: browserApi,
      path: { orgId: organizationId, eventId },
      signal,
    }).catch(() => ({ data: undefined }));

    if (stats.data) {
      setServerStats(checkinStatsSchema.parse(stats.data));
    }
  }, [current, fold, organizationId, eventId, sendQueued]);

  const syncing = useRef<Promise<void> | null>(null);

  /**
   * One sync at a time. A timer, coming back online or the screen waking while one runs joins it,
   * rather than queueing another: on a signal that answers in 20 seconds, ticks every 15 would
   * otherwise pile up without end.
   */
  const sync = useCallback((): Promise<void> => {
    syncing.current ??= runSync().finally(() => {
      syncing.current = null;
    });

    return syncing.current;
  }, [runSync]);

  useEffect(() => {
    let isCurrent = true;

    void exclusive(async () => {
      const saved = await unseal<DoorState>(vaultName);

      if (!isCurrent) {
        return;
      }

      restore(saved);
      setStatus(saved ? 'ready' : 'loading');
    }).then(() => (isCurrent ? sync() : undefined));

    const timer = setInterval(() => void sync(), SYNC_EVERY_MS);
    const now = () => void sync();

    window.addEventListener('online', now);
    document.addEventListener('visibilitychange', now);

    return () => {
      isCurrent = false;
      clearInterval(timer);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', now);
    };
  }, [exclusive, restore, sync, vaultName]);

  /**
   * The server first, because only it knows about every door. With no answer in a moment, this
   * phone decides from what it holds, and queues the scan with the same id, so if the first try
   * did arrive, the server counts it once.
   */
  const scan = useCallback(
    (input: ScanInput, gateId: string | null) =>
      exclusive(async (): Promise<ScanAnswer> => {
        const clientId = crypto.randomUUID();
        const scannedAt = new Date().toISOString();
        const reply = await checkinControllerScan({
          client: browserApi,
          path: { orgId: organizationId, eventId },
          body: { ...input, clientId, deviceId: deviceId(), ...(gateId && { gateId }) },
          signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS),
        }).catch(() => ({ response: undefined, error: undefined, data: undefined }));

        if (reply.data) {
          const result = scanResultSchema.parse(reply.data);

          setIsOnline(true);

          if (result.outcome === 'ADMITTED' && result.ticket && current.current) {
            await commit(
              rememberAdmission(
                current.current,
                {
                  clientId,
                  ticketId: result.ticket.id,
                  gateId,
                  method: 'credential' in input ? 'QR' : 'MANUAL',
                  scannedAt,
                  byName: actorName,
                  people: result.admission?.people ?? 1,
                },
                false,
                result.admission?.scanId ?? null,
              ),
            );
          }

          return { kind: 'result', result, isOffline: false };
        }

        if (reply.response?.status === 401) {
          ended.current();

          return { kind: 'problem', message: t('sessionEnded') };
        }

        if (!isUnreachable(reply)) {
          return {
            kind: 'problem',
            message: problemOf(reply, (status) => t('serverSaid', { status })),
          };
        }

        setIsOnline(false);

        const held = current.current;

        if (!held || !canScanOffline(held, new Date())) {
          return { kind: 'problem', message: t('offlineStale') };
        }

        const ticketId =
          'credential' in input
            ? await ticketIdFrom(input.credential, held.manifest.keys)
            : input.ticketId;
        const { result, queued } = judgeOffline(held, {
          clientId,
          ticketId,
          gateId,
          method: 'credential' in input ? 'QR' : 'MANUAL',
          scannedAt,
          byName: actorName,
          people: input.people,
        });

        if (queued) {
          await commit(rememberAdmission(held, queued, true));
        }

        return { kind: 'result', result, isOffline: true };
      }),
    [actorName, commit, current, exclusive, organizationId, eventId, t],
  );

  const { passFor, addPeople } = usePasses({ organizationId, eventId, current, fold });

  /** Only online: undoing on one phone has to reach the others before it means anything. */
  const undo = useCallback(
    async (ticketId: string): Promise<string | null> => {
      const reply = await checkinControllerUndo({
        client: browserApi,
        path: { orgId: organizationId, eventId, ticketId },
        signal: AbortSignal.timeout(ONLINE_TIMEOUT_MS * 2),
      }).catch(() => ({ response: undefined, error: undefined }));

      if (!reply.response?.ok) {
        return isUnreachable(reply)
          ? t('undoNeedsSignal')
          : problemOf(reply, (status) => t('serverSaid', { status }));
      }

      await exclusive(async () => {
        const held = current.current;

        if (held) {
          const recent = Object.fromEntries(
            Object.entries(held.recent).filter(([id]) => id !== ticketId),
          );

          await commit({ ...held, recent });
        }
      });
      await sync();

      return null;
    },
    [commit, current, exclusive, organizationId, eventId, sync, t],
  );

  const dismissConflicts = useCallback(
    () =>
      exclusive(async () => {
        if (current.current) {
          await commit({ ...current.current, conflicts: [] });
        }
      }),
    [commit, current, exclusive],
  );

  return {
    state,
    status,
    isOnline,
    lastSyncAt,
    serverStats,
    scan,
    passFor,
    addPeople,
    undo,
    sync,
    dismissConflicts,
  };
}
