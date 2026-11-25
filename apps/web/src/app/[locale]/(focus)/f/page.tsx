import type { Route } from 'next';
import { redirect } from 'next/navigation';

import { mineUrl } from '../../../../lib/site';

/**
 * A palace family's bookings, now their functions in Mine (decision 1125): a booking is a
 * function with the booking's id (decision 1112).
 */
type DoorProps = { params: Promise<{ locale: string }> };

export default async function FamilyBookingsRoute({ params }: DoorProps): Promise<never> {
  const { locale } = await params;

  redirect(mineUrl('/mine/functions', locale) as Route);
}
