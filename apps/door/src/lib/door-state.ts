import {
  admitsTicketType,
  entryWindowFor,
  gatesFor,
  isWithinEntryWindow,
  type Manifest,
  type ManifestAdmission,
  type ManifestTicket,
  type ScanResult,
  type SyncResult,
} from '@ticketpulse/contracts';

/** A scan made here and not yet confirmed by the server. */
export type QueuedScan = {
  clientId: string;
  ticketId: string;
  gateId: string | null;
  method: 'QR' | 'MANUAL';
  scannedAt: string;
  byName: string;
};

/** Something staff should know about after a sync: two doors let one ticket in, say. */
export type Conflict = {
  clientId: string;
  ticketId: string;
  holderName: string;
  ticketName: string;
  outcome: ScanResult['outcome'];
  scannedAt: string;
  firstAdmission: ScanResult['firstAdmission'];
};

/** One event as this device knows it. Sealed in the vault between visits. */
export type DoorState = {
  manifest: Manifest;
  /** Not sent yet. Each holds until the server answers it. */
  queue: QueuedScan[];
  /**
   * Admissions this device has made, online or not, that the manifest doesn't show yet. They keep
   * a ticket from going in twice between a scan and the next refresh.
   */
  recent: Record<string, { at: string; byName: string; gateId: string | null }>;
  conflicts: Conflict[];
  /** The last time the server answered, which limits how long this works offline. */
  lastContactAt: string;
};

/** How long a device may go on scanning without hearing from the server. Doc 07: short-lived. */
export const OFFLINE_GRACE_MS = 12 * 60 * 60 * 1000;

const byId = <Item>(items: readonly Item[], id: (item: Item) => string) =>
  new Map(items.map((item) => [id(item), item]));

/**
 * A full manifest replaces what's here, and a delta is merged by id, so seeing a row twice changes
 * nothing. Anything the manifest now shows as admitted no longer needs its local stand-in.
 */
export function applyManifest(state: DoorState | null, incoming: Manifest, now: string): DoorState {
  const base = incoming.isFull || !state ? null : state.manifest;
  const tickets = byId(base?.tickets ?? [], ({ id }) => id);
  const admissions = byId(base?.admissions ?? [], ({ scanId }) => scanId);

  incoming.tickets.forEach((ticket) => tickets.set(ticket.id, ticket));
  incoming.admissions.forEach((admission) => admissions.set(admission.scanId, admission));

  const known = new Set(incoming.admissions.map(({ ticketId }) => ticketId));
  const recent = Object.fromEntries(
    Object.entries(state?.recent ?? {}).filter(
      ([ticketId]) =>
        !known.has(ticketId) || state?.queue.some((scan) => scan.ticketId === ticketId),
    ),
  );

  return {
    manifest: {
      ...incoming,
      keys: [
        ...(base?.keys ?? []).filter(
          ({ keyId }) => !incoming.keys.some((key) => key.keyId === keyId),
        ),
        ...incoming.keys,
      ],
      tickets: [...tickets.values()],
      admissions: [...admissions.values()],
      isFull: true,
    },
    queue: state?.queue ?? [],
    recent,
    conflicts: state?.conflicts ?? [],
    lastContactAt: now,
  };
}

export function liveAdmission(state: DoorState, ticketId: string): ManifestAdmission | null {
  return (
    state.manifest.admissions
      .filter((admission) => admission.ticketId === ticketId && admission.isLive)
      .sort((a, b) => a.at.localeCompare(b.at))[0] ?? null
  );
}

function gateName(state: DoorState, gateId: string | null): string | null {
  return state.manifest.gates.find(({ id }) => id === gateId)?.name ?? null;
}

function firstAdmission(state: DoorState, ticketId: string): ScanResult['firstAdmission'] {
  const local = state.recent[ticketId];
  const known = liveAdmission(state, ticketId);
  const earliest = [local, known]
    .filter((admission) => admission !== null && admission !== undefined)
    .sort((a, b) => a.at.localeCompare(b.at))[0];

  return earliest
    ? { at: earliest.at, byName: earliest.byName, gateName: gateName(state, earliest.gateId) }
    : null;
}

const toDoorTicket = (ticket: ManifestTicket) => ({
  id: ticket.id,
  ticketName: ticket.ticketName,
  holderName: ticket.holderName,
  manualCode: ticket.manualCode,
  choices: ticket.choices,
});

export const NOT_VALID: ScanResult = {
  outcome: 'NOT_VALID',
  ticket: null,
  firstAdmission: null,
  otherEventName: null,
  allowedGateNames: [],
  entryWindow: null,
};

/**
 * Doc 07's offline path, by the same rules as the server: a real ticket, still valid, at a gate that
 * takes it, inside its entry window, and not already in. A yes is queued, and the server has the
 * last word when it syncs.
 */
