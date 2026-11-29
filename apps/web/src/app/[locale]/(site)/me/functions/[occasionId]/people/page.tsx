import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PeopleTab } from '../../../../../../../components/me/functions/function-tabs';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.tabs');

  return { title: t('people') };
}

/** Who helps run the function: its co-hosts, or a palace booking's trusted people. */
export default function FunctionPeoplePage() {
  return <PeopleTab />;
}
