import type { Slot } from '@mela/contracts';
import { adDay, bsDate } from '@mela/i18n';
import { useLocale } from 'use-intl';

/** Hall and shift names by id, as the forward book and the venue's setup list them. */
export type Names = { halls: Record<string, string>; shifts: Record<string, string> };

type Named = readonly { id: string; name: string }[];

type NamesArgs = { halls: Named; shifts: Named };

export function namesOf({ halls, shifts }: NamesArgs): Names {
  return {
    halls: Object.fromEntries(halls.map(({ id, name }) => [id, name])),
    shifts: Object.fromEntries(shifts.map(({ id, name }) => [id, name])),
  };
}

/** "Shubha Hall · Evening · 10 Mangsir 2083 (Thu 26 Nov)", as the dashboard writes a slot. */
export function useSlotText(names: Names): (slot: Slot) => string {
  const language = useLocale();

  return ({ hallId, shiftId, date }) =>
    `${names.halls[hallId] ?? '—'} · ${names.shifts[shiftId] ?? '—'} · ${bsDate(date, language)} (${adDay(date, language)})`;
}
