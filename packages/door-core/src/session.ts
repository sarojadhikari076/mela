import {
  addedPeopleSchema,
  checkinStatsSchema,
  manifestSchema,
  scanResultSchema,
  syncResultSchema,
  type CheckinStats,
  type ScanResult,
} from '@mela/contracts';

import { isUnreachable } from './door-reply.js';
import {
  applyManifest,
  applySync,
  canScanOffline,
  judgeOffline,
  passOf,
  rememberAdmission,
  rememberPeople,
  type DoorState,
  type ScanInput,
} from './door-state.js';
import { readManifest, type PageReply } from './manifest-pages.js';
import { sendQueued, type OutgoingScan } from './sync.js';
import { ticketIdFrom } from './verify.js';

/** One call to the API as either door's client answers it: no `response` means it wasn't reached. */
export type ApiReply = {
  data?: unknown;
  error?: unknown;
  response?: { status: number; ok: boolean } | undefined;
};

type ManifestQuery = Parameters<Parameters<typeof readManifest>[0]>[0];

/** A scan as the API takes it: the code or ticket, and the ids that make a retry count once. */
export type ScanBody = ScanInput & { clientId: string; deviceId: string; gateId?: string };

/** A batch of queued scans as the API takes it. */
export type SyncBody = { deviceId: string; scans: OutgoingScan[] };

/** A scan this phone makes, before it is answered: the same id online or off. */
type MadeScan = {
  clientId: string;
  scannedAt: string;
  method: 'QR' | 'MANUAL';
  gateId: string | null;
};

/** What a door gives its session: the API, where the state is kept, and who and what it is. */
export type DoorPorts = {
  scan: (body: ScanBody, signal: AbortSignal) => Promise<ApiReply>;
  sync: (body: SyncBody, signal: AbortSignal) => Promise<ApiReply>;
  manifestPage: (query: ManifestQuery, signal: AbortSignal) => Promise<PageReply>;
  stats: (signal: AbortSignal) => Promise<ApiReply>;
  undo: (ticketId: string, signal: AbortSignal) => Promise<ApiReply>;
  addPeople: (scanId: string, people: number, signal: AbortSignal) => Promise<ApiReply>;
  /** What this phone kept for the event, or null for nothing. */
  load: () => Promise<DoorState | null>;
  /** Keeps the state, or forgets it all for null. */
  save: (state: DoorState | null) => Promise<void>;
  deviceId: string;
  /** Who is scanning, shown beside the scans this phone makes. */
  actorName: string;
  newId: () => string;
  now: () => Date;
};

/** Why a step didn't happen, for each door to say in its own words. */
export type DoorProblem =
  | { code: 'SESSION_ENDED' }
  | { code: 'OFFLINE_STALE' }
  | { code: 'NEEDS_SIGNAL' }
  | { code: 'REFUSED'; status: number; title: string | null };

export type DoorScanAnswer =
  | { kind: 'result'; result: ScanResult; isOffline: boolean }
  | { kind: 'problem'; problem: DoorProblem };

export type DoorStatus = 'loading' | 'ready' | 'removed' | 'unavailable';

/** Everything a door's screens read, replaced whole on every change. */
export type DoorSnapshot = {
  state: DoorState | null;
  status: DoorStatus;
  isOnline: boolean;
  lastSyncAt: string | null;
  serverStats: CheckinStats | null;
  /** The API no longer takes the signed-in session, so the door signs out. */
  isSessionEnded: boolean;
};

/** A household's pass the phone knows, before it is sent: what it admits and who is in on it. */
export type KnownPass = NonNullable<ReturnType<typeof passOf>>;

/** How long the server has before the phone decides on its own (doc 07). */
export const ONLINE_TIMEOUT_MS = 2500;

/**
 * A signal that aborts after `ms`. `AbortSignal.timeout` would do, but React Native's
 * AbortController doesn't have it, and this package runs on Hermes too (decision 1005).
 */
function timeout(ms: number): AbortSignal {
  const controller = new AbortController();

  setTimeout(() => {
    controller.abort();
  }, ms);

  return controller.signal;
}
const SYNC_TIMEOUT_MS = 20_000;

function refusal(reply: ApiReply): DoorProblem {
  const title = (reply.error as { title?: unknown } | undefined)?.title;

  return {
    code: 'REFUSED',
    status: reply.response?.status ?? 0,
    title: typeof title === 'string' ? title : null,
  };
}

