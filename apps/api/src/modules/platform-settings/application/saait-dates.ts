import type { SaaitKind } from '@mela/contracts';
import { bikramSambatOfDate } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { SaaitDatesRepository } from '../infrastructure/saait-dates.repository.js';

/** The saait days in a stretch, by `YYYY-MM-DD`, and whether every BS year in it has a list. */
export type SaaitDays = { known: boolean; days: ReadonlyMap<string, readonly SaaitKind[]> };

/**
 * The saait list as a venue's calendar reads it (decisions 665 and 676). A year nobody has
 * entered yet is "not known", so a calendar can say so rather than show a month with no saait
 * days as if it truly had none.
 */
@Injectable()
export class SaaitDates {
  constructor(private readonly saait: SaaitDatesRepository) {}

  /** From `from` to `to`, both AD days written `YYYY-MM-DD`, both included. */
  async between(from: string, to: string): Promise<SaaitDays> {
    const [rows, years] = await Promise.all([this.saait.between(from, to), this.saait.years()]);
    const first = bikramSambatOfDate(from)?.year;
    const last = bikramSambatOfDate(to)?.year;
    const entered = new Set(years);
    let known = first !== undefined && last !== undefined;

    for (let year = first ?? 0; known && year <= (last ?? 0); year += 1) {
      known = entered.has(year);
    }

    const days = new Map<string, SaaitKind[]>();

    for (const { date, kind } of rows) {
      days.set(date, [...(days.get(date) ?? []), kind]);
    }

    return { known, days };
  }
}
