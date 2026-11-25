import { occasionCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { FunctionGuests } from '../../../../../../components/functions/function-guests';
import { getFunction } from '../../../../../../lib/server/functions';
import type { FunctionPageProps } from '../function-page-props';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.mine.tabs');

  return { title: `${t('guests')} · Mela` };
}

/** The households invited, their answers and passes (decision 1121), for a member with GUESTS. */
export default async function FunctionGuestsPage({ params }: FunctionPageProps) {
  const occasion = await getFunction((await params).occasionId);

  if (!occasion || !occasionCan(occasion.access, 'GUESTS')) {
    notFound();
  }

  return (
    <div className="max-w-3xl">
      <FunctionGuests occasion={occasion} />
    </div>
  );
}