/**
 * One event on one phone (doc 07, doc 23; decision 1004): what it knows and what it hasn't sent,
 * for the web door and Mela Business alike. Every change goes through one queue, so a scan and a
 * sync can't overwrite each other's state; the network is asked outside it, and only its answers
 * are folded in, so a scan never waits on a slow sync. One sync runs at a time: a timer, coming
 * back online or the app waking while one runs joins it.
 */
export class DoorSession {
  private snapshot: DoorSnapshot = {
    state: null,
    status: 'loading',
    isOnline: true,
    lastSyncAt: null,
    serverStats: null,
    isSessionEnded: false,
  };

  private chain: Promise<unknown> = Promise.resolve();
  private syncing: Promise<void> | null = null;
  private readonly listeners = new Set<() => void>();

  private readonly ports: DoorPorts;

  constructor(ports: DoorPorts) {
    this.ports = ports;
  }

  /** For `useSyncExternalStore`: the same object until something changes. */
  readonly read = (): DoorSnapshot => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  };

  /** What the phone kept, then what the server has. */
  async open(): Promise<void> {
    await this.exclusive(async () => {
      const saved = await this.ports.load();

      this.change({ state: saved, status: saved ? 'ready' : 'loading' });
    });
    await this.sync();
  }

  sync(): Promise<void> {
    this.syncing ??= this.runSync().finally(() => {
      this.syncing = null;
    });

    return this.syncing;
  }

  /**
   * The server first, because only it knows about every door. With no answer in a moment, this
   * phone decides from what it holds, and queues the scan with the same id, so if the first try
   * did arrive, the server counts it once.
   */
  scan(input: ScanInput, gateId: string | null): Promise<DoorScanAnswer> {
    return this.exclusive(async () => {
      const made: MadeScan = {
        clientId: this.ports.newId(),
        scannedAt: this.ports.now().toISOString(),
        method: 'credential' in input ? 'QR' : 'MANUAL',
        gateId,
      };
      const reply = await this.ports
        .scan(
          {
            ...input,
            clientId: made.clientId,
            deviceId: this.ports.deviceId,
            ...(gateId !== null && { gateId }),
          },
          timeout(ONLINE_TIMEOUT_MS),
        )
        .catch((): ApiReply => ({}));

      if (reply.data !== undefined) {
        return this.scanAnswered(reply.data, made);
      }

      if (reply.response?.status === 401) {
        this.change({ isSessionEnded: true });

        return { kind: 'problem', problem: { code: 'SESSION_ENDED' } };
      }

      return isUnreachable(reply)
        ? this.scanOffline(input, made)
        : { kind: 'problem', problem: refusal(reply) };
    });
  }

  /** The server's verdict, and the admission it made remembered, so search shows who is in. */
  private async scanAnswered(data: unknown, made: MadeScan): Promise<DoorScanAnswer> {
    const result = scanResultSchema.parse(data);
    const held = this.snapshot.state;

    this.change({ isOnline: true });

    if (result.outcome === 'ADMITTED' && result.ticket && held) {
      await this.commit(
        rememberAdmission(
          held,
          {
            ...made,
            ticketId: result.ticket.id,
            byName: this.ports.actorName,
            people: result.admission?.people ?? 1,
          },
          false,
          result.admission?.scanId ?? null,
        ),
      );
    }

    return { kind: 'result', result, isOffline: false };
  }

  /** No answer in time: this phone decides from what it holds, and queues what it let in. */
  private async scanOffline(input: ScanInput, made: MadeScan): Promise<DoorScanAnswer> {
    this.change({ isOnline: false });

    const held = this.snapshot.state;

    if (!held || !canScanOffline(held, this.ports.now())) {
      return { kind: 'problem', problem: { code: 'OFFLINE_STALE' } };
    }

    const ticketId =
      'credential' in input ? ticketIdFrom(input.credential, held.manifest.keys) : input.ticketId;
    const { result, queued } = judgeOffline(held, {
      ...made,
      ticketId,
      byName: this.ports.actorName,
      people: input.people,
    });

    if (queued) {
      await this.commit(rememberAdmission(held, queued, true));
    }

    return { kind: 'result', result, isOffline: true };
  }

  /** A household's pass, from what the phone holds; null for a ticket or a code it can't check. */
  passFor(input: ScanInput): KnownPass | null {
    const held = this.snapshot.state;

    if (!held) {
      return null;
    }

    const ticketId =
      'credential' in input ? ticketIdFrom(input.credential, held.manifest.keys) : input.ticketId;

    return passOf(held, ticketId);
  }

  /** Late arrivals on a pass already in. Online only, as an undo is. Null once added. */
  async addPeople(ticketId: string, scanId: string, people: number): Promise<DoorProblem | null> {
    const reply = await this.ports
      .addPeople(scanId, people, timeout(ONLINE_TIMEOUT_MS * 2))
      .catch((): ApiReply => ({}));

    if (reply.data === undefined) {
      return isUnreachable(reply) ? { code: 'NEEDS_SIGNAL' } : refusal(reply);
    }

    const added = addedPeopleSchema.parse(reply.data);

    await this.fold((latest) => latest && rememberPeople(latest, ticketId, added.people));

    return null;
  }

  /** Only online: undoing on one phone has to reach the others before it means anything. */
  async undo(ticketId: string): Promise<DoorProblem | null> {
    const reply = await this.ports
      .undo(ticketId, timeout(ONLINE_TIMEOUT_MS * 2))
      .catch((): ApiReply => ({}));

    if (!reply.response?.ok) {
      return isUnreachable(reply) ? { code: 'NEEDS_SIGNAL' } : refusal(reply);
    }

    await this.fold((latest) => {
      if (!latest) {
        return latest;
      }

      const recent = Object.fromEntries(
        Object.entries(latest.recent).filter(([id]) => id !== ticketId),
      );

      return { ...latest, recent };
    });
    await this.sync();

    return null;
  }

  dismissConflicts(): Promise<void> {
    return this.fold((latest) => latest && { ...latest, conflicts: [] });
  }

  /** Sends what's queued, then asks for what changed. Either can fail, and the next try picks up. */
  private async runSync(): Promise<void> {
    const signal = timeout(SYNC_TIMEOUT_MS);

    await sendQueued({
      queued: () => this.snapshot.state?.queue ?? [],
      send: async (scans) => {
        const reply = await this.ports
          .sync({ deviceId: this.ports.deviceId, scans }, signal)
          .catch((): ApiReply => ({}));

        return reply.data === undefined ? null : syncResultSchema.parse(reply.data);
      },
      apply: (result) =>
        this.fold((latest) => latest && applySync(latest, result, this.ports.now().toISOString())),
    });

    await this.readServer(signal);
  }

  private async readServer(signal: AbortSignal): Promise<void> {
    const held = this.snapshot.state;
    const since = held && canScanOffline(held, this.ports.now()) ? held.manifest.cursor : undefined;
    const reply = await readManifest(
      (query) => this.ports.manifestPage(query, signal).catch((): PageReply => ({})),
      since,
    );

    if (reply.response?.status === 401) {
      this.change({ isSessionEnded: true });

      return;
    }

    // Taken off this event, or it's gone. Nothing of it stays on the phone.
    if (reply.response?.status === 404 || reply.response?.status === 403) {
      await this.fold(() => null);
      this.change({ status: 'removed' });

      return;
    }

    if (reply.data === undefined) {
      this.change({ isOnline: false, status: this.snapshot.state ? 'ready' : 'unavailable' });

      return;
    }

    const manifest = manifestSchema.parse(reply.data);
    const at = this.ports.now().toISOString();

    await this.fold((latest) => applyManifest(latest, manifest, at));
    this.change({ isOnline: true, status: 'ready', lastSyncAt: at });

    const stats = await this.ports.stats(signal).catch((): ApiReply => ({}));

    if (stats.data !== undefined) {
      this.change({ serverStats: checkinStatsSchema.parse(stats.data) });
    }
  }

  /** Runs one change after another, so state is never read half-written. */
  private exclusive<Result>(work: () => Promise<Result>): Promise<Result> {
    const run = this.chain.then(work, work);

    this.chain = run.catch(() => undefined);

    return run;
  }

  /** Folds an answer into whatever the phone holds by then, in the queue with the scans. */
  private fold(change: (latest: DoorState | null) => DoorState | null): Promise<void> {
    return this.exclusive(() => this.commit(change(this.snapshot.state)));
  }

  private async commit(next: DoorState | null): Promise<void> {
    this.change({ state: next });
    await this.ports.save(next);
  }

  private change(part: Partial<DoorSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...part };
    this.listeners.forEach((listener) => {
      listener();
    });
  }
}
