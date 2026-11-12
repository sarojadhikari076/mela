/** What one event sold at one VAT rate: admissions kept, and what they sold for with VAT inside. */
export type AdmissionGroup = {
  eventId: string;
  eventName: string;
  startsAt: Date;
  vatRateBp: number;
  tickets: number;
  grossMinor: number;
};

export type EventAdmissions = {
  eventId: string;
  eventName: string;
  startsAt: Date;
  tickets: number;
  admissionsMinor: number;
  taxMinor: number;
};

const BASIS_POINTS = 10_000;

/** Integer division, rounding half up, as the price calculation does. */
function divideRounded(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** The price without the VAT inside it: Nepal taxes entertainment on the admission, not the VAT. */
export function withoutVat(grossMinor: number, vatRateBp: number): number {
  return divideRounded(grossMinor * BASIS_POINTS, BASIS_POINTS + vatRateBp);
}

export function taxOn(admissionsMinor: number, rateBp: number): number {
  return divideRounded(admissionsMinor * rateBp, BASIS_POINTS);
}

/**
 * Each event's admissions in the period, without VAT, and the tax on them at `rateBp` (decision
 * 469). Taxed per event, as a municipality assesses a show, and in the order the events began.
 */
export function entertainmentTax(
  groups: readonly AdmissionGroup[],
  rateBp: number,
): EventAdmissions[] {
  const byEvent = new Map<string, EventAdmissions>();

  for (const group of groups) {
    const line = byEvent.get(group.eventId) ?? {
      eventId: group.eventId,
      eventName: group.eventName,
      startsAt: group.startsAt,
      tickets: 0,
      admissionsMinor: 0,
      taxMinor: 0,
    };

    line.tickets += group.tickets;
    line.admissionsMinor += withoutVat(group.grossMinor, group.vatRateBp);
    byEvent.set(group.eventId, line);
  }

  return [...byEvent.values()]
    .map((line) => ({ ...line, taxMinor: taxOn(line.admissionsMinor, rateBp) }))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}
