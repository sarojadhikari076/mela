import type { ScanOutcome } from './checkin.js';

/**
 * The order a scan is judged in, written down once so the two implementations cannot drift.
 *
 * A ticket is judged twice in this product: by the API when a door has signal, and by the phone
 * itself when it does not (decision 320). Both run `isWithinEntryWindow` and `admitsTicketType`
 * from this package, so the *rules* already agree — but the **order they are asked in** lives in
 * two places, `CheckinService.judge` and `judgeOffline`, and nothing checked that those matched.
 * Order is not cosmetic: a void ticket at the wrong gate must read `VOID`, because that is the
 * fact worth telling the person at the door, and a ticket outside its window must be refused
 * before it is admitted rather than admitted and undone.
 *
 * `scan-order.spec.ts` reads both implementations and asserts they ask in this order, so a new
 * outcome inserted in one of them fails until it is inserted in the other.
 *
 * `NOT_VALID` is not a step: there is no decision to make about a code that is not a ticket, and
 * both ends answer it from a constant. `WRONG_EVENT` is a step the **server** alone can take — a
 * phone holds one event's manifest, so another event's ticket is simply not in it and reads as
 * `NOT_VALID`, which is the honest answer when the door cannot know better.
 */
export const SCAN_DECISION_ORDER = [
  /** Not this event's ticket at all. The server can tell; a phone cannot, and says NOT_VALID. */
  'WRONG_EVENT',
  /** Nothing admits to a cancelled event, whatever the ticket says. */
  'EVENT_CANCELLED',
  /** Refunded or revoked. Said before the gate, because it is true at every gate. */
  'VOID',
  /** A real, live ticket, but not through this door. */
  'WRONG_GATE',
  /** A real ticket for this door, but not now. Before admitting, so nothing has to be undone. */
  'OUTSIDE_WINDOW',
] as const satisfies readonly ScanOutcome[];

/**
 * How each end finishes, and **the one place they are deliberately different**.
 *
 * The server admits with a conditional `UPDATE` and learns that somebody already came in from
 * that write returning nothing — the only way to settle a race between two doors scanning the
 * same ticket at once, which is doc 11's must-have test 8. So its last two are `ADMITTED` then
 * `ALREADY_ADMITTED`.
 *
 * A phone has no such race to settle: it is the only thing deciding, from its own record of who
 * it let in. So it asks `ALREADY_ADMITTED` first and admits if nobody has. Sync then re-judges
 * the scan on the server, where the race is settled properly.
 *
 * Written here so the difference is a decision somebody made rather than a drift somebody missed.
 */
export const SCAN_ADMISSION_ORDER = {
  /** Atomic: admit, and discover it was already used by failing to. */
  server: ['ADMITTED', 'ALREADY_ADMITTED'],
  /** Local: nobody else is deciding, so look first. */
  door: ['ALREADY_ADMITTED', 'ADMITTED'],
} as const satisfies Record<string, readonly ScanOutcome[]>;
