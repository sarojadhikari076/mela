import type { ScanResult } from '@mela/contracts';

/** A household's pass with room on it: its admission, and how many more it lets in. */
export type Room = {
  ticketId: string;
  scanId: string;
  name: string;
  inside: number;
  admits: number;
};

/**
 * Whether the door can add late arrivals to what it just showed (decision 930): a household's pass
 * already in with fewer than it admits, or one let in without being asked "how many?" because the
 * phone hadn't heard of it yet. Online only, as an undo is.
 */
export function roomOn(result: ScanResult, isOffline: boolean, wasCounted: boolean): Room | null {
  const { outcome, ticket, admission, firstAdmission } = result;
  const inside =
    outcome === 'ALREADY_ADMITTED' || (outcome === 'ADMITTED' && !wasCounted)
      ? (firstAdmission ?? admission)
      : null;

  if (isOffline || !ticket || !inside?.scanId || inside.people >= ticket.admits) {
    return null;
  }

  return {
    ticketId: ticket.id,
    scanId: inside.scanId,
    name: ticket.holderName,
    inside: inside.people,
    admits: ticket.admits,
  };
}
