import { z } from 'zod';

import { orNull } from './nullable.js';
import { EVENT_SCOPED_ROLES } from './organization.js';

export const SCAN_OUTCOMES = [
  'ADMITTED',
  'ALREADY_ADMITTED',
  'VOID',
  'WRONG_EVENT',
  'WRONG_GATE',
  'NOT_VALID',
  'EVENT_CANCELLED',
  /** A real ticket, but not for now: a day pass on the wrong day (doc 06's entry window). */
  'OUTSIDE_WINDOW',
] as const;

export const GATE_NAME_MAX_LENGTH = 60;
/** Enough for a big festival's lanes, and few enough to choose from on a phone. */
export const MAX_GATES = 30;

export const gateInputSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, 'Give the gate a name, like Main gate')
    .max(GATE_NAME_MAX_LENGTH, `Use ${String(GATE_NAME_MAX_LENGTH)} characters or fewer`),
  /** Empty lets every ticket in. */
  ticketTypeIds: z.array(z.uuid()).max(200),
});

export const gateSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  ticketTypeIds: z.array(z.uuid()),
  isArchived: z.boolean(),
});

export const gateListSchema = z.object({ items: z.array(gateSchema) });

export const assignStaffSchema = z.strictObject({
  /** Empty means any gate. */
  gateIds: z.array(z.uuid()).max(MAX_GATES),
});

export const eventStaffSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: z.enum(EVENT_SCOPED_ROLES),
  /** Door staff only. Event managers can always use any gate. */
  gateIds: z.array(z.uuid()),
  assignedByName: z.string(),
  assignedAt: z.iso.datetime(),
});

export const eventStaffListSchema = z.object({
  items: z.array(eventStaffSchema),
  /** Door staff and event managers in the organisation, for choosing who to add. */
  candidates: z.array(
    z.object({
      userId: z.uuid(),
      name: z.string(),
      email: z.string(),
      role: z.enum(EVENT_SCOPED_ROLES),
    }),
  ),
});

/** An event someone may scan, with the gates they may scan at. */
export const doorEventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  timezone: z.string(),
  venueName: z.string(),
  city: z.string(),
  /** Empty when the event has no gates, so there's one way in. */
  gates: z.array(z.object({ id: z.uuid(), name: z.string() })),
});

export const doorEventListSchema = z.object({ items: z.array(doorEventSchema) });

/**
 * The most people one pass admits (doc 22, P2c; decision 930): a household's invitation. A ticket
 * admits one, as it always has.
 */
export const MAX_PASS_PEOPLE = 30;

const people = z.int().min(1).max(MAX_PASS_PEOPLE);

/** `credential` is what a QR code holds, and `ticketId` is someone found by search. */
export const createScanSchema = z
  .strictObject({
    credential: z.string().min(1).max(500).optional(),
    /** How many came in on it: 1 unless a household's pass, up to what it admits. */
    people: people.optional(),
    ticketId: z.uuid().optional(),
    /** Required once an event has gates. */
    gateId: z.uuid().optional(),
    /** Made by the device, so a retry is recorded once. */
    clientId: z.uuid().optional(),
    deviceId: z.string().min(1).max(64).optional(),
  })
  .refine(({ credential, ticketId }) => (credential === undefined) !== (ticketId === undefined), {
    message: 'Send a credential or a ticket id',
  });

/** On `OUTSIDE_WINDOW`, when the ticket does admit, so the door can say "come back at ten". */
const entryWindowViewSchema = z.object({
  from: orNull(z.iso.datetime()),
  until: orNull(z.iso.datetime()),
});

const admissionSchema = z.object({
  /**
   * The admission's own scan, which late arrivals of a household are added to. Null on a phone
   * with no signal, which can't add them anyway.
   */
  scanId: orNull(z.uuid()),
  at: z.iso.datetime(),
  byName: z.string(),
  gateName: orNull(z.string()),
  /** How many it let in. */
  people: z.int(),
});

