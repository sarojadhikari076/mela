import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FunctionOverview } from '../../../../../components/functions/function-overview';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.mine.tabs');

  return { title: `${t('overview')} · Mela` };
}

/** A function's overview (A3): its ceremonies; the layout has read the function. */
export default function FunctionOverviewPage() {
  return <FunctionOverview />;
}
