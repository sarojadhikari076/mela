import type { ScanOutcome, ScanResult } from '@mela/contracts';

import type { ScansRepository } from '../infrastructure/scans.repository.js';

/** A ticket as the door reads it: its holder, its order and its first live admission. */
export type DoorTicket = NonNullable<Awaited<ReturnType<ScansRepository['findTicket']>>>;

type Admission = { scannedAt: Date; actorName: string; gate: { name: string } | null };

/** A scan already on record, which a repeat answers from. */
type EarlierScan = { result: string };

export const notValid: ScanResult = {
  outcome: 'NOT_VALID',
  ticket: null,
  firstAdmission: null,
  otherEventName: null,
  allowedGateNames: [],
  entryWindow: null,
};

const holderOf = ({ attendeeName, order }: DoorTicket) =>
  attendeeName || `${order.firstName} ${order.lastName}`;

export const toDoorTicket = (ticket: DoorTicket) => ({
  id: ticket.id,
  ticketName: ticket.name,
  holderName: holderOf(ticket),
  manualCode: ticket.manualCode,
  choices: ticket.item.choiceNames,
});

export const toAdmission = (scan: Admission | undefined) =>
  scan
    ? {
        at: scan.scannedAt.toISOString(),
        byName: scan.actorName,
        gateName: scan.gate?.name ?? null,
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
  };
}