const checkinTicketSchema = z.object({
  id: z.uuid(),
  ticketName: z.string(),
  holderName: z.string(),
  manualCode: z.string(),
  /** Such as a size, or what kind of pass. Never a health-related answer. */
  choices: z.array(z.string()),
  /** How many it lets in: 1 for a ticket, N for a household's pass. */
  admits: z.int(),
});

export const scanResultSchema = z.object({
  outcome: z.enum(SCAN_OUTCOMES),
  /** Null when the code isn't a real ticket. */
  ticket: checkinTicketSchema.nullable(),
  /** When a ticket was first let in, for telling someone why it can't be used again. */
  firstAdmission: admissionSchema.nullable(),
  /** The event this ticket is really for, on `WRONG_EVENT`. */
  otherEventName: orNull(z.string()),
  /** Where this ticket can go in, on `WRONG_GATE`. */
  allowedGateNames: z.array(z.string()),
  /** When this ticket does admit, on `OUTSIDE_WINDOW`. */
  entryWindow: entryWindowViewSchema.nullable(),
  /** The admission this scan made, on `ADMITTED`: its scan and how many it let in. */
  admission: orNull(z.object({ scanId: orNull(z.uuid()), people: z.int() })),
});

/** Late arrivals of a household already in, added to its admission (decision 930). */
export const addPeopleSchema = z.strictObject({ people });

export const addedPeopleSchema = z.object({ people: z.int(), admits: z.int() });

export const checkinSearchQuerySchema = z.strictObject({ q: z.string().trim().min(2).max(100) });

/** Enough to find someone and let them in, with no email, phone, address or money (doc 03). */
export const checkinSearchSchema = z.object({
  items: z.array(
    checkinTicketSchema.extend({
      buyerName: z.string(),
      orderCode: z.string(),
      status: z.string(),
      admission: admissionSchema.nullable(),
    }),
  ),
});

export const checkinStatsSchema = z.object({
  /** Admissions: tickets and passes let in. */
  admitted: z.number().int(),
  /** People let in: an admission's `people` summed, so a household's pass counts its N. */
  arrived: z.number().int(),
  /**
   * People the tickets that still work admit, whether or not they've arrived: one a ticket, N a
   * household's pass (decision 930), so it is out of this that `arrived` counts.
   */
  total: z.number().int(),
  byGate: z.array(
    z.object({ gateId: z.uuid().nullable(), name: z.string(), admitted: z.number().int() }),
  ),
  /** Let in offline after someone had already used the ticket. */
  conflicts: z.number().int(),
});

/** How much one sync may carry. A device sends again if it has more. */
export const MAX_SYNC_SCANS = 500;

/** The most tickets, and the most admissions, one manifest page carries. */
export const MAX_MANIFEST_PAGE = 5_000;

export const manifestQuerySchema = z.strictObject({
  /** The `cursor` from the last manifest. Without it, everything comes. */
  since: z.iso.datetime().optional(),
  /**
   * How many tickets, and how many admissions, one answer may carry (decision 568). Left out, the
   * answer is everything at once, as it was before pages, which is what an older app expects.
   */
  limit: z.coerce.number().int().min(1).max(MAX_MANIFEST_PAGE).optional(),
  /** The `next` of the page before: the last ticket and the last admission it carried. */
  afterTicket: z.uuid().optional(),
  afterScan: z.uuid().optional(),
});

export const manifestTicketSchema = z.object({
  id: z.uuid(),
  ticketTypeId: z.uuid(),
  ticketName: z.string(),
  holderName: z.string(),
  buyerName: z.string(),
  manualCode: z.string(),
  orderCode: z.string(),
  choices: z.array(z.string()),
  status: z.string(),
  /** How many it lets in, so a phone with no signal asks "how many?" of a pass. */
  admits: z.int(),
});

export const manifestAdmissionSchema = z.object({
  scanId: z.uuid(),
  ticketId: z.uuid(),
  at: z.iso.datetime(),
  byName: z.string(),
  gateId: z.uuid().nullable(),
  /** False once someone undid it. */
  isLive: z.boolean(),
  /** How many it let in. */
  people: z.int(),
});

