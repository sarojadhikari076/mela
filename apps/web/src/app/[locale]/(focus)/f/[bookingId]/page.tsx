import { languageOf, storefrontPath } from '@mela/contracts';
import type { Route } from 'next';
import { redirect } from 'next/navigation';

type FamilyBookingRouteProps = { params: Promise<{ locale: string; bookingId: string }> };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ bookingId: '__build-check__' }];
}

/**
 * A palace family's booking, from the link the venue shares in Viber or WhatsApp: its function's
 * Booking tab in `/me`, opened by the account's mobile (decision 1124, ADR 0015).
 */
export default async function FamilyBookingRoute({
  params,
}: FamilyBookingRouteProps): Promise<never> {
  const { locale, bookingId } = await params;

  redirect(
    storefrontPath(
      languageOf(locale),
      `/me/functions/${encodeURIComponent(bookingId)}/booking`,
    ) as Route,
  );
}
