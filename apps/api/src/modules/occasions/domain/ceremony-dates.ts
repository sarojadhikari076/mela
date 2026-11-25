import { CEREMONY_TEMPLATES, type CeremonyKind, type OccasionKind } from '@mela/contracts';

const DAY_MS = 86_400_000;

/** A calendar day moved by whole days, both written `YYYY-MM-DD`. */
export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from one calendar day to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export type TemplatedCeremony = { kind: CeremonyKind; date: string | null; position: number };

/** How many days from the function's day the kind's template puts a ceremony, or the day itself. */
function offsetOf(occasion: OccasionKind, ceremony: CeremonyKind): number {
  return CEREMONY_TEMPLATES[occasion].find(({ kind }) => kind === ceremony)?.dayOffset ?? 0;
}

/** The ceremonies a kind starts with, in order, dated from the function's day when it has one. */
export function templatedCeremonies(kind: OccasionKind, date: string | null): TemplatedCeremony[] {
  return CEREMONY_TEMPLATES[kind].map((template, position) => ({
    kind: template.kind,
    date: date === null ? null : shiftDate(date, template.dayOffset),
    position,
  }));
}

export type DatedCeremony = { id: string; kind: CeremonyKind; date: string | null };

/**
 * Where each ceremony falls after the function's own day moves, for those that change. A dated
 * ceremony moves as far as the function did, so a mehendi the day before stays the day before;
 * one with no date yet takes its place from the kind's template once the function has a day. A
 * function whose day is cleared leaves its ceremonies where they were.
 */
export function movedCeremonies(
  kind: OccasionKind,
  ceremonies: readonly DatedCeremony[],
  from: string | null,
  to: string | null,
): { id: string; date: string }[] {
  if (to === null || from === to) {
    return [];
  }

  return ceremonies.flatMap(({ id, kind: ceremony, date }) => {
    if (date === null) {
      return [{ id, date: shiftDate(to, offsetOf(kind, ceremony)) }];
    }

    return from === null ? [] : [{ id, date: shiftDate(date, daysBetween(from, to)) }];
  });
}
