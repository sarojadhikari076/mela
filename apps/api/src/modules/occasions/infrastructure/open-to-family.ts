import { FAMILY_BOOKING_STATUSES } from '@mela/contracts';
import type { Prisma } from '@mela/db';

/**
 * A function its members may open (decision 1118): one of the family's own, or one a palace
 * booking made while one of its bookings is one the family reads. A hold that lapsed back into an
 * enquiry keeps its function, which waits, unseen, until the venue holds the day again.
 */
export const OPEN_TO_FAMILY = {
  OR: [
    { bookings: { none: {} } },
    { bookings: { some: { status: { in: [...FAMILY_BOOKING_STATUSES] } } } },
  ],
} satisfies Prisma.OccasionWhereInput;
