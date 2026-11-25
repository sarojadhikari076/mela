import { occasionCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { MoneyCard } from '../../../../../../components/functions/money-card';
import { getFunction } from '../../../../../../lib/server/functions';
import type { FunctionPageProps } from '../function-page-props';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.mine.tabs');

  return { title: `${t('money')} · Mela` };
}

/** The vendors the family added and what was agreed and paid (K1.6), for a member given them. */
export default async function FunctionMoneyPage({ params }: FunctionPageProps) {
  const occasion = await getFunction((await params).occasionId);

  if (
    !occasion ||
    !(occasionCan(occasion.access, 'VENDORS') || occasionCan(occasion.access, 'MONEY'))
  ) {
    notFound();
  }

  return (
    <div className="max-w-3xl">
      <MoneyCard occasion={occasion} />
    </div>
  );
}