/**
 * Everything a scanner needs to judge a ticket with no signal (doc 07). No email, phone, address,
 * money or health answer is in it, because it sits on a phone at a gate.
 */
export const manifestSchema = z.object({
  event: doorEventSchema.extend({ status: z.string() }),
  /** Send this back as `since` to get only what changed. */
  cursor: z.iso.datetime(),
  isFull: z.boolean(),
  /** After this, a scanner deletes the manifest and stops scanning offline. */
  validUntil: z.iso.datetime(),
  /** Ed25519, SPKI in base64url, by key id. Public, so a stolen phone can't make tickets. */
  keys: z.array(z.object({ keyId: z.string(), publicKey: z.string() })),
  /** Every gate, including closed ones, so old scans can name theirs. */
  gates: z.array(gateSchema),
  /**
   * Only the ticket types that have one, which is usually none of them, so this stays small. A
   * phone with no signal has to refuse a day pass on the wrong day exactly as the server would.
   */
  entryWindows: z.array(entryWindowViewSchema.extend({ ticketTypeId: z.uuid() })),
  tickets: z.array(manifestTicketSchema),
  admissions: z.array(manifestAdmissionSchema),
  /**
   * Present when a page was asked for and either list has more: send it back as `afterTicket` and
   * `afterScan` for the rest, and merge by id. Absent on the last page, and on an answer to a
   * request with no `limit`, so an app that never pages never sees one.
   */
  next: z.object({ afterTicket: z.uuid().optional(), afterScan: z.uuid().optional() }).optional(),
});

export const syncScansSchema = z.strictObject({
  deviceId: z.string().min(1).max(64),
  scans: z
    .array(
      z.strictObject({
        clientId: z.uuid(),
        ticketId: z.uuid(),
        gateId: z.uuid().nullable(),
        method: z.enum(['QR', 'MANUAL']),
        scannedAt: z.iso.datetime(),
        /** How many came in on it, as the door counted them; 1 if left out. */
        people: people.optional(),
      }),
    )
    .min(1)
    .max(MAX_SYNC_SCANS),
});

export const syncResultSchema = z.object({
  results: z.array(
    z.object({
      clientId: z.uuid(),
      outcome: z.enum(SCAN_OUTCOMES),
      /** It was let in offline after it had already been used, or after it was cancelled. */
      isConflict: z.boolean(),
      firstAdmission: admissionSchema.nullable(),
    }),
  ),
});

export type ManifestQuery = z.infer<typeof manifestQuerySchema>;
export type Manifest = z.infer<typeof manifestSchema>;
export type ManifestTicket = z.infer<typeof manifestTicketSchema>;
export type ManifestAdmission = z.infer<typeof manifestAdmissionSchema>;
export type SyncScans = z.infer<typeof syncScansSchema>;
export type SyncResult = z.infer<typeof syncResultSchema>;
export type GateInput = z.infer<typeof gateInputSchema>;
export type GateView = z.infer<typeof gateSchema>;
export type GateList = z.infer<typeof gateListSchema>;
export type AssignStaff = z.infer<typeof assignStaffSchema>;
export type EventStaffView = z.infer<typeof eventStaffSchema>;
export type EventStaffList = z.infer<typeof eventStaffListSchema>;
export type DoorEvent = z.infer<typeof doorEventSchema>;
export type DoorEventList = z.infer<typeof doorEventListSchema>;
export type CreateScan = z.infer<typeof createScanSchema>;
export type AddPeople = z.infer<typeof addPeopleSchema>;
export type AddedPeople = z.infer<typeof addedPeopleSchema>;
export type ScanOutcome = (typeof SCAN_OUTCOMES)[number];
export type ScanResult = z.infer<typeof scanResultSchema>;
export type CheckinSearch = z.infer<typeof checkinSearchSchema>;
export type CheckinSearchQuery = z.infer<typeof checkinSearchQuerySchema>;
export type CheckinStats = z.infer<typeof checkinStatsSchema>;
