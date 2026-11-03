import { z } from 'zod';

/** Finance has no reason to be at the door. Door staff read nothing else about an order. */
export const CHECKIN_ROLES = ['owner', 'admin', 'event_manager', 'door_staff'] as const;

/** Who sets up gates and decides who works them. */
export const DOOR_MANAGER_ROLES = ['owner', 'admin', 'event_manager'] as const;

export const SCAN_OUTCOMES = [
  'ADMITTED',
  'ALREADY_ADMITTED',
  'VOID',
  'WRONG_EVENT',
  'WRONG_GATE',
  'NOT_VALID',
  'EVENT_CANCELLED',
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
  gateIds: z.array(z.uuid()),
  assignedByName: z.string(),
  assignedAt: z.iso.datetime(),
});

export const eventStaffListSchema = z.object({
  items: z.array(eventStaffSchema),
  /** Door staff in the organisation, for choosing who to add. */
  candidates: z.array(z.object({ userId: z.uuid(), name: z.string(), email: z.string() })),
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

/** `credential` is what a QR code holds, and `ticketId` is someone found by search. */
export const createScanSchema = z
  .strictObject({
    credential: z.string().min(1).max(500).optional(),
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

const admissionSchema = z.object({
  at: z.iso.datetime(),
  byName: z.string(),
  gateName: z.string().nullable(),
});

const checkinTicketSchema = z.object({
  id: z.uuid(),
  ticketName: z.string(),
  holderName: z.string(),
  manualCode: z.string(),
  /** Such as a size, or what kind of pass. Never a health-related answer. */
  choices: z.array(z.string()),
});

export const scanResultSchema = z.object({
  outcome: z.enum(SCAN_OUTCOMES),
  /** Null when the code isn't a real ticket. */
  ticket: checkinTicketSchema.nullable(),
  /** When a ticket was first let in, for telling someone why it can't be used again. */
  firstAdmission: admissionSchema.nullable(),
  /** The event this ticket is really for, on `WRONG_EVENT`. */
  otherEventName: z.string().nullable(),
  /** Where this ticket can go in, on `WRONG_GATE`. */
  allowedGateNames: z.array(z.string()),
});

export const checkinSearchQuerySchema = z.object({ q: z.string().trim().min(2).max(100) });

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
  admitted: z.number().int(),
  /** Tickets that still work, whether or not they've arrived. */
  total: z.number().int(),
  byGate: z.array(
    z.object({ gateId: z.uuid().nullable(), name: z.string(), admitted: z.number().int() }),
  ),
  /** Let in offline after someone had already used the ticket. */
  conflicts: z.number().int(),
});

export type GateInput = z.infer<typeof gateInputSchema>;
export type GateView = z.infer<typeof gateSchema>;
export type GateList = z.infer<typeof gateListSchema>;
export type AssignStaff = z.infer<typeof assignStaffSchema>;
export type EventStaffView = z.infer<typeof eventStaffSchema>;
export type EventStaffList = z.infer<typeof eventStaffListSchema>;
export type DoorEvent = z.infer<typeof doorEventSchema>;
export type DoorEventList = z.infer<typeof doorEventListSchema>;
export type CreateScan = z.infer<typeof createScanSchema>;
export type ScanOutcome = (typeof SCAN_OUTCOMES)[number];
export type ScanResult = z.infer<typeof scanResultSchema>;
export type CheckinSearch = z.infer<typeof checkinSearchSchema>;
export type CheckinSearchQuery = z.infer<typeof checkinSearchQuerySchema>;
export type CheckinStats = z.infer<typeof checkinStatsSchema>;
