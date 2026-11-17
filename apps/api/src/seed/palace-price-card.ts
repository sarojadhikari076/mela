import type { PrismaClient } from '@mela/db';

/**
 * Utsav Party Palace's halls, shifts and price card (doc 22, P1b): two halls that open into a
 * Grand Hall, three shifts, three per-plate packages at Valley prices (doc 22 quotes Rs 1,600 to
 * 2,875 a plate over 250 to 300), add-ons, peak prices and terms. Invented, but shaped by the
 * research, so a palace owner shown it at a visit recognises their own price card.
 */
const RUPEES = 100;

const SHIFTS = [
  { name: 'Morning', startMinute: 10 * 60, endMinute: 15 * 60 },
  { name: 'Evening', startMinute: 17 * 60, endMinute: 22 * 60 },
  { name: 'Whole day', startMinute: 10 * 60, endMinute: 22 * 60 },
] as const;

type ShiftName = (typeof SHIFTS)[number]['name'];

type SeedHall = {
  name: string;
  seatedCapacity: number;
  floatingCapacity: number;
  /** Rupees, for the shifts it is let for without food. */
  rents: Partial<Record<ShiftName, number>>;
};

const HALLS: readonly SeedHall[] = [
  {
    name: 'Shubha Hall',
    seatedCapacity: 300,
    floatingCapacity: 450,
    rents: { Morning: 60_000, Evening: 80_000, 'Whole day': 120_000 },
  },
  {
    name: 'Mangal Hall',
    seatedCapacity: 200,
    floatingCapacity: 300,
    rents: { Morning: 40_000, Evening: 55_000 },
  },
];

/** The two halls with the partition open. */
const GRAND_HALL: SeedHall = {
  name: 'Grand Hall',
  seatedCapacity: 500,
  floatingCapacity: 750,
  rents: { Evening: 130_000 },
};

const PACKAGES = [
  {
    name: 'Basic',
    pricePerPlateMinor: 1_600 * RUPEES,
    minimumPlates: 250,
    menu: [
      'Welcome drink',
      'Chicken choila, aloo sadeko',
      'Jeera rice, dal, mixed vegetables',
      'Chicken curry',
      'Rasbari',
    ],
  },
  {
    name: 'Standard',
    pricePerPlateMinor: 1_950 * RUPEES,
    minimumPlates: 250,
    menu: [
      'Welcome drink and mocktail',
      'Four snacks: chicken choila, sekuwa, paneer chilli, aloo sadeko',
      'Jeera rice, dal makhani, seasonal vegetables',
      'Mutton curry, chicken curry',
      'Sel roti, rasbari, ice cream',
    ],
  },
  {
    name: 'Premium',
    pricePerPlateMinor: 2_450 * RUPEES,
    minimumPlates: 300,
    menu: [
      'Welcome drinks, mocktail counter',
      'Six snacks, live sekuwa counter',
      'Pulao, dal makhani, paneer butter masala, seasonal vegetables',
      'Mutton curry, fish fry, chicken roast',
      'Sel roti, rasbari, gajar halwa, ice cream',
      'Paan counter',
    ],
  },
];

const ADD_ONS = [
  { name: 'Stage decoration', priceMinor: 35_000 * RUPEES, per: 'BOOKING' },
  { name: 'DJ and sound', priceMinor: 15_000 * RUPEES, per: 'BOOKING' },
  { name: 'Mehendi corner', priceMinor: 8_000 * RUPEES, per: 'BOOKING' },
  { name: 'Welcome mocktail', priceMinor: 150 * RUPEES, per: 'PLATE' },
] as const;

const PEAK_PRICES = [
  {
    name: 'Saait dates',
    appliesTo: 'SAAIT_DATES',
    months: [],
    upliftBp: 2_500,
    minimumPlates: 300,
  },
  {
    name: 'Mangsir and Magh',
    appliesTo: 'MONTHS',
    months: [8, 10],
    upliftBp: 1_500,
    minimumPlates: null,
  },
] as const;

const TERMS = {
  advanceBp: 3_000,
  balanceDueDays: 7,
  holdDays: 3,
  guaranteeDays: 3,
  cancellation: [
    { daysBefore: 60, keepBp: 1_000 },
    { daysBefore: 30, keepBp: 2_500 },
    { daysBefore: 7, keepBp: 5_000 },
  ],
  notes:
    'बाँकी रकम कार्यक्रमको सात दिनअघि तिर्नुपर्छ। सजावट र मेनुमा परिवर्तन तीन दिनअघिसम्म मात्र।',
};

/** Once: a palace that already has halls keeps whatever its owner has done to them since. */
export async function seedPalacePriceCard(prisma: PrismaClient, organizationId: string) {
  if ((await prisma.hall.count({ where: { organizationId } })) > 0) {
    return;
  }

  const shifts = new Map<string, string>();

  for (const shift of SHIFTS) {
    const { id } = await prisma.shift.create({ data: { ...shift, organizationId } });

    shifts.set(shift.name, id);
  }

  // Each hall, then its rents and parts as rows of their own: a nested create can't name the
  // organisation under a parent that owns a composite relation (see `seed.test.ts`).
  async function createHall({ rents, ...hall }: SeedHall, partIds: readonly string[] = []) {
    const { id } = await prisma.hall.create({ data: { ...hall, organizationId } });

    await prisma.hallRent.createMany({
      data: Object.entries(rents).map(([shift, rupees]) => ({
        organizationId,
        hallId: id,
        shiftId: shifts.get(shift) ?? '',
        amountMinor: rupees * RUPEES,
      })),
    });
    await prisma.hallPart.createMany({
      data: partIds.map((partId) => ({ organizationId, hallId: id, partId })),
    });

    return id;
  }

  const partIds: string[] = [];

  for (const hall of HALLS) {
    partIds.push(await createHall(hall));
  }

  await createHall(GRAND_HALL, partIds);
  await prisma.menuPackage.createMany({
    data: PACKAGES.map((item) => ({ ...item, organizationId })),
  });
  await prisma.venueAddOn.createMany({
    data: ADD_ONS.map((item) => ({ ...item, organizationId })),
  });
  await prisma.peakPrice.createMany({
    data: PEAK_PRICES.map((item) => ({ ...item, months: [...item.months], organizationId })),
  });
  await prisma.bookingTerms.create({ data: { ...TERMS, organizationId } });
}