export function judgeOffline(
  state: DoorState,
  scan: Omit<QueuedScan, 'ticketId'> & { ticketId: string | null },
): { result: ScanResult; queued: QueuedScan | null } {
  const ticket = scan.ticketId
    ? state.manifest.tickets.find(({ id }) => id === scan.ticketId)
    : undefined;

  if (!ticket) {
    return { result: NOT_VALID, queued: null };
  }

  const base = {
    ticket: toDoorTicket(ticket),
    firstAdmission: null,
    otherEventName: null,
    allowedGateNames: [],
    entryWindow: null,
  };
  const open = state.manifest.gates.filter(({ isArchived }) => !isArchived);
  const gate = open.find(({ id }) => id === scan.gateId);

  if (state.manifest.event.status === 'CANCELLED') {
    return { result: { ...base, outcome: 'EVENT_CANCELLED' }, queued: null };
  }

  if (ticket.status !== 'VALID') {
    return { result: { ...base, outcome: 'VOID' }, queued: null };
  }

  if (gate && !admitsTicketType(gate, ticket.ticketTypeId)) {
    return {
      result: {
        ...base,
        outcome: 'WRONG_GATE',
        allowedGateNames: gatesFor(open, ticket.ticketTypeId),
      },
      queued: null,
    };
  }

  const window = entryWindowFor(state.manifest.entryWindows, ticket.ticketTypeId);

  // The manifest carries the windows, so a day pass is refused on the wrong day with no signal
  // exactly as it would be with one. Judged on when this scan happened, as the server judges it.
  if (!isWithinEntryWindow(window, new Date(scan.scannedAt))) {
    return {
      result: {
        ...base,
        outcome: 'OUTSIDE_WINDOW',
        entryWindow: { from: window?.from ?? null, until: window?.until ?? null },
      },
      queued: null,
    };
  }

  const earlier = firstAdmission(state, ticket.id);

  if (earlier) {
    return {
      result: { ...base, outcome: 'ALREADY_ADMITTED', firstAdmission: earlier },
      queued: null,
    };
  }

  return {
    result: { ...base, outcome: 'ADMITTED' },
    queued: { ...scan, ticketId: ticket.id },
  };
}

/** Marks a ticket as in here, whether the server or this device decided it. */
export function rememberAdmission(
  state: DoorState,
  scan: QueuedScan,
  isQueued: boolean,
): DoorState {
  return {
    ...state,
    queue: isQueued ? [...state.queue, scan] : state.queue,
    recent: {
      ...state.recent,
      [scan.ticketId]: { at: scan.scannedAt, byName: scan.byName, gateId: scan.gateId },
    },
  };
}

/** Drops what the server has answered, and keeps anything staff should look at. */
export function applySync(state: DoorState, { results }: SyncResult, now: string): DoorState {
  const answered = new Map(results.map((result) => [result.clientId, result]));
  const conflicts: Conflict[] = [];

  for (const scan of state.queue) {
    const result = answered.get(scan.clientId);
    const ticket = state.manifest.tickets.find(({ id }) => id === scan.ticketId);

    if (result && ticket && (result.isConflict || result.outcome !== 'ADMITTED')) {
      conflicts.push({
        clientId: scan.clientId,
        ticketId: scan.ticketId,
        holderName: ticket.holderName,
        ticketName: ticket.ticketName,
        outcome: result.outcome,
        scannedAt: scan.scannedAt,
        firstAdmission: result.firstAdmission,
      });
    }
  }

  return {
    ...state,
    queue: state.queue.filter(({ clientId }) => !answered.has(clientId)),
    conflicts: [...conflicts, ...state.conflicts],
    lastContactAt: now,
  };
}

/** Admitted here and by everyone the manifest has heard from, out of tickets that still work. */
export function arrivals(state: DoorState): { admitted: number; total: number } {
  const valid = state.manifest.tickets.filter(({ status }) => status === 'VALID');
  const admitted = valid.filter(
    ({ id }) => state.recent[id] !== undefined || liveAdmission(state, id) !== null,
  ).length;

  return { admitted, total: valid.length };
}

/** Can this device keep scanning with no signal? Only for a while, and only for this event. */
export function canScanOffline(state: DoorState, now: Date): boolean {
  return (
    now.getTime() - Date.parse(state.lastContactAt) < OFFLINE_GRACE_MS &&
    now.getTime() < Date.parse(state.manifest.validUntil)
  );
}

const normalised = (text: string) => text.toLocaleLowerCase('en-GB');

/** Search with no signal: names, door codes and order codes, from what's on the device. */
export function searchTickets(state: DoorState, query: string, limit = 20): ManifestTicket[] {
  const words = normalised(query).split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return [];
  }

  return state.manifest.tickets
    .filter((ticket) => {
      const text = normalised(
        `${ticket.holderName} ${ticket.buyerName} ${ticket.manualCode} ${ticket.orderCode}`,
      );

      return words.every((word) => text.includes(word));
    })
    .slice(0, limit);
}
