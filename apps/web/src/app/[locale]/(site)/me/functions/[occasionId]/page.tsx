import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { OverviewTab } from '../../../../../../components/me/functions/function-tabs';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.tabs');

  return { title: t('overview') };
}

/** A function's overview: its ceremonies, and for the host, cancelling it. */
export default function FunctionOverviewPage() {
  return <OverviewTab />;
}
