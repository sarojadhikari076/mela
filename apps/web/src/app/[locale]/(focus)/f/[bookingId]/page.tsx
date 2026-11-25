import type { Route } from 'next';
import { redirect } from 'next/navigation';

import { mineUrl } from '../../../../../lib/site';

type FamilyBookingRouteProps = { params: Promise<{ locale: string; bookingId: string }> };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ bookingId: '__build-check__' }];
}

/**
 * A palace family's booking, from the link the venue shares in Viber or WhatsApp: now its
 * function's Booking tab in Mine, opened by the account's mobile (decisions 1124 and 1125).
 */
export default async function FamilyBookingRoute({
  params,
}: FamilyBookingRouteProps): Promise<never> {
  const { locale, bookingId } = await params;

  redirect(mineUrl(`/mine/functions/${encodeURIComponent(bookingId)}/booking`, locale) as Route);
}
