import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PlanTab } from '../../../../../../../components/me/functions/function-tabs';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.tabs');

  return { title: t('plan') };
}

/** What has to be done, by whom and by when (K1.5). */
export default function FunctionPlanPage() {
  return <PlanTab />;
}
