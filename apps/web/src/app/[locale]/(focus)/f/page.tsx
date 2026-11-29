import { languageOf, storefrontPath } from '@mela/contracts';
import type { Route } from 'next';
import { redirect } from 'next/navigation';

/**
 * A palace family's bookings, now their functions in `/me` (ADR 0015): a booking is a function
 * with the booking's id (decision 1112).
 */
type DoorProps = { params: Promise<{ locale: string }> };

export default async function FamilyBookingsRoute({ params }: DoorProps): Promise<never> {
  const { locale } = await params;

  redirect(storefrontPath(languageOf(locale), '/me/functions') as Route);
}
