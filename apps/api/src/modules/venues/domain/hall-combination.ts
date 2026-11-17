/**
 * The rules for combining halls (decision 662): a combined hall stands on two or more single halls
 * of the same venue, so a booking of it can block each physical room it uses. A part is never a
 * combined hall itself, a hall is never its own part, and a hall that is a part can't become
 * combined while it is. No framework here: the service reads the venue's halls and asks.
 */

/** A hall as these rules see it: its id, and the halls it stands on if it is combined. */
export type HallParts = { id: string; partIds: readonly string[] };

export type CombinationProblem =
  'PART_IS_ITSELF' | 'PART_NOT_FOUND' | 'PART_IS_COMBINED' | 'HALL_IS_A_PART';

/**
 * Why `hallId` (null for a hall not made yet) can't stand on `partIds`, given the venue's halls
 * still in use, or null when it can. No parts is a single hall, which always can.
 */
export function combinationProblem(
  hallId: string | null,
  partIds: readonly string[],
  halls: readonly HallParts[],
): CombinationProblem | null {
  if (partIds.length === 0) {
    return null;
  }

  const byId = new Map(halls.map((hall) => [hall.id, hall]));

  if (hallId !== null && partIds.includes(hallId)) {
    return 'PART_IS_ITSELF';
  }

  if (partIds.some((id) => !byId.has(id))) {
    return 'PART_NOT_FOUND';
  }

  if (partIds.some((id) => (byId.get(id)?.partIds.length ?? 0) > 0)) {
    return 'PART_IS_COMBINED';
  }

  return hallId !== null && isPartOfAnother(hallId, halls) ? 'HALL_IS_A_PART' : null;
}

/** Whether a combined hall still in use stands on this one, which then can't be archived. */
export function isPartOfAnother(hallId: string, halls: readonly HallParts[]): boolean {
  return halls.some(({ id, partIds }) => id !== hallId && partIds.includes(hallId));
}

/**
 * Whether two lists name the same halls, in any order: a combined hall's parts are a set, so only
 * a different set moves its bookings' blocks (decision 678). Each list holds a hall once.
 */
export function sameParts(before: readonly string[], after: readonly string[]): boolean {
  const kept = new Set(before);

  return before.length === after.length && after.every((id) => kept.has(id));
}
