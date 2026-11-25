import { attempt, familyControllerView } from '@mela/api-client';
import {
  beforeOpening,
  openedTable,
  proofNumber,
  shutTable,
  type OpenedTable,
  type TableBook,
} from '@mela/buyer-core';
import { familyBookingSchema } from '@mela/contracts';

import { browserApi } from '../../lib/browser-api';
import { familyHeaders } from '../family/family-session';

/**
 * Opens the gift table (decision 952) by `@mela/buyer-core`'s rules, which Mela runs too: from
 * Mela with signal, which says afresh whether this number may write here; from the phone's own
 * book without, for the number that wrote it. The storefront writes as the number a family proof
 * is for; Mela, as the signed-in account (decision 1127).
 */
export async function openTable(
  bookingId: string,
  token: string | null,
  kept: TableBook | null,
): Promise<OpenedTable> {
  if (token === null) {
    return shutTable('gate');
  }

  const ask = beforeOpening(proofNumber(token), kept);

  if ('opening' in ask) {
    return ask;
  }

  const result = await attempt(() =>
    familyControllerView({
      client: browserApi,
      path: { bookingId },
      headers: familyHeaders(token),
    }),
  );

  return openedTable(
    result.ok ? { booking: familyBookingSchema.parse(result.data) } : { status: result.status },
    ask,
    new Date(),
  );
}
