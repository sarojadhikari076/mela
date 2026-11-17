const BASIS_POINTS = 10_000;

/**
 * The advance a booking's terms ask for, in minor units: the terms' share of the accepted total,
 * rounded up, so a paisa short never confirms a booking (doc 22, P1e).
 */
export function advanceDue(totalMinor: number, advanceBp: number): number {
  return Math.ceil((totalMinor * advanceBp) / BASIS_POINTS);
}
