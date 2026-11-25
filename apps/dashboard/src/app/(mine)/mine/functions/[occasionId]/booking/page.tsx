import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { FunctionBooking } from '../../../../../../components/functions/function-booking';
import { getBookingPage, getFunction } from '../../../../../../lib/server/functions';
import type { FunctionPageProps } from '../function-page-props';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.mine.tabs');

  return { title: `${t('booking')} · Mela` };
}

/** A palace booking's own page: the hall and day, and its money, as its family page held them. */
export default async function FunctionBookingPage({ params }: FunctionPageProps) {
  const { occasionId } = await params;
  const occasion = await getFunction(occasionId);
  const booking = occasion?.venueBooked ? await getBookingPage(occasionId) : null;

  if (!booking) {
    notFound();
  }

  return <FunctionBooking booking={booking} storefront={process.env.WEB_URL ?? ''} />;
}
