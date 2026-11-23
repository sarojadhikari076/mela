const DAY_MS = 86_400_000;

/**
 * How long a contact proved with a code reaches orders and family pages before it must be proved
 * again (decision 1059). Nepal's operators reissue a mobile number left unused, and mail providers
 * reclaim idle addresses, so a proof says who held the contact then, not who holds it now. A
 * regular buyer proves again about once a year; whoever holds a reissued number stops seeing the
 * next holder's orders within a year at most.
 */
export const CONTACT_REACH_DAYS = 365;

/** Whether a proof made at `provedAt` still reaches what was placed with its contact. */
export function stillReaches(provedAt: Date, now: Date): boolean {
  return now.getTime() - provedAt.getTime() < CONTACT_REACH_DAYS * DAY_MS;
}
