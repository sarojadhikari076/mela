/**
 * When a ticket admits someone, for day passes on a multi-day event (doc 06). Both ends are
 * optional and null means open: a ticket with neither is good for the whole event, which is what
 * nearly every ticket is.
 *
 * Here rather than in either app, because the door judges a ticket twice — once on the server and
 * once on a phone with no signal, from the manifest — and the two answers have to agree.
 */
export type EntryWindow = {
  ticketTypeId: string;
  from: string | null;
  until: string | null;
};

export function entryWindowFor(
  windows: readonly EntryWindow[],
  ticketTypeId: string,
): EntryWindow | null {
  return windows.find((window) => window.ticketTypeId === ticketTypeId) ?? null;
}

/**
 * Both ends count, because "from 10am until 11pm" includes 10am and 11pm to the person holding the
 * ticket. The time is when the person arrived, not when the scan reached the server, so a scan
 * made with no signal is judged by the window it was really inside.
 */
export function isWithinEntryWindow(window: EntryWindow | null, at: Date): boolean {
  if (!window) {
    return true;
  }

  const moment = at.getTime();

  return (
    (window.from === null || moment >= Date.parse(window.from)) &&
    (window.until === null || moment <= Date.parse(window.until))
  );
}
