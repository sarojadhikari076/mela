import type { BookingOccasion, FunctionSheet, QuoteLineView } from '@mela/contracts';

/**
 * The function sheet (doc 22, P1h; decision 680), pure over a booking and the venue's names: what
 * the kitchen, the decorators and the floor work from. Plates, the package and the add-ons come
 * from what the family agreed, which is the booking's own copy of the quote (decision 700), and
 * the menu is the package's as the card has it now, since the kitchen cooks today's menu.
 */

/** A booking with a function to work from, and what the family agreed if they have. */
export type SheetSource = {
  id: string;
  status: 'HELD' | 'CONFIRMED' | 'COMPLETED';
  familyName: string;
  familyPhone: string | null;
  occasion: BookingOccasion;
  guests: number | null;
  notes: string;
  hallId: string;
  shiftId: string;
  date: string;
  /** The agreed quote's priced lines and plates, and the package it was priced from. */
  agreed: {
    lines: readonly QuoteLineView[];
    plates: number;
    hallIncluded: boolean;
    packageId: string | null;
  } | null;
};

/** The venue's names a sheet is written with. */
export type SheetPlaces = {
  venueName: string;
  halls: readonly { id: string; name: string }[];
  shifts: readonly { id: string; name: string; startMinute: number; endMinute: number }[];
  packages: readonly { id: string; name: string; menu: readonly string[] }[];
};

/** The kitchen's copy, which is printed and pinned up: it never carries money (decision 680). */
export type KitchenSheet = Omit<FunctionSheet, 'balanceDue'>;

/** What this reader may see beyond the function itself. */
export type SheetReader = { phone: boolean; balanceDue: FunctionSheet['balanceDue'] };

/** Where and when: the hall and the shift, with the shift's times. */
function placeOf({ hallId, shiftId }: SheetSource, { halls, shifts }: SheetPlaces) {
  const shift = shifts.find(({ id }) => id === shiftId);

  return {
    hallName: halls.find(({ id }) => id === hallId)?.name ?? '',
    shiftName: shift?.name ?? '',
    startMinute: shift?.startMinute ?? 0,
    endMinute: shift?.endMinute ?? 0,
  };
}

/** What is cooked and set up, from what the family agreed, or what they expect before that. */
function foodOf({ agreed, guests }: SheetSource, { packages }: SheetPlaces) {
  const plates = agreed?.lines.find(({ kind }) => kind === 'PLATES');
  const menu = packages.find(({ id }) => id === agreed?.packageId)?.menu ?? [];

  return {
    // A hall let alone has no plates; the guests expected are the kitchen's best count then.
    plates: agreed && agreed.plates > 0 ? agreed.plates : guests,
    package: plates ? { name: plates.name, menu: [...menu] } : null,
    hallIncluded: agreed?.hallIncluded ?? true,
    addOns: (agreed?.lines ?? [])
      .filter(({ kind }) => kind === 'ADD_ON')
      .map(({ name, quantity }) => ({ name, quantity })),
  };
}

/**
 * The sheet with no money: what is printed for the kitchen, and the whole of it for a reader who
 * may not read money. The family's number only when `phone` says this reader may see it.
 */
export function kitchenSheetOf(
  source: SheetSource,
  places: SheetPlaces,
  { phone }: Pick<SheetReader, 'phone'>,
): KitchenSheet {
  return {
    bookingId: source.id,
    status: source.status,
    venueName: places.venueName,
    familyName: source.familyName,
    familyPhone: phone ? source.familyPhone : null,
    occasion: source.occasion,
    date: source.date,
    notes: source.notes,
    ...placeOf(source, places),
    ...foodOf(source, places),
  };
}

/** The sheet as a reader sees it: the kitchen's, and what the family owes when they may see it. */
export function sheetFrom(
  source: SheetSource,
  places: SheetPlaces,
  reader: SheetReader,
): FunctionSheet {
  return { ...kitchenSheetOf(source, places, reader), balanceDue: reader.balanceDue };
}

/** A day's functions by shift, then hall, as the venue orders them: the order the floor works. */
export function inFloorOrder(
  sheets: readonly FunctionSheet[],
  { halls, shifts }: Pick<SheetPlaces, 'halls' | 'shifts'>,
): FunctionSheet[] {
  const shiftAt = (name: string) => shifts.findIndex((shift) => shift.name === name);
  const hallAt = (name: string) => halls.findIndex((hall) => hall.name === name);

  const keys = (sheet: FunctionSheet) => [
    sheet.startMinute,
    shiftAt(sheet.shiftName),
    hallAt(sheet.hallName),
  ];

  return sheets.toSorted((first, second) => {
    const [a, b] = [keys(first), keys(second)];
    const differs = a.findIndex((value, index) => value !== b[index]);

    return differs === -1 ? 0 : (a[differs] ?? 0) - (b[differs] ?? 0);
  });
}
