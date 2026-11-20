import type { ScanOutcome, ScanResult } from '@mela/contracts';

import type { ScansRepository } from '../infrastructure/scans.repository.js';

/** A ticket as the door reads it: its holder, its order and its first live admission. */
export type DoorTicket = NonNullable<Awaited<ReturnType<ScansRepository['findTicket']>>>;

type Admission = {
  id: string;
  scannedAt: Date;
  actorName: string;
  people: number;
  gate: { name: string } | null;
};

/** A scan already on record, which a repeat answers from. */
type EarlierScan = { id: string; result: string; people: number };

export const notValid: ScanResult = {
  outcome: 'NOT_VALID',
  ticket: null,
  firstAdmission: null,
  otherEventName: null,
  allowedGateNames: [],
  entryWindow: null,
  admission: null,
};

const holderOf = ({ attendeeName, order }: DoorTicket) =>
  attendeeName || `${order.firstName} ${order.lastName}`;

export const toDoorTicket = (ticket: DoorTicket) => ({
  id: ticket.id,
  ticketName: ticket.name,
  holderName: holderOf(ticket),
  manualCode: ticket.manualCode,
  choices: ticket.item.choiceNames,
  admits: ticket.admits,
});

export const toAdmission = (scan: Admission | undefined) =>
  scan
    ? {
        scanId: scan.id,
        at: scan.scannedAt.toISOString(),
        byName: scan.actorName,
        gateName: scan.gate?.name ?? null,
        people: scan.people,
      }
    : null;

/** What a repeat of `earlier` answers: the same outcome, and whose admission it lost to. */
export function replayOf(earlier: EarlierScan, ticket: DoorTicket): ScanResult {
  return {
    outcome: earlier.result as ScanOutcome,
    ticket: toDoorTicket(ticket),
    firstAdmission: earlier.result === 'ADMITTED' ? null : toAdmission(ticket.scans[0]),
    otherEventName: null,
    allowedGateNames: [],
    entryWindow: null,
    admission:
      earlier.result === 'ADMITTED' ? { scanId: earlier.id, people: earlier.people } : null,
  };
}
