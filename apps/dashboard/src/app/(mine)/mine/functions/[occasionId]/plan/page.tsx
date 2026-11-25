import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PlanCard } from '../../../../../../components/functions/plan-card';
import { getFunction } from '../../../../../../lib/server/functions';
import type { FunctionPageProps } from '../function-page-props';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.mine.tabs');

  return { title: `${t('plan')} · Mela` };
}

/** What has to be done, by whom and by when (K1.5), for every member to see. */
export default async function FunctionPlanPage({ params }: FunctionPageProps) {
  const occasion = await getFunction((await params).occasionId);

  if (!occasion) {
    notFound();
  }

  return (
    <div className="max-w-3xl">
      <PlanCard occasion={occasion} />
    </div>
  );
}
