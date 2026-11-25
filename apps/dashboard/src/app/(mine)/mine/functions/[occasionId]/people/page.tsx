import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { FunctionPeople } from '../../../../../../components/functions/function-people';
import { getBookingPage, getFunction } from '../../../../../../lib/server/functions';
import type { FunctionPageProps } from '../function-page-props';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.mine.tabs');

  return { title: `${t('people')} · Mela` };
}

/** Who helps run the function: its co-hosts, or a palace booking's trusted people. */
export default async function FunctionPeoplePage({ params }: FunctionPageProps) {
  const { occasionId } = await params;
  const occasion = await getFunction(occasionId);

  if (!occasion) {
    notFound();
  }

  const booking = occasion.venueBooked ? await getBookingPage(occasion.id) : null;

  return (
    <div className="max-w-3xl">
      <FunctionPeople booking={booking} occasion={occasion} />
    </div>
  );
}
