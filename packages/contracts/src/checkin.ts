import { z } from 'zod';

/** Finance has no reason to be at the door. Door staff read nothing else about an order. */
export const CHECKIN_ROLES = ['owner', 'admin', 'event_manager', 'door_staff'] as const;

export const SCAN_OUTCOMES = [
  'ADMITTED',
  'ALREADY_ADMITTED',
  'VOID',
  'WRONG_EVENT',
  'NOT_VALID',
  'EVENT_CANCELLED',
] as const;

/** `credential` is what a QR code holds, and `ticketId` is someone found by search. */
export const createScanSchema = z
  .strictObject({
    credential: z.string().min(1).max(500).optional(),
    ticketId: z.uuid().optional(),
  })
  .refine(({ credential, ticketId }) => (credential === undefined) !== (ticketId === undefined), {
    message: 'Send a credential or a ticket id',
  });

const admissionSchema = z.object({ at: z.iso.datetime(), byName: z.string() });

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
});

export type CreateScan = z.infer<typeof createScanSchema>;
export type ScanOutcome = (typeof SCAN_OUTCOMES)[number];
export type ScanResult = z.infer<typeof scanResultSchema>;
export type CheckinSearch = z.infer<typeof checkinSearchSchema>;
export type CheckinSearchQuery = z.infer<typeof checkinSearchQuerySchema>;
export type CheckinStats = z.infer<typeof checkinStatsSchema>;
