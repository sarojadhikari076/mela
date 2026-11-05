'use client';

import {
  checkinControllerManifest,
  checkinControllerScan,
  checkinControllerStats,
  checkinControllerSync,
  checkinControllerUndo,
} from '@ticketpulse/api-client';
import {
  checkinStatsSchema,
  manifestSchema,
  MAX_SYNC_SCANS,
  scanResultSchema,
  syncResultSchema,
  type CheckinStats,
  type ScanResult,
} from '@ticketpulse/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';

import { browserApi, ONLINE_TIMEOUT_MS } from './browser-api';
import {
  applyManifest,
  applySync,
  canScanOffline,
  judgeOffline,
  rememberAdmission,
  type DoorState,
} from './door-state';
import { forget, seal, unseal } from './vault';
import { ticketIdFrom } from './verify';

/** Often enough that two doors rarely disagree, and rarely enough to spare a weak signal. */
const SYNC_EVERY_MS = 15_000;
const SYNC_TIMEOUT_MS = 20_000;
const DEVICE_KEY = 'ticketpulse-door-device';

export type ScanInput = { credential: string } | { ticketId: string };

export type ScanAnswer =
  { kind: 'result'; result: ScanResult; isOffline: boolean } | { kind: 'problem'; message: string };

export type EventStatus = 'loading' | 'ready' | 'removed' | 'unavailable';

type Reply = { response?: Response; error?: unknown };

/** A missing response means the network failed, which is when scanning carries on offline. */
const isUnreachable = ({ response }: Reply) => !response || response.status >= 500;

function problemOf({ error, response }: Reply): string {
  const title = (error as { title?: string } | undefined)?.title;

  return title ?? `The server said no (${String(response?.status ?? 0)}).`;
}

/** Names the phone in scans, so staff can tell which device let someone in. */
function deviceId(): string {
  try {
    const known = localStorage.getItem(DEVICE_KEY);

    if (known) {
      return known;
    }

    const made = crypto.randomUUID();

    localStorage.setItem(DEVICE_KEY, made);

    return made;
  } catch {
    return 'unknown-device';
  }
}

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
  const vaultName = `event:${organizationId}:${eventId}`;
  const [state, setState] = useState<DoorState | null>(null);
  const [status, setStatus] = useState<EventStatus>('loading');
  const [isOnline, setIsOnline] = useState(true);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [serverStats, setServerStats] = useState<CheckinStats | null>(null);
  const current = useRef<DoorState | null>(null);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const ended = useRef(onSessionEnded);

  useEffect(() => {
    ended.current = onSessionEnded;
  });

  const commit = useCallback(
    async (next: DoorState | null) => {
      current.current = next;
      setState(next);

      if (next) {
        await seal(vaultName, next);
      } else {
        await forget(vaultName);
      }
    },
    [vaultName],
  );

  /** Runs one change after another, so state is never read half-written. */
  const exclusive = useCallback(<Result>(work: () => Promise<Result>): Promise<Result> => {
    const run = chain.current.then(work, work);

    chain.current = run.catch(() => undefined);

    return run;
  }, []);

  /** Sends what's queued, then asks for what changed. Either can fail, and the next try picks up. */
  const sync = useCallback(
    () =>
      exclusive(async () => {
        let next = current.current;
        const signal = AbortSignal.timeout(SYNC_TIMEOUT_MS);

        while (next && next.queue.length > 0) {
          const batch = next.queue.slice(0, MAX_SYNC_SCANS);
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
            break;
          }

          next = applySync(next, syncResultSchema.parse(reply.data), new Date().toISOString());
          await commit(next);
        }

        const since = next && canScanOffline(next, new Date()) ? next.manifest.cursor : undefined;
        const reply = await checkinControllerManifest({
          client: browserApi,
          path: { orgId: organizationId, eventId },
          query: since ? { since } : {},
          signal,
        }).catch(() => ({ response: undefined, error: undefined, data: undefined }));

        if (reply.response?.status === 401) {
          ended.current();
          return;
        }

        // Taken off this event, or it's gone. Nothing of it stays on the phone.
        if (reply.response?.status === 404 || reply.response?.status === 403) {
          await commit(null);
          setStatus('removed');
          return;
        }

        if (!reply.data) {
          setIsOnline(false);
          setStatus(next ? 'ready' : 'unavailable');
          return;
        }

        await commit(
          applyManifest(next, manifestSchema.parse(reply.data), new Date().toISOString()),
        );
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
      }),
    [commit, exclusive, organizationId, eventId],
  );

  useEffect(() => {
    let isCurrent = true;

    void exclusive(async () => {
      const saved = await unseal<DoorState>(vaultName);

      if (!isCurrent) {
        return;
      }

      current.current = saved;
      setState(saved);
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
  }, [exclusive, sync, vaultName]);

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
                },
                false,
              ),
            );
          }

          return { kind: 'result', result, isOffline: false };
        }

        if (reply.response?.status === 401) {
          ended.current();

          return { kind: 'problem', message: 'Your session ended. Sign in again.' };
        }

        if (!isUnreachable(reply)) {
          return { kind: 'problem', message: problemOf(reply) };
        }

        setIsOnline(false);

        const held = current.current;

        if (!held || !canScanOffline(held, new Date())) {
          return {
            kind: 'problem',
            message:
              'No signal, and this phone hasn’t been online recently enough to check tickets by itself. Find signal, or let them wait.',
          };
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
        });

        if (queued) {
          await commit(rememberAdmission(held, queued, true));
        }

        return { kind: 'result', result, isOffline: true };
      }),
    [actorName, commit, exclusive, organizationId, eventId],
  );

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
          ? 'Undo needs signal. Try again in a moment.'
          : problemOf(reply);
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
    [commit, exclusive, organizationId, eventId, sync],
  );

  const dismissConflicts = useCallback(
    () =>
      exclusive(async () => {
        if (current.current) {
          await commit({ ...current.current, conflicts: [] });
        }
      }),
    [commit, exclusive],
  );

  return {
    state,
    status,
    isOnline,
    lastSyncAt,
    serverStats,
    scan,
    undo,
    sync,
    dismissConflicts,
  };
}
