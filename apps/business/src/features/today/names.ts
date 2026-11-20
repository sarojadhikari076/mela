import type { ForwardBook } from '@mela/contracts';

/** Hall and shift names by id, as the forward book lists them. */
export type Names = { halls: Record<string, string>; shifts: Record<string, string> };

export function namesOf({ halls, shifts }: Pick<ForwardBook, 'halls' | 'shifts'>): Names {
  return {
    halls: Object.fromEntries(halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(shifts.map(({ id, name }) => [id, name])),
  };
}
