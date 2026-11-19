'use client';

import { useRef, useState, type KeyboardEvent, type RefObject } from 'react';

type Rows = readonly (readonly (string | null)[])[];

export type RovingGrid = {
  ref: RefObject<HTMLDivElement | null>;
  /** The one cell in the tab order. */
  active: string;
  /** Arrow keys, Home and End move the active cell and focus it; Enter and Space open it. */
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
};

export type RovingGridOptions = {
  /** The cells by row, null where a row has a gap (a day outside the month). */
  rows: Rows;
  initial: string;
  /** Left and right run on into the next row, as days do from Saturday to Sunday. */
  wraps: boolean;
  /** For a cell that isn't a native button, which answers Enter itself. */
  onOpen?: (key: string) => void;
};

type Place = { rows: Rows; keys: readonly string[]; active: string; wraps: boolean };

const filled = (cells: readonly (string | null)[]) =>
  cells.filter((key): key is string => key !== null);

function rowOf({ rows, active }: Place) {
  const row = rows.findIndex((cells) => cells.includes(active));

  return { row, column: rows[row]?.indexOf(active) ?? -1, cells: rows[row] ?? [] };
}

/** Where each key moves the active cell, or undefined where it can't go. */
const MOVES: Record<string, (place: Place) => string | undefined> = {
  ArrowRight: (place) => {
    const { column, cells } = rowOf(place);

    return place.wraps
      ? place.keys[place.keys.indexOf(place.active) + 1]
      : filled(cells.slice(column + 1))[0];
  },
  ArrowLeft: (place) => {
    const { column, cells } = rowOf(place);

    return place.wraps
      ? place.keys[place.keys.indexOf(place.active) - 1]
      : filled(cells.slice(0, column)).at(-1);
  },
  ArrowDown: (place) => {
    const { row, column } = rowOf(place);

    return place.rows[row + 1]?.[column] ?? undefined;
  },
  ArrowUp: (place) => {
    const { row, column } = rowOf(place);

    return place.rows[row - 1]?.[column] ?? undefined;
  },
  Home: (place) => filled(rowOf(place).cells)[0],
  End: (place) => filled(rowOf(place).cells).at(-1),
};

/**
 * A grid with one tab stop and arrow keys between its cells (WAI-ARIA's grid pattern), for the
 * calendar's month and its halls timeline (decision 820). Each cell carries `data-key` and takes
 * `tabIndex={key === active ? 0 : -1}`.
 */
export function useRovingGrid({ rows, initial, wraps, onOpen }: RovingGridOptions): RovingGrid {
  const ref = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState(initial);
  const keys = filled(rows.flat());
  const active = keys.includes(chosen) ? chosen : (keys[0] ?? '');

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.key === 'Enter' || event.key === ' ') && onOpen) {
      event.preventDefault();
      onOpen(active);

      return;
    }

    const move = MOVES[event.key];

    if (!move) {
      return;
    }

    event.preventDefault();

    const next = move({ rows, keys, active, wraps });

    if (next) {
      setChosen(next);
      ref.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(next)}"]`)?.focus();
    }
  }

  return { ref, active, onKeyDown };
}
