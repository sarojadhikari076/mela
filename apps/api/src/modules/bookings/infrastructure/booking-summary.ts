import type { BookingStatus, BookingSummary, Slot } from '@mela/contracts';

/** A calendar day as the database's `date` holds it: midnight UTC of that day. */
export const toDay = (date: string) => new Date(`${date}T00:00:00Z`);
export const fromDay = (day: Date) => day.toISOString().slice(0, 10);

/** What every list of bookings reads of each, and how it reads out (doc 22). */
export const SUMMARY = {
  id: true,
  status: true,
  familyName: true,
  familyPhone: true,
  occasion: true,
  source: true,
  guests: true,
  hallId: true,
  shiftId: true,
  date: true,
  heldUntil: true,
  lapsedAt: true,
  currency: true,
  createdAt: true,
} as const;

type SummaryRow = {
  id: string;
  status: BookingStatus;
  familyName: string;
  familyPhone: string | null;
  occasion: BookingSummary['occasion'];
  source: BookingSummary['source'];
  guests: number | null;
  hallId: string | null;
  shiftId: string | null;
  date: Date | null;
  heldUntil: Date | null;
  lapsedAt: Date | null;
  currency: string;
  createdAt: Date;
};

export const iso = (value: Date | null) => value?.toISOString() ?? null;

function slotOf({ hallId, shiftId, date }: SummaryRow): Slot | null {
  return hallId && shiftId && date ? { hallId, shiftId, date: fromDay(date) } : null;
}

export function toSummary(row: SummaryRow): BookingSummary {
  return {
    id: row.id,
    status: row.status,
    familyName: row.familyName,
    phone: row.familyPhone,
    occasion: row.occasion,
    source: row.source,
    guests: row.guests,
    slot: slotOf(row),
    heldUntil: iso(row.heldUntil),
    lapsedAt: iso(row.lapsedAt),
    currency: row.currency,
    createdAt: row.createdAt.toISOString(),
  };
}
