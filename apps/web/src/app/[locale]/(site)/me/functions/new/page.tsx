import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { NewFunction } from '../../../../../../components/me/functions/new-function';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions');

  return { title: t('start') };
}

/** Starting a function: a mobile first if the account has none (decision 1124). */
export default function NewFunctionPage() {
  return <NewFunction />;
}
