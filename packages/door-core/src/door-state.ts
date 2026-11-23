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
} from '@mela/contracts';

/**
 * What the door scanned or found: a QR code's credential, or someone found by search. `people` is
 * how many came in on a household's pass, which the door asks (decision 930).
 */
export type ScanInput = ({ credential: string } | { ticketId: string }) & { people?: number };

/** A scan made here and not yet confirmed by the server. */
export type QueuedScan = {
  clientId: string;
  ticketId: string;
  gateId: string | null;
  method: 'QR' | 'MANUAL';
  scannedAt: string;
  byName: string;
  /** How many came in on it: 1 for a ticket, up to what a household's pass admits. */
  people: number;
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
  recent: Record<
    string,
    {
      at: string;
      byName: string;
      gateId: string | null;
      /** Missing on a phone that sealed this before passes; one, then. */
      people?: number;
      /** The server's admission, which late arrivals are added to; null until it has answered. */
      scanId?: string | null;
    }
  >;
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

/**
 * How many a ticket admits, or an admission let in: one where a list sealed on this phone before
 * passes existed has no number (decision 930).
 */
const orOne = (count: number | undefined): number => count ?? 1;

/** People in on a ticket, by this phone's count or the server's, whichever has heard of more. */
function peopleIn(state: DoorState, ticketId: string): number {
  const local = state.recent[ticketId];
  const known = liveAdmission(state, ticketId);

  return Math.max(local ? orOne(local.people) : 0, known ? orOne(known.people) : 0);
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
    ? {
        scanId: known?.scanId ?? local?.scanId ?? null,
        at: earliest.at,
        byName: earliest.byName,
        gateName: gateName(state, earliest.gateId),
        people: peopleIn(state, ticketId),
      }
    : null;
}

const toDoorTicket = (ticket: ManifestTicket) => ({
  id: ticket.id,
  ticketName: ticket.ticketName,
  holderName: ticket.holderName,
  manualCode: ticket.manualCode,
  choices: ticket.choices,
  admits: orOne(ticket.admits),
});

const NOT_VALID: ScanResult = {
  outcome: 'NOT_VALID',
  ticket: null,
  firstAdmission: null,
  otherEventName: null,
  allowedGateNames: [],
  entryWindow: null,
  admission: null,
};

/**
 * Doc 07's offline path, by the same rules as the server: a real ticket, still valid, at a gate that
 * takes it, inside its entry window, and not already in. A yes is queued, and the server has the
 * last word when it syncs. A household's pass lets in as many as the door counted, up to what it
 * admits; a ticket, one.
 */
export function judgeOffline(
  state: DoorState,
  scan: Omit<QueuedScan, 'ticketId' | 'people'> & { ticketId: string | null; people?: number },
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
    admission: null,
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

  const people = Math.min(Math.max(scan.people ?? 1, 1), orOne(ticket.admits));

  return {
    result: { ...base, outcome: 'ADMITTED', admission: { scanId: null, people } },
    queued: { ...scan, ticketId: ticket.id, people },
  };
}

/**
 * Marks a ticket as in here, whether the server or this device decided it, with the server's
 * admission when it answered, so late arrivals can be added to it.
 */
export function rememberAdmission(
  state: DoorState,
  scan: QueuedScan,
  isQueued: boolean,
  scanId: string | null = null,
): DoorState {
  return {
    ...state,
    queue: isQueued ? [...state.queue, scan] : state.queue,
    recent: {
      ...state.recent,
      [scan.ticketId]: {
        at: scan.scannedAt,
        byName: scan.byName,
        gateId: scan.gateId,
        people: scan.people,
        scanId,
      },
    },
  };
}

/** Late arrivals the server added to a household's admission, before the next refresh shows them. */
export function rememberPeople(state: DoorState, ticketId: string, people: number): DoorState {
  const local = state.recent[ticketId];

  return local
    ? { ...state, recent: { ...state.recent, [ticketId]: { ...local, people } } }
    : state;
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

/**
 * People let in here and by everyone the manifest has heard from, out of those the tickets that
 * still work admit: one a ticket, N a household's pass (decision 930).
 */
export function arrivals(state: DoorState): { admitted: number; total: number } {
  const valid = state.manifest.tickets.filter(({ status }) => status === 'VALID');

  return {
    admitted: valid.reduce((sum, { id }) => sum + peopleIn(state, id), 0),
    total: valid.reduce((sum, { admits }) => sum + orOne(admits), 0),
  };
}

/**
 * A household's pass this phone holds, and how many are in on it, so the door asks "how many?"
 * before it lets the household in, or offers to add late arrivals. Null for a ticket, which
 * admits one, or one the phone hasn't heard of.
 */
export function passOf(
  state: DoorState,
  ticketId: string | null,
): { ticket: ManifestTicket; inside: number } | null {
  const ticket = state.manifest.tickets.find(({ id }) => id === ticketId);

  return ticket && orOne(ticket.admits) > 1 ? { ticket, inside: peopleIn(state, ticket.id) } : null;
}

/** Can this device keep scanning with no signal? Only for a while, and only for this event. */
export function canScanOffline(state: DoorState, now: Date): boolean {
  return (
    now.getTime() - Date.parse(state.lastContactAt) < OFFLINE_GRACE_MS &&
    now.getTime() < Date.parse(state.manifest.validUntil)
  );
}

const normalised = (text: string) => text.toLocaleLowerCase('en-GB');

/**
 * Each ticket's searchable text, worked out once a manifest rather than on every keystroke
 * (decision 1063): a door with 5,000 guests otherwise lowercases 5,000 names per letter typed.
 */
const searchTexts = new WeakMap<readonly ManifestTicket[], readonly string[]>();

function searchTextsOf(tickets: readonly ManifestTicket[]): readonly string[] {
  const known = searchTexts.get(tickets);

  if (known) {
    return known;
  }

  const texts = tickets.map((ticket) =>
    normalised(`${ticket.holderName} ${ticket.buyerName} ${ticket.manualCode} ${ticket.orderCode}`),
  );

  searchTexts.set(tickets, texts);

  return texts;
}

/** Search with no signal: names, door codes and order codes, from what's on the device. */
export function searchTickets(state: DoorState, query: string, limit = 20): ManifestTicket[] {
  const words = normalised(query).split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return [];
  }

  const { tickets } = state.manifest;
  const texts = searchTextsOf(tickets);
  const found: ManifestTicket[] = [];

  for (const [index, ticket] of tickets.entries()) {
    if (words.every((word) => texts[index]?.includes(word))) {
      found.push(ticket);

      if (found.length === limit) {
        break;
      }
    }
  }

  return found;
}
